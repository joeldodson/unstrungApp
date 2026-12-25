// Verifies the Built-in Practice Progressions dialog and opening a BiPP, against the real app: the
// menu item, the dialog's explanation, its levels as disclosures holding a list of buttons, opening one by
// keyboard, the chord practice tab it opens (name, not unsaved, tempo, Down Only, Play using play
// order, sections, notes), reopening the dialog on it, Escape, saving it with the name offered and
// its play order written as repeat signs, closing one unchanged without a question, and an edit
// marking one unsaved. See docs/built-in-practice-progressions.md.
//
// Runs on a scratch profile. The system Save dialog is replaced in the main process with one that
// answers a chosen path. Asserts on structure, names, focus and file contents, never on anything
// visual.
//
//   node scripts/progressions/verify-practice-progressions.mjs

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, closeCurrentItem, openItemCount, MENU, VISIBLE_PANEL } from '../lib/app-ui.mjs';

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
            bipps: [...level.querySelectorAll('button.bipp')].map(b => ({ id: b.dataset.bippId, label: b.textContent }))
        })),
        focusedText: focused?.textContent ?? '',
        focusedTag: focused?.tagName ?? '',
        focusedBipp: focused?.dataset.bippId ?? null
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
        dialog.description === 'Expand a level, then press a progression\'s button to open it.', JSON.stringify(dialog).slice(0, 300));
    const about = await page.evaluate(() => {
        const details = document.getElementById('bipp-about');
        return {
            open: details.open,
            summary: details.querySelector('summary').textContent,
            before: details.nextElementSibling?.id,
            text: [...details.querySelectorAll('p')].map(p => p.textContent.replace(/\s+/g, ' ').trim())
        };
    });
    check('How Built-in Practice Progressions Work comes first, collapsed', !about.open &&
        about.summary === 'How Built-in Practice Progressions Work' && about.before === 'bipp-levels', JSON.stringify(about));
    check('it says what they are, how long, where they open and that they can be saved', about.text.join(' | ') ===
        'Each progression works on a set of chords. It\'s made of sections, and each section is a short progression of 3 or 4 of those chords, played over and over. | ' +
        'A progression lasts 21 to 22 minutes, in 4/4 time at 50 beats a minute. | ' +
        'It opens in a chord progression tab, as though unstrung had generated it for you. | ' +
        'You can edit and save any of them to make your own version.', about.text.join(' | '));
    check('focus starts on it', dialog.focusedTag === 'SUMMARY' && dialog.focusedText === 'How Built-in Practice Progressions Work', dialog.focusedText);
    check('three levels, collapsed, each saying how many progressions',
        dialog.levels.map(l => l.summary).join(' | ') ===
            'Level 1: Open major and minor chords, 10 progressions | Level 2: Sevenths, 9 progressions | Level 3: F and Bm, 8 progressions' &&
        dialog.levels.every(l => !l.open), dialog.levels.map(l => l.summary).join(' | '));
    const labels = dialog.levels.flatMap(l => l.bipps.map(b => b.label));
    check('every progression is a button named by its chords and how many per section',
        labels.length === 27 && labels.every(label => /^Chords: [A-G][^,]*(, [A-G][^,]*)* and [A-G]\w*, [34] per section$/.test(label)),
        labels.find(label => !/^Chords: .+ and .+, [34] per section$/.test(label)) ?? `${labels.length} buttons`);
    check('no two in a level named alike', dialog.levels.every(l => new Set(l.bipps.map(b => b.label)).size === l.bipps.length));
    check('the first is Chords: G, Am, C, D and Em, 3 per section', labels[0] === 'Chords: G, Am, C, D and Em, 3 per section', labels[0]);
    // Alphabetical from the key's root, so E minor's chords, the same as G's, read differently.
    const labelOf = id => dialog.levels.flatMap(l => l.bipps).find(b => b.id === id)?.label;
    check('chords in alphabetical order from the key: E minor starts on Em',
        labelOf('level-1-key-of-e-minor-3') === 'Chords: Em, G, Am, C and D, 3 per section', labelOf('level-1-key-of-e-minor-3'));
    check('the Blues chords start on A7, the key they open in',
        labelOf('level-2-blues-chords-3') === 'Chords: A7, B7, C7, D7, E7 and G7, 3 per section', labelOf('level-2-blues-chords-3'));

    console.log('\n=== The lists of progressions ===');
    const lists = await page.evaluate(() => [...document.querySelectorAll('#bipp-dialog ul.bipp-list')].map(list => ({
        style: getComputedStyle(list).listStyleType,
        role: list.getAttribute('role'),
        items: [...list.children].map(li => ({
            tag: li.tagName, children: [...li.childNodes].map(n => n.nodeType === 1 ? n.tagName : `#${n.nodeType}`).join(' ')
        }))
    })));
    check('three lists, no bullets, role list', lists.length === 3 && lists.every(l => l.style === 'none' && l.role === 'list'),
        lists.map(l => `${l.style} ${l.role}`).join(', '));
    check('each list item holds its button and nothing else',
        lists.every(l => l.items.every(item => item.tag === 'LI' && item.children === 'BUTTON')),
        JSON.stringify(lists.flatMap(l => l.items).find(item => item.children !== 'BUTTON')));
    // The accessibility tree Chromium gives NVDA: the first list item, which should hold only the
    // button, with no list marker before it.
    const cdp = await page.context().newCDPSession(page);
    await page.evaluate(() => { document.querySelector('details.bipp-level').open = true; });
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const byId = new Map(nodes.map(node => [node.nodeId, node]));
    const roleTree = id => {
        const node = byId.get(id);
        if (!node) return '';
        const kids = (node.childIds ?? []).map(roleTree).filter(Boolean);
        if (node.ignored) return kids.join(' ');
        return `${node.role?.value}${kids.length ? `[${kids.join(' ')}]` : ''}`;
    };
    const firstButton = nodes.find(node => node.role?.value === 'button' && node.name?.value === 'Chords: G, Am, C, D and Em, 3 per section');
    const firstItem = firstButton && nodes.find(node => node.role?.value === 'listitem' && roleTree(node.nodeId).includes('button') &&
        (node.childIds ?? []).includes(firstButton.nodeId));
    const itemTree = firstItem ? roleTree(firstItem.nodeId) : null;
    console.log(`        first list item: ${itemTree}`);
    check('in the accessibility tree, the list item holds only the button', itemTree === 'listitem[button[StaticText[InlineTextBox]]]', itemTree);
    await page.evaluate(() => { document.querySelector('details.bipp-level').open = false; });
    await cdp.detach();

    console.log('\n=== By keyboard ===');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    dialog = await dialogState();
    check('tab to the first level, enter expands it, tab goes to its first progression', dialog.levels[0].open &&
        dialog.focusedTag === 'BUTTON' && dialog.focusedBipp === 'level-1-key-of-g-3', dialog.focusedText);

    console.log('\n=== Opening it ===');
    await page.keyboard.press('Enter');
    await waitFor(() => !document.getElementById('bipp-dialog').open && document.querySelector('#item-panels > section:not([hidden]) h2'));
    await page.waitForTimeout(300);
    const tab = await tabState();
    const status = await page.evaluate(() => document.getElementById('status').textContent);
    check('the dialog closes and the status says what opened', status === 'Opened Level 1, Key of G, 3 chords, 21 minutes 36 seconds.', status);
    check('the tab is named by it, not marked unsaved',
        tab.heading === 'Chord Practice - Level 1, Key of G, 3 chords' &&
        tab.tabName === 'Practice - Level 1, Key of G, 3 chords', `${tab.heading} / ${tab.tabName}`);
    check('30 measures', tab.progressionHeading === 'Progression (30 measures)', tab.progressionHeading);
    check('at 50 beats a minute, Down Only, playing in play order', tab.tempo === '50' && tab.pattern?.startsWith('Down Only') && tab.playInOrder === true,
        JSON.stringify({ tempo: tab.tempo, pattern: tab.pattern, playInOrder: tab.playInOrder }));
    check('once through: Times to play 1, Loop unchecked', tab.times === '1' && tab.loop === false,
        JSON.stringify({ times: tab.times, loop: tab.loop }));
    check('its five sections in the Section dropdown', ['G, C and D', 'G, Em and C', 'G, Em and D', 'G, Am and D', 'G, Am and C']
        .every(name => tab.sections.some(option => option.startsWith(name))), tab.sections.join(' | '));
    check('its Notes name it and list the sections', tab.notes.includes('Level 1, Key of G, 3 chords, a built-in practice progression.') &&
        tab.notes.includes('G, C and D: G C D C G D, 9 times.'), tab.notes.slice(0, 200));
    const playOrderLine = tab.meta.find(line => line.startsWith('Play order - '));
    check('Metadata gives the play order with times', playOrderLine ===
        'Play order - G, C and D 9 times, G, Em and C 9 times, G, Em and D 9 times, G, Am and D 9 times, G, Am and C 9 times', playOrderLine);
    check('nothing is outside the key of G', tab.outsideKey === 'none', tab.outsideKey);

    console.log('\n=== Reopening the dialog ===');
    await runMenuCommand(page, MENU.practiceProgressions);
    await waitFor(() => document.getElementById('bipp-dialog').open);
    dialog = await dialogState();
    check('it reopens on the progression last opened, its level expanded', dialog.focusedBipp === 'level-1-key-of-g-3' &&
        dialog.focusedTag === 'BUTTON' && dialog.levels[0].open, JSON.stringify({ focused: dialog.focusedBipp, tag: dialog.focusedTag }));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    check('escape closes it', !(await page.evaluate(() => document.getElementById('bipp-dialog').open)));

    console.log('\n=== The blues chords ===');
    await runMenuCommand(page, MENU.practiceProgressions);
    await waitFor(() => document.getElementById('bipp-dialog').open);
    await page.evaluate(() => {
        const bipp = document.querySelector('button.bipp[data-bipp-id="level-2-blues-chords-3"]');
        bipp.closest('details.bipp-level').open = true;
        bipp.click();
    });
    await waitFor(() => !document.getElementById('bipp-dialog').open);
    await page.waitForTimeout(300);
    const blues = await tabState();
    check('opens in A major, four sections, the chords outside A marked so',
        blues.heading === 'Chord Practice - Level 2, Blues chords, 3 chords' &&
        blues.progressionHeading === 'Progression (24 measures)' && Number(blues.outsideKey) > 0,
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
    await waitFor(() => document.querySelector('#item-panels > section:not([hidden]) h2').textContent === 'Chord Practice - blues');
    const offered = path.basename(await app.evaluate(() => globalThis.__saveDialogOffered ?? ''));
    check('the Save dialog offers its name', offered.startsWith('Level 2, Blues chords, 3 chords'), offered);
    const saved = await tabState();
    check('saved, the tab takes the file\'s name', saved.heading === 'Chord Practice - blues', saved.heading);
    const text = await readFile(target, 'utf8');
    const sections = [...text.matchAll(/\\section \("([^"]+)"\)/g)].map(m => m[1]);
    check('the file has its four sections once each', sections.join(' | ') === 'A7, D7 and E7 | E7, A7 and B7 | G7, C7 and D7 | D7, G7 and A7',
        sections.join(' | '));
    check('each inside repeat signs, 11 times', (text.match(/\\ro/g) ?? []).length === 4 && (text.match(/\\rc 11/g) ?? []).length === 4,
        `${(text.match(/\\ro/g) ?? []).length} \\ro, ${(text.match(/\\rc 11/g) ?? []).length} \\rc 11`);
    check('at 50 beats a minute', /\\tempo 50\b/.test(text), text.match(/\\tempo \S+/)?.[0]);

    const openBippById = id => page.evaluate(bippId => {
        const bipp = document.querySelector(`button.bipp[data-bipp-id="${bippId}"]`);
        bipp.closest('details.bipp-level').open = true;
        bipp.click();
    }, id);

    console.log('\n=== The key of A ===');
    await runMenuCommand(page, MENU.practiceProgressions);
    await waitFor(() => document.getElementById('bipp-dialog').open);
    await openBippById('level-1-key-of-a-3');
    await waitFor(() => !document.getElementById('bipp-dialog').open);
    await page.waitForTimeout(300);
    const keyOfA = await tabState();
    check('opens in A major, five sections, the chords outside A marked so',
        keyOfA.heading === 'Chord Practice - Level 1, Key of A, 3 chords' &&
        keyOfA.progressionHeading === 'Progression (30 measures)' && Number(keyOfA.outsideKey) > 0,
        `${keyOfA.heading} / ${keyOfA.progressionHeading} / ${keyOfA.outsideKey}`);

    console.log('\n=== Closing one unchanged ===');
    await runMenuCommand(page, MENU.practiceProgressions);
    await waitFor(() => document.getElementById('bipp-dialog').open);
    await openBippById('level-3-key-of-c-3');
    await waitFor(() => !document.getElementById('bipp-dialog').open);
    await page.waitForTimeout(300);
    const before = await openItemCount(page);
    await closeCurrentItem(page);
    await page.waitForTimeout(300);
    const closing = await page.evaluate(() => ({
        asked: document.getElementById('unsaved-dialog').open,
        status: document.getElementById('status').textContent
    }));
    check('it closes without asking about unsaved changes', !closing.asked && (await openItemCount(page)) === before - 1 &&
        closing.status === 'Closed "Practice - Level 3, Key of C, 3 chords".', JSON.stringify(closing));

    console.log('\n=== Editing one ===');
    await runMenuCommand(page, MENU.practiceProgressions);
    await waitFor(() => document.getElementById('bipp-dialog').open);
    await openBippById('level-1-key-of-c-3');
    await waitFor(() => !document.getElementById('bipp-dialog').open);
    await page.waitForTimeout(300);
    await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('button')]
        .find(b => b.textContent === 'Edit Progression').click(), VISIBLE_PANEL);
    await waitFor(() => document.getElementById('progression-editor-dialog').open);
    await page.waitForTimeout(500);
    await page.click('#progression-editor-remove-button');
    await page.click('#progression-editor-apply-button');
    await waitFor(() => !document.getElementById('progression-editor-dialog').open);
    await page.waitForTimeout(300);
    const edited = await tabState();
    check('an applied edit marks it unsaved, still under its name',
        edited.heading === 'Chord Practice - Level 1, Key of C, 3 chords (unsaved changes)' &&
        edited.progressionHeading === 'Progression (29 measures, unsaved changes)', `${edited.heading} / ${edited.progressionHeading}`);
    await closeCurrentItem(page);
    await waitFor(() => document.getElementById('unsaved-dialog').open);
    const asked = await page.evaluate(() => ({
        open: document.getElementById('unsaved-dialog').open,
        message: document.getElementById('unsaved-dialog-message').textContent
    }));
    check('closing it then asks', asked.open && asked.message.endsWith('has unsaved changes. Save them before closing it?'), JSON.stringify(asked));
    await page.click('#unsaved-dialog-cancel-button');
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
