// Checks the Time signature list in a progression's Playback Settings
// (docs/playback-time-signature.md):
//
// - It comes after the tempo and before the strumming pattern, the written time signature first,
//   then 2/4 to 6/4 and 3/8, 6/8, 9/8 and 12/8.
// - Choosing 3/4 for a 4/4 progression plays three beats a measure: the Length line follows, and
//   the Metadata list says "Time signature - 4/4, playing in 3/4".
// - A pattern that does not fit becomes Down Only; one with a name the new time signature also has
//   keeps it; back to as written, the progression's own pattern comes back.
// - Number of beats to count in follows the shorter measure.
// - The tab has no unsaved changes, and saving writes 4/4 and the progression's own pattern.
// - Nothing else in Playback Settings is saved or an unsaved change either: a pattern, feel and
//   tempo chosen there leave the file with the progression's own (Joel, 2026-12-08).
// - The editor's Tempo field is the tempo saved: it shows it, refuses one out of range, and applying
//   a new one plays and saves it.
// - A progression with a measure of two chords has a sentence in place of the list.
//
// Drives the Electron app on a scratch profile, judged from the DOM and the saved file.
//
//   npm run build:renderer
//   node scripts/progressions/verify-playback-time-signature.mjs

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchApp, runMenuCommand, VISIBLE_PANEL } from '../lib/app-ui.mjs';
import { readSongFromScore } from '../../src/shared/songScore.mjs';
import { formatStrummingPattern } from '../../src/shared/strummingPatterns.mjs';

const APP_DIR = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(APP_DIR, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);
const library = JSON.parse(await readFile(path.join(APP_DIR, 'src', 'assets', 'chords', 'chord-library.json'), 'utf8'));

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const { app, page, profile, close } = await launchApp();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const filePath = path.join(profile, 'Documents', 'Unstrung', 'Progressions', 'Three.atex');

const read = () => page.evaluate(selector => {
    const panel = document.querySelector(selector);
    const control = text => document.getElementById([...panel.querySelectorAll('label')]
        .find(l => l.textContent.startsWith(text))?.htmlFor);
    const selected = select => select?.selectedOptions[0]?.textContent;
    const item = start => [...panel.querySelectorAll('li')].map(li => li.textContent).find(text => text.startsWith(start));
    return {
        labels: [...panel.querySelectorAll('.audio-track > p > label')].map(l => l.textContent),
        signatureOptions: [...(control('Time signature')?.options ?? [])].map(o => o.textContent),
        signature: selected(control('Time signature')),
        pattern: selected(control('Strumming pattern')),
        patternOptions: [...(control('Strumming pattern')?.options ?? [])].map(o => o.textContent),
        signatureLine: item('Time signature - '),
        strummingLine: item('Strumming - '),
        lengthLine: item('Length - '),
        countInMax: control('Number of beats to count in')?.max,
        countInValue: control('Number of beats to count in')?.value,
        heading: panel.querySelector('h2')?.textContent,
        sentence: [...panel.querySelectorAll('.audio-track > p')].map(p => p.textContent)
            .find(text => text.startsWith('Time signature - '))
    };
}, VISIBLE_PANEL);
const setField = (labelStart, value) => page.evaluate(({ selector, start, value }) => {
    const panel = document.querySelector(selector);
    const input = document.getElementById([...panel.querySelectorAll('label')].find(l => l.textContent.startsWith(start)).htmlFor);
    if (input.type === 'checkbox') { if (input.checked !== value) input.click(); }
    else { input.value = value; input.dispatchEvent(new Event('change')); }
}, { selector: VISIBLE_PANEL, start: labelStart, value });
const choose = (labelText, optionStart) => page.evaluate(({ selector, labelText, optionStart }) => {
    const panel = document.querySelector(selector);
    const select = document.getElementById([...panel.querySelectorAll('label')].find(l => l.textContent === labelText).htmlFor);
    select.value = [...select.options].find(o => o.textContent.startsWith(optionStart)).value;
    select.dispatchEvent(new Event('change'));
}, { selector: VISIBLE_PANEL, labelText, optionStart });
const clickInPanel = label => page.evaluate(([selector, text]) => {
    [...document.querySelector(selector).querySelectorAll('button')].find(b => b.textContent === text).click();
}, [VISIBLE_PANEL, label]);

try {
    console.log('A generated 4/4 progression of two measures at 60, strummed Old Faithful');
    await runMenuCommand(page, 'chord-practice');
    await wait(1200);
    await page.fill('#chord-practice-beats-input', '4');
    await page.dispatchEvent('#chord-practice-beats-input', 'change');
    await page.selectOption('#chord-practice-beat-unit-select', '4');
    await page.dispatchEvent('#chord-practice-beat-unit-select', 'change');
    await page.fill('#chord-practice-tempo-input', '60');
    await page.fill('#chord-practice-count-input', '2');
    await page.uncheck('#chord-practice-speak-checkbox');
    // The progression's own pattern, which saving writes; one chosen in Playback Settings is not.
    await page.evaluate(() => {
        const select = document.getElementById('chord-practice-pattern-select');
        select.value = [...select.options].find(o => o.textContent.startsWith('Old Faithful')).value;
        select.dispatchEvent(new Event('change'));
    });
    await page.click('#chord-practice-generate-button');
    await wait(1500);

    let r = await read();
    check('Time signature comes after the tempo and before the pattern',
        r.labels.slice(0, 4).join(' | ') === 'Tempo in beats per minute, 15 to 300 | Time signature | Strumming pattern | Feel',
        r.labels.join(' | '));
    check('it offers the written one first, then 2/4 to 6/4 and the eighths',
        r.signatureOptions.join(' | ') === '4/4, as written | 2/4 | 3/4 | 5/4 | 6/4 | 3/8 | 6/8 | 9/8 | 12/8',
        r.signatureOptions.join(' | '));
    check('starting as written', r.signature === '4/4, as written', r.signature);
    check('the Length line is four beats a measure', r.lengthLine === 'Length - 2 measures, 8 seconds at 60 beats per minute', r.lengthLine);
    check('strummed Old Faithful', r.pattern?.startsWith('Old Faithful'), r.pattern);

    await setField('Count in before every repeat', true);
    await setField('Number of beats to count in', '3');

    console.log('\nPlayed in 3/4');
    await choose('Time signature', '3/4');
    await wait(300);
    r = await read();
    check('the Metadata list says what it plays in', r.signatureLine === 'Time signature - 4/4, playing in 3/4', r.signatureLine);
    check('three beats a measure', r.lengthLine === 'Length - 2 measures, 6 seconds at 60 beats per minute', r.lengthLine);
    check('the pattern list is 3/4\'s', r.patternOptions.some(o => o.startsWith('Waltz Strum')), r.patternOptions.join(' | '));
    check('Old Faithful, which 3/4 lacks, becomes Down Only', r.pattern === 'Down Only: D D D', r.pattern);
    check('the Strumming line follows', r.strummingLine === 'Strumming - Down Only: D D D', r.strummingLine);
    check('a count-in of 3 counts in the whole shorter measure', r.countInMax === '3' && r.countInValue === '3',
        `${r.countInValue} of ${r.countInMax}`);
    check('the tab has no unsaved changes', !/unsaved/.test(r.heading), r.heading);

    await choose('Strumming pattern', 'All Down-Up');
    await choose('Time signature', '2/4');
    await wait(300);
    r = await read();
    check('All Down-Up, which 2/4 has too, is kept', r.pattern === 'All Down-Up: D U D U', r.pattern);
    check('count in follows to 2', r.countInMax === '2' && r.countInValue === '2', `${r.countInValue} of ${r.countInMax}`);

    await choose('Time signature', '6/8');
    await wait(300);
    r = await read();
    check('6/8 lists its own patterns', r.patternOptions.some(o => o.startsWith('On the Pulse')), r.patternOptions.join(' | '));
    check('six beats a measure at 60 a minute', r.lengthLine === 'Length - 2 measures, 12 seconds at 60 beats per minute', r.lengthLine);

    console.log('\nPlaying in 3/4');
    await choose('Time signature', '3/4');
    await setField('Count in, one measure', false);
    await setField('Tempo', '240');
    await clickInPanel('Play');
    await wait(2500);
    const where = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        [...panel.querySelectorAll('button')].find(b => b.textContent === 'Where Am I').click();
        return panel.querySelector('.audio-track p[aria-live="polite"]:not([role])')?.textContent;
    }, VISIBLE_PANEL);
    await wait(200);
    const said = await page.evaluate(selector => document.querySelector(selector)
        .querySelector('.audio-track p[aria-live="polite"]:not([role])')?.textContent, VISIBLE_PANEL);
    check('Where Am I counts no beat past 3', /beat [123]\b/.test(said ?? '') && !/beat [4-9]/.test(said ?? ''), said ?? where);
    // Two measures at 240 last 1.5 seconds, so on a busy machine it may have ended by itself.
    await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('button')]
        .find(b => b.textContent === 'Pause')?.click(), VISIBLE_PANEL);
    await setField('Tempo', '60');

    console.log('\nBack to as written');
    await choose('Time signature', '4/4');
    await wait(300);
    r = await read();
    check('the progression\'s own pattern comes back', r.pattern?.startsWith('Old Faithful'), r.pattern);
    check('the Metadata list says 4/4 alone', r.signatureLine === 'Time signature - 4/4', r.signatureLine);
    check('four beats a measure again', r.lengthLine === 'Length - 2 measures, 8 seconds at 60 beats per minute', r.lengthLine);

    console.log('\nSaving while playing in 3/4');
    await choose('Time signature', '3/4');
    await app.evaluate(({ dialog }, target) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: target });
    }, filePath);
    await clickInPanel('Save Progression');
    await wait(800);
    const readSaved = async () => {
        const importer = new alphaTab.importer.AlphaTexImporter();
        importer.initFromString(await readFile(filePath, 'utf8'), new alphaTab.Settings());
        return readSongFromScore(importer.readScore(), { library });
    };
    let saved = await readSaved();
    let patterns = saved.measures.map(m => formatStrummingPattern(m.pattern.slots));
    check('the file is 4/4', saved.beatsPerBar === 4 && saved.beatUnit === 4, `${saved.beatsPerBar}/${saved.beatUnit}`);
    check('strummed with the progression\'s own pattern', patterns.every(p => p === 'D - D U - U D U'), patterns.join(' | '));
    r = await read();
    check('and the tab still plays in 3/4', r.signature === '3/4' && r.signatureLine === 'Time signature - 4/4, playing in 3/4',
        `${r.signature}; ${r.signatureLine}`);

    console.log('\nA pattern, feel and tempo chosen in Playback Settings');
    await choose('Time signature', '4/4');
    await choose('Strumming pattern', 'All Down-Up');
    const feelChosen = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        const select = document.getElementById([...panel.querySelectorAll('label')].find(l => l.textContent === 'Feel').htmlFor);
        select.value = select.options[1].value;
        select.dispatchEvent(new Event('change'));
        return select.options[1].textContent;
    }, VISIBLE_PANEL);
    await setField('Tempo', '90');
    await wait(300);
    r = await read();
    check('they play', r.strummingLine?.startsWith('Strumming - All Down-Up'), r.strummingLine);
    check('the tab has no unsaved changes', !/unsaved/.test(r.heading), r.heading);
    await clickInPanel('Save Progression');
    await wait(800);
    saved = await readSaved();
    patterns = saved.measures.map(m => formatStrummingPattern(m.pattern.slots));
    check('the file keeps the progression\'s own pattern', patterns.every(p => p === 'D - D U - U D U'), patterns.join(' | '));
    check(`the file is straight, not ${feelChosen}`, saved.feel === null, String(saved.feel));
    check('the file keeps the tempo it was made with, 60', saved.tempo === 60, String(saved.tempo));
    r = await read();
    check('the tab still plays what was chosen', r.strummingLine?.startsWith('Strumming - All Down-Up'), r.strummingLine);

    console.log('\nThe editor\'s Tempo field, the tempo saved');
    await clickInPanel('Edit Progression');
    await wait(800);
    const editorFields = () => page.evaluate(() => {
        const dialog = document.getElementById('progression-editor-dialog');
        const tempo = document.getElementById('progression-editor-tempo-input');
        return {
            labels: [...dialog.querySelectorAll(':scope > p > label')].map(l => l.textContent),
            tempo: tempo.value, min: tempo.min, max: tempo.max,
            status: document.getElementById('progression-editor-status').textContent,
            focused: document.activeElement?.id,
            open: dialog.open
        };
    });
    let e = await editorFields();
    check('it follows the time signature, before the pattern', e.labels.slice(0, 6).join(' | ') ===
        'Key | Beats per measure | Note value that gets one beat | Tempo in beats per minute, 15 to 300 | Strumming pattern | Feel',
        e.labels.join(' | '));
    check('it shows the tempo saved, 60, not the 90 playing', e.tempo === '60', e.tempo);
    check('it is ranged 15 to 300', e.min === '15' && e.max === '300', `${e.min} to ${e.max}`);
    await page.fill('#progression-editor-tempo-input', '5');
    await page.click('#progression-editor-apply-button');
    await wait(200);
    e = await editorFields();
    check('a tempo out of range is refused, and says so', e.open && e.focused === 'progression-editor-tempo-input' &&
        e.status === 'The tempo needs a whole number from 15 to 300.', `${e.focused}; ${e.status}`);
    await page.fill('#progression-editor-tempo-input', '72');
    await page.click('#progression-editor-apply-button');
    await wait(1200);
    r = await read();
    const tabTempo = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        return document.getElementById([...panel.querySelectorAll('label')]
            .find(l => l.textContent.startsWith('Tempo')).htmlFor).value;
    }, VISIBLE_PANEL);
    check('applying it is an unsaved change', /unsaved/.test(r.heading), r.heading);
    check('the tab plays at it', tabTempo === '72' && r.lengthLine?.endsWith('at 72 beats per minute'), `${tabTempo}; ${r.lengthLine}`);
    await clickInPanel('Save Progression');
    await wait(800);
    saved = await readSaved();
    check('saving writes it', saved.tempo === 72, String(saved.tempo));
    await setField('Tempo', '100');
    await clickInPanel('Edit Progression');
    await wait(800);
    e = await editorFields();
    check('the editor shows 72 with 100 playing', e.tempo === '72', e.tempo);
    await page.click('#progression-editor-apply-button');
    await wait(800);
    const kept = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        return document.getElementById([...panel.querySelectorAll('label')]
            .find(l => l.textContent.startsWith('Tempo')).htmlFor).value;
    }, VISIBLE_PANEL);
    check('applying with it unchanged keeps the 100 playing', kept === '100', kept);

    console.log('\nA measure of two chords');
    await runMenuCommand(page, 'new-progression');
    await wait(800);
    await page.fill('#progression-editor-chord-input', 'G D@3');
    await page.focus('#progression-editor-chord-input');
    await page.keyboard.press('Enter');
    await wait(150);
    await page.click('#progression-editor-apply-button');
    await wait(1200);
    r = await read();
    check('no Time signature list', !r.labels.includes('Time signature'), r.labels.join(' | '));
    check('a sentence says why', r.sentence ===
        'Time signature - 4/4. It can be changed for playback only when every measure has one chord.', r.sentence);

    check('no errors in the page', errors.length === 0, errors.join(' | '));
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED.`);
process.exitCode = failures === 0 ? 0 : 1;
