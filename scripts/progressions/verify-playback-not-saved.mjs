// Checks how a progression's Playback Settings say they are not saved (Might fix 2 in
// docs/eyesunstrung-review-astra63-assessment.md):
//
// - The line comes straight after the Playback Settings heading, for a progression and not a song.
// - The status bar says it at the first change to a setting, and never again, in any progression.
// - The playback keys and the buttons under Playback Controls do not count as a change.
//
// Drives the Electron app on a scratch profile, judged from the DOM and the status bar.
//
//   npm run build:renderer
//   node scripts/progressions/verify-playback-not-saved.mjs

import { launchApp, openSongFile, runMenuCommand, MENU, VISIBLE_PANEL } from '../lib/app-ui.mjs';

const LINE = 'These changes do not affect the saved progression. To persist changes, use Edit Progression.';
let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};

const { app, page, close } = await launchApp();
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));

const panel = page.locator(VISIBLE_PANEL);
const afterHeading = () => page.evaluate(selector => [...document.querySelectorAll(`${selector} h3`)]
    .find(h => h.textContent === 'Playback Settings').nextElementSibling.textContent, VISIBLE_PANEL);
/** The status bar after `action`, emptied before it. */
const said = async action => {
    await page.evaluate(() => { document.getElementById('status').textContent = ''; });
    await action();
    await page.waitForTimeout(300);
    return page.locator('#status').textContent();
};
const generate = async () => {
    await runMenuCommand(page, MENU.chordPractice);
    await page.click('#chord-practice-generate-button');
    await page.waitForFunction(() => !document.getElementById('chord-practice-dialog').open);
    await page.waitForTimeout(500);
};

try {
    const bar = '(3.6 2.5 0.4 0.3 0.2 3.1).4 '.repeat(4);
    await openSongFile(app, 'Song.atex', Buffer.from(`\\title "Song"\n.\n${bar}| ${bar}\n`, 'utf8'));
    await page.waitForSelector(`${VISIBLE_PANEL} details.track-region`);
    await page.evaluate(selector => { document.querySelector(selector).open = true; }, `${VISIBLE_PANEL} details.track-region`);
    await page.waitForSelector(`${VISIBLE_PANEL} .audio-track`);
    check('a song has no such line', await afterHeading() !== LINE);
    check('and changing its settings does not say it',
        await said(() => panel.getByLabel('Loop', { exact: true }).click()) === '');

    await generate();
    check('a progression has it straight after the heading', await afterHeading() === LINE, await afterHeading());

    const loop = panel.getByLabel('Loop', { exact: true });
    const before = await loop.isChecked();
    await panel.getByRole('button', { name: 'Edit Progression', exact: true }).focus();
    const keys = await said(async () => { for (const key of ['s', 'f', 'd', 'm', 'm', 'l']) await page.keyboard.press(key); });
    check('the playback keys do not say it', keys === '' && await loop.isChecked() !== before, keys);
    const buttons = await said(async () => {
        for (const name of ['Slower', 'Faster', 'Default Tempo']) await panel.getByRole('button', { name, exact: true }).click();
    });
    check('nor do the tempo buttons', buttons === '', buttons);

    const pattern = panel.getByLabel('Strumming pattern', { exact: true });
    const choose = index => pattern.evaluate((select, i) => select.options[i].value, index).then(value => pattern.selectOption(value));
    const first = await said(() => choose(1));
    check('the first change does', first === LINE, first);
    const second = await said(async () => { await choose(2); await loop.click(); });
    check('the next ones do not', second === '', second);
    await generate();
    const other = await said(() => panel.getByLabel('Loop', { exact: true }).click());
    check('nor does one in another progression, which still has the line', other === '' && await afterHeading() === LINE, other);
    check('no errors on the page', errors.length === 0, errors.join(' | '));
} catch (error) {
    failures++;
    console.log(`  FAIL  stopped early: ${error.message}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED.`);
process.exitCode = failures === 0 ? 0 : 1;
