// Verifies Chord Recall in the real app: the Exercises menu, the dialog with its defaults and what it
// remembers, the item it opens, every sound an exercise schedules and when, the keys and buttons that
// move by chord, Where Am I, pausing, the media controls' title, stopping on leaving the item, an
// exercise from the player's own list of chords, and the numbers that tell items of one name apart.
// docs/exercises-and-chord-recall.md. What is dealt is checked by check-chord-recall.mjs.
//
// Runs on a scratch profile. Every buffer the page starts is recorded: a spoken phrase is one started
// with a duration, and which phrase it is is told by its recording's length; a metronome click is the
// 0.06 second buffer; the rest are guitar notes. Nothing is judged by how it looks.
//
//   npm run build:renderer
//   node scripts/exercises/verify-chord-recall.mjs

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, currentItemName, MENU, VISIBLE_PANEL } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const { page, profile, close } = await launchApp();
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

const PHRASES = ['G', 'C', 'D', 'A minor', 'E minor', 'next chord'];
const DISPLAY = { G: 'G', C: 'C', D: 'D', 'A minor': 'Am', 'E minor': 'Em' };

const openDialog = async () => {
    await runMenuCommand(page, MENU.chordRecall);
    await page.waitForSelector('#chord-recall-dialog[open]');
};
/** Every control of the dialog that is there to be used, by its label, with its value. */
const dialogControls = () => page.evaluate(() => {
    const dialog = document.getElementById('chord-recall-dialog');
    return Object.fromEntries([...dialog.querySelectorAll('input, select')].filter(c => !c.closest('[hidden]')).map(c =>
        [c.labels[0]?.textContent ?? `(no label) ${c.id}`, c.type === 'checkbox' ? c.checked
            : c.tagName === 'SELECT' ? c.selectedOptions[0]?.textContent : c.value]));
});
const lengthLine = () => page.locator('#chord-recall-length').textContent();
const setField = async (id, value) => {
    await page.evaluate(({ id, value }) => {
        const control = document.getElementById(id);
        if (control.type === 'checkbox') control.checked = value;
        else control.value = value;
        control.dispatchEvent(new Event('change', { bubbles: true }));
    }, { id: `chord-recall-${id}`, value });
};
/** The item's Metadata, one string for each line. */
const metadata = () => page.evaluate(selector =>
    [...document.querySelectorAll(`${selector} h3 + ul:not(.chords-used) > li`)].map(li => li.textContent), VISIBLE_PANEL);
const press = name => page.evaluate(([selector, name]) => {
    const button = [...document.querySelector(selector).querySelectorAll('button')].find(b => b.textContent === name);
    if (!button) throw new Error(`No button ${name}.`);
    button.click();
}, [VISIBLE_PANEL, name]);
const playing = () => page.evaluate(selector =>
    document.querySelector(`${selector} button[aria-pressed]`).getAttribute('aria-pressed') === 'true', VISIBLE_PANEL);
/** What the item's own live region says after an action, once it has been filled. */
const said = async action => {
    await page.evaluate(selector => { document.querySelector(`${selector} [aria-atomic="true"]`).textContent = ''; }, VISIBLE_PANEL);
    await action();
    await wait(60);
    return page.evaluate(selector => document.querySelector(`${selector} [aria-atomic="true"]`).textContent, VISIBLE_PANEL);
};
const where = () => said(() => press('Where Am I'));
const key = name => page.keyboard.press(name);

try {
    console.log('The menu');
    const menu = await page.evaluate(() => {
        const item = document.getElementById('menu-exercises-item');
        const list = document.getElementById(item.getAttribute('aria-controls'));
        return {
            text: item.textContent, popup: item.getAttribute('aria-haspopup'),
            before: item.closest('li').previousElementSibling.querySelector('[role="menuitem"]').textContent,
            role: list.getAttribute('role'), label: list.getAttribute('aria-label'), items: [...list.querySelectorAll('[role="menuitem"]')].map(i => i.textContent)
        };
    });
    check('Exercises comes after Chords and has a submenu with Chord Recall…', menu.text === 'Exercises' && menu.popup === 'menu' &&
        menu.before === 'Chords' && menu.role === 'menu' && menu.label === 'Exercises' && menu.items.join() === 'Chord Recall…', JSON.stringify(menu));
    // With the keyboard, from the menu button to the open dialog.
    await page.focus('#app-menu-button');
    await key('Enter');
    for (let i = 0; i < 12 && await page.evaluate(() => document.activeElement.id) !== 'menu-exercises-item'; i++) await key('ArrowDown');
    await key('ArrowRight');
    check('rightArrow opens the submenu on Chord Recall', await page.evaluate(() => document.activeElement.id) === 'menu-chord-recall');
    await key('Enter');
    await page.waitForSelector('#chord-recall-dialog[open]');
    check('Enter opens the dialog, with focus on it', await page.evaluate(() => document.activeElement.id) === 'chord-recall-dialog');

    console.log('The dialog, the first time');
    let controls = await dialogControls();
    const expected = {
        'Choose chords by': 'Level and key', 'Experience level': 'Beginner - open chords only', Key: 'G major', 'Chords from outside the key': 'Stay in the key',
        'Say the chord\'s name before your turn': true, 'Set the length in': 'Minutes', 'Minutes, 1 to 30': '5',
        'Time signature': '4/4', 'Tempo in beats per minute, 15 to 300': '60', 'Measures for you to play each chord, 1 to 4': '1',
        Metronome: true
    };
    check('the settings, in order, with the defaults agreed', JSON.stringify(controls) === JSON.stringify(expected), JSON.stringify(controls));
    check('the timing settings are collapsed', !await page.evaluate(() => document.getElementById('chord-recall-timing').open));
    check('it says how long that is', await lengthLine() === '22 chords, about 5 minutes, chosen from 5 in the key.', await lengthLine());
    check('and Create Exercise is described by it',
        await page.getAttribute('#chord-recall-create-button', 'aria-describedby') === 'chord-recall-length');
    await setField('borrowing-select', 'occasional');
    check('chords from outside the key are counted', await lengthLine() === '22 chords, about 5 minutes, chosen from 5 in the key and 2 outside it.',
        await lengthLine());
    await setField('minutes-input', '10');
    check('and a longer exercise has more of them', await lengthLine() === '43 chords, about 10 minutes, chosen from 5 in the key and 4 outside it.',
        await lengthLine());
    await setField('minutes-input', '5');
    await setField('key-select', 'C|major');
    check('the key chosen is the one counted', await lengthLine() === '22 chords, about 5 minutes, chosen from 5 in the key and 2 outside it.' &&
        (await dialogControls()).Key === 'C major', await lengthLine());
    await setField('key-select', 'G|major');
    await setField('measures-input', '9');
    check('a number out of range is put within it', await page.inputValue('#chord-recall-measures-input') === '4');
    await setField('level-select', 'intermediate');
    check('another level keeps the key', (await dialogControls()).Key === 'G major');
    await setField('key-select', 'C#|major');
    await setField('level-select', 'beginner');
    check('a key the level does not have goes back to G major', (await dialogControls()).Key === 'G major', (await dialogControls()).Key);
    await key('Escape');
    await wait(200);
    check('Escape closes it and focus goes back to the menu button',
        await page.evaluate(() => document.activeElement.id) === 'app-menu-button', await page.evaluate(() => document.activeElement.id));

    console.log('Creating an exercise');
    await openDialog();
    check('a cancelled dialog is not remembered', JSON.stringify(await dialogControls()) === JSON.stringify(expected));
    await setField('length-select', 'chords');
    controls = await dialogControls();
    check('Number of chords takes the place of Minutes', controls['Number of chords, 1 to 200'] === '20' && !('Minutes, 1 to 30' in controls), JSON.stringify(controls));
    await setField('chords-input', '10');
    await setField('tempo-input', '240');
    await page.click('#chord-recall-create-button');
    await page.waitForSelector(`${VISIBLE_PANEL} button[aria-pressed]`);
    await wait(200);
    const item = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        return {
            headings: [...panel.querySelectorAll('h1, h2, h3, h4')].map(h => `${h.tagName} ${h.textContent}`),
            focused: document.activeElement === panel,
            // Everything the controls are made of, in reading order.
            controls: [...panel.querySelectorAll('input, select, button')].map(c => c.labels?.[0]?.textContent ?? c.textContent),
            chords: [...panel.querySelectorAll('.chords-used summary')].map(s => s.textContent),
            unlabelled: [...panel.querySelectorAll('input, select')].filter(i => !i.labels.length).length,
            rowsOfButtons: [...panel.querySelectorAll('p')].filter(p => p.querySelectorAll('button').length > 0).length,
            openRows: panel.querySelectorAll('details[open]').length,
            status: document.getElementById('status').textContent
        };
    }, VISIBLE_PANEL);
    check('it opens as an item with focus at its top', item.focused && await currentItemName(page) === 'Chord Recall - G major');
    check('its headings, in the order a progression has them', item.headings.join(' | ') ===
        'H2 Chord Recall - G major | H3 Metadata | H3 Chords Used (5) | H3 Playback Settings | H3 Playback Controls', item.headings.join(' | '));
    let rows = await metadata();
    check('its metadata', JSON.stringify(rows) === JSON.stringify([
        'Key - G major', 'Level - Beginner - open chords only', 'Chords from outside the key - Stay in the key',
        'Time signature - 4/4', 'Tempo - 240 beats per minute',
        'Each chord - strummed for one measure, one measure for you to play it, then strummed again and named',
        'Length - 10 chords, about 35 seconds'
    ]), rows.join(' | '));
    check('its settings, then its controls in the order a progression has them', item.controls.join(' | ') ===
        'Tempo in beats per minute, 15 to 300 | Time signature | Measures for you to play each chord, 1 to 4 | ' +
        'Say the chord\'s name before your turn | Metronome | Play | Where Am I | ' +
        'Slower | Faster | Default Tempo | Restart Exercise | Previous Chord | Next Chord | Start of Chord', item.controls.join(' | '));
    check('the chords it will use, collapsed, in alphabetical order rather than the order played',
        item.chords.join(' ') === 'Am C D Em G' && item.openRows === 0, item.chords.join(' '));
    check('every field has a label, and buttons are in rows', item.unlabelled === 0 && item.rowsOfButtons === 0);
    check('the status bar', item.status === 'Created Chord Recall, 10 chords. Press Play to start.', item.status);

    console.log('What it plays');
    const lengths = await page.evaluate(async phrases => {
        const context = new AudioContext();
        const out = {};
        for (const entry of await window.unstrung.getSpokenPhrases('zira', phrases)) {
            const bytes = entry.bytes.buffer.slice(entry.bytes.byteOffset, entry.bytes.byteOffset + entry.bytes.byteLength);
            out[entry.text] = (await context.decodeAudioData(bytes)).duration;
        }
        return out;
    }, PHRASES);
    check('the phrases can be told apart by length', new Set(Object.values(lengths)).size === PHRASES.length, JSON.stringify(lengths));
    await page.evaluate(() => {
        window.__starts = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...rest) {
            window.__starts.push({ when, speech: rest.length > 0, length: this.buffer?.duration ?? 0 });
            return start.call(this, when, offset, ...rest);
        };
    });
    /**
     * What has been scheduled since the last call to `forget`, in beats from the first click, or from
     * the end of a count-in of `countIn` beats, whose own clicks are then at negative beats.
     */
    const heard = async (countIn = 0) => {
        const starts = await page.evaluate(() => window.__starts);
        const isClick = s => !s.speech && Math.abs(s.length - 0.06) < 0.001;
        const clicks = starts.filter(isClick).map(s => s.when).sort((a, b) => a - b);
        const from = clicks[0] + countIn * 0.25;
        const beat = s => (s.when - from) / 0.25;
        return {
            clicks: clicks.map(when => (when - from) / 0.25),
            speech: starts.filter(s => s.speech).sort((a, b) => a.when - b.when).map(s => ({
                beat: beat(s), phrase: Object.keys(lengths).find(p => Math.abs(lengths[p] - s.length) < 1e-6) ?? '?'
            })),
            // To the nearest beat: a strum is spread over a moment, and starts early by its attack.
            strums: [...new Set(starts.filter(s => !s.speech && !isClick(s) && s.length > 0).map(s => Math.round(beat(s))))].sort((a, b) => a - b)
        };
    };
    const forget = () => page.evaluate(() => { window.__starts = []; });

    await forget();
    await press('Play');
    await page.waitForFunction(() => window.__starts.length > 0);
    check('Where Am I during the count-in', await where() === 'Chord 1 of 10, listen.', await where());
    // Past the count-in, which lasts a second. Twelve seconds are scheduled ahead: three chords of 12
    // beats, each with two beats after it.
    await wait(1200);
    let sounds = await heard(4);
    check('one measure of clicks before the first chord, with nothing else in it',
        sounds.clicks.slice(0, 5).map(b => b.toFixed(2)).join() === '-4.00,-3.00,-2.00,-1.00,0.00' &&
        sounds.strums[0] === 0 && sounds.speech[0].beat > 0, `${sounds.clicks.slice(0, 5).join()} ${sounds.strums[0]} ${sounds.speech[0]?.beat}`);
    const first = sounds.strums.filter(b => b < 42);
    check('each chord: four strums, four beats of silence, four strums, then two beats of silence',
        first.join() === [0, 14, 28].flatMap(t => [0, 1, 2, 3, 8, 9, 10, 11].map(b => t + b)).join(), first.join());
    check('a click on every beat, the silent ones included', sounds.clicks.slice(4, 44).every((b, i) => Math.abs(b - i) < 0.01),
        sounds.clicks.slice(0, 24).join());
    const speech = sounds.speech.filter(s => s.beat < 42);
    check('the name on the last beat of the intro and the first of the answer, then "next chord"',
        speech.map(s => s.beat.toFixed(2)).join() === [0, 14, 28].flatMap(t => [3, 8, 12].map(b => (t + b).toFixed(2))).join(),
        speech.map(s => `${s.phrase}@${s.beat.toFixed(2)}`).join(', '));
    check('the same name twice, then "next chord", another chord each time',
        [0, 3, 6].every(i => speech[i]?.phrase === speech[i + 1]?.phrase && speech[i + 2]?.phrase === 'next chord') &&
        speech[0].phrase !== speech[3].phrase && speech[3].phrase !== speech[6].phrase, speech.map(s => s.phrase).join(', '));
    const order = speech.filter((_, i) => i % 3 === 0).map(s => DISPLAY[s.phrase]);
    check('Windows would show its name', await page.evaluate(() => navigator.mediaSession.metadata?.title) === 'Chord Recall - G major');

    console.log('Pausing, Where Am I and moving by chord');
    check('Pause says the chord', await said(() => press('Pause')) === 'Paused at chord 1.' && !await playing());
    await press('Next Chord');
    check('Where Am I at the start of a chord', await where() === 'Chord 2 of 10, listen.', await where());
    await page.evaluate(selector => document.querySelector(selector).focus(), VISIBLE_PANEL);
    await key('ArrowRight');
    check('rightArrow goes on a chord', await where() === 'Chord 3 of 10, listen.', await where());
    await key('ArrowLeft');
    await key('ArrowLeft');
    check('leftArrow goes back one', await where() === 'Chord 1 of 10, listen.', await where());
    await key('ArrowRight');
    await key('ArrowUp');
    check('upArrow goes back to the first', await where() === 'Chord 1 of 10, listen.', await where());

    // Into the silence of chord 1, which starts a second after the count-in's second and lasts a second.
    await forget();
    await key(' ');
    check('spaceBar plays', await playing());
    sounds = await heard(4);
    check('back at the start, it counts in again', sounds.strums[0] === 0 && Math.abs(sounds.clicks[4]) < 0.01,
        `${sounds.clicks.slice(0, 5).join()} ${sounds.strums[0]}`);
    await wait(2450);
    const turn = await said(() => key('b'));
    check('b in your turn names the chord once its name has been said', turn === `Chord 1 of 10, ${order[0]}, your turn.`, turn);
    await key(' ');
    await wait(150);
    await forget();
    await key(' ');
    await page.waitForFunction(() => window.__starts.length > 0);
    sounds = await heard();
    check('playing after a pause in your turn starts that chord again, from its strums, with no count-in',
        sounds.strums.slice(0, 4).join() === '0,1,2,3' && sounds.speech[0].beat.toFixed(2) === '3.00' && DISPLAY[sounds.speech[0].phrase] === order[0],
        `${sounds.strums.slice(0, 6).join()} ${JSON.stringify(sounds.speech[0])}`);
    await wait(2500);
    await forget();
    await key('ArrowDown');
    sounds = await heard();
    check('downArrow after the answer goes back to the start of that chord',
        sounds.strums.slice(0, 5).join() === '0,1,2,3,8' && DISPLAY[sounds.speech[0]?.phrase] === order[0], JSON.stringify(sounds.speech[0]));
    check('l does nothing here', await said(() => key('l')) === '');
    check('m turns the metronome off', await key('m').then(() => page.evaluate(selector => [...document.querySelectorAll(`${selector} input`)]
        .find(i => i.labels[0].textContent === 'Metronome').checked, VISIBLE_PANEL)) === false);
    check('s slows it down', await said(() => key('s')) === '235 BPM');
    rows = await metadata();
    check('and the metadata follows', rows[4] === 'Tempo - 235 beats per minute', rows.join(' | '));
    check('d goes back to the exercise\'s tempo', await said(() => key('d')) === 'Default tempo, 240 BPM');
    await key('m');
    await key('?');
    await page.waitForSelector('#playback-keys-dialog[open]');
    const keys = await page.locator('#playback-keys-list').innerText();
    check('? lists the exercise\'s keys', /forward one chord/.test(keys) && !/loop|measure/.test(keys), keys);
    await key('Escape');

    console.log('Timing in Playback Settings');
    const statePath = path.join(profile, 'userData', 'app-state.json');
    /** Sets a field of the item's Playback Settings, by the start of its label, as a person's change does. */
    const setTiming = (label, value) => page.evaluate(([selector, label, value]) => {
        const control = [...document.querySelectorAll(`${selector} input, ${selector} select`)].find(c => c.labels[0].textContent.startsWith(label));
        control.value = value;
        control.dispatchEvent(new Event('change', { bubbles: true }));
        return control.value;
    }, [VISIBLE_PANEL, label, value]);
    const options = await page.evaluate(selector => [document.getElementById('chord-recall-signature-select'),
        document.querySelector(`${selector} select`)].map(s => [...s.options].map(o => o.textContent).join(' ')), VISIBLE_PANEL);
    check('the time signatures are the dialog\'s', options[0] === options[1] && options[1] === '2/4 3/4 4/4 5/4 6/8', options.join(' | '));
    await key('ArrowRight');
    check('playing chord 2', await playing() && await where() === 'Chord 2 of 10, listen.');
    await wait(600);
    await forget();
    // Both in one moment, as when a key is held down: the second comes before the first has sounded.
    await page.evaluate(selector => {
        const press = key => document.querySelector(selector)
            .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        press('ArrowRight');
        window.__starts = [];
        press('ArrowLeft');
    }, VISIBLE_PANEL);
    await wait(50);
    sounds = await heard();
    check('two moves in quick succession do not count in', await where() === 'Chord 2 of 10, listen.' &&
        sounds.strums.slice(0, 5).join() === '0,1,2,3,8', sounds.strums.slice(0, 5).join());
    await wait(300);
    await forget();
    await setTiming('Time signature', '3/4');
    await wait(50);
    sounds = await heard();
    check('3/4 while playing: goes on from the start of chord 2, three beats to everything', await playing() &&
        await where() === 'Chord 2 of 10, listen.' && sounds.strums.slice(0, 7).join() === '0,1,2,6,7,8,11' &&
        sounds.speech.slice(0, 3).map(s => s.beat.toFixed(2)).join() === '2.00,6.00,9.00',
        `${sounds.strums.slice(0, 8).join()} ${sounds.speech.slice(0, 3).map(s => s.beat.toFixed(2)).join()}`);
    rows = await metadata();
    check('the metadata follows', rows[3] === 'Time signature - 3/4' && rows[6] === 'Length - 10 chords, about 27 seconds', rows.join(' | '));
    await forget();
    check('two measures for you', await setTiming('Measures for you', '2') === '2');
    await wait(50);
    sounds = await heard();
    check('are played as well', sounds.strums.slice(0, 7).join() === '0,1,2,9,10,11,14', sounds.strums.slice(0, 8).join());
    rows = await metadata();
    check('and said in the metadata', rows[5].includes('2 measures for you to play it') && rows[6] === 'Length - 10 chords, about 35 seconds', rows.join(' | '));
    check('an empty field goes back, and too many is held to four', await setTiming('Measures for you', '') === '2' &&
        await setTiming('Measures for you', '9') === '4');
    await setTiming('Time signature', '6/8');
    await wait(50);
    check('6/8 plays', await playing());
    const kept = JSON.parse(await readFile(statePath, 'utf8')).exercises.chordRecall;
    check('the dialog\'s own choices are not changed', kept.timeSignature === '4/4' && kept.recallMeasures === 1, JSON.stringify(kept));
    await key(' ');
    await setTiming('Time signature', '4/4');
    await setTiming('Measures for you', '1');
    check('changing them while paused does not start it', !await playing() && await where() === 'Chord 2 of 10, listen.', await where());
    await key(' ');

    console.log('Changes during the count-in');
    await key('ArrowUp');
    await wait(300);
    await forget();
    await setTiming('Time signature', '3/4');
    await wait(50);
    sounds = await heard(3);
    check('the time signature: counts in again, three beats now', await playing() &&
        sounds.clicks.slice(0, 4).map(b => b.toFixed(2)).join() === '-3.00,-2.00,-1.00,0.00' &&
        sounds.strums.slice(0, 4).join() === '0,1,2,6', `${sounds.clicks.slice(0, 4).join()} ${sounds.strums.slice(0, 4).join()}`);
    await setTiming('Time signature', '4/4');
    await wait(300);
    await forget();
    await key('m');
    await wait(50);
    sounds = await heard(4);
    check('the metronome turned off: the count-in is clicked all the same, and nothing after it',
        sounds.clicks.map(b => b.toFixed(2)).join() === '-4.00,-3.00,-2.00,-1.00' && sounds.strums[0] === 0,
        `${sounds.clicks.join()} ${sounds.strums[0]}`);
    await key('m');
    await wait(300);
    await key(' ');
    await forget();
    await key(' ');
    await wait(50);
    sounds = await heard(4);
    check('pausing in it: the next Play counts in', sounds.strums[0] === 0 && Math.abs(sounds.clicks[4]) < 0.01,
        `${sounds.clicks.slice(0, 5).join()} ${sounds.strums[0]}`);

    console.log('Keeping the name back');
    await page.evaluate(selector => [...document.querySelectorAll(`${selector} input`)]
        .find(i => i.labels[0].textContent === 'Say the chord\'s name before your turn').click(), VISIBLE_PANEL);
    await key('ArrowUp');
    await wait(50);
    await forget();
    // Still in the count-in, so it starts again.
    await key('ArrowDown');
    sounds = await heard(4);
    check('only the answer names it', sounds.speech.slice(0, 2).map(s => s.beat.toFixed(2)).join() === '8.00,12.00',
        sounds.speech.slice(0, 3).map(s => `${s.phrase}@${s.beat.toFixed(2)}`).join(', '));
    await wait(2450);
    const hidden = await said(() => key('b'));
    check('and Where Am I does not give it away', hidden === 'Chord 1 of 10, your turn.', hidden);

    console.log('The end');
    for (let i = 0; i < 12; i++) await key('ArrowRight');
    check('the last chord', (await where()).startsWith('Chord 10 of 10,'), await where());
    await page.waitForFunction(selector => document.querySelector(`${selector} [aria-atomic="true"]`).textContent === 'End of Chord Recall.',
        VISIBLE_PANEL, { timeout: 12000 });
    check('it stops after the last answer and says so', !await playing());
    await forget();
    await press('Play');
    await page.waitForFunction(() => window.__starts.length > 0);
    await wait(50);
    sounds = await heard(4);
    check('playing it again counts in', sounds.strums[0] === 0 && Math.abs(sounds.clicks[4]) < 0.01,
        `${sounds.clicks.slice(0, 5).join()} ${sounds.strums[0]}`);
    await press('Pause');

    console.log('Leaving, and the next exercise');
    await press('Play');
    await page.waitForFunction(selector => document.querySelector(`${selector} button[aria-pressed="true"]`), VISIBLE_PANEL);
    await openDialog();
    controls = await dialogControls();
    check('the dialog opens as it was last left', controls['Number of chords, 1 to 200'] === '10' && controls['Tempo in beats per minute, 15 to 300'] === '240',
        JSON.stringify(controls));
    await setField('borrowing-select', 'frequent');
    await setField('key-select', 'C|major');
    await setField('measures-input', '2');
    await page.focus('#chord-recall-create-button');
    await key('Enter');
    await page.waitForFunction(() => document.querySelectorAll('#open-items-list h1 > button').length === 2);
    await wait(300);
    const status = await page.locator('#status').textContent();
    check('a second exercise stops the first', status === 'Chord Recall stopped at chord 1. Created Chord Recall, 10 chords. Press Play to start.', status);
    rows = await metadata();
    const outsideRows = await page.evaluate(selector => [...document.querySelectorAll(`${selector} .chords-used li`)]
        .filter(li => li.textContent.startsWith('From outside the key')).map(li => li.textContent), VISIBLE_PANEL);
    check('it is in the key chosen, heading and metadata alike', rows[0] === 'Key - C major' &&
        await page.evaluate(selector => document.querySelector(`${selector} h2`).textContent, VISIBLE_PANEL) === 'Chord Recall - C major', rows[0]);
    check('its metadata counts the chords from outside the key and gives the longer turn',
        rows[2] === `Chords from outside the key - Frequent chords from outside the key, ${outsideRows.length} used` &&
        rows[5].includes('2 measures for you to play it'), rows.join(' | '));
    check('and Chords Used says why each is there', outsideRows.length > 0 && outsideRows.every(row => !row.includes('undefined')), outsideRows.join(' | '));
    const state = JSON.parse(await readFile(statePath, 'utf8'));
    check('the choices are kept on disk', state.exercises?.chordRecall?.chords === 10 && state.exercises.chordRecall.lengthBy === 'chords',
        JSON.stringify(state.exercises));

    console.log('My own list');
    const LIST = 'chord-recall-list-input';
    const active = () => page.evaluate(() => document.activeElement.id);
    /** The field as assistive technology has it: its value, state, and description, and the name highlighted. */
    const field = () => page.evaluate(id => {
        const input = document.getElementById(id);
        const text = name => document.getElementById(input.getAttribute(name) ?? '')?.textContent ?? '';
        const options = [...document.querySelectorAll('#chord-recall-suggestions [role="option"]')];
        return {
            value: input.value, expanded: input.getAttribute('aria-expanded'), invalid: input.getAttribute('aria-invalid'),
            description: text('aria-describedby'), highlighted: text('aria-activedescendant'),
            selected: options.filter(o => o.getAttribute('aria-selected') === 'true').map(o => o.textContent).join(),
            shown: document.getElementById('chord-recall-suggestions').checkVisibility(), options: options.length
        };
    }, LIST);
    const announced = async () => { await wait(60); return page.locator('#chord-recall-status').textContent(); };

    await openDialog();
    await page.focus('#chord-recall-source-select');
    await key('ArrowDown');
    controls = await dialogControls();
    check('My own list has one field in place of the level, key and outside chords', Object.keys(controls).slice(0, 3).join(' | ') ===
        'Choose chords by | Chords to practice | Say the chord\'s name before your turn' && controls['Choose chords by'] === 'My own list' &&
        !('Key' in controls), Object.keys(controls).join(' | '));
    check('the length line says there are no chords yet', await lengthLine() === 'There are no chords in your list yet.', await lengthLine());
    await page.focus('#chord-recall-create-button');
    await key('Enter');
    let list = await field();
    check('Create Exercise then goes to the field, which says why', await active() === LIST && list.invalid === 'true' &&
        list.description === 'There are no chords in your list yet.' && await page.locator('#chord-recall-dialog[open]').count() === 1,
        `${await active()} ${JSON.stringify(list)}`);

    await page.keyboard.type('d');
    list = await field();
    check('typing offers names without highlighting one', list.expanded === 'true' && list.shown && list.options === 40 && list.highlighted === '',
        JSON.stringify(list));
    await page.keyboard.type(' dm');
    await key('ArrowDown');
    list = await field();
    check('downArrow highlights the first', list.highlighted === 'Dm' && list.selected === 'Dm', JSON.stringify(list));
    await key('ArrowDown');
    await key('ArrowUp');
    check('upArrow goes back', (await field()).highlighted === 'Dm');
    await key('Enter');
    list = await field();
    check('enter takes it, ready for the next', list.value === 'd Dm ' && list.expanded === 'false' && !list.shown && await active() === LIST, JSON.stringify(list));
    check('and the list is no longer marked wrong', list.invalid === null && list.description === '', JSON.stringify(list));
    await key('ArrowDown');
    check('downArrow with nothing typed offers nothing', (await field()).expanded === 'false');

    await page.keyboard.type('D7, Dzz');
    await key('Enter');
    check('enter on a name the library does not have says so and keeps it',
        await announced() === 'There is no chord named Dzz in the chord library.' && (await field()).value === 'd Dm D7, Dzz', await announced());
    await key('Backspace');
    await key('Backspace');
    check('the message is cleared as it is corrected', await page.locator('#chord-recall-status').textContent() === '');
    await page.keyboard.type('m7 g#m');
    check('Escape closes the names and not the dialog', (await field()).expanded === 'true' &&
        await key('Escape').then(field).then(f => f.expanded === 'false') && await page.locator('#chord-recall-dialog[open]').count() === 1);
    await key('Enter');
    check('enter with no name highlighted says the chords, as the library names them',
        await announced() === '5 chords: D, Dm, D7, Dm7, Abm.' && (await field()).invalid === null, await announced());
    for (let i = 0; i < 3; i++) await key('Backspace');
    await page.keyboard.type('H');
    await key('Tab');
    check('leaving the field with a name it does not know says so', await active() !== LIST &&
        await announced() === 'There is no chord named H in the chord library.' && await lengthLine() === await announced(), await announced());
    await page.focus(`#${LIST}`);
    await page.fill(`#${LIST}`, 'D Dm D7 Dm7 D6');
    await setField('measures-input', '1');
    await key('Tab');
    check('the length line counts the list', await lengthLine() === '10 chords, about 35 seconds, chosen from the 5 in your list.', await lengthLine());
    await page.focus('#chord-recall-create-button');
    await key('Enter');
    await page.waitForFunction(() => document.querySelectorAll('#open-items-list h1 > button').length === 3);
    await wait(300);
    check('it opens named My own list', await currentItemName(page) === 'Chord Recall - My own list', await currentItemName(page));
    rows = await metadata();
    check('its metadata has the list in place of key, level and outside chords', rows[0] === 'Chords chosen by - My own list' &&
        rows[1] === 'Time signature - 4/4' && rows.length === 5, rows.join(' | '));
    const used = await page.evaluate(selector => [...document.querySelectorAll(`${selector} .chords-used summary`)].map(s => s.textContent), VISIBLE_PANEL);
    check('Chords Used has the five', used.join(' ') === 'D D6 D7 Dm Dm7', used.join(' '));
    const nameBox = await page.evaluate(selector => [...document.querySelectorAll(`${selector} input`)]
        .find(i => i.labels[0].textContent.startsWith('Say the chord')).checked, VISIBLE_PANEL);
    check('the names can be said', nameBox);
    await forget();
    await press('Play');
    await page.waitForFunction(() => window.__starts.length > 0);
    await wait(1200);
    sounds = await heard(4);
    check('and it plays: four strums, a silence, four strums', sounds.strums.slice(0, 9).join() === '0,1,2,3,8,9,10,11,14', sounds.strums.slice(0, 9).join());
    await press('Pause');
    const own = JSON.parse(await readFile(statePath, 'utf8')).exercises.chordRecall;
    check('the list is kept on disk', own.chooseBy === 'list' && own.chordList === 'D Dm D7 Dm7 D6', JSON.stringify(own));
    await openDialog();
    controls = await dialogControls();
    check('and is there the next time', controls['Choose chords by'] === 'My own list' && controls['Chords to practice'] === 'D Dm D7 Dm7 D6',
        JSON.stringify(controls));
    await page.focus('#chord-recall-source-select');
    await key('ArrowUp');
    check('Level and key brings its fields back, as they were left', (await dialogControls()).Key === 'C major' &&
        !('Chords to practice' in await dialogControls()), JSON.stringify(await dialogControls()));
    await key('Escape');

    console.log('Items that would have the same name');
    const names = () => page.evaluate(() => [...document.querySelectorAll('#open-items-list h1 > button')].map(b => b.textContent));
    const closeItem = name => page.evaluate(name =>
        document.querySelector(`#open-items-list button[aria-label="Close ${name}"]`).click(), name);
    /** Creates an exercise with the dialog's choices as they are, and returns its name. */
    const another = async () => {
        const open = (await names()).length;
        await openDialog();
        await page.focus('#chord-recall-create-button');
        await key('Enter');
        await page.waitForFunction(count => document.querySelectorAll('#open-items-list h1 > button').length === count, open + 1);
        return currentItemName(page);
    };
    const OWN = 'Chord Recall - My own list';
    check('a second with the same name is numbered 1', await another() === `${OWN} - 1`, (await names()).join(' | '));
    const placed = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        return {
            heading: panel.querySelector('h2').textContent, title: document.title,
            region: document.getElementById(panel.getAttribute('aria-labelledby')).textContent
        };
    }, VISIBLE_PANEL);
    check('its own heading, its region and the window title say so too', placed.heading === `${OWN} - 1` &&
        placed.region === `${OWN} - 1` && placed.title.endsWith(` - ${OWN} - 1`), JSON.stringify(placed));
    check('a third is numbered 2', await another() === `${OWN} - 2`, (await names()).join(' | '));
    check('and the first keeps its name', (await names()).join(' | ') ===
        `${OWN} - 2 | ${OWN} - 1 | ${OWN} | Chord Recall - C major | Chord Recall - G major`, (await names()).join(' | '));
    await closeItem(`${OWN} - 1`);
    check('closing one leaves the others as they are', (await names()).slice(0, 2).join(' | ') === `${OWN} - 2 | ${OWN}`, (await names()).join(' | '));
    check('and its number is used again', await another() === `${OWN} - 1`, (await names()).join(' | '));

    check('no errors on the page', errors.length === 0, errors.join(' ; '));
} catch (error) {
    failures++;
    console.log(`  FAIL  stopped early: ${error.stack}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
