// Verifies strumming patterns longer than one measure against the real app: making one in the
// Strumming Patterns item, with a bar line, and its words; its clicks in the Metronome; putting it
// on some measures of a progression, where each measure names its part, starting again at a
// section; the tab's list, Metadata and Where Am I; saving and opening again. See
// docs/strumming-patterns-and-metronome.md, Step 2: patterns longer than one measure.
//
// Runs on a scratch profile (UNSTRUNG_TEST_PROFILE). The system Save dialog is replaced in the main
// process with one that answers a chosen path; everything after it is the real code.
//
// Asserts on structure, names, focus and text -- never on anything visual.
//
//   node scripts/progressions/verify-long-patterns.mjs

import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, closeCurrentItem, VISIBLE_PANEL } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};

const { app, page, profile, close } = await launchApp();
const folder = path.join(profile, 'Documents', 'Unstrung', 'Progressions');
const consoleErrors = [];
page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', error => consoleErrors.push(error.message));
const wait = ms => page.waitForTimeout(ms);

const answerSaveDialogWith = target => app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
}, target);

const FOLK = 'Folk Eight: D - D U - U D U | D - D U D U D U';

const pressPanelButton = text => page.evaluate(([selector, text]) => [...document.querySelector(selector).querySelectorAll('button')]
    .find(b => b.textContent === text).click(), [VISIBLE_PANEL, text]);

/** In the visible panel, chooses the option starting `start` of the select labelled `label`. */
const choosePanel = (label, start) => page.evaluate(([selector, label, start]) => {
    const panel = document.querySelector(selector);
    const select = document.getElementById([...panel.querySelectorAll('label')].find(l => l.textContent.startsWith(label)).htmlFor);
    const option = [...select.options].find(o => o.textContent.startsWith(start));
    if (!option) throw new Error(`No option starting "${start}" under ${label}`);
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
}, [VISIBLE_PANEL, label, start]).then(() => wait(100));

const choose = (selector, start) => page.evaluate(([selector, start]) => {
    const select = document.querySelector(selector);
    const option = [...select.options].find(o => o.textContent.startsWith(start));
    if (!option) throw new Error(`No option starting "${start}" in ${selector}`);
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
}, [selector, start]).then(() => wait(80));

const setNumber = (selector, value) => page.evaluate(([selector, value]) => {
    const input = document.querySelector(selector);
    input.value = String(value);
    input.dispatchEvent(new Event('change', { bubbles: true }));
}, [selector, value]);

const editorOptions = () => page.evaluate(() =>
    [...document.querySelectorAll('#progression-editor-measures [role="option"]')].map(o => o.textContent));

async function goToMeasure(number) {
    await page.focus('#progression-editor-measures [role="option"][tabindex="0"]');
    await page.keyboard.press('Home');
    for (let i = 1; i < number; i++) await page.keyboard.press('ArrowDown');
}

async function typeChords(text) {
    await page.focus('#progression-editor-chord-input');
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await wait(80);
}

async function typeSection(text) {
    await page.focus('#progression-editor-section-input');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    if (text) await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await wait(80);
}

const tabState = () => page.evaluate(selector => {
    const panel = document.querySelector(selector);
    const metaList = [...panel.querySelectorAll('ul:not(.chord-progression)')].find(ul => !ul.closest('details'));
    const patternSelect = [...panel.querySelectorAll('select')].find(s => s.id.startsWith('chord-practice-tab-pattern'));
    return {
        strumming: [...metaList.querySelectorAll('li')].map(li => li.textContent).find(t => t.startsWith('Strumming - ')),
        measures: [...panel.querySelectorAll('ul.progression-list > li')].map(li => li.firstChild.textContent.trim()),
        playbackOptions: [...(patternSelect?.options ?? [])].map(o => o.textContent)
    };
}, VISIBLE_PANEL);

const EXPECTED_MEASURES = [
    'C', 'G, strumming Folk Eight part 1', 'Am, strumming Folk Eight part 2', 'F, strumming Folk Eight part 1',
    'C, strumming Folk Eight part 2', 'G', 'Am', 'F', 'C'
];

try {
    console.log('=== Making a pattern of two measures ===');
    await runMenuCommand(page, 'strumming-patterns');
    await wait(1200);
    await pressPanelButton('New Pattern');
    await wait(400);
    await page.fill('#pattern-name-input', 'Folk Eight');
    await page.fill('#pattern-strokes-input', 'D D D D | D D');
    await page.dispatchEvent('#pattern-strokes-input', 'input');
    let readback = await page.textContent('#pattern-readback');
    check('a measure that does not fill a measure is named in the words',
        readback === 'Not yet a pattern: Measure 2: it has 2 slots; a measure of 4 beats needs 4, 8, 16.', readback);
    await page.fill('#pattern-strokes-input', 'd - d u - u d u | d - d u d u d u');
    await page.dispatchEvent('#pattern-strokes-input', 'input');
    readback = await page.textContent('#pattern-readback');
    check('the words say "measure 2" at the bar line', readback ===
        'In words: 1 down, and miss, 2 down, and up, 3 miss, and up, 4 down, and up, measure 2, 1 down, and miss, 2 down, and up, 3 down, and up, 4 down, and up.',
        readback);
    const help = await page.evaluate(() => [...document.querySelectorAll('#pattern-dialog details p')].map(p => p.textContent.replace(/\s+/g, ' ').trim()));
    check('How Strokes Are Written explains the bar line', help.some(p => p.startsWith('A pattern can be up to four measures long.')), help.join(' / '));
    await page.click('#pattern-save-button');
    await wait(600);
    const item = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        const [, list] = panel.querySelectorAll('select');
        return { chosen: list.selectedOptions[0]?.textContent, about: list.closest('p').nextElementSibling?.textContent };
    }, VISIBLE_PANEL);
    check('it is listed with both measures', item.chosen?.startsWith(FOLK), item.chosen);
    check('and described with both', item.about?.startsWith('One of yours. In words: 1 down') && item.about.includes('measure 2, 1 down'), item.about);

    console.log('\n=== The Metronome ===');
    await runMenuCommand(page, 'metronome');
    await wait(400);
    await choosePanel('Strumming pattern', FOLK);
    const about = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        const label = [...panel.querySelectorAll('label')].find(l => l.textContent.startsWith('Strumming pattern'));
        return document.getElementById(label.htmlFor).closest('p').nextElementSibling.textContent;
    }, VISIBLE_PANEL);
    check('its clicks say "measure 2", which starts on the higher click', about.includes('4 and up, measure 2, 1 high strong down, 2 down'), about);
    await closeCurrentItem(page);
    await wait(300);

    console.log('\n=== On some measures of a progression ===');
    await runMenuCommand(page, 'new-progression');
    await wait(1000);
    await page.selectOption('#progression-editor-key-select', 'C|major');
    await goToMeasure(1);
    await typeChords('C');
    for (const chord of ['G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C']) {
        await goToMeasure(1);
        await page.keyboard.press('End');
        await page.keyboard.press('Control+i');
        await typeChords(chord);
    }
    await goToMeasure(2);
    await page.keyboard.press('Control+u');
    await wait(80);
    const offered = await page.evaluate(() => [...document.getElementById('progression-editor-measure-pattern-select').options].map(o => o.textContent));
    check('Strumming for Some Measures offers it', offered.includes(FOLK), offered.join(' | '));
    await setNumber('#progression-editor-strum-last-input', 5);
    await choose('#progression-editor-measure-pattern-select', FOLK);
    await page.click('#progression-editor-measure-pattern-button');
    await wait(100);
    let options = await editorOptions();
    const status = await page.textContent('#progression-editor-status');
    check('Apply to Measures says what it did', status === 'Measures 2 to 5 strum Folk Eight.', status);
    check('each measure names the part it plays, in turn', options.join(' | ') === EXPECTED_MEASURES.join(' | '), options.join(' | '));

    await page.click('#progression-editor-sections > summary');
    await goToMeasure(3);
    await typeSection('Chorus');
    options = await editorOptions();
    check('a section starts the pattern again', options.slice(1, 5).join(' | ') ===
        'G, strumming Folk Eight part 1 | Chorus: Am, strumming Folk Eight part 1 | F, strumming Folk Eight part 2 | C, strumming Folk Eight part 1',
        options.join(' | '));
    const sectionOffered = await page.evaluate(() =>
        [...document.getElementById('progression-editor-section-pattern-select').options].map(o => o.textContent));
    check('Strumming for this section offers it too', sectionOffered.includes(FOLK), sectionOffered.join(' | '));
    await goToMeasure(3);
    await typeSection('');
    options = await editorOptions();
    check('and without the section the parts run on', options.join(' | ') === EXPECTED_MEASURES.join(' | '), options.join(' | '));
    await page.click('#progression-editor-apply-button');
    await wait(1500);

    console.log('\n=== The progression tab ===');
    let tab = await tabState();
    check('the Progression list names each part', tab.measures.join(' | ') === EXPECTED_MEASURES.join(' | '), tab.measures.join(' | '));
    check('the Metadata line says which measures have other patterns',
        tab.strumming === 'Strumming - Down Only: D D D D; other patterns in measures 2 to 5', tab.strumming);
    check('Playback Settings offers it as the progression\'s pattern', tab.playbackOptions.includes(FOLK), tab.playbackOptions.join(' | '));

    await pressPanelButton('Add measure 3 to selection');
    await wait(200);
    await page.evaluate(selector => {
        for (const region of document.querySelector(selector).querySelectorAll('[aria-live]')) region.textContent = '';
    }, VISIBLE_PANEL);
    await pressPanelButton('Where Am I');
    let whereAmI = '';
    for (let i = 0; i < 30 && !whereAmI; i++) {
        await wait(100);
        whereAmI = await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('[aria-live]')]
            .map(r => r.textContent).find(Boolean) ?? '', VISIBLE_PANEL);
    }
    check('Where Am I names the part', whereAmI.startsWith('Measure 3, Am, strumming Folk Eight part 2, beat 1'), whereAmI);

    console.log('\n=== Saving and opening ===');
    await mkdir(folder, { recursive: true });
    await answerSaveDialogWith(path.join(folder, 'Long.atex'));
    await pressPanelButton('Save Progression');
    await wait(800);
    await closeCurrentItem(page);
    await wait(500);
    await runMenuCommand(page, 'open-progression');
    await wait(1200);
    await page.evaluate(() => [...document.querySelectorAll('#progression-open-tree [role="treeitem"]')]
        .find(item => item.textContent === 'Long').focus());
    await page.keyboard.press('Enter');
    await wait(1500);
    tab = await tabState();
    check('opened again, the run reads as the pattern, each measure with its part',
        tab.measures.join(' | ') === EXPECTED_MEASURES.join(' | '), tab.measures.join(' | '));
    check('and the Metadata line is the same', tab.strumming === 'Strumming - Down Only: D D D D; other patterns in measures 2 to 5', tab.strumming);

    check('no errors on the page', consoleErrors.length === 0, consoleErrors.join(' ; '));
} catch (error) {
    failures++;
    console.log(`  FAIL  ${error.stack}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
