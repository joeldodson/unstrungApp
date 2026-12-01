// Verifies the play order of a progression's sections against the real app: the editor's Play
// Order list, its keys and Section to insert, the play order following sections started, renamed
// and ended, the dialog for sections left out, the tab's Metadata, Play using play order and Where Am I
// in Measures to Play, Times to play and its repeat signs in the file, saving in play order and the
// tab reordered, opening again, and a file whose same-named sections differ. See
// docs/progression-sections.md, Play order and Times to play.
//
// Runs on a scratch profile (UNSTRUNG_TEST_PROFILE). The system Save dialog is replaced in the main
// process with one that answers a chosen path; everything after it is the real code.
//
// Asserts on structure, names, focus and file contents -- never on anything visual.
//
//   node scripts/progressions/verify-play-order.mjs

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, closeCurrentItem, VISIBLE_PANEL } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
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
    order: [...document.querySelectorAll('#progression-editor-play-order-list [role="option"]')].map(o => o.textContent),
    selected: document.querySelector('#progression-editor-play-order-list [aria-selected="true"]')?.textContent ?? null,
    insertOptions: [...document.getElementById('progression-editor-play-order-section-select').options].map(o => o.textContent),
    status: document.getElementById('progression-editor-status').textContent,
    focusedId: document.activeElement?.id ?? '',
    focusedText: document.activeElement?.textContent ?? ''
}));

async function goToMeasure(number) {
    await page.focus('#progression-editor-measure-0');
    await page.keyboard.press('Home');
    for (let i = 1; i < number; i++) await page.keyboard.press('ArrowDown');
}

async function typeChords(text) {
    await page.focus('#progression-editor-chord-input');
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
}

/** Gives measure `number` a section name, or clears it, through ctrl+e and enter. */
async function nameSection(number, text) {
    await goToMeasure(number);
    await page.keyboard.press('Control+e');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    if (text) await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
}

/** Focuses entry `number` of the play order list, counted from 1. */
async function goToEntry(number) {
    await page.evaluate(() => {
        const list = document.getElementById('progression-editor-play-order-list');
        (list.querySelector('[tabindex="0"]') ?? list.firstElementChild).focus();
    });
    await page.keyboard.press('Home');
    for (let i = 1; i < number; i++) await page.keyboard.press('ArrowDown');
}

const tabState = () => page.evaluate(selector => {
    const panel = document.querySelector(selector);
    const metaList = [...panel.querySelectorAll('ul:not(.chord-progression)')].find(ul => !ul.closest('details'));
    const progressionHeading = [...panel.querySelectorAll('h3')].find(h => h.textContent.startsWith('Progression ('));
    const after = [];
    for (let el = progressionHeading.nextElementSibling; el && !el.classList.contains('button-row'); el = el.nextElementSibling) {
        after.push(el.tagName === 'UL' ? `UL ${[...el.children].map(li => li.firstChild.textContent.trim()).join(' ')}` : `${el.tagName} ${el.textContent}`);
    }
    const input = prefix => [...panel.querySelectorAll('input, select')].find(c => c.id.startsWith(prefix));
    const box = input('audio-track-play-in-order-checkbox');
    const details = box?.closest('details');
    return {
        meta: [...metaList.querySelectorAll('li')].map(li => li.textContent),
        progression: after,
        playInOrder: box ? {
            label: document.querySelector(`label[for="${box.id}"]`)?.textContent,
            checked: box.checked,
            first: details.querySelector('input, select') === box,
            summary: details.querySelector('summary').textContent
        } : null,
        disabled: ['audio-track-first-measure-input', 'audio-track-last-measure-input', 'audio-track-section-select']
            .map(prefix => input(prefix)?.disabled),
        firstValue: input('audio-track-first-measure-input')?.value,
        lastValue: input('audio-track-last-measure-input')?.value
    };
}, VISIBLE_PANEL);

/** What the tab's live regions say next, after `act`. */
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
const whereAmI = () => tabAnnouncement(() => clickPanelButton('Where Am I'));

const leftOutState = () => page.evaluate(() => {
    const dialog = document.getElementById('play-order-left-out-dialog');
    return {
        open: dialog.open,
        name: document.getElementById(dialog.getAttribute('aria-labelledby'))?.textContent,
        label: document.getElementById('play-order-left-out-label').textContent,
        okDisabled: document.getElementById('play-order-left-out-ok-button').disabled,
        focusedId: document.activeElement?.id ?? ''
    };
});

try {
    console.log('=== Making a progression with sections ===');
    await runMenuCommand(page, 'new-progression');
    await page.waitForTimeout(1000);
    await page.selectOption('#progression-editor-key-select', 'C|major');
    await goToMeasure(1);
    await typeChords('C');
    for (const chord of ['G', 'Am', 'F', 'C', 'G', 'Em']) {
        await page.focus('#progression-editor-measure-0');
        await page.keyboard.press('End');
        await page.keyboard.press('Control+i');
        await typeChords(chord);
    }
    let editor = await editorState();
    const none = await page.evaluate(() => ({
        details: document.getElementById('progression-editor-play-order').previousElementSibling?.id,
        summary: document.querySelector('#progression-editor-play-order > summary').textContent,
        open: document.getElementById('progression-editor-play-order').open,
        noneShown: !document.getElementById('progression-editor-play-order-none').hidden,
        controlsHidden: document.getElementById('progression-editor-play-order-controls').hidden
    }));
    check('a collapsed Play Order disclosure straight after Sections', none.details === 'progression-editor-sections' &&
        none.summary === 'Play Order' && !none.open, JSON.stringify(none));
    check('without sections it says there are none, in place of the list', none.noneShown && none.controlsHidden, JSON.stringify(none));

    await nameSection(3, 'Verse');
    await nameSection(5, 'Chorus');
    await nameSection(7, 'Bridge');
    await page.click('#progression-editor-play-order > summary');
    editor = await editorState();
    check('the default play order is every section once, in order',
        editor.order.join(' | ') === 'Verse, 1 of 3 | Chorus, 2 of 3 | Bridge, 3 of 3', editor.order.join(' | '));
    check('Section to insert offers the section names', editor.insertOptions.join(' ') === 'Verse Chorus Bridge', editor.insertOptions.join(' '));
    const listInfo = await page.evaluate(() => {
        const list = document.getElementById('progression-editor-play-order-list');
        return { role: list.getAttribute('role'), label: list.getAttribute('aria-label'),
            select: document.querySelector('label[for="progression-editor-play-order-section-select"]')?.textContent };
    });
    check('a list box named Play order, and a labelled Section to insert', listInfo.role === 'listbox' &&
        listInfo.label === 'Play order' && listInfo.select === 'Section to insert', JSON.stringify(listInfo));

    console.log('\n=== Editing the play order ===');
    await goToEntry(2);
    await page.keyboard.press('Control+i');
    editor = await editorState();
    check('ctrl+i goes to Section to insert, on the current entry\'s section',
        editor.focusedId === 'progression-editor-play-order-section-select' &&
            (await page.inputValue('#progression-editor-play-order-section-select')) === 'Chorus', editor.focusedId);
    await page.selectOption('#progression-editor-play-order-section-select', 'Verse');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('enter inserts it after the current entry and goes back to it', editor.focusedText === 'Verse, 3 of 4' &&
        editor.order.join(' | ') === 'Verse, 1 of 4 | Chorus, 2 of 4 | Verse, 3 of 4 | Bridge, 4 of 4', editor.order.join(' | '));
    await page.keyboard.press('Control+i');
    await page.selectOption('#progression-editor-play-order-section-select', 'Chorus');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('a section can be in it more than once',
        editor.order.map(o => o.split(',')[0]).join(' ') === 'Verse Chorus Verse Chorus Bridge', editor.order.join(' | '));

    await goToEntry(5);
    await page.keyboard.press('Alt+ArrowUp');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('alt+upArrow moves an entry, and says so', editor.status === 'Moved Bridge to 4 of 5.' &&
        editor.focusedText === 'Bridge, 4 of 5', `${editor.status} / ${editor.focusedText}`);
    await page.keyboard.press('Alt+ArrowDown');
    await page.waitForTimeout(80);
    await page.keyboard.press('Alt+ArrowDown');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('and says when it can go no further', editor.status === 'Already the last in the play order.', editor.status);
    await page.keyboard.press('Delete');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('delete removes it', editor.status === 'Removed Bridge, 5 in the play order. 4 left.' &&
        editor.order.map(o => o.split(',')[0]).join(' ') === 'Verse Chorus Verse Chorus', `${editor.status} / ${editor.order.join(' | ')}`);

    console.log('\n=== The play order follows the sections ===');
    await nameSection(5, 'Refrain');
    editor = await editorState();
    check('renaming a section renames its entries',
        editor.order.map(o => o.split(',')[0]).join(' ') === 'Verse Refrain Verse Refrain', editor.order.join(' | '));
    await nameSection(4, 'Verse End');
    editor = await editorState();
    check('a section split from another follows each of its entries, so the song plays the same',
        editor.order.map(o => o.split(',')[0]).join(' | ') === 'Verse | Verse End | Refrain | Verse | Verse End | Refrain', editor.order.join(' | '));
    await nameSection(4, '');
    editor = await editorState();
    check('ending it takes its entries out', editor.order.map(o => o.split(',')[0]).join(' ') === 'Verse Refrain Verse Refrain',
        editor.order.join(' | '));
    check('playing the same measures as before, it says nothing of the play order',
        editor.status === 'Measure 4 no longer starts a section. It is part of Verse.', editor.status);

    console.log('\n=== Times to play ===');
    const timesState = () => page.evaluate(() => {
        const input = document.getElementById('progression-editor-play-order-times-input');
        return {
            label: document.querySelector(`label[for="${input.id}"]`)?.textContent,
            value: input.value,
            focused: document.activeElement === input,
            afterList: input.closest('p').previousElementSibling?.id === 'progression-editor-play-order-list'
        };
    });
    await goToEntry(2);
    await page.keyboard.press('Control+e');
    let times = await timesState();
    // A number field reports no selection range, so typing over the 1 is what shows it was selected.
    check('ctrl+e goes to Times to play for the current entry, straight after the list',
        times.focused && times.afterList && times.label === 'Times to play Refrain, entry 2' && times.value === '1',
        JSON.stringify(times));
    await page.keyboard.type('3');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('enter takes the count and goes back to the entry, which says it',
        editor.focusedText === 'Refrain, 3 times, 2 of 4' && editor.order[3] === 'Refrain, 4 of 4', editor.order.join(' | '));
    await nameSection(5, '');
    editor = await editorState();
    check('ending a section that changes what plays says the new play order',
        editor.status === 'Measure 5 no longer starts a section. It is part of Verse. The play order is now Verse, Verse.' &&
            editor.order.join(' | ') === 'Verse, 1 of 2 | Verse, 2 of 2', `${editor.status} / ${editor.order.join(' | ')}`);
    await nameSection(5, 'Refrain');
    editor = await editorState();
    check('starting it again puts it after each Verse', editor.order.join(' | ') ===
        'Verse, 1 of 4 | Refrain, 2 of 4 | Verse, 3 of 4 | Refrain, 4 of 4', editor.order.join(' | '));
    await goToEntry(4);
    await page.keyboard.press('Control+e');
    await page.keyboard.type('250');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('more than 99 is taken as 99', editor.focusedText === 'Refrain, 99 times, 4 of 4', editor.focusedText);
    await page.keyboard.press('Control+e');
    await page.keyboard.type('2');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('leaving with tab takes the count and says so', editor.status === 'Refrain, entry 4, plays 2 times.' &&
        editor.order[3] === 'Refrain, 2 times, 4 of 4', `${editor.status} / ${editor.order.join(' | ')}`);
    await nameSection(6, 'Tag');
    editor = await editorState();
    check('a section started inside an entry played twice is played twice after it, and the new order is said',
        editor.status === 'The play order is now Verse, Refrain, Tag, Verse, Refrain 2 times, Tag 2 times.' &&
            editor.order.join(' | ') === 'Verse, 1 of 6 | Refrain, 2 of 6 | Tag, 3 of 6 | Verse, 4 of 6 | Refrain, 2 times, 5 of 6 | Tag, 2 times, 6 of 6',
        `${editor.status} / ${editor.order.join(' | ')}`);
    await nameSection(6, '');
    editor = await editorState();
    check('ending it again plays the refrain whole, and says so', editor.status ===
        'Measure 6 no longer starts a section. It is part of Refrain. The play order is now Verse, Refrain, Verse, Refrain 2 times.',
        editor.status);
    await nameSection(6, 'verse');
    editor = await editorState();
    check('a name another section has is refused', editor.status === 'Verse is already used, at measure 3.' &&
        editor.options[5] === 'G', editor.status);
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Enter');

    console.log('\n=== Applying with a section left out ===');
    await page.click('#progression-editor-apply-button');
    await page.waitForTimeout(200);
    let leftOut = await leftOutState();
    check('a dialog comes up, named for what it is about', leftOut.open && leftOut.name === 'Sections Left Out of the Play Order' &&
        leftOut.focusedId === 'play-order-left-out-dialog', JSON.stringify(leftOut));
    check('its checkbox names the section', leftOut.label ===
        'I am intentionally excluding section Bridge from the play order and understand they will be lost when the file is saved', leftOut.label);
    check('OK is disabled until it is checked', leftOut.okDisabled);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    leftOut = await leftOutState();
    editor = await editorState();
    check('enter is Cancel, back to the play order in the editor', !leftOut.open && editor.focusedId.startsWith('progression-editor-play-order-') &&
        (await page.evaluate(() => document.getElementById('progression-editor-dialog').open)), `${editor.focusedId}`);
    await page.click('#progression-editor-apply-button');
    await page.waitForTimeout(200);
    await page.check('#play-order-left-out-checkbox');
    leftOut = await leftOutState();
    check('checked, OK is enabled', !leftOut.okDisabled);
    await page.click('#play-order-left-out-ok-button');
    await page.waitForTimeout(1200);
    const applied = await page.evaluate(() => document.getElementById('status').textContent);
    check('OK applies the changes, creating the progression', applied.startsWith('Created a progression of 7 measures') &&
        !(await page.evaluate(() => document.getElementById('progression-editor-dialog').open)), applied);

    console.log('\n=== The tab ===');
    let tab = await tabState();
    for (const line of tab.meta) console.log(`  ${line}`);
    check('Metadata lists the sections, then the play order', tab.meta.includes('Sections - Verse, Refrain, Bridge') &&
        tab.meta.includes('Play order - Verse, Refrain, Verse, Refrain 2 times'), tab.meta.join(' | '));
    const length = tab.meta.find(line => line.startsWith('Length - '));
    check('Length adds the measures in play order', /^Length - 7 measures, .*; 12 measures in play order, /.test(length), length);
    check('the Progression list still shows each section once, as made',
        tab.progression.filter(line => line.startsWith('H4')).join(' / ') ===
            'H4 Before the first section, measures 1 to 2 / H4 Verse, measures 3 to 4 / H4 Refrain, measures 5 to 6 / H4 Bridge, measure 7',
        tab.progression.join(' / '));
    check('Play using play order is first in Measures to Play, unchecked', tab.playInOrder?.label === 'Play using play order' &&
        tab.playInOrder.first && !tab.playInOrder.checked, JSON.stringify(tab.playInOrder));

    console.log('\n=== Play using play order ===');
    await clickPanelButton('Add measure 5 to selection');
    await page.waitForTimeout(150);
    await page.evaluate(selector => {
        const box = [...document.querySelector(selector).querySelectorAll('input')].find(i => i.id.startsWith('audio-track-play-in-order-checkbox'));
        box.closest('details').open = true;
        box.click();
    }, VISIBLE_PANEL);
    await page.waitForTimeout(400);
    tab = await tabState();
    check('checked, the summary says so and First, Last and Section are disabled',
        tab.playInOrder.summary === 'Measures to Play - In play order' && tab.disabled.every(Boolean), JSON.stringify(tab));
    check('First and Last measure still show the selection', tab.firstValue === '5' && tab.lastValue === '5', `${tab.firstValue} ${tab.lastValue}`);
    let said = await whereAmI();
    check('Where Am I at the start: the measure before the first section', said.startsWith('Measure 1, before the first section, C, beat 1'), said);
    for (let i = 0; i < 4; i++) await clickPanelButton('Next Measure');
    said = await whereAmI();
    check('in a section: its own number, its section, and the entry', said.startsWith('Measure 5, Refrain, 2 of 4 in play order, C, beat 1'), said);
    for (let i = 0; i < 2; i++) await clickPanelButton('Next Measure');
    said = await whereAmI();
    check('a section played again keeps its own measure numbers', said.startsWith('Measure 3, Verse, 3 of 4 in play order, Am'), said);
    for (let i = 0; i < 5; i++) await clickPanelButton('Next Measure');
    said = await whereAmI();
    check('the whole song is twelve measures, ending the second time through the last Refrain',
        said.startsWith('Measure 6, Refrain, 4 of 4 in play order, time 2 of 2, G'), said);

    const addSaid = await tabAnnouncement(() => clickPanelButton('Add measure 2 to selection'));
    tab = await tabState();
    check('adding a measure to the selection turns it off, and says so',
        addSaid.startsWith('Play using play order is off.') && !tab.playInOrder.checked && !tab.disabled.some(Boolean), addSaid);
    check('and the selection is back, with the measure added', tab.firstValue === '2' && tab.lastValue === '5', `${tab.firstValue} ${tab.lastValue}`);

    console.log('\n=== Saving ===');
    await mkdir(folder, { recursive: true });
    const filePath = path.join(folder, 'Play Order.atex');
    await answerSaveDialogWith(filePath);
    const saved = await tabAnnouncement(async () => {
        await clickPanelButton('Save Progression');
        await page.waitForTimeout(1200);
    });
    check('saving says the section left out is gone', saved.startsWith('Saved as Play Order.') &&
        saved.includes('Bridge, left out of the play order, is no longer in the progression.'), saved);
    const text = await readFile(filePath, 'utf8');
    const labels = [...text.matchAll(/\\section \("([^"]+)"\)/g)].map(m => m[1]);
    check('the file writes the sections out in play order', labels.join(' ') === 'Verse Refrain Verse Refrain', labels.join(' '));
    check('the last Refrain once, inside repeat signs played twice', (text.match(/\\ro\b/g) ?? []).length === 1 &&
        (text.match(/\\rc 2\b/g) ?? []).length === 1 && text.lastIndexOf('\\ro') > text.lastIndexOf('\\section ("Verse")'), text);
    tab = await tabState();
    check('the tab no longer has the section left out', tab.meta.includes('Sections - Verse, Refrain') &&
        !tab.progression.some(line => line.includes('Bridge')), tab.progression.join(' / '));
    const focused = await page.evaluate(() => document.activeElement?.textContent);
    check('focus is on Save Progression in the rebuilt tab', focused === 'Save Progression', focused);

    console.log('\n=== Opening it again ===');
    await closeCurrentItem(page);
    await page.waitForTimeout(500);
    const openSaved = async name => {
        await runMenuCommand(page, 'open-progression');
        await page.waitForTimeout(1200);
        await page.evaluate(name => [...document.querySelectorAll('#progression-open-tree [role="treeitem"]')]
            .find(item => item.textContent === name).focus(), name);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1500);
    };
    await openSaved('Play Order');
    tab = await tabState();
    check('each section once, with the play order', tab.meta.includes('Sections - Verse, Refrain') &&
        tab.meta.includes('Play order - Verse, Refrain, Verse, Refrain 2 times') &&
        tab.progression.filter(line => line.startsWith('H4')).length === 3, `${tab.meta.join(' | ')} // ${tab.progression.join(' / ')}`);

    await clickPanelButton('Edit Progression');
    await page.waitForTimeout(800);
    await page.click('#progression-editor-play-order > summary');
    editor = await editorState();
    check('the editor opens with the play order and its count', editor.order.join(' | ') ===
        'Verse, 1 of 4 | Refrain, 2 of 4 | Verse, 3 of 4 | Refrain, 2 times, 4 of 4', editor.order.join(' | '));
    await page.click('#progression-editor-cancel-button');
    await page.waitForTimeout(300);
    await closeCurrentItem(page);
    await page.waitForTimeout(500);

    console.log('\n=== A file whose same-named sections differ ===');
    const lines = text.split('\n');
    const last = lines.findLastIndex(line => line.includes('\\section ("Refrain")'));
    const cNotes = lines[last].match(/\((?:\d+\.\d+ ?)+\)/)[0];
    const amNotes = lines.find(line => line.includes('\\section ("Verse")')).match(/\((?:\d+\.\d+ ?)+\)/)[0];
    lines[last] = lines[last].replaceAll(cNotes, amNotes).replace('ch "C"', 'ch "Am"');
    await writeFile(path.join(folder, 'Differing.atex'), lines.join('\n'));
    await openSaved('Differing');
    const status = await page.evaluate(() => document.getElementById('status').textContent);
    check('opening says what was renamed, and what saving does', status === 'Opened Differing. Renamed 1 section whose measures differ ' +
        'from an earlier section of the same name: Refrain 2. Saving writes this name to the file. To keep the file as it is, ' +
        'use Save As and choose a different file name.', status);
    tab = await tabState();
    check('the renamed section is its own, played in its place', tab.meta.includes('Sections - Verse, Refrain, Refrain 2') &&
        tab.meta.includes('Play order - Verse, Refrain, Verse, Refrain 2 2 times'), tab.meta.join(' | '));

    check('no errors on the page', consoleErrors.length === 0, consoleErrors.join(' ; '));
} catch (error) {
    failures++;
    console.log(`  FAIL  ${error.stack}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
