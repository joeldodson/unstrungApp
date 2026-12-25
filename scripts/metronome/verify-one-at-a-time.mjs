// Checks Joel's rule that everything that makes sound, and the tuner, is done on its own
// (docs/one-activity-at-a-time.md): starting each activity stops each other one, leaving an item
// stops what it was doing except the metronome, and the status bar says what stopped. See
// `activitiesGoing` in src/renderer/renderer.js.
//
// Drives the Electron app on a scratch profile with Chromium's fake audio input, judged from the
// DOM and the status bar.
//
//   npm run build:renderer
//   node scripts/metronome/verify-one-at-a-time.mjs

import { launchApp, openSongFile, runMenuCommand, MENU, ITEM_BUTTONS, CURRENT_ITEM_BUTTON, VISIBLE_PANEL } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};

const BAR = '(3.6 2.5 0.4 0.3 0.2 3.1).4 '.repeat(4);
const SONG = `\\title "One Song"\n\\tempo 60\n.\n${Array(8).fill(BAR).join('| ')}\n`;

// What the status bar says as each is stopped.
const STOPPED = {
    song: /^The track stopped at measure \d+\.$/,
    progression: /^The progression stopped at measure \d+\.$/,
    recall: /^Chord Recall stopped at chord \d+\.$/,
    pattern: /^The strumming pattern stopped\.$/,
    chords: /^The chords stopped\.$/,
    samples: /^The guitar samples stopped\.$/,
    metronome: /^The metronome stopped\.$/,
    tuner: /^The tuner stopped\.$/
};
const NAMES = Object.keys(STOPPED);

const { app, page, close } = await launchApp({ args: ['--use-fake-device-for-media-stream'] });
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));

/** Keeps the button that starts an activity, and its item's button, to use whatever is shown. */
const keep = (name, selector) => page.evaluate(({ name, selector, current }) => {
    window.__buttons ??= {};
    window.__items ??= {};
    window.__buttons[name] = document.querySelector(selector);
    window.__items[name] = document.querySelector(current);
    if (!window.__buttons[name]) throw new Error(`No button for ${name}.`);
}, { name, selector, current: CURRENT_ITEM_BUTTON });

/** The activities going, by their buttons, and the chords by their status line. */
const going = () => page.evaluate(names => names.filter(name => (name === 'chords'
    ? /^(Loading|Playing)/.test(document.getElementById('chords-status').textContent)
    : window.__buttons[name].getAttribute('aria-pressed') === 'true')), NAMES);
const press = name => page.evaluate(n => {
    document.getElementById('status').textContent = '';
    window.__buttons[n].click();
}, name);
const show = name => page.evaluate(n => {
    document.getElementById('status').textContent = '';
    window.__items[n].click();
}, name);
const status = () => page.locator('#status').textContent();
/** Waits until exactly these are going. Returns what is going. */
const settle = async (...wanted) => {
    let now;
    for (let i = 0; i < 100; i++) {
        now = await going();
        if (now.join() === NAMES.filter(n => wanted.includes(n)).join()) break;
        await page.waitForTimeout(50);
    }
    return now.join(', ');
};

try {
    await openSongFile(app, 'One Song.atex', Buffer.from(SONG, 'utf8'));
    await page.waitForSelector(`${VISIBLE_PANEL} details.track-region`);
    await page.evaluate(selector => { document.querySelector(selector).open = true; }, `${VISIBLE_PANEL} details.track-region`);
    await page.waitForSelector(`${VISIBLE_PANEL} .audio-track button[aria-pressed]`);
    await keep('song', `${VISIBLE_PANEL} .audio-track button[aria-pressed]`);

    const items = await page.locator(ITEM_BUTTONS).count();
    await runMenuCommand(page, MENU.chordPractice);
    await page.click('#chord-practice-generate-button');
    await page.waitForFunction(({ selector, items }) => document.querySelectorAll(selector).length > items,
        { selector: ITEM_BUTTONS, items });
    await page.waitForTimeout(500);
    await keep('progression', `${VISIBLE_PANEL} button[aria-pressed]`);
    await runMenuCommand(page, MENU.chordRecall);
    await page.waitForSelector('#chord-recall-dialog[open]');
    await page.click('#chord-recall-create-button');
    await page.waitForFunction(({ selector, items }) => document.querySelectorAll(selector).length > items,
        { selector: ITEM_BUTTONS, items: items + 1 });
    await keep('recall', `${VISIBLE_PANEL} button[aria-pressed]`);
    await runMenuCommand(page, 'strumming-patterns');
    await page.waitForSelector(`${VISIBLE_PANEL} button[aria-pressed]`);
    await keep('pattern', `${VISIBLE_PANEL} button[aria-pressed]`);
    await runMenuCommand(page, 'metronome');
    await keep('metronome', `${VISIBLE_PANEL} button[aria-pressed]`);
    await runMenuCommand(page, 'tuner');
    await keep('tuner', `${VISIBLE_PANEL} button[aria-pressed]`);

    // Opening an item gives a message of its own, which is kept after what stopped.
    await page.evaluate(() => window.__buttons.tuner.click());
    await page.waitForFunction(() => window.__buttons.tuner.getAttribute('aria-pressed') === 'true');
    await runMenuCommand(page, MENU.chordLibrary);
    await page.waitForTimeout(200);
    check('opening an item says what stopped, then what opened',
        await status() === 'The tuner stopped. Opened the Chord Library.', await status());

    await page.waitForFunction(() => document.querySelectorAll('#chords-root-select option').length > 0);
    await page.fill('#chords-search-input', 'C');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#chords-results-list input[type="checkbox"]', { state: 'attached' });
    await page.evaluate(() => document.querySelector('#chords-results-list input[type="checkbox"]').click());
    await keep('chords', '#chords-play-button');
    await keep('samples', '#guitar-samples-play-button');

    console.log('Leaving a song while it loads');
    await show('song');
    await page.evaluate(() => { window.__buttons.song.click(); window.__items.chords.click(); });
    await page.waitForTimeout(3000);
    check('it does not start behind the item shown', (await going()).length === 0, (await going()).join(', '));

    console.log('Starting each over each other');
    for (const first of NAMES) {
        const wrong = [];
        for (const second of NAMES.filter(n => n !== first)) {
            await press(first);
            const alone = await settle(first);
            await press(second);
            const after = await settle(second);
            const said = await status();
            if (alone !== first || after !== second || !STOPPED[first].test(said)) {
                wrong.push(`${second}: first ${alone}; then ${after}; said "${said}"`);
            }
            // Off again. The chords end by the next start instead: their button only plays.
            if (second !== 'chords') {
                await press(second);
                await settle();
            }
        }
        check(`${first} stops, and is said to, whichever of the other seven starts`, wrong.length === 0, wrong.join(' | '));
    }

    console.log('Stopping something yourself');
    await press('metronome');
    await settle('metronome');
    await press('metronome');
    await page.waitForTimeout(200);
    check('is not said in the status bar', await status() === '' && (await going()).length === 0, await status());

    /** Starts an activity in its own item, then shows another item. */
    const leave = async name => {
        await show(name);
        await press(name);
        const before = await settle(name);
        await show(name === 'chords' ? 'pattern' : 'chords');
        await page.waitForTimeout(200);
        return { before, after: (await going()).join(', '), said: await status() };
    };
    console.log('Leaving an item');
    for (const name of ['song', 'progression', 'recall', 'pattern', 'chords', 'tuner']) {
        const { before, after, said } = await leave(name);
        check(`stops ${name} and says so`, before === name && after === '' && STOPPED[name].test(said),
            `before ${before}; after ${after}; said "${said}"`);
    }
    const metronome = await leave('metronome');
    check('leaves the metronome going, saying nothing', metronome.after === 'metronome' && metronome.said === '',
        JSON.stringify(metronome));
    await press('metronome');
    await settle();

    console.log('With pausing on switching turned off');
    await runMenuCommand(page, MENU.settings);
    await page.waitForSelector('#settings-dialog[open]');
    await page.evaluate(() => document.getElementById('settings-auto-collapse-checkbox').click());
    await page.click('#settings-ok-button');
    await page.waitForTimeout(300);
    const kept = await leave('progression');
    check('a progression goes on', kept.after === 'progression', JSON.stringify(kept));
    await press('progression');
    await settle();
    const tuner = await leave('tuner');
    check('the tuner still stops, and says so', tuner.after === '' && STOPPED.tuner.test(tuner.said), JSON.stringify(tuner));

    check('no errors on the page', errors.length === 0, errors.join(' | '));
} catch (error) {
    failures++;
    console.log(`  FAIL  stopped early: ${error.message}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED.`);
process.exitCode = failures === 0 ? 0 : 1;
