// Checks saving in the desktop app when something goes wrong or two saves meet: one after another to
// the same file, a write that fails, a name given without its extension over a file that exists, a
// strumming pattern that cannot be stored, and a chosen folder that has gone. See `writeFileAtomically`
// in src/main/main.js. Findings 2, 5 and 12 of docs/unstrungApp-code-review-astra63.html.
//
// Drives the Electron app on a scratch profile. The system dialogs cannot be driven, so they are
// answered in the main process, and writes are held or failed there too.
//
//   npm run build:renderer
//   node scripts/progressions/verify-save-failures.mjs

import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, MENU } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};

const { app, page, profile, close } = await launchApp();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const folder = path.join(profile, 'Documents', 'Unstrung', 'Progressions');
const target = path.join(folder, 'Two Saves.atex');

/** Saves through the page's own way to the main process. The message where it fails. */
const save = (text, filePath = null) => page.evaluate(request => window.unstrung.saveProgression(request)
    .then(result => result?.filePath ?? 'cancelled', error => `failed: ${error.message}`), { text, filePath, suggestedName: 'Two Saves' });
const files = async () => (await readdir(folder)).sort().join(', ');
const answerSaveDialogWith = filePath => app.evaluate(({ dialog }, answer) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: answer });
}, filePath);

try {
    await mkdir(folder, { recursive: true });
    // Every write and rename goes through these, so they can be held back or refused.
    await app.evaluate(() => {
        const fs = process.mainModule.require('node:fs/promises');
        globalThis.__writes = { active: 0, most: 0, slow: 0, failRename: false };
        const { writeFile: write, rename } = fs;
        fs.writeFile = async (...args) => {
            const w = globalThis.__writes;
            w.most = Math.max(w.most, ++w.active);
            // The first of several takes longest, so without a queue it would finish last.
            const wait = w.slow;
            w.slow = Math.max(0, w.slow - 150);
            await new Promise(resolve => setTimeout(resolve, wait));
            try { return await write(...args); } finally { w.active--; }
        };
        fs.rename = async (...args) => {
            if (globalThis.__writes.failRename) throw Object.assign(new Error('EPERM: it is in use'), { code: 'EPERM' });
            return rename(...args);
        };
    });

    console.log('Three saves of one file at once');
    await answerSaveDialogWith(target);
    check('the first save makes the file', await save('first') === target);
    await app.evaluate(() => { Object.assign(globalThis.__writes, { most: 0, slow: 300 }); });
    const results = await Promise.all(['a long second version', 'third', 'last'].map(text => save(text, target)));
    check('all are saved', results.every(result => result === target), results.join(' | '));
    check('one at a time, the last one left', await readFile(target, 'utf8') === 'last' &&
        await app.evaluate(() => globalThis.__writes.most) === 1, await readFile(target, 'utf8'));
    check('with nothing else left in the folder', await files() === 'Two Saves.atex', await files());

    console.log('\nA write that fails');
    await app.evaluate(() => { globalThis.__writes.failRename = true; });
    const failed = await save('lost', target);
    check('is reported', /^failed: .*in use/.test(failed), failed);
    check('leaves the file as it was, and nothing beside it',
        await readFile(target, 'utf8') === 'last' && await files() === 'Two Saves.atex', await files());
    const kept = await page.evaluate(async () => {
        const said = await window.unstrung.saveStrummingPatterns([{ name: 'Mine', timeSignature: '4/4', text: 'D D D D' }])
            .then(() => 'saved', () => 'failed');
        return `${said}, ${(await window.unstrung.getSettings()).strummingPatterns.length} kept`;
    });
    check('a strumming pattern that cannot be stored is not kept as if it were', kept === 'failed, 0 kept', kept);
    await app.evaluate(() => { globalThis.__writes.failRename = false; });
    check('and the next save works', await save('after', target) === target && await readFile(target, 'utf8') === 'after');

    console.log('\nA name typed with another extension');
    await writeFile(path.join(folder, 'notes.txt.atex'), 'keep me', 'utf8');
    await answerSaveDialogWith(path.join(folder, 'notes.txt'));
    const answer = response => app.evaluate(({ dialog }, r) => {
        dialog.showMessageBox = async (_window, options) => { globalThis.__asked = options.message; return { response: r }; };
    }, response);
    await answer(1);
    const cancelled = await save('replaced');
    check('asks before replacing the file it becomes', await app.evaluate(() => globalThis.__asked) === 'notes.txt.atex already exists. Replace it?');
    check('and Cancel leaves it', cancelled === 'cancelled' && await readFile(path.join(folder, 'notes.txt.atex'), 'utf8') === 'keep me', cancelled);
    await answer(0);
    await save('replaced');
    check('and Replace replaces it', await readFile(path.join(folder, 'notes.txt.atex'), 'utf8') === 'replaced');

    console.log('\nA chosen folder that has gone');
    const chosen = path.join(profile, 'Songs');
    await mkdir(chosen);
    await page.evaluate(dir => window.unstrung.saveProgressionsDirectory(dir), chosen);
    await rm(chosen, { recursive: true });
    await runMenuCommand(page, MENU.openProgression);
    await page.waitForSelector('#progression-open-dialog[open]');
    const said = await page.evaluate(() => document.getElementById('progression-open-dialog').getAttribute('aria-describedby')
        .split(' ').map(id => document.getElementById(id).textContent.trim()).join(' '));
    check('Open Saved Progression says so, not that nothing is saved',
        said === `The folder ${chosen} was not found. Choose another folder in Settings, or try again.`, said);

    check('no errors on the page', errors.length === 0, errors.join(' | '));
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
