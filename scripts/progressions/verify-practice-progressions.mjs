// Verifies the Built-in Practice Progressions dialog and opening a BiPP, against the real app: the
// menu item, the dialog's levels and progressions as disclosures, reaching and opening one by
// keyboard, the chord practice tab it opens (name, unsaved, tempo, Down Only, Play using play
// order, sections, notes), reopening the dialog on it, Escape, and saving it with the name offered
// and its play order written as repeat signs. See docs/built-in-practice-progressions.md.
//
// Runs on a scratch profile. The system Save dialog is replaced in the main process with one that
// answers a chosen path. Asserts on structure, names, focus and file contents, never on anything
// visual.
//
//   node scripts/progressions/verify-practice-progressions.mjs

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, MENU, VISIBLE_PANEL } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};

const { app, page, profile, close } = await launchApp();
const waitFor = async (test, tries = 50) => {
    for (let i = 0; i < tries; i++) {
        if (await page.evaluate(test)) return true;
        await page.waitForTimeout(100);
    }
    return false;
};

const dialogState = () => page.evaluate(() => {
    const dialog = document.getElementById('bipp-dialog');
    const levels = [...dialog.querySelectorAll('details.bipp-level')];
    const focused = document.activeElement;
    return {
        open: dialog.open,
        name: document.getElementById(dialog.getAttribute('aria-labelledby'))?.textContent,
        description: document.getElementById(dialog.getAttribute('aria-describedby'))?.textContent,
        levels: levels.map(level => ({
            summary: level.querySelector(':scope > summary').textContent,
            open: level.open,
            bipps: [...level.querySelectorAll('details.bipp')].map(b => ({
                id: b.dataset.bippId, summary: b.querySelector('summary').textContent, open: b.open
            }))
        })),
        focusedText: focused?.textContent ?? '',
        focusedTag: focused?.tagName ?? '',
        focusedBipp: focused?.closest('details.bipp')?.dataset.bippId ?? null
    };
});

const tabState = () => page.evaluate(selector => {
    const panel = document.querySelector(selector);
    if (!panel) return null;
    const input = prefix => [...panel.querySelectorAll('input, select')].find(c => c.id.startsWith(prefix));
    const pattern = [...panel.querySelectorAll('select')].find(s => document.querySelector(`label[for="${s.id}"]`)?.textContent === 'Strumming pattern');
    const progressionHeading = [...panel.querySelectorAll('h3')].find(h => h.textContent.startsWith('Progression ('));
    const sectionSelect = input('audio-track-section-select');
    return {
        heading: panel.querySelector('h2').textContent,
        tabName: document.querySelector('#open-items-list button[aria-current="true"]')?.textContent,
        progressionHeading: progressionHeading?.textContent,
        tempo: input('audio-track-tempo-input')?.value,
        playInOrder: input('audio-track-play-in-order-checkbox')?.checked,
        loop: input('audio-track-loop-checkbox')?.checked,
        times: input('audio-track-times-input')?.value,
        pattern: pattern?.selectedOptions[0]?.textContent,
        sections: sectionSelect ? [...sectionSelect.options].map(o => o.textContent) : [],
        notes: panel.querySelector('.progression-notes')?.textContent ?? '',
        meta: [...[...panel.querySelectorAll('ul')].find(ul => !ul.closest('details'))?.querySelectorAll('li') ?? []].map(li => li.textContent),
        // The Metadata line, "Chords from outside the key - none" or a count.
        outsideKey: [...panel.querySelectorAll('li')].map(li => li.textContent).find(t => t.startsWith('Chords from outside the key - '))?.slice(30) ?? null
    };
}, VISIBLE_PANEL);

try {
    console.log('\n=== The menu item ===');
    const menuItem = await page.evaluate(() => {
        const item = document.querySelector('#app-menu-list [data-command="practice-progressions"]');
        return { text: item?.textContent, role: item?.getAttribute('role'), menu: item?.closest('ul[role="menu"]')?.getAttribute('aria-label'),
            next: item?.closest('li').nextElementSibling?.querySelector('[role="menuitem"]')?.textContent };
    });
    check('Built-in Practice Progressions… in Chord Progressions, before Manually Create',
        menuItem.text === 'Built-in Practice Progressions…' && menuItem.role === 'menuitem' && menuItem.menu === 'Chord Progressions' &&
        menuItem.next === 'Manually Create Chord Progression…', JSON.stringify(menuItem));

    console.log('\n=== The dialog ===');
    await runMenuCommand(page, MENU.practiceProgressions);
    await waitFor(() => document.getElementById('bipp-dialog').open);
    let dialog = await dialogState();
    check('opens, named, with a description', dialog.open && dialog.name === 'Built-in Practice Progressions' &&
        dialog.description === 'Expand a level, then a progression, to read about it and open it.', JSON.stringify(dialog).slice(0, 300));
    check('three levels, collapsed, each saying how many progressions',
        dialog.levels.map(l => l.summary).join(' | ') ===
            'Level 1: Open major and minor chords, 9 progressions | Level 2: Sevenths, 9 progressions | Level 3: F and Bm, 8 progressions' &&
        dialog.levels.every(l => !l.open), dialog.levels.map(l => l.summary).join(' | '));
    check('focus starts on the first level', dialog.focusedTag === 'SUMMARY' && dialog.focusedText.startsWith('Level 1:'), dialog.focusedText);
    check('every progression is collapsed and named by key, chords and minutes',
        dialog.levels.every(l => l.bipps.every(b => !b.open && /^(Key of [A-G]( minor)?|Blues chords), [34] chords, 1[5-7] minutes$/.test(b.summary))),
        dialog.levels.flatMap(l => l.bipps.map(b => b.summary)).join(' | '));
    check('the first is Key of G, 3 chords, 17 minutes', dialog.levels[0].bipps[0].summary === 'Key of G, 3 chords, 17 minutes',
        dialog.levels[0].bipps[0].summary);

    console.log('\n=== By keyboard ===');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    dialog = await dialogState();
    check('enter expands the level, tab goes to its first progression', dialog.levels[0].open &&
        dialog.focusedText === 'Key of G, 3 chords, 17 minutes', dialog.focusedText);
    await page.keyboard.press('Enter');
    const details = await page.evaluate(() => {
        const bipp = document.querySelector('details.bipp[data-bipp-id="level-1-key-of-g-3"]');
        return {
            open: bipp.open,
            about: bipp.querySelector('p').textContent,
            sectionsLabel: bipp.querySelector('ul').getAttribute('aria-label'),
            sections: [...bipp.querySelectorAll('ul > li')].map(li => li.textContent),
            button: bipp.querySelector('button').textContent
        };
    });
    check('enter expands it: what it practises', details.open && details.about ===
        'Five sections of three chords in the key of G. Each changes chord on every measure, with every change between its chords both ways, ' +
        'and is played 7 times, 3 minutes 22 seconds. 16 minutes 48 seconds in all at 50 beats a minute.', details.about);
    check('a list named Sections, each with its chords in order', details.sectionsLabel === 'Sections' && details.sections.length === 5 &&
        details.sections[0] === 'G, C and D: G C D C G D, 7 times, 3 minutes 22 seconds', details.sections.join(' | '));
    await page.keyboard.press('Tab');
    dialog = await dialogState();
    check('tab goes to its Open button', dialog.focusedTag === 'BUTTON' && dialog.focusedText === 'Open Key of G, 3 chords', dialog.focusedText);

    console.log('\n=== Opening it ===');
    await page.keyboard.press('Enter');
    await waitFor(() => !document.getElementById('bipp-dialog').open && document.querySelector('#item-panels > section:not([hidden]) h2'));
    await page.waitForTimeout(300);
    const tab = await tabState();
    const status = await page.evaluate(() => document.getElementById('status').textContent);
    check('the dialog closes and the status says what opened', status === 'Opened Level 1, Key of G, 3 chords, 16 minutes 48 seconds. It is not saved yet.', status);
    check('the tab is named by it, with unsaved changes',
        tab.heading === 'Chord Practice - Level 1, Key of G, 3 chords (unsaved changes)' &&
        tab.tabName === 'Practice - Level 1, Key of G, 3 chords (unsaved changes)', `${tab.heading} / ${tab.tabName}`);
    check('30 measures', tab.progressionHeading === 'Progression (30 measures, unsaved changes)', tab.progressionHeading);
    check('at 50 beats a minute, Down Only, playing in play order', tab.tempo === '50' && tab.pattern?.startsWith('Down Only') && tab.playInOrder === true,
        JSON.stringify({ tempo: tab.tempo, pattern: tab.pattern, playInOrder: tab.playInOrder }));
    check('once through: Times to play 1, Loop unchecked', tab.times === '1' && tab.loop === false,
        JSON.stringify({ times: tab.times, loop: tab.loop }));
    check('its five sections in the Section dropdown', ['G, C and D', 'G, Em and C', 'G, Em and D', 'G, Am and D', 'G, Am and C']
        .every(name => tab.sections.some(option => option.startsWith(name))), tab.sections.join(' | '));
    check('its Notes name it and list the sections', tab.notes.includes('Level 1, Key of G, 3 chords, a built-in practice progression.') &&
        tab.notes.includes('G, C and D: G C D C G D, 7 times.'), tab.notes.slice(0, 200));
    const playOrderLine = tab.meta.find(line => line.startsWith('Play order - '));
    check('Metadata gives the play order with times', playOrderLine ===
        'Play order - G, C and D 7 times, G, Em and C 7 times, G, Em and D 7 times, G, Am and D 7 times, G, Am and C 7 times', playOrderLine);
    check('nothing is outside the key of G', tab.outsideKey === 'none', tab.outsideKey);

    console.log('\n=== Reopening the dialog ===');
    await runMenuCommand(page, MENU.practiceProgressions);
    await waitFor(() => document.getElementById('bipp-dialog').open);
    dialog = await dialogState();
    check('it reopens on the progression last opened, its level expanded', dialog.focusedBipp === 'level-1-key-of-g-3' &&
        dialog.focusedTag === 'SUMMARY' && dialog.levels[0].open, JSON.stringify({ focused: dialog.focusedBipp, tag: dialog.focusedTag }));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    check('escape closes it', !(await page.evaluate(() => document.getElementById('bipp-dialog').open)));

    console.log('\n=== The blues chords ===');
    await runMenuCommand(page, MENU.practiceProgressions);
    await waitFor(() => document.getElementById('bipp-dialog').open);
    await page.evaluate(() => {
        const bipp = document.querySelector('details.bipp[data-bipp-id="level-2-blues-chords-3"]');
        bipp.closest('details.bipp-level').open = true;
        bipp.open = true;
        bipp.querySelector('button').click();
    });
    await waitFor(() => !document.getElementById('bipp-dialog').open);
    await page.waitForTimeout(300);
    const blues = await tabState();
    check('opens in A major, four sections, the chords outside A marked so',
        blues.heading === 'Chord Practice - Level 2, Blues chords, 3 chords (unsaved changes)' &&
        blues.progressionHeading === 'Progression (24 measures, unsaved changes)' && Number(blues.outsideKey) > 0,
        `${blues.heading} / ${blues.progressionHeading} / ${blues.outsideKey}`);

    console.log('\n=== Saving ===');
    const target = path.join(profile, 'Documents', 'Unstrung', 'Progressions', 'blues.atex');
    await app.evaluate(({ dialog: electronDialog }, filePath) => {
        electronDialog.showSaveDialog = async (_window, options) => {
            globalThis.__saveDialogOffered = options?.defaultPath ?? null;
            return { canceled: false, filePath };
        };
    }, target);
    await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('button')]
        .find(b => b.textContent === 'Save Progression').click(), VISIBLE_PANEL);
    await waitFor(() => !document.querySelector('#item-panels > section:not([hidden]) h2').textContent.includes('unsaved'));
    const offered = path.basename(await app.evaluate(() => globalThis.__saveDialogOffered ?? ''));
    check('the Save dialog offers its name', offered.startsWith('Level 2, Blues chords, 3 chords'), offered);
    const saved = await tabState();
    check('saved, the tab takes the file\'s name', saved.heading === 'Chord Practice - blues', saved.heading);
    const text = await readFile(target, 'utf8');
    const sections = [...text.matchAll(/\\section \("([^"]+)"\)/g)].map(m => m[1]);
    check('the file has its four sections once each', sections.join(' | ') === 'A7, D7 and E7 | E7, A7 and B7 | G7, C7 and D7 | D7, G7 and A7',
        sections.join(' | '));
    check('each inside repeat signs, 8 times', (text.match(/\\ro/g) ?? []).length === 4 && (text.match(/\\rc 8/g) ?? []).length === 4,
        `${(text.match(/\\ro/g) ?? []).length} \\ro, ${(text.match(/\\rc 8/g) ?? []).length} \\rc 8`);
    check('at 50 beats a minute', /\\tempo 50\b/.test(text), text.match(/\\tempo \S+/)?.[0]);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
