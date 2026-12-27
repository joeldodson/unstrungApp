// Checks the Guitar setting in the running app: the green Gretsch or the steel-string, for everything that
// plays a guitar. Part 5 of docs/steel-string-guitar.md. Which recording the steel-string plays for each
// note is checked by scripts/audio/check-recording-choice.mjs.
//
// Drives the Electron app on a scratch profile, and names every sound it starts by its recording. A song,
// a progression, the Chord Library and a pattern preview are each played, the song and the preview with
// the guitar changed while they sound. Also the steel-string's choices in the Guitar Samples dialog.
//
//   npm run build:renderer && npm run build:web-audio
//   node scripts/settings/verify-guitar-choice.mjs

import { launchApp, runMenuCommand, openSongFile, MENU, VISIBLE_PANEL } from '../lib/app-ui.mjs';
import { nameRecordings } from '../lib/recording-names.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// Every eighth note at 120 beats a minute: E4 on string 1, then the same pitch on string 2; and a chuck.
const SONG = [
    '\\title "Two Guitars"', '\\tempo 120', '\\track "Guitar" \\instrument 25',
    ...Array.from({ length: 12 }, () => '0.1.8 5.2.8 0.1.8 5.2.8 0.1.8 5.2.8 0.1.8 x.1.8 |'),
    '\\track "Bass" \\instrument 33 \\tuning G2 D2 A1 E1',
    ...Array.from({ length: 12 }, () => '0.4.8 2.2.8 0.4.8 2.2.8 0.4.8 2.2.8 0.4.8 2.2.8 |')
].join('\n');

/** Names every note the page starts from now on, in window.__played. */
const listen = async page => {
    const named = await nameRecordings(page);
    await page.evaluate(() => {
        window.__played = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            const recording = window.__recordingOf(this.buffer);
            if (recording) window.__played.push(recording.name);
            return start.apply(this, args);
        };
    });
    return named;
};

const { app, page, close } = await launchApp();
try {
    await pause(800);
    const named = await listen(page);
    check('every recording can be told from the rest', named.known === named.files, `${named.known} of ${named.files}`);

    const mark = () => page.evaluate(() => window.__played.length);
    /** The names of the first `count` notes started after `from`. */
    const playedAfter = async (from, count) => {
        await page.waitForFunction(n => window.__played.length >= n, from + count, { timeout: 60000 });
        return page.evaluate(([a, b]) => window.__played.slice(a, b), [from, from + count]);
    };
    const all = (names, start) => names.length > 0 && names.every(name => name.startsWith(start));
    const show = names => [...new Set(names)].join(', ');
    const stored = () => page.evaluate(async () => (await window.unstrung.getSettings()).guitar);

    /** Chooses a guitar in the Settings dialog. The mark given is from just before it was chosen. */
    async function chooseGuitar(id) {
        await runMenuCommand(page, MENU.settings);
        await page.waitForSelector('#settings-dialog[open]');
        const shown = await page.inputValue('#settings-guitar-select');
        const from = await mark();
        await page.selectOption('#settings-guitar-select', id);
        await pause(300);
        await page.click('#settings-ok-button');
        return { shown, from };
    }

    console.log('The setting');
    await runMenuCommand(page, MENU.settings);
    await page.waitForSelector('#settings-dialog[open]');
    const field = await page.evaluate(() => {
        const select = document.getElementById('settings-guitar-select');
        return {
            label: select.labels[0]?.textContent, value: select.value,
            options: [...select.options].map(option => option.textContent).join(', '),
            hint: document.getElementById(select.getAttribute('aria-describedby'))?.textContent,
            heading: [...select.closest('[role="tabpanel"]').querySelectorAll('h2')]
                .filter(h => h.compareDocumentPosition(select) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.textContent
        };
    });
    check('is Guitar, under Instruments', field.label === 'Guitar' && field.heading === 'Instruments', JSON.stringify(field));
    check('offers the two guitars and says what they play', field.options === 'Green Gretsch, Steel-string acoustic' &&
        field.hint === 'For songs, progressions and chords.', JSON.stringify(field));
    check('is the Gretsch on a new profile', field.value === 'green-gretsch' && await stored() === 'green-gretsch', field.value);
    await page.click('#settings-ok-button');

    console.log('A song');
    await openSongFile(app, 'Two Guitars.atex', Buffer.from(SONG, 'utf8'));
    await page.waitForFunction(selector => document.querySelector(selector)?.querySelectorAll('details.track-region').length === 2,
        VISIBLE_PANEL, { timeout: 30000 });
    await page.evaluate(selector => { for (const d of document.querySelector(selector).querySelectorAll('details.track-region')) d.open = true; }, VISIBLE_PANEL);
    const regions = page.locator(`${VISIBLE_PANEL} details.track-region`);
    const songPlay = regions.nth(0).locator('button[aria-pressed]').first();
    const bassPlay = regions.nth(1).locator('button[aria-pressed]').first();
    await songPlay.click();
    // A stretch at a time is started, its muted notes last.
    await page.waitForFunction(() => window.__played.some(name => name.includes('/release/')), null, { timeout: 30000 });
    const gretsch = await page.evaluate(() => [...window.__played]);
    check('plays the Gretsch, one recording for the pitch on either string, and its release', all(gretsch, 'green-gretsch/') &&
        gretsch.filter(name => name.includes('/normal/')).every(name => name === 'green-gretsch/normal/64/f') &&
        gretsch.includes('green-gretsch/release/64/any'), show(gretsch));
    const whereAmI = async () => {
        await regions.nth(0).locator('button', { hasText: 'Where Am I' }).first().click();
        await pause(200);
        return regions.nth(0).evaluate(region => region.querySelector('p[aria-live="polite"]:not([role])')?.textContent);
    };
    const measureOf = text => Number(/^Measure (\d+)/.exec(text)?.[1]);
    // Into measure 2, past the count-in, so a return to the start would show.
    let before = measureOf(await whereAmI());
    for (let tries = 0; tries < 30 && !(before >= 2); tries++) {
        await pause(300);
        before = measureOf(await whereAmI());
    }
    const change = await chooseGuitar('steel-string');
    const steel = await playedAfter(change.from, 14);
    const after = measureOf(await whereAmI());
    check('chosen while it plays, the steel-string plays from there on, each note from its own string',
        ['steel-string/normal/string-1/64/f', 'steel-string/normal/string-2/64/f'].every(name => steel.includes(name)) && all(steel, 'steel-string/'), show(steel));
    check('from the same place, still playing', before >= 2 && after >= before && after <= before + 2 && await songPlay.textContent() === 'Pause',
        `measure ${before}, then ${after}`);
    check('with nothing for the muted note', steel.every(name => /string-[12]\/64\/f$/.test(name)), show(steel));
    check('and it is stored', await stored() === 'steel-string', await stored());
    let from = await mark();
    await bassPlay.click();
    const bass = await playedAfter(from, 6);
    check('the bass track is the bass still', all(bass, 'bass/normal/'), show(bass));
    await bassPlay.click();

    console.log('A progression');
    await runMenuCommand(page, MENU.chordPractice);
    await page.click('#chord-practice-generate-button');
    const playLocator = page.locator(`${VISIBLE_PANEL} button`, { hasText: 'Play' }).first();
    await playLocator.waitFor();
    // A handle, since the button's text changes once it is pressed.
    const progressionPlay = await playLocator.elementHandle();
    from = await mark();
    await progressionPlay.click();
    const strums = await playedAfter(from, 8);
    check('plays the steel-string, across its strings', all(strums, 'steel-string/normal/') &&
        new Set(strums.map(name => name.split('/')[2])).size >= 4, show(strums));
    await progressionPlay.click();

    console.log('The Chord Library');
    await runMenuCommand(page, MENU.chordLibrary);
    await page.waitForSelector('#chords-search-input');
    await pause(2000);
    // As verify-chord-playback-list.mjs does it: leaving the search queues the first result.
    await page.evaluate(() => {
        const input = document.getElementById('chords-search-input');
        input.focus();
        input.value = 'G';
        input.dispatchEvent(new Event('input'));
    });
    await pause(500);
    await page.evaluate(() => {
        document.getElementById('chords-search-input').blur();
        document.getElementById('chords-level-select').focus();
    });
    await pause(700);
    from = await mark();
    await page.evaluate(() => document.getElementById('chords-play-button').click());
    const chord = await playedAfter(from, 6);
    check('Play plays the steel-string', all(chord, 'steel-string/normal/string-'), show(chord));
    await pause(3000);

    console.log('A pattern preview');
    await page.evaluate(() => document.querySelector('#app-menu-list [data-command="strumming-patterns"]').click());
    const previewPlay = page.locator(`${VISIBLE_PANEL} button`, { hasText: /^Play/ }).first();
    await previewPlay.waitFor();
    const previewButton = await previewPlay.elementHandle();
    from = await mark();
    await previewButton.click();
    const preview = await playedAfter(from, 6);
    check('plays the steel-string', all(preview, 'steel-string/normal/string-'), show(preview));
    const back = await chooseGuitar('green-gretsch');
    check('Settings shows the guitar in use', back.shown === 'steel-string', back.shown);
    const previewed = await playedAfter(back.from, 8);
    check('and goes on, on the Gretsch, when that is chosen', all(previewed.slice(2), 'green-gretsch/normal/') &&
        /Pause|Stop/.test(await previewButton.textContent()), `${show(previewed)}; ${await previewButton.textContent()}`);
    await previewButton.click();

    console.log('The Guitar Samples dialog');
    await runMenuCommand(page, MENU.guitarSamples);
    await page.waitForSelector('#guitar-samples-dialog[open]');
    await page.selectOption('#guitar-samples-instrument-select', 'steel-string');
    await page.selectOption('#guitar-samples-string-select', '2');
    await page.selectOption('#guitar-samples-velocity-select', 'mf');
    const shown = await page.evaluate(() => ['instrument', 'string', 'technique', 'velocity', 'roundrobin'].filter(name =>
        !document.getElementById(`guitar-samples-${name}-select`).closest('p').hidden).join(' '));
    check('offers the steel-string\'s string and loudness, and no technique or round robins', shown === 'instrument string velocity', shown);
    await page.fill('#guitar-samples-duration-input', '0.1');
    from = await mark();
    await page.click('#guitar-samples-play-button');
    const dialog = await playedAfter(from, 23);
    check('and plays every recording of that string, from its lowered notes up', dialog.slice(0, 23).join() ===
        Array.from({ length: 23 }, (_, i) => `steel-string/normal/string-2/${57 + i}/mf`).join(), show(dialog));
    await page.click('#guitar-samples-ok-button');
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
