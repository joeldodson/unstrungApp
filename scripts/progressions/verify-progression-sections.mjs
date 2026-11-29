// Verifies sections in chord progressions and section headings in song tracks, against the real
// app: the editor's Sections field and its labels, the Measures list, the progression tab's
// headings, Metadata and Section dropdown, saving and opening again, and the same file opened as a
// song. See docs/progression-sections.md.
//
// Runs on a scratch profile (UNSTRUNG_TEST_PROFILE). The system Save dialog is replaced in the main
// process with one that answers a chosen path; everything after it is the real code.
//
// Asserts on structure, names, focus and file contents -- never on anything visual.
//
//   node scripts/progressions/verify-progression-sections.mjs

import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, closeCurrentItem, openSongFile, VISIBLE_PANEL } from '../lib/app-ui.mjs';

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
    label: document.getElementById('progression-editor-section-label').textContent,
    value: document.getElementById('progression-editor-section-input').value,
    expanded: document.getElementById('progression-editor-section-input').getAttribute('aria-expanded'),
    suggestions: [...document.querySelectorAll('#progression-editor-section-suggestions [role="option"]')].map(o => o.textContent),
    highlighted: document.getElementById('progression-editor-section-input').getAttribute('aria-activedescendant'),
    status: document.getElementById('progression-editor-status').textContent,
    focusedId: document.activeElement?.id ?? '',
    focusedText: document.activeElement?.textContent ?? ''
}));

/** Makes measure `number` current from the list, as arrowing to it would. */
async function goToMeasure(number) {
    await page.focus('#progression-editor-measure-0');
    await page.keyboard.press('Home');
    for (let i = 1; i < number; i++) await page.keyboard.press('ArrowDown');
}

/** Types chords into the current measure's chord field and takes them with enter. */
async function typeChords(text) {
    await page.focus('#progression-editor-chord-input');
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
}

/** Types a section name into the field for the current measure, then presses `key`. */
async function typeSection(text, key = 'Enter') {
    await page.focus('#progression-editor-section-input');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    if (text) await page.keyboard.type(text);
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
}

/** The visible panel's headings, lists and controls, as a reader meets them. */
const tabState = () => page.evaluate(selector => {
    const panel = document.querySelector(selector);
    const metaList = [...panel.querySelectorAll('ul:not(.chord-progression)')].find(ul => !ul.closest('details'));
    const progressionHeading = [...panel.querySelectorAll('h3')].find(h => h.textContent.startsWith('Progression ('));
    // Everything from the Progression heading to the row of file buttons.
    const after = [];
    for (let el = progressionHeading.nextElementSibling; el && !el.classList.contains('button-row'); el = el.nextElementSibling) {
        after.push(el.tagName === 'UL'
            ? `UL ${[...el.children].map(li => li.firstChild.textContent.trim()).join(' ')}`
            : `${el.tagName} ${el.textContent}`);
    }
    const lastList = [...panel.querySelectorAll('ul.progression-list')].at(-1);
    const sectionSelect = [...panel.querySelectorAll('select')].find(s => s.id.startsWith('audio-track-section-select'));
    return {
        meta: [...metaList.querySelectorAll('li')].map(li => li.textContent),
        progression: after,
        buttonsAfter: [...(lastList.nextElementSibling?.querySelectorAll('button') ?? [])].map(b => b.textContent),
        sectionLabel: sectionSelect ? document.querySelector(`label[for="${sectionSelect.id}"]`)?.textContent : null,
        sectionOptions: sectionSelect ? [...sectionSelect.options].map(o => o.textContent) : null,
        addButtons: panel.querySelectorAll('ul.progression-list button[data-measure]').length
    };
}, VISIBLE_PANEL);

try {
    console.log('=== Making a progression by hand, with sections ===');
    await runMenuCommand(page, 'new-progression');
    await page.waitForTimeout(1000);
    await page.selectOption('#progression-editor-key-select', 'C|major');
    await goToMeasure(1);
    await typeChords('C');
    for (const chord of ['G', 'Am', 'F', 'C', 'G']) {
        await page.focus(`#progression-editor-measure-0`);
        await page.keyboard.press('End');
        await page.keyboard.press('Control+i');
        await typeChords(chord);
    }
    let editor = await editorState();
    check('six measures', editor.options.join(' ') === 'C G Am F C G', editor.options.join(' | '));

    const sections = await page.evaluate(() => {
        const details = document.getElementById('progression-editor-sections');
        const input = document.getElementById('progression-editor-section-input');
        return {
            open: details.open,
            summary: details.querySelector('summary').textContent,
            afterButtons: details.previousElementSibling?.querySelector('#progression-editor-down-button') !== null,
            labelledBy: document.querySelector(`label[for="${input.id}"]`)?.id,
            role: input.getAttribute('role'),
            controls: input.getAttribute('aria-controls')
        };
    });
    check('a collapsed Sections disclosure after the measure buttons',
        !sections.open && sections.summary === 'Sections' && sections.afterButtons, JSON.stringify(sections));
    check('its field is a labelled combo box', sections.labelledBy === 'progression-editor-section-label' &&
        sections.role === 'combobox' && sections.controls === 'progression-editor-section-suggestions', JSON.stringify(sections));
    await page.click('#progression-editor-sections > summary');

    await goToMeasure(1);
    editor = await editorState();
    check('the field follows the current measure', editor.label === 'Section starting at measure 1' && editor.value === '',
        `${editor.label} / "${editor.value}"`);
    await page.focus('#progression-editor-section-input');
    await page.keyboard.press('ArrowDown');
    editor = await editorState();
    console.log(`  downArrow offers: ${editor.suggestions.join(', ')}`);
    check('downArrow lists the common names, the first highlighted',
        editor.expanded === 'true' && editor.suggestions.slice(0, 8).join('|') ===
            'Intro|Verse|Pre-Chorus|Chorus|Bridge|Solo|Interlude|Break' && editor.suggestions.includes('Outro') &&
            editor.highlighted === 'progression-editor-section-suggestion-0', JSON.stringify(editor.suggestions));
    await page.keyboard.press('Escape');
    editor = await editorState();
    const dialogOpen = await page.evaluate(() => document.getElementById('progression-editor-dialog').open);
    check('escape closes the list and nothing else', editor.expanded === 'false' && dialogOpen);
    await page.keyboard.press('Tab');

    await goToMeasure(3);
    editor = await editorState();
    check('measure 3 is current', editor.label === 'Section starting at measure 3', editor.label);
    await page.focus('#progression-editor-section-input');
    await page.keyboard.type('ve');
    await page.keyboard.press('ArrowDown');
    editor = await editorState();
    check('typing narrows the names', editor.suggestions.join('|') === 'Verse', editor.suggestions.join(', '));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('enter takes the name and goes back to the measure, which says it',
        editor.focusedId === 'progression-editor-measure-2' && editor.focusedText === 'Verse: Am',
        `${editor.focusedId}: ${editor.focusedText}`);

    await goToMeasure(5);
    await typeSection('  Chorus ', 'Tab');
    editor = await editorState();
    check('leaving the field with tab takes the name and says so',
        editor.options[4] === 'Chorus: C' && editor.status === 'Chorus starts at measure 5.', `${editor.options[4]} / ${editor.status}`);

    await goToMeasure(6);
    await typeSection('Bridge');
    await goToMeasure(6);
    await typeSection('');
    editor = await editorState();
    check('clearing the name ends the section there, and says which it joins',
        editor.options[5] === 'G' && editor.status === 'Measure 6 no longer starts a section. It is part of Chorus.',
        `${editor.options[5]} / ${editor.status}`);

    console.log('\n=== Sections move with their measures ===');
    await goToMeasure(6);
    await page.keyboard.press('Control+d');
    await goToMeasure(7);
    await typeSection('Outro');
    editor = await editorState();
    check('a duplicate starts no section', editor.options.join(' | ') === 'C | G | Verse: Am | F | Chorus: C | G | Outro: G',
        editor.options.join(' | '));
    await goToMeasure(7);
    await page.keyboard.press('Alt+ArrowUp');
    editor = await editorState();
    check('moving a measure moves its section start', editor.options[5] === 'Outro: G' && editor.options[6] === 'G',
        editor.options.join(' | '));
    await page.keyboard.press('Alt+ArrowDown');
    await goToMeasure(5);
    await page.keyboard.press('Control+d');
    editor = await editorState();
    check('duplicating the start of a section copies the chords only', editor.options[5] === 'C', editor.options.join(' | '));
    await goToMeasure(5);
    await page.keyboard.press('Delete');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('removing the start of a section passes it to the next measure',
        editor.options.join(' | ') === 'C | G | Verse: Am | F | Chorus: C | G | Outro: G' &&
            editor.status.endsWith('Chorus now starts at measure 5.'), `${editor.options.join(' | ')} / ${editor.status}`);
    await goToMeasure(5);
    editor = await editorState();
    check('the field shows the section the measure starts', editor.value === 'Chorus' &&
        editor.label === 'Section starting at measure 5', `${editor.label} / ${editor.value}`);

    console.log('\n=== ctrl+e from the list of measures ===');
    // Collapsed first, to check that ctrl+e expands it.
    await page.evaluate(() => { document.getElementById('progression-editor-sections').open = false; });
    await goToMeasure(4);
    await page.keyboard.press('Control+e');
    await page.waitForTimeout(80);
    let shortcut = await page.evaluate(() => {
        const input = document.getElementById('progression-editor-section-input');
        return {
            open: document.getElementById('progression-editor-sections').open,
            focused: document.activeElement === input,
            label: document.getElementById('progression-editor-section-label').textContent,
            value: input.value
        };
    });
    check('ctrl+e expands Sections and goes to the field for that measure',
        shortcut.open && shortcut.focused && shortcut.label === 'Section starting at measure 4' && shortcut.value === '',
        JSON.stringify(shortcut));
    await page.keyboard.type('Bridge');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('a name typed there starts a section, and enter goes back to the measure',
        editor.focusedId === 'progression-editor-measure-3' && editor.focusedText === 'Bridge: F', `${editor.focusedId}: ${editor.focusedText}`);
    await page.keyboard.press('Control+e');
    await page.waitForTimeout(80);
    shortcut = await page.evaluate(() => {
        const input = document.getElementById('progression-editor-section-input');
        return { value: input.value, selected: input.value.slice(input.selectionStart, input.selectionEnd) };
    });
    check('ctrl+e on a measure starting a section has its name selected', shortcut.selected === 'Bridge', JSON.stringify(shortcut));
    await page.keyboard.type('Solo');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('typing over it renames the section', editor.focusedText === 'Solo: F', editor.focusedText);
    await page.keyboard.press('Control+e');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('delete and enter end it, back on the measure', editor.focusedId === 'progression-editor-measure-3' &&
        editor.focusedText === 'F' && editor.status === 'Measure 4 no longer starts a section. It is part of Verse.',
        `${editor.focusedText} / ${editor.status}`);
    const listed = await page.evaluate(() => [...document.querySelectorAll('#progression-editor-dialog details li')]
        .map(li => li.textContent).filter(text => text.startsWith('ctrl+e')));
    check('Keyboard Commands for the Measures List names ctrl+e', listed.length === 1, listed.join(' | '));

    await page.click('#progression-editor-apply-button');
    await page.waitForTimeout(1500);

    console.log('\n=== The progression tab ===');
    let tab = await tabState();
    for (const line of tab.progression) console.log(`  ${line}`);
    check('a Sections line in the metadata', tab.meta.includes('Sections - Verse, Chorus, Outro'), tab.meta.join(' | '));
    check('the Progression list is split by section, with level 4 headings', tab.progression.join(' / ') === [
        'H4 Before the first section, measures 1 to 2', 'UL C G',
        'H4 Verse, measures 3 to 4', 'UL Am F',
        'H4 Chorus, measures 5 to 6', 'UL C G',
        'H4 Outro, measure 7', 'UL G'
    ].join(' / '), tab.progression.join(' / '));
    check('every measure keeps its Add button', tab.addButtons === 7, String(tab.addButtons));
    check('Edit, Save and Save As still come straight after the measures',
        tab.buttonsAfter.join('|') === 'Edit Progression|Save Progression|Save Progression As', tab.buttonsAfter.join(', '));
    check('Measures to Play has a Section dropdown', tab.sectionLabel === 'Section' && tab.sectionOptions?.join('|') ===
        'Entire Progression|Verse, measures 3 to 4|Chorus, measures 5 to 6|Outro, measure 7', JSON.stringify(tab.sectionOptions));
    const chosen = await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        const select = [...panel.querySelectorAll('select')].find(s => s.id.startsWith('audio-track-section-select'));
        select.value = 'section-1';
        select.dispatchEvent(new Event('change'));
        const fields = [...panel.querySelectorAll('input[type="number"]')]
            .filter(input => /measure/i.test(document.querySelector(`label[for="${input.id}"]`)?.textContent ?? ''));
        return {
            fields: fields.map(input => input.value),
            summary: [...panel.querySelectorAll('summary')].find(s => s.textContent.startsWith('Measures to Play'))?.textContent
        };
    }, VISIBLE_PANEL);
    check('choosing Chorus selects measures 5 to 6', chosen.fields.join(' ') === '5 6' &&
        chosen.summary === 'Measures to Play - 5 to 6, Chorus', JSON.stringify(chosen));

    console.log('\n=== Saving ===');
    await mkdir(folder, { recursive: true });
    const filePath = path.join(folder, 'Sections.atex');
    await answerSaveDialogWith(filePath);
    await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('button')]
        .find(b => b.textContent === 'Save Progression').click(), VISIBLE_PANEL);
    await page.waitForTimeout(800);
    const text = await readFile(filePath, 'utf8');
    const written = [...text.matchAll(/\\section \("([^"]*)"\)/g)].map(m => m[1]);
    check('the file marks each section', written.join('|') === 'Verse|Chorus|Outro', written.join(', '));

    console.log('\n=== Editing it again: unsaved changes ===');
    await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('button')]
        .find(b => b.textContent === 'Edit Progression').click(), VISIBLE_PANEL);
    await page.waitForTimeout(800);
    editor = await editorState();
    check('the editor opens with the sections', editor.options.join(' | ') === 'C | G | Verse: Am | F | Chorus: C | G | Outro: G',
        editor.options.join(' | '));
    await goToMeasure(3);
    await typeSection('Verse 1');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('a changed section name is a change Escape will not throw away',
        editor.status === 'There are changes. Press Cancel to discard them, or apply them first.', editor.status);
    await page.click('#progression-editor-cancel-button');
    await page.waitForTimeout(300);

    console.log('\n=== Opening it again ===');
    await closeCurrentItem(page);
    await page.waitForTimeout(500);
    await runMenuCommand(page, 'open-progression');
    await page.waitForTimeout(1200);
    await page.evaluate(() => [...document.querySelectorAll('#progression-open-tree [role="treeitem"]')]
        .find(item => item.textContent === 'Sections').focus());
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    tab = await tabState();
    check('the sections come back', tab.meta.includes('Sections - Verse, Chorus, Outro') &&
        tab.progression.filter(line => line.startsWith('H4')).join(' / ') ===
            'H4 Before the first section, measures 1 to 2 / H4 Verse, measures 3 to 4 / H4 Chorus, measures 5 to 6 / H4 Outro, measure 7',
        tab.progression.join(' / '));

    console.log('\n=== A progression without sections ===');
    await runMenuCommand(page, 'chord-practice');
    await page.waitForTimeout(1200);
    await page.click('#chord-practice-generate-button');
    await page.waitForTimeout(1500);
    tab = await tabState();
    check('one list, no section headings', tab.progression.length === 1 && tab.progression[0].startsWith('UL '), tab.progression.join(' / '));
    check('no Sections line and no Section dropdown', !tab.meta.some(m => m.startsWith('Sections')) && tab.sectionOptions === null,
        tab.meta.join(' | '));

    console.log('\n=== The same file as a song ===');
    await openSongFile(app, 'Sections.atex', await readFile(filePath));
    await page.waitForTimeout(2500);
    const song = await page.evaluate(async selector => {
        const panel = document.querySelector(selector);
        const details = [...panel.querySelectorAll('details.track-region')][0];
        details.open = true;
        for (let i = 0; i < 50 && !details.querySelector('h5, h4'); i++) await new Promise(r => setTimeout(r, 100));
        const measuresHeading = [...details.querySelectorAll('h3')].find(h => h.textContent.startsWith('Measures - '));
        const headings = [];
        for (let el = measuresHeading.nextElementSibling; el; el = el.nextElementSibling) {
            if (/^H[1-6]$/.test(el.tagName)) headings.push(`${el.tagName} ${el.textContent}`);
        }
        const sectionSelect = [...details.querySelectorAll('select')].find(s => s.id.startsWith('audio-track-section-select'));
        return { headings, sectionOptions: sectionSelect ? [...sectionSelect.options].map(o => o.textContent) : null };
    }, VISIBLE_PANEL);
    for (const line of song.headings) console.log(`  ${line}`);
    check('a level 4 heading for each section, its measures at level 5', song.headings.join(' / ') === [
        'H4 Before the first section, measures 1 to 2', 'H5 Measure 1 - chord C', 'H5 Measure 2 - chord G',
        'H4 Verse, measures 3 to 4', 'H5 Measure 3 - Verse - chord Am', 'H5 Measure 4 - chord F',
        'H4 Chorus, measures 5 to 6', 'H5 Measure 5 - Chorus - chord C', 'H5 Measure 6 - chord G',
        'H4 Outro, measure 7', 'H5 Measure 7 - Outro - chord G'
    ].join(' / '), song.headings.join(' / '));
    check('its Section dropdown is worded the same', song.sectionOptions?.join('|') ===
        'Entire Song|Verse, measures 3 to 4|Chorus, measures 5 to 6|Outro, measure 7', JSON.stringify(song.sectionOptions));

    check('no errors on the page', consoleErrors.length === 0, consoleErrors.join(' ; '));
} catch (error) {
    failures++;
    console.log(`  FAIL  ${error.stack}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
