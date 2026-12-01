// Verifies strumming patterns on some measures and sections of a chord progression, against the
// real app: the editor's Strumming for this section list and Strumming for Some Measures
// disclosure, their labels and what they say, the wording in the editor's Measures list, the tab's
// Progression list and section headings, Metadata, Where Am I, the Playback Settings list, saving,
// opening again, and changing the beats per measure. See docs/strumming-patterns-and-metronome.md,
// Patterns on some measures, and patterns longer than one.
//
// Runs on a scratch profile (UNSTRUNG_TEST_PROFILE). The system Save dialog is replaced in the main
// process with one that answers a chosen path; everything after it is the real code.
//
// Asserts on structure, names, focus and text -- never on anything visual.
//
//   node scripts/progressions/verify-strumming-layers.mjs

import { mkdir, readFile } from 'node:fs/promises';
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

const answerSaveDialogWith = target => app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
}, target);

const editorState = () => page.evaluate(() => ({
    options: [...document.querySelectorAll('#progression-editor-measures [role="option"]')].map(o => o.textContent),
    status: document.getElementById('progression-editor-status').textContent,
    sectionPattern: document.getElementById('progression-editor-section-pattern-select').selectedOptions[0]?.textContent,
    measurePattern: document.getElementById('progression-editor-measure-pattern-select').selectedOptions[0]?.textContent,
    first: document.getElementById('progression-editor-strum-first-input').value,
    last: document.getElementById('progression-editor-strum-last-input').value,
    focusedId: document.activeElement?.id ?? ''
}));

/** Makes measure `number` current from the list, as arrowing to it would. */
async function goToMeasure(number) {
    await page.focus('#progression-editor-measures [role="option"][tabindex="0"]');
    await page.keyboard.press('Home');
    for (let i = 1; i < number; i++) await page.keyboard.press('ArrowDown');
}

async function typeChords(text) {
    await page.focus('#progression-editor-chord-input');
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
}

async function typeSection(text, key = 'Enter') {
    await page.focus('#progression-editor-section-input');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    if (text) await page.keyboard.type(text);
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
}

/** Chooses the option of a select whose text starts with `start`, as a change from the keyboard would. */
const choose = (selector, start) => page.evaluate(([selector, start]) => {
    const select = document.querySelector(selector);
    const option = [...select.options].find(o => o.textContent.startsWith(start));
    if (!option) throw new Error(`No option starting "${start}" in ${selector}`);
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
}, [selector, start]).then(() => page.waitForTimeout(80));

const setNumber = (selector, value) => page.evaluate(([selector, value]) => {
    const input = document.querySelector(selector);
    input.value = String(value);
    input.dispatchEvent(new Event('change', { bubbles: true }));
}, [selector, value]);

/** The visible panel as a reader meets it: Metadata, then the Progression headings and lists. */
const tabState = () => page.evaluate(selector => {
    const panel = document.querySelector(selector);
    const metaList = [...panel.querySelectorAll('ul:not(.chord-progression)')].find(ul => !ul.closest('details'));
    const progressionHeading = [...panel.querySelectorAll('h3')].find(h => h.textContent.startsWith('Progression ('));
    const after = [];
    for (let el = progressionHeading.nextElementSibling; el && !el.classList.contains('button-row'); el = el.nextElementSibling) {
        after.push(el.tagName === 'UL'
            ? `UL ${[...el.children].map(li => li.firstChild.textContent.trim()).join(' / ')}`
            : `${el.tagName} ${el.textContent}`);
    }
    const patternSelect = [...panel.querySelectorAll('select')].find(s => s.id.startsWith('chord-practice-tab-pattern'));
    return {
        strumming: [...metaList.querySelectorAll('li')].map(li => li.textContent).find(t => t.startsWith('Strumming - ')),
        progression: after,
        playbackPattern: patternSelect?.selectedOptions[0]?.textContent
    };
}, VISIBLE_PANEL);

/** What the tab's live region says next, after `act`. */
async function tabAnnouncement(act) {
    await page.evaluate(selector => {
        for (const region of document.querySelector(selector).querySelectorAll('[aria-live]')) region.textContent = '';
    }, VISIBLE_PANEL);
    await act();
    for (let i = 0; i < 30; i++) {
        const text = await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('[aria-live]')]
            .map(region => region.textContent).find(Boolean) ?? '', VISIBLE_PANEL);
        if (text) return text;
        await page.waitForTimeout(100);
    }
    return '';
}

const clickPanelButton = text => page.evaluate(([selector, text]) => [...document.querySelector(selector).querySelectorAll('button')]
    .find(b => b.textContent === text).click(), [VISIBLE_PANEL, text]);

// What the editor's Measures list, the tab and the file opened again all show. Each section with
// patterns on some of its measures has them on fewer than half, so opening the saved file reads
// the same layers back: a section's pattern is the one on most of its measures.
const EXPECTED_OPTIONS = 'C | G | Verse: Am | F, strumming Boom-Chicka | Chorus: C | G, strumming Old Faithful | Chorus 2: Am | F';
const EXPECTED_HEADINGS = [
    'H4 Before the first section, measures 1 to 2', 'UL C / G',
    'H4 Verse, measures 3 to 4', 'UL Am / F, strumming Boom-Chicka',
    'H4 Chorus, measures 5 to 6, strumming Eighth-Note Downs', 'UL C / G, strumming Old Faithful',
    'H4 Chorus 2, measures 7 to 8, strumming Eighth-Note Downs', 'UL Am / F'
];
const EXPECTED_STRUMMING = 'Strumming - Old Faithful: D - D U - U D U; Chorus, Eighth-Note Downs: D D D D D D D D; ' +
    'Chorus 2, Eighth-Note Downs: D D D D D D D D; other patterns in measures 4 and 6';

try {
    console.log('=== Making a progression by hand ===');
    await runMenuCommand(page, 'new-progression');
    await page.waitForTimeout(1000);
    await page.selectOption('#progression-editor-key-select', 'C|major');
    await choose('#progression-editor-pattern-select', 'Old Faithful');
    await goToMeasure(1);
    await typeChords('C');
    for (const chord of ['G', 'Am', 'F', 'C', 'G', 'Am', 'F']) {
        await goToMeasure(1);
        await page.keyboard.press('End');
        await page.keyboard.press('Control+i');
        await typeChords(chord);
    }
    await page.click('#progression-editor-sections > summary');
    await goToMeasure(3);
    await typeSection('Verse');
    await goToMeasure(5);
    await typeSection('Chorus');
    // A name is used once since the play order (docs/progression-sections.md), so the second
    // chorus is Chorus 2.
    await goToMeasure(7);
    await typeSection('Chorus 2');
    let editor = await editorState();
    check('eight measures in four sections', editor.options.join(' | ') === 'C | G | Verse: Am | F | Chorus: C | G | Chorus 2: Am | F',
        editor.options.join(' | '));

    console.log('\n=== Strumming for this section ===');
    const sectionList = await page.evaluate(() => {
        const select = document.getElementById('progression-editor-section-pattern-select');
        return {
            label: document.querySelector(`label[for="${select.id}"]`)?.textContent,
            inSections: select.closest('details')?.id,
            afterField: select.closest('p').previousElementSibling?.id === 'progression-editor-section-suggestions',
            first: select.options[0].textContent,
            options: [...select.options].map(o => o.textContent)
        };
    });
    check('a labelled list in the Sections disclosure, after the name field',
        sectionList.label === 'Strumming for this section' && sectionList.inSections === 'progression-editor-sections' &&
            sectionList.afterField, JSON.stringify(sectionList));
    check('its first option is the progression\'s pattern, then the patterns for 4/4',
        sectionList.first === "The progression's pattern" && sectionList.options[1] === 'Down Only: D D D D' &&
            sectionList.options.includes('Eighth-Note Downs: D D D D D D D D'), sectionList.options.join(' | '));
    await goToMeasure(6);
    await choose('#progression-editor-section-pattern-select', 'Eighth-Note Downs');
    editor = await editorState();
    check('set on a measure inside Chorus, it is set for Chorus, and says so',
        editor.status === 'Chorus strums Eighth-Note Downs.', editor.status);
    await goToMeasure(7);
    await choose('#progression-editor-section-pattern-select', 'Eighth-Note Downs');
    editor = await editorState();
    check('and Chorus 2 on its own', editor.status === 'Chorus 2 strums Eighth-Note Downs.', editor.status);
    check('the list follows the section the current measure is in', editor.sectionPattern === 'Eighth-Note Downs: D D D D D D D D',
        editor.sectionPattern);
    check('a section strumming its own pattern leaves its measures reading as before',
        editor.options.join(' | ') === 'C | G | Verse: Am | F | Chorus: C | G | Chorus 2: Am | F', editor.options.join(' | '));
    await goToMeasure(1);
    editor = await editorState();
    check('before the first section the list shows the progression\'s pattern', editor.sectionPattern === "The progression's pattern",
        editor.sectionPattern);
    await choose('#progression-editor-section-pattern-select', 'Boom-Chicka');
    editor = await editorState();
    check('and choosing one there says there is no section', editor.sectionPattern === "The progression's pattern" &&
        editor.status === 'Measure 1 is before the first section, so there is no section to strum.', `${editor.sectionPattern} / ${editor.status}`);

    console.log('\n=== Strumming for Some Measures ===');
    const disclosure = await page.evaluate(() => {
        const details = document.getElementById('progression-editor-measure-strumming');
        const label = id => document.querySelector(`label[for="${id}"]`)?.textContent;
        return {
            open: details.open,
            summary: details.querySelector('summary').textContent,
            afterSections: details.previousElementSibling?.id === 'progression-editor-play-order',
            labels: ['progression-editor-strum-first-input', 'progression-editor-strum-last-input', 'progression-editor-measure-pattern-select'].map(label),
            button: details.querySelector('button')?.textContent,
            first: document.getElementById('progression-editor-measure-pattern-select').options[0].textContent
        };
    });
    check('a collapsed disclosure after Sections and Play Order', !disclosure.open && disclosure.summary === 'Strumming for Some Measures' &&
        disclosure.afterSections, JSON.stringify(disclosure));
    check('with First measure, Last measure, Strumming pattern and Apply to Measures',
        disclosure.labels.join('|') === 'First measure|Last measure|Strumming pattern' && disclosure.button === 'Apply to Measures' &&
            disclosure.first === "The progression's pattern", JSON.stringify(disclosure));
    await page.click('#progression-editor-measure-strumming > summary');
    await goToMeasure(3);
    editor = await editorState();
    check('First and Last measure start on the current measure', editor.first === '3' && editor.last === '3', `${editor.first} ${editor.last}`);
    await setNumber('#progression-editor-strum-last-input', 4);
    await choose('#progression-editor-measure-pattern-select', 'Boom-Chicka');
    await page.click('#progression-editor-measure-pattern-button'); await page.waitForTimeout(80);
    editor = await editorState();
    check('Apply to Measures says what it did', editor.status === 'Measures 3 to 4 strum Boom-Chicka.', editor.status);
    check('the measures say their pattern in the Measures list',
        editor.options[2] === 'Verse: Am, strumming Boom-Chicka' && editor.options[3] === 'F, strumming Boom-Chicka', editor.options.join(' | '));

    await goToMeasure(3);
    await choose('#progression-editor-measure-pattern-select', "The progression's pattern");
    await page.click('#progression-editor-measure-pattern-button'); await page.waitForTimeout(80);
    editor = await editorState();
    check('the progression\'s pattern takes a measure\'s own away, and says so',
        editor.options[2] === 'Verse: Am' && editor.status === 'Measure 3 has no pattern of its own.', `${editor.options[2]} / ${editor.status}`);

    await goToMeasure(8);
    await choose('#progression-editor-measure-pattern-select', 'Eighth-Note Downs');
    await page.click('#progression-editor-measure-pattern-button'); await page.waitForTimeout(80);
    await goToMeasure(6);
    await choose('#progression-editor-measure-pattern-select', 'Old Faithful');
    await page.click('#progression-editor-measure-pattern-button'); await page.waitForTimeout(80);
    editor = await editorState();
    check('a measure given its section\'s pattern reads as before; one given the progression\'s inside a section says it',
        editor.options[7] === 'F' && editor.options[5] === 'G, strumming Old Faithful', editor.options.join(' | '));

    await goToMeasure(2);
    await choose('#progression-editor-measure-pattern-select', 'Reggae');
    await page.click('#progression-editor-measure-pattern-button'); await page.waitForTimeout(80);
    await goToMeasure(2);
    editor = await editorState();
    check('the list follows the current measure\'s own pattern', editor.measurePattern?.startsWith('Reggae Offbeat'), editor.measurePattern);
    await choose('#progression-editor-measure-pattern-select', "The progression's pattern");
    await page.click('#progression-editor-measure-pattern-button'); await page.waitForTimeout(80);
    editor = await editorState();
    check('and takes it away again', editor.options[1] === 'G' &&
        editor.status === 'Measure 2 has no pattern of its own.', `${editor.options[1]} / ${editor.status}`);

    await setNumber('#progression-editor-strum-first-input', 5);
    await setNumber('#progression-editor-strum-last-input', 4);
    await page.click('#progression-editor-measure-pattern-button'); await page.waitForTimeout(80);
    editor = await editorState();
    check('a last measure before the first is refused, with focus on it',
        editor.status === 'Last measure, 4, is before First measure, 5.' && editor.focusedId === 'progression-editor-strum-last-input',
        `${editor.status} / ${editor.focusedId}`);

    console.log('\n=== ctrl+u from the list of measures ===');
    // Collapsed first, to check that ctrl+u expands it.
    await page.evaluate(() => { document.getElementById('progression-editor-measure-strumming').open = false; });
    await goToMeasure(5);
    await page.keyboard.press('Control+u');
    await page.waitForTimeout(80);
    let shortcut = await page.evaluate(() => ({
        open: document.getElementById('progression-editor-measure-strumming').open,
        focused: document.activeElement?.id,
        first: document.getElementById('progression-editor-strum-first-input').value,
        last: document.getElementById('progression-editor-strum-last-input').value
    }));
    check('ctrl+u expands Strumming for Some Measures and goes to its Strumming pattern list, on that measure alone',
        shortcut.open && shortcut.focused === 'progression-editor-measure-pattern-select' && shortcut.first === '5' && shortcut.last === '5',
        JSON.stringify(shortcut));
    await choose('#progression-editor-measure-pattern-select', 'Boom-Chicka');
    await page.keyboard.press('Tab');
    shortcut = await page.evaluate(() => document.activeElement?.textContent);
    check('tab from the list reaches Apply to Measures', shortcut === 'Apply to Measures', shortcut);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
    editor = await editorState();
    const focusedText = await page.evaluate(() => document.activeElement?.textContent);
    check('Apply to Measures goes back to the measure, which says its pattern, with nothing said twice',
        editor.focusedId === 'progression-editor-measure-4' && focusedText === 'Chorus: C, strumming Boom-Chicka' && editor.status === '',
        `${editor.focusedId}: ${focusedText} / "${editor.status}"`);
    await page.keyboard.press('Control+u');
    await page.waitForTimeout(80);
    await choose('#progression-editor-measure-pattern-select', "The progression's pattern");
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
    editor = await editorState();
    check('taking the pattern away goes back to the measure too, and says so',
        editor.focusedId === 'progression-editor-measure-4' && editor.options[4] === 'Chorus: C' &&
            editor.status === 'Measure 5 has no pattern of its own.', `${editor.focusedId}: ${editor.options[4]} / ${editor.status}`);
    const listedU = await page.evaluate(() => [...document.querySelectorAll('#progression-editor-dialog details li')]
        .map(li => li.textContent).filter(text => text.startsWith('ctrl+u')));
    check('Keyboard Commands for the Measures List names ctrl+u', listedU.length === 1, listedU.join(' | '));

    console.log('\n=== Patterns move with their measures ===');
    await goToMeasure(4);
    await page.keyboard.press('Control+d');
    editor = await editorState();
    check('a duplicate keeps the measure\'s own pattern', editor.options[4] === 'F, strumming Boom-Chicka', editor.options.join(' | '));
    await page.keyboard.press('Delete');
    await page.waitForTimeout(80);
    await goToMeasure(4);
    await page.keyboard.press('Alt+ArrowDown');
    editor = await editorState();
    check('a moved measure keeps its pattern, and a section start keeps its section\'s',
        editor.options[3] === 'Chorus: C' && editor.options[4] === 'F, strumming Boom-Chicka', editor.options.join(' | '));
    await page.keyboard.press('Alt+ArrowUp');
    editor = await editorState();
    check('and moving it back restores the list', editor.options.join(' | ') === EXPECTED_OPTIONS, editor.options.join(' | '));

    // Until the play order a new section named as others strummed as they did. Names are now used once.
    await goToMeasure(8);
    await typeSection('CHORUS', 'Tab');
    editor = await editorState();
    check('a name another section has, in any case, is refused, and focus stays in the field',
        editor.status === 'Chorus is already used, at measure 5.' &&
            editor.focusedId === 'progression-editor-section-input' && editor.options[7] === 'F', `${editor.status} / ${editor.focusedId}`);
    await typeSection('');

    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('Escape will not throw the patterns away', editor.status === 'There are changes. Press Cancel to discard them, or apply them first.',
        editor.status);

    await page.click('#progression-editor-apply-button');
    await page.waitForTimeout(1500);

    console.log('\n=== The progression tab ===');
    let tab = await tabState();
    for (const line of tab.progression) console.log(`  ${line}`);
    check('measures with their own pattern say it, and sections with theirs in the heading',
        tab.progression.join(' // ') === EXPECTED_HEADINGS.join(' // '), tab.progression.join(' // '));
    check('the Metadata Strumming line adds the sections and the measures', tab.strumming === EXPECTED_STRUMMING, tab.strumming);

    const whereAmI = await tabAnnouncement(async () => {
        await clickPanelButton('Add measure 4 to selection');
        await page.waitForTimeout(200);
        await page.evaluate(selector => {
            for (const region of document.querySelector(selector).querySelectorAll('[aria-live]')) region.textContent = '';
        }, VISIBLE_PANEL);
        await clickPanelButton('Where Am I');
    });
    check('Where Am I adds a measure\'s own pattern', whereAmI.startsWith('Measure 4, F, strumming Boom-Chicka, beat 1'), whereAmI);

    await choose(`${VISIBLE_PANEL} select[id^="chord-practice-tab-pattern"]`, 'Down Only');
    await page.waitForTimeout(500);
    tab = await tabState();
    check('the Playback Settings list changes the progression\'s pattern only',
        tab.strumming === 'Strumming - Down Only: D D D D; Chorus, Eighth-Note Downs: D D D D D D D D; ' +
            'Chorus 2, Eighth-Note Downs: D D D D D D D D; other patterns in measures 4 and 6' &&
            tab.progression.join(' // ') === EXPECTED_HEADINGS.join(' // '), `${tab.strumming} // ${tab.progression.join(' // ')}`);
    await choose(`${VISIBLE_PANEL} select[id^="chord-practice-tab-pattern"]`, 'Old Faithful');
    await page.waitForTimeout(500);

    console.log('\n=== Saving and opening ===');
    await mkdir(folder, { recursive: true });
    const filePath = path.join(folder, 'Layers.atex');
    await answerSaveDialogWith(filePath);
    await clickPanelButton('Save Progression');
    await page.waitForTimeout(800);
    const text = await readFile(filePath, 'utf8');
    check('the file is written', text.includes('\\section'), text.slice(0, 200));

    await closeCurrentItem(page);
    await page.waitForTimeout(500);
    await runMenuCommand(page, 'open-progression');
    await page.waitForTimeout(1200);
    await page.evaluate(() => [...document.querySelectorAll('#progression-open-tree [role="treeitem"]')]
        .find(item => item.textContent === 'Layers').focus());
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    tab = await tabState();
    check('a file with several patterns opens as a progression', tab.strumming !== undefined, JSON.stringify(tab));
    check('with the same headings and measures', tab.progression.join(' // ') === EXPECTED_HEADINGS.join(' // '), tab.progression.join(' // '));
    check('and the same Metadata line', tab.strumming === EXPECTED_STRUMMING, tab.strumming);
    check('Playback Settings is on the progression\'s pattern', tab.playbackPattern === 'Old Faithful: D - D U - U D U', tab.playbackPattern);

    console.log('\n=== Editing it again ===');
    await clickPanelButton('Edit Progression');
    await page.waitForTimeout(800);
    editor = await editorState();
    check('the editor opens with the patterns', editor.options.join(' | ') === EXPECTED_OPTIONS, editor.options.join(' | '));
    await goToMeasure(5);
    editor = await editorState();
    check('Strumming for this section shows Chorus\'s pattern', editor.sectionPattern === 'Eighth-Note Downs: D D D D D D D D', editor.sectionPattern);

    console.log('\n=== Changing the beats per measure ===');
    await setNumber('#progression-editor-beats-input', 3);
    const applied = await tabAnnouncement(async () => {
        await page.click('#progression-editor-apply-button');
        await page.waitForTimeout(800);
    });
    check('Apply drops the patterns that no longer fit and says how many',
        applied === 'Changes applied. 8 measures, not saved yet. Strumming patterns on 2 measures and 2 sections were dropped, since they do not fit 3/4.',
        applied);
    tab = await tabState();
    check('and none are left', tab.strumming === 'Strumming - Down Only: D D D' &&
        !tab.progression.some(line => line.includes('strumming')), `${tab.strumming} // ${tab.progression.join(' // ')}`);

    check('no errors on the page', consoleErrors.length === 0, consoleErrors.join(' ; '));
} catch (error) {
    failures++;
    console.log(`  FAIL  ${error.stack}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
