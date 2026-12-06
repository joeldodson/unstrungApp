// Checks that every bulleted list shown without bullets carries role="list". WebKit, so Safari and
// VoiceOver, drops a list's semantics when list-style is none, and the web version runs there.
// Chromium keeps them either way, so this is about the web version; the role does no harm in the app.
//
// Opens the places that build lists, then looks at every <ul> in the page: one whose computed
// list-style-type is none must have role="list", unless it has a role of its own (menu, listbox,
// tree, group). Lists with bullets are listed for information only. Added 2026-12-06; see
// docs/screen-reader-findings.md.
//
// A song file is optional; with one, its summary and track panels are checked too. Song files are
// kept outside the repository, so none is named here.
//
//   npm run build:renderer
//   node scripts/accessibility/verify-list-roles.mjs [--song <path to a Guitar Pro file>]

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, openSongFile, MENU } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};
const songIndex = process.argv.indexOf('--song');
const songPath = songIndex === -1 ? null : process.argv[songIndex + 1];

const { app, page, close } = await launchApp();
const settle = (ms = 600) => page.waitForTimeout(ms);
const closeDialogs = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
const menu = async (command, extra = {}) => {
    await page.evaluate(([name, attrs]) => {
        const selector = Object.entries(attrs).reduce((s, [k, v]) => `${s}[data-${k}="${v}"]`, `#app-menu-list [data-command="${name}"]`);
        const item = document.querySelector(selector);
        if (!item) throw new Error(`No menu item ${selector}`);
        item.click();
    }, [command, extra]);
    await settle();
};

/** Every <ul> in the page: where it is, its role, and whether it has bullets. */
const lists = () => page.evaluate(() => [...document.querySelectorAll('ul')].map(ul => {
    const where = [];
    for (let el = ul; el && el !== document.body && where.length < 4; el = el.parentElement) {
        if (el.id) { where.unshift(`#${el.id}`); break; }
        where.unshift(el.tagName.toLowerCase() + (el.classList.length ? `.${[...el.classList].join('.')}` : ''));
    }
    return {
        where: where.join(' > '),
        role: ul.getAttribute('role'),
        style: getComputedStyle(ul).listStyleType,
        items: ul.children.length,
        first: ul.firstElementChild?.textContent.trim().slice(0, 40) ?? ''
    };
}));

try {
    await settle(800);
    console.log('Opening the places that build lists');
    const helpDocuments = await page.evaluate(() =>
        [...document.querySelectorAll('#app-menu-list [data-command="help-document"]')].map(i => i.dataset.helpDocument));
    for (const name of helpDocuments) await menu('help-document', { 'help-document': name });
    console.log(`  ${helpDocuments.length} help documents`);

    await runMenuCommand(page, MENU.chordLibrary);
    await settle();
    await page.evaluate(() => {
        const input = document.getElementById('chords-search-input');
        input.focus();
        input.value = 'C';
        input.dispatchEvent(new Event('input'));
    });
    await settle(400);
    await page.evaluate(() => document.getElementById('chords-search-input').blur());
    await settle(800);
    console.log('  Chord Library, searched for C');

    for (const command of ['strumming-patterns', 'metronome', 'tuner']) {
        await menu(command);
        console.log(`  ${command}`);
    }

    await runMenuCommand(page, MENU.fretsToChord);
    await settle();
    await closeDialogs();
    console.log('  Frets to Chord');

    await runMenuCommand(page, MENU.chordPractice);
    await page.waitForSelector('#chord-practice-dialog[open]');
    await page.evaluate(() => [...document.querySelectorAll('#chord-practice-dialog button')]
        .find(b => b.textContent === 'Generate Progression').click());
    await settle(1000);
    console.log('  a generated progression');

    await runMenuCommand(page, MENU.practiceProgressions);
    await page.waitForSelector('#bipp-dialog[open]');
    await page.evaluate(() => document.querySelector('button.bipp').click());
    await settle(1000);
    console.log('  a built-in practice progression, with notes');

    await runMenuCommand(page, MENU.about);
    await settle();
    console.log('  About');

    if (songPath) {
        await closeDialogs();
        await openSongFile(app, path.basename(songPath), await readFile(songPath));
        await settle(3000);
        console.log('  a song file');
    } else {
        console.log('  no song file given, so no song panels');
    }

    const all = await lists();
    const bulletFree = all.filter(l => l.style === 'none');
    const ownRole = bulletFree.filter(l => l.role && l.role !== 'list');
    const marked = bulletFree.filter(l => l.role === 'list');
    const missing = bulletFree.filter(l => !l.role);
    console.log(`\n${all.length} lists: ${bulletFree.length} without bullets, ${marked.length} of them role="list", ` +
        `${ownRole.length} with a role of their own (${[...new Set(ownRole.map(l => l.role))].join(', ')}).`);
    for (const l of missing) console.log(`  no role: ${l.where}, ${l.items} items${l.first ? `, first "${l.first}"` : ''}`);
    check('every list without bullets has role="list" or a role of its own', missing.length === 0, `${missing.length} without`);
    check('lists with content were reached', marked.filter(l => l.items > 0).length >= 20, `${marked.filter(l => l.items > 0).length} with items`);

    const bulleted = all.filter(l => l.style !== 'none');
    console.log(`\nWith bullets, for information (${bulleted.length}):`);
    for (const l of bulleted) console.log(`  ${l.style}${l.role ? ` role=${l.role}` : ''}: ${l.where}, ${l.items} items`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
