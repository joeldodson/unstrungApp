// Verifies a progression's notes and instructions against the real app: the editor's Notes and
// Instructions disclosures and their fields, the Notes and Instructions section of the progression's
// item with its Markdown, saving as \notices and \instructions, opening again, and the saved file
// opened as a song, where Song Summary shows them. See docs/progression-instructions.md.
//
// Runs on a scratch profile (UNSTRUNG_TEST_PROFILE). The system Save dialog is replaced in the main
// process with one that answers a chosen path; everything after it is the real code.
//
// Asserts on structure, names, focus and file contents. The one style read is the list marker,
// which Joel asked to be none.
//
//   node scripts/progressions/verify-progression-instructions.mjs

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

const CHANGES = 'There are changes. Press Cancel to discard them, or apply them first.';

const editorState = () => page.evaluate(() => {
    const part = id => {
        const details = document.getElementById(`progression-editor-${id}`);
        const input = document.getElementById(`progression-editor-${id}-input`);
        return {
            open: details.open,
            summary: details.querySelector('summary').textContent,
            previousId: details.previousElementSibling?.id ?? '',
            label: document.querySelector(`label[for="${input.id}"]`)?.textContent,
            tag: input.tagName,
            value: input.value
        };
    };
    return {
        dialogOpen: document.getElementById('progression-editor-dialog').open,
        notes: part('notes'),
        instructions: part('instructions'),
        status: document.getElementById('progression-editor-status').textContent,
        focusedId: document.activeElement?.id ?? ''
    };
});

/**
 * The visible panel's top-level parts up to the Progression heading, with the Markdown bodies
 * opened up: each heading, paragraph, list item and link as a line.
 */
const tabState = () => page.evaluate(selector => {
    const panel = document.querySelector(selector);
    const container = panel.querySelector('h2').parentElement;
    const lines = [];
    const describe = el => {
        if (/^H[1-6]$/.test(el.tagName) || el.tagName === 'P') lines.push(`${el.tagName} ${el.textContent}`);
        else if (el.tagName === 'UL' && el.closest('.progression-notes')) {
            lines.push(`UL marker ${getComputedStyle(el).listStyleType}`);
            for (const li of el.children) {
                const link = li.querySelector('a');
                lines.push(`LI ${li.textContent.trim()}${link ? ` -> ${link.getAttribute('href')}` : ''}`);
            }
        } else if (el.tagName === 'UL') lines.push('UL');
    };
    for (const el of container.children) {
        if (el.tagName === 'H3' && el.textContent.startsWith('Progression (')) break;
        if (el.classList.contains('progression-notes')) for (const child of el.children) describe(child);
        else describe(el);
    }
    return lines;
}, VISIBLE_PANEL);

const clickPanelButton = name => page.evaluate(([selector, text]) => [...document.querySelector(selector).querySelectorAll('button')]
    .find(b => b.textContent === text).click(), [VISIBLE_PANEL, name]);

/** Replaces what a field holds with `lines`, typed with enter between them. */
async function typeLines(id, lines) {
    await page.focus(`#progression-editor-${id}-input`);
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    for (const [index, line] of lines.entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        if (line) await page.keyboard.type(line);
    }
}

try {
    console.log('=== The editor ===');
    await runMenuCommand(page, 'new-progression');
    await page.waitForTimeout(1000);
    let editor = await editorState();
    check('Notes, collapsed, after Strumming for Some Measures',
        !editor.notes.open && editor.notes.summary === 'Notes' && editor.notes.previousId === 'progression-editor-measure-strumming',
        JSON.stringify(editor.notes));
    check('Instructions, collapsed, after Notes',
        !editor.instructions.open && editor.instructions.summary === 'Instructions' && editor.instructions.previousId === 'progression-editor-notes',
        JSON.stringify(editor.instructions));
    check('each holds a labelled text area', editor.notes.tag === 'TEXTAREA' && editor.notes.label === 'Notes on this progression' &&
        editor.instructions.tag === 'TEXTAREA' && editor.instructions.label === 'Instructions for playing this progression',
        `${editor.notes.label} / ${editor.instructions.label}`);
    await page.click('#progression-editor-notes > summary');
    await typeLines('notes', ['Something']);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('notes alone are a change Escape will not throw away', editor.dialogOpen && editor.status === CHANGES, editor.status);
    await page.click('#progression-editor-cancel-button');
    await page.waitForTimeout(300);

    console.log('\n=== Making a progression with notes and instructions ===');
    await runMenuCommand(page, 'new-progression');
    await page.waitForTimeout(1000);
    editor = await editorState();
    check('a new progression starts with both empty and collapsed',
        !editor.notes.open && !editor.instructions.open && editor.notes.value === '' && editor.instructions.value === '', JSON.stringify(editor));
    await page.selectOption('#progression-editor-key-select', 'A|major');
    await page.focus('#progression-editor-chord-input');
    await page.keyboard.type('A');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
    await page.click('#progression-editor-notes > summary');
    await typeLines('notes', [
        '##### Recordings',
        '- [The album version](https://example.com/album?a=1&b=2)',
        '- Live at the Rainbow, 1977'
    ]);
    await page.click('#progression-editor-instructions > summary');
    await typeLines('instructions', [
        'Intro: pick the riff over A, "one and" then let it ring.',
        'Keep the thumb on the 5th string.',
        '',
        '<b>Not bold</b> [not a link](javascript:alert(1))   '
    ]);
    editor = await editorState();
    check('enter makes new lines and leaves the dialog open', editor.dialogOpen &&
        editor.instructions.value.split('\n').length === 4 && editor.focusedId === 'progression-editor-instructions-input',
        JSON.stringify(editor.instructions.value));
    await page.click('#progression-editor-apply-button');
    await page.waitForTimeout(1200);

    let tab = await tabState();
    for (const line of tab) console.log(`  ${line}`);
    const expectedTab = [
        'H3 Metadata', 'UL', 'H3 Notes and Instructions',
        'H4 Notes', 'H5 Recordings', 'UL marker none',
        'LI The album version -> https://example.com/album?a=1&b=2', 'LI Live at the Rainbow, 1977',
        'H4 Instructions',
        'P Intro: pick the riff over A, "one and" then let it ring. Keep the thumb on the 5th string.',
        'P <b>Not bold</b> [not a link](javascript:alert(1))',
        'H3 Chords Used (1)', 'UL'
    ];
    check('Notes and Instructions after the metadata, an h4 for each, their Markdown under them, before Chords Used',
        tab.slice(1).join(' / ') === expectedTab.join(' / '), tab.slice(1).join(' / '));

    console.log('\n=== Saving ===');
    await mkdir(folder, { recursive: true });
    const filePath = path.join(folder, 'Notes.atex');
    await answerSaveDialogWith(filePath);
    await clickPanelButton('Save Progression');
    await page.waitForTimeout(800);
    const text = await readFile(filePath, 'utf8');
    const lineFor = field => text.split('\n').find(l => l.startsWith(`\\${field} `));
    console.log(`  ${lineFor('notices')}`);
    console.log(`  ${lineFor('instructions')}`);
    check('the file has a \\notices line',
        lineFor('notices') === '\\notices "##### Recordings\\n- [The album version](https://example.com/album?a=1&b=2)\\n- Live at the Rainbow, 1977"',
        lineFor('notices'));
    check('and an \\instructions line, escaped, trailing spaces gone',
        lineFor('instructions') === '\\instructions "Intro: pick the riff over A, \\"one and\\" then let it ring.\\n' +
            'Keep the thumb on the 5th string.\\n\\n<b>Not bold</b> [not a link](javascript:alert(1))"',
        lineFor('instructions'));

    console.log('\n=== Editing it again ===');
    await clickPanelButton('Edit Progression');
    await page.waitForTimeout(800);
    editor = await editorState();
    check('both are expanded with their text in the fields', editor.notes.open && editor.instructions.open &&
        editor.notes.value.startsWith('##### Recordings') && editor.instructions.value.endsWith('javascript:alert(1))'), JSON.stringify(editor));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('unchanged, Escape closes it', !editor.dialogOpen, JSON.stringify(editor));
    await clickPanelButton('Edit Progression');
    await page.waitForTimeout(800);
    await page.focus('#progression-editor-notes-input');
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' more');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    editor = await editorState();
    check('changed notes are a change Escape will not throw away', editor.dialogOpen && editor.status === CHANGES, editor.status);
    await page.click('#progression-editor-cancel-button');
    await page.waitForTimeout(300);

    console.log('\n=== Opening it again ===');
    await closeCurrentItem(page);
    await page.waitForTimeout(500);
    await runMenuCommand(page, 'open-progression');
    await page.waitForTimeout(1200);
    await page.evaluate(() => [...document.querySelectorAll('#progression-open-tree [role="treeitem"]')]
        .find(item => item.textContent === 'Notes').focus());
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    tab = await tabState();
    check('both come back as they were', tab.slice(1).join(' / ') === expectedTab.join(' / '), tab.slice(1).join(' / '));

    console.log('\n=== A link in the notes ===');
    // The question and the browser are the main process's; both are stood in for, recording what
    // they were given, and the question answered with `answer` (0 Open, 1 Cancel).
    const answerLinkQuestionWith = answer => app.evaluate(({ dialog, shell }, response) => {
        globalThis.linkLog = { asked: [], opened: [] };
        dialog.showMessageBox = async (...args) => {
            globalThis.linkLog.asked.push(args.find(arg => arg && typeof arg === 'object' && 'buttons' in arg));
            return { response };
        };
        shell.openExternal = async url => { globalThis.linkLog.opened.push(url); };
    }, answer);
    const linkLog = () => app.evaluate(() => globalThis.linkLog);
    const clickNotesLink = () => page.evaluate(selector =>
        document.querySelector(`${selector} .progression-notes a`).click(), VISIBLE_PANEL);
    const address = 'https://example.com/album?a=1&b=2';

    await answerLinkQuestionWith(1);
    await clickNotesLink();
    await page.waitForTimeout(300);
    let log = await linkLog();
    const question = log.asked[0];
    check('activating it asks first, naming the whole address, with Cancel the default',
        log.asked.length === 1 && question.message === 'Open this address in your web browser?' && question.detail === address &&
        question.buttons.join('/') === 'Open/Cancel' && question.defaultId === 1 && question.cancelId === 1, JSON.stringify(log));
    check('answered Cancel, nothing opens', log.opened.length === 0, JSON.stringify(log.opened));

    await answerLinkQuestionWith(0);
    await clickNotesLink();
    await page.waitForTimeout(300);
    log = await linkLog();
    check('answered Open, the browser gets the address', log.opened.length === 1 && log.opened[0] === address, JSON.stringify(log));

    await answerLinkQuestionWith(1);
    const bannerClicked = await page.evaluate(() => {
        const banner = document.querySelector('a[href="https://eyesunstrung.vip/"]');
        banner?.click();
        return Boolean(banner);
    });
    await page.waitForTimeout(300);
    log = await linkLog();
    check('a link on the list, the banner, still opens without a question',
        bannerClicked && log.asked.length === 0 && log.opened.join() === 'https://eyesunstrung.vip/', JSON.stringify({ bannerClicked, log }));

    console.log('\n=== Instructions taken away ===');
    await clickPanelButton('Edit Progression');
    await page.waitForTimeout(800);
    await typeLines('instructions', []);
    await page.click('#progression-editor-apply-button');
    await page.waitForTimeout(1200);
    tab = await tabState();
    check('the heading stays for the notes, with no Instructions h4',
        tab.includes('H3 Notes and Instructions') && tab.includes('H4 Notes') && !tab.includes('H4 Instructions'), tab.join(' / '));

    console.log('\n=== A progression with neither ===');
    await runMenuCommand(page, 'chord-practice');
    await page.waitForTimeout(1200);
    await page.click('#chord-practice-generate-button');
    await page.waitForTimeout(1500);
    tab = await tabState();
    check('no Notes and Instructions heading', !tab.includes('H3 Notes and Instructions'), tab.join(' / '));

    console.log('\n=== The saved file opened as a song ===');
    // Open File reads an .atex as a song, so Song Summary is where its notes and instructions show.
    // Each summary row as a line; a collapsed row as its summary, whether it is open, and then the
    // Markdown inside it.
    const songSummary = () => page.evaluate(selector => {
        const heading = [...document.querySelector(selector).querySelectorAll('h2')].find(h => h.textContent === 'Song Summary');
        const list = heading.nextElementSibling;
        const lines = [];
        for (const li of list.children) {
            const details = li.querySelector(':scope > details');
            if (!details) {
                lines.push(`LI ${li.textContent.split(' - ')[0]}`);
                continue;
            }
            lines.push(`LI ${details.querySelector('summary').textContent} ${details.open ? 'open' : 'collapsed'}`);
            for (const el of details.querySelector('.progression-notes').children) {
                if (el.tagName === 'UL') {
                    lines.push(`UL marker ${getComputedStyle(el).listStyleType}`);
                    for (const item of el.children) {
                        const link = item.querySelector('a');
                        lines.push(`LI ${item.textContent.trim()}${link ? ` -> ${link.getAttribute('href')}` : ''}`);
                    }
                } else lines.push(`${el.tagName} ${el.textContent}`);
            }
        }
        return lines;
    }, VISIBLE_PANEL);
    await openSongFile(app, 'Notes.atex', Buffer.from(text, 'utf8'));
    await page.waitForTimeout(1500);
    let summary = await songSummary();
    for (const line of summary) console.log(`  ${line}`);
    const expectedEnd = [
        'LI Tracks', 'LI Notes collapsed', 'H3 Recordings', 'UL marker none',
        'LI The album version -> https://example.com/album?a=1&b=2', 'LI Live at the Rainbow, 1977',
        'LI Instructions collapsed',
        'P Intro: pick the riff over A, "one and" then let it ring. Keep the thumb on the 5th string.',
        'P <b>Not bold</b> [not a link](javascript:alert(1))'
    ];
    check('Notes and Instructions are the last rows, after Tracks, collapsed, a ##### heading an h3 under Song Summary',
        summary.slice(-expectedEnd.length).join(' / ') === expectedEnd.join(' / '), summary.join(' / '));

    const withoutText = text.split('\n').filter(line => !/^\\(notices|instructions) /.test(line)).join('\n');
    await openSongFile(app, 'Plain.atex', Buffer.from(withoutText, 'utf8'));
    await page.waitForTimeout(1500);
    summary = await songSummary();
    check('a song with neither has no such rows, Tracks the last',
        summary.at(-1) === 'LI Tracks' && !summary.some(line => / (open|collapsed)$/.test(line)), summary.join(' / '));

    check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
} catch (error) {
    failures++;
    console.log(`  FAIL  ${error.stack}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
