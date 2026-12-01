// Verifies Speak the next measure on a progression with sections: the names follow the measures as
// played in play order, not as the sections are made (found by Joel on 2026-11-30: the names were
// worked out once and kept when the Score was written again in play order); and a measure is said
// as "repeat" only inside a section and on the same pattern, its chords being named at the start of
// a section, each time through included, and where the strumming pattern changes (asked for by Joel
// the same day). See docs/progression-sections.md, Spoken chords in play order and Spoken chords at
// a section start.
//
// The progression: First, G G; Second, G; Third, D, then D strummed in eighths. Played Third twice,
// First, Second. Saved in the scratch profile's Progressions folder and opened, which puts the
// sections in the order first played: Third, First, Second. As made the names are D, D (the pattern
// changes), G, repeat, G (Second starts); in play order D, D, D (Third again), D, G, repeat, G.
//
// Every buffer the page starts is recorded; a spoken phrase is one started with a duration, and
// which phrase it is is told by its recording's length, as in scripts/songs/verify-song-speech.mjs.
// Asserts on the phrases and their order, never on anything visual.
//
//   npm run build:renderer
//   node scripts/progressions/verify-play-order-speech.mjs

import fs from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, VISIBLE_PANEL, APP_DIR } from '../lib/app-ui.mjs';
import { songFromProgression, songToAlphaTex } from '../../src/shared/songScore.mjs';
import { parseStrummingPattern } from '../../src/shared/strummingPatterns.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const library = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'src', 'assets', 'chords', 'chord-library.json'), 'utf8'));
const progression = {
    key: 'G', mode: 'major', beatsPerBar: 4, beatUnit: 4,
    pattern: { slotsPerBeat: 1, slots: parseStrummingPattern('D D D D').slots },
    chords: [
        { root: 'G', suffix: 'major', section: 'First' },
        { root: 'G', suffix: 'major' },
        { root: 'G', suffix: 'major', section: 'Second' },
        { root: 'D', suffix: 'major', section: 'Third' },
        { root: 'D', suffix: 'major', pattern: { slotsPerBeat: 2, slots: parseStrummingPattern('D D D D D D D D').slots } }
    ],
    playOrder: [{ name: 'Third', times: 2 }, 'First', 'Second']
};
const written = songToAlphaTex(songFromProgression(progression, { library, tempo: 120, inPlayOrder: true, repeatSigns: true }));

const { page, profile, close } = await launchApp();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

const inPanel = fn => page.evaluate(fn, VISIBLE_PANEL);
const press = name => page.evaluate(([selector, name]) => {
    const button = [...document.querySelector(selector).querySelectorAll('button')].find(b => b.textContent === name);
    button.focus();
    button.click();
}, [VISIBLE_PANEL, name]);
const playing = () => inPanel(selector => [...document.querySelector(selector).querySelectorAll('button')]
    .find(b => b.getAttribute('aria-pressed') !== null)?.getAttribute('aria-pressed') === 'true');

try {
    const folder = path.join(profile, 'Documents', 'Unstrung', 'Progressions');
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, 'Spoken Order.atex'), written.text);
    await wait(800);

    // The length of each phrase's recording, in the voice Settings starts with.
    const lengths = await page.evaluate(async () => {
        const context = new AudioContext();
        const out = {};
        for (const entry of await window.unstrung.getSpokenPhrases('zira', ['G', 'D', 'repeat'])) {
            const bytes = entry.bytes.buffer.slice(entry.bytes.byteOffset, entry.bytes.byteOffset + entry.bytes.byteLength);
            out[entry.text] = (await context.decodeAudioData(bytes)).duration;
        }
        return out;
    });
    const phraseOf = length => Object.entries(lengths).find(([, l]) => Math.abs(l - length) < 1e-6)?.[0] ?? '?';
    check('the phrases can be told apart by length', Object.keys(lengths).length === 3 &&
        new Set(Object.values(lengths)).size === 3, JSON.stringify(lengths));

    await runMenuCommand(page, 'open-progression');
    await wait(1200);
    await page.evaluate(() => [...document.querySelectorAll('#progression-open-tree [role="treeitem"]')]
        .find(item => item.textContent === 'Spoken Order').focus());
    await page.keyboard.press('Enter');
    await wait(1500);

    const speakOn = await inPanel(selector => {
        const label = [...document.querySelector(selector).querySelectorAll('label')].find(l => l.textContent === 'Speak the next measure');
        return document.getElementById(label.htmlFor).checked;
    });
    check('Speak the next measure is on', speakOn);

    await page.evaluate(() => {
        window.__starts = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...rest) {
            window.__starts.push({ when, speech: rest.length > 0, length: this.buffer?.duration ?? 0 });
            return start.call(this, when, offset, ...rest);
        };
    });
    /** Plays from the top until `count` names are said, then pauses, returning them in order. */
    const namesSaid = async count => {
        await page.evaluate(() => { window.__starts = []; });
        await press('Play');
        await page.waitForFunction(n => window.__starts.filter(s => s.speech).length >= n, count, { timeout: 60000 });
        await wait(300);
        if (await playing()) await press('Pause');
        const starts = await page.evaluate(() => window.__starts);
        return starts.filter(s => s.speech).sort((a, b) => a.when - b.when).map(s => phraseOf(s.length));
    };

    // As made first, so the names for the measures as made are worked out before the play order's.
    let said = await namesSaid(5);
    console.log(`  as made: ${said.join(', ')}`);
    // Opening puts the sections in the order they are first played: Third, First, Second.
    check('as made: D, D on the new pattern, G, repeat inside First, G starting Second',
        said.slice(0, 5).join(', ') === 'D, D, G, repeat, G', said.join(', '));

    await press('Restart Selection');
    await inPanel(selector => {
        const box = [...document.querySelector(selector).querySelectorAll('input')]
            .find(i => i.id.startsWith('audio-track-play-in-order-checkbox'));
        box.closest('details').open = true;
        box.click();
    });
    await wait(500);
    said = await namesSaid(7);
    console.log(`  in play order: ${said.join(', ')}`);
    check('in play order, the names follow it, Third named each time through: D, D, D, D, G, repeat, G',
        said.slice(0, 7).join(', ') === 'D, D, D, D, G, repeat, G', said.join(', '));

    check('no errors on the page', errors.length === 0, errors.join(' ; '));
} catch (error) {
    failures++;
    console.log(`  FAIL  ${error.stack}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
