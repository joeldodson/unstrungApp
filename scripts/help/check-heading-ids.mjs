// Checks the ids the Help documents' headings are marked with, which have to be the ones
// eyesunstrung.vip gives the same headings, or a link to a heading works on the site and not in the
// app. The rule is headingId in src/shared/markdown.mjs; docs/eyesunstrung-site-and-web-app.md.
//
//   node scripts/help/check-heading-ids.mjs

import { headingId, markdownBodyToHtml, markdownToHtml } from '../../src/shared/markdown.mjs';

let failures = 0;
const check = (label, got, wanted) => {
    if (got !== wanted) failures++;
    console.log(`  ${got === wanted ? 'ok  ' : 'FAIL'}  ${label}${got === wanted ? '' : `  -- ${got}, not ${wanted}`}`);
};

// The first two are the examples in the eyesunstrung repository's docs/article-instructions.md.
for (const [text, id] of [
    ['Sound & waves: the basics', 'sound-and-waves-the-basics'],
    ['Holding the Guitar', 'holding-the-guitar'],
    ['What Is unstrung?', 'what-is-unstrung'],
    ["It's Your Turn", 'its-your-turn'],
    ['Très Vite', 'tres-vite'],
    ['12/8, Four Beats', '12-8-four-beats']
]) check(text, headingId(text), id);

const ids = html => [...html.matchAll(/ data-heading-id="([^"]*)"/g)].map(match => match[1]).join(' ');
check('headings with the same text are numbered',
    ids(markdownBodyToHtml('# Title\n\n## Keys\n\n## Keys\n\n### Keys', { markHeadings: true })), 'keys keys-2 keys-3');
check('markup and escaped characters',
    ids(markdownBodyToHtml("# Title\n\n## **Open** & `Save` Joel's", { markHeadings: true })), 'open-and-save-joels');
check('headings are not marked unless asked, as in a progression\'s notes', ids(markdownToHtml('## Keys')), '');

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} FAILED.`);
process.exit(failures === 0 ? 0 : 1);
