// Verifies that no two open items have the same name: a second one is numbered, in the list of open
// items, on its Close button, in its own heading and in the window title. Songs and progressions here,
// a progression being renamed as it is changed and saved; exercises in
// scripts/exercises/verify-chord-recall.mjs. See setItemLabel in src/renderer/renderer.js.
//
//   npm run build:renderer
//   node scripts/accessibility/verify-item-names.mjs

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { APP_DIR, ITEM_BUTTONS, MENU, VISIBLE_PANEL, launchApp, openSongFile, runMenuCommand } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};

const { app, page, profile, close } = await launchApp();
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));

/** Every open item's name, newest first. */
const names = () => page.evaluate(selector => [...document.querySelectorAll(selector)].map(b => b.textContent), ITEM_BUTTONS);
/** The item being shown, everywhere its name is. */
const shown = () => page.evaluate(selector => {
    const panel = document.querySelector(selector);
    const button = document.getElementById(panel.getAttribute('aria-labelledby'));
    return {
        name: button.textContent, close: button.closest('li').querySelector('.close-item').getAttribute('aria-label'),
        title: document.title, heading: panel.querySelector('h2')?.textContent
    };
}, VISIBLE_PANEL);
const waitForItems = count => page.waitForFunction(([selector, count]) =>
    document.querySelectorAll(selector).length === count, [ITEM_BUTTONS, count]);
const press = name => page.evaluate(([selector, name]) =>
    [...document.querySelectorAll(`${selector} button`)].find(b => b.textContent === name).click(), [VISIBLE_PANEL, name]);
const generate = async () => {
    const open = (await names()).length;
    await runMenuCommand(page, MENU.chordPractice);
    await page.waitForSelector('#chord-practice-dialog[open]');
    await page.selectOption('#chord-practice-key-select', 'C|major');
    await page.click('#chord-practice-generate-button');
    await waitForItems(open + 1);
    return shown();
};
/** Saves the progression shown as `file`, in place of the system's Save dialog. */
const saveAs = async file => {
    await app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, path.join(profile, file));
    await press('Save Progression As');
    await page.waitForFunction(([selector, name]) => document.querySelector(`${selector} h2`).textContent.includes(name),
        [VISIBLE_PANEL, path.basename(file, '.atex')]);
    return shown();
};

try {
    console.log('Songs');
    const file = path.join(APP_DIR, 'scripts', 'test-songs', 'Rhythm.gp');
    for (let i = 0; i < 2; i++) await openSongFile(app, 'Rhythm.gp', await readFile(file));
    await waitForItems(2);
    check('a song opened twice', (await names()).join(' | ') === 'Rhythm.gp - 1 | Rhythm.gp', (await names()).join(' | '));

    console.log('Progressions');
    let item = await generate();
    check('the first in a key has its name alone', item.name === 'Practice - C major' && item.heading === 'Chord Practice - C major', JSON.stringify(item));
    item = await generate();
    check('the second is numbered, in every place', item.name === 'Practice - C major - 1' && item.close === 'Close Practice - C major - 1' &&
        item.heading === 'Chord Practice - C major - 1' && item.title === 'unstrung - Practice - C major - 1', JSON.stringify(item));

    await press('Edit Progression');
    await page.waitForSelector('#progression-editor-dialog[open]');
    await page.click('#progression-editor-duplicate-button');
    await page.click('#progression-editor-apply-button');
    await page.waitForFunction(selector => document.querySelector(`${selector} h2`).textContent.includes('unsaved'), VISIBLE_PANEL);
    item = await shown();
    check('changed, it keeps its number, before the unsaved changes', item.name === 'Practice - C major - 1 (unsaved changes)' &&
        item.heading === 'Chord Practice - C major - 1 (unsaved changes)', JSON.stringify(item));

    item = await saveAs('Blue Tune.atex');
    check('saved, it has the file\'s name and no number', item.name === 'Practice - Blue Tune' && item.heading === 'Chord Practice - Blue Tune',
        JSON.stringify(item));
    item = await generate();
    check('so the next is numbered 1 again', item.name === 'Practice - C major - 1', JSON.stringify(item));
    check('no two items have the same name', new Set(await names()).size === (await names()).length, (await names()).join(' | '));

    check('no errors on the page', errors.length === 0, errors.join(' ; '));
} catch (error) {
    failures++;
    console.log(`  FAIL  stopped early: ${error.stack}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
