// Verifies links between Help documents in the real app: a link to a document opens it at its start,
// a link to one of its headings puts focus on that heading, whether or not the document was already
// open, and a link to an article goes to the browser. docs/eyesunstrung-site-and-web-app.md.
//
// Whether every such link names a heading that is there is checked by build-help.mjs, and the ids
// themselves by check-heading-ids.mjs. What a screen reader says on landing is not checked.
//
//   npm run build:help
//   npm run build:renderer
//   node scripts/help/verify-help-links.mjs

import { launchApp, currentItemName, openItemCount, VISIBLE_PANEL } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};

const { page, app, close } = await launchApp();
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));

/** What has focus, and whether it is in the item being shown. */
const focused = () => page.evaluate(selector => {
    const element = document.activeElement;
    return {
        tag: element.tagName,
        text: /^H\d$/.test(element.tagName) ? element.textContent : '',
        shown: document.querySelector(selector)?.contains(element) ?? false
    };
}, VISIBLE_PANEL);
const openFromMenu = id => page.evaluate(name => document.querySelector(`[data-help-document="${name}"]`).click(), id);
const follow = address => page.evaluate(([selector, end]) => {
    const link = [...document.querySelectorAll(`${selector} a`)].find(a => a.href.endsWith(end));
    if (!link) throw new Error(`No link to ${end}.`);
    link.click();
}, [VISIBLE_PANEL, address]);
const landedOn = async (label, tag, text) => {
    const now = await focused();
    check(label, now.tag === tag && now.text === text && now.shown, JSON.stringify(now));
};

try {
    // The browser is not opened: the main process's way to it is replaced, and what it is given kept.
    await app.evaluate(({ shell }) => {
        globalThis.openedAddresses = [];
        shell.openExternal = async address => { globalThis.openedAddresses.push(address); };
    });

    await openFromMenu('what-is-unstrung');
    check('from the menu, a document opens at its start', (await focused()).tag === 'SECTION', JSON.stringify(await focused()));

    await follow('/unstrung/docs/features/#exercises');
    check('a link to a heading opens its document', await currentItemName(page) === 'unstrung Features', await currentItemName(page));
    await landedOn('and focus is on the heading', 'H2', 'Exercises');

    await openFromMenu('what-is-unstrung');
    await follow('/unstrung/docs/features/#chord-recall');
    await landedOn('a link to another heading of a document already open goes to it', 'H3', 'Chord Recall');
    check('and does not open the document twice', await openItemCount(page) === 2, String(await openItemCount(page)));

    await openFromMenu('what-is-unstrung');
    await follow('/unstrung/docs/features/');
    check('a link with no heading goes to the start', (await focused()).tag === 'SECTION' && (await focused()).shown, JSON.stringify(await focused()));

    await openFromMenu('what-is-unstrung');
    await follow('/articles/introducing-chords/');
    await page.waitForTimeout(500);
    const opened = await app.evaluate(() => globalThis.openedAddresses);
    check('a link to an article goes to the browser', opened.join() === 'https://eyesunstrung.vip/articles/introducing-chords/', opened.join());
    check('and leaves the document showing', await currentItemName(page) === 'What Is unstrung?', await currentItemName(page));

    check('no page errors', errors.length === 0, errors.join('; '));
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} FAILED.`);
process.exit(failures === 0 ? 0 : 1);
