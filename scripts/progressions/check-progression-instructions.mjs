// Checks a progression's notes and instructions: written as alphaTex's \notices and \instructions,
// read by alphaTab, read into a song's metadata for Song Summary, and opened again as a
// progression, also after alphaTab's own alphaTex exporter and after a Guitar Pro 7 file made by
// alphaTab; and the Markdown they are shown as. See docs/progression-instructions.md.
//
//   node scripts/progressions/check-progression-instructions.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong, cleanScoreText
} from '../../src/shared/songScore.mjs';
import { markdownToHtml } from '../../src/shared/markdown.mjs';
import { extractScoreMetadata } from '../../src/shared/scoreMetadata.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);
const library = JSON.parse(fs.readFileSync(path.join(root, 'src', 'assets', 'chords', 'chord-library.json'), 'utf8'));

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};

function importAlphaTex(text) {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(text, new alphaTab.Settings());
    return importer.readScore();
}
const exportAlphaTex = score => new alphaTab.exporter.AlphaTexExporter().exportToString(score, new alphaTab.Settings());
const throughGuitarPro = score => alphaTab.importer.ScoreLoader.loadScoreFromBytes(
    new alphaTab.exporter.Gp7Exporter().export(score, new alphaTab.Settings()), new alphaTab.Settings());

console.log('\n=== Cleaning ===');
{
    check('line endings become \\n', cleanScoreText('a\r\nb\rc') === 'a\nb\nc', JSON.stringify(cleanScoreText('a\r\nb\rc')));
    check('spaces at line ends and blank lines at either end go',
        cleanScoreText('\n\n  first  \nsecond \n\n') === '  first\nsecond', JSON.stringify(cleanScoreText('\n\n  first  \nsecond \n\n')));
    check('blank lines between are kept', cleanScoreText('a\n\nb') === 'a\n\nb');
    check('nothing is ""', cleanScoreText(undefined) === '' && cleanScoreText('  \n ') === '');
}

console.log('\n=== Saving and opening ===');
{
    // Quotes, a backslash, a tab and line breaks: everything the escapes have to carry.
    const notices = '- Recorded by Bob Marley and the Wailers, 1977.\n- [A live version](https://example.com/live?a=1&b=2)';
    const instructions = 'Intro: pick the "Three Little Birds" riff over A.\n' +
        'Thumb on the 5th string, then strings 3\\2 together.\n\tCount 1 and, then let it ring.';
    const progression = {
        key: 'A', mode: 'major', beatsPerBar: 4, beatUnit: 4, notices, instructions,
        chords: [{ root: 'A', suffix: 'major', section: 'Intro' }, { root: 'D', suffix: 'major' }, { root: 'E', suffix: 'major' }]
    };
    const song = songFromProgression(progression, { library, tempo: 76 });
    check('the song carries both', song.notices === notices && song.instructions === instructions,
        JSON.stringify([song.notices, song.instructions]));
    const written = songToAlphaTex(song);
    check('written without error', !written.error, written.error);
    for (const field of ['notices', 'instructions']) {
        const count = (written.text.match(new RegExp(`\\\\${field}`, 'g')) ?? []).length;
        check(`one \\${field} line, on a single line of the file`,
            count === 1 && written.text.split('\n').some(l => l.startsWith(`\\${field} "`)), written.text);
    }

    const score = importAlphaTex(written.text);
    check('alphaTab reads both into the score exactly', score.notices === notices && score.instructions === instructions,
        JSON.stringify([score.notices, score.instructions]));

    for (const [label, read] of [
        ['written', score],
        ['exported by alphaTab', importAlphaTex(exportAlphaTex(score))],
        ['through a Guitar Pro 7 file', throughGuitarPro(score)]
    ]) {
        const back = progressionFromSong(readSongFromScore(read, { library }), { library });
        check(`${label}: opens as a progression`, !back.error, back.error);
        check(`${label}: both come back`, back.progression?.notices === notices && back.progression?.instructions === instructions,
            JSON.stringify([back.progression?.notices, back.progression?.instructions]));
    }

    // Opened with Open File, the same file is a song, and Song Summary shows what the metadata carries.
    for (const [label, read] of [['written', score], ['through a Guitar Pro 7 file', throughGuitarPro(score)]]) {
        const meta = extractScoreMetadata(read);
        check(`${label}: a song's metadata carries both`, meta.notices === notices && meta.instructions === instructions,
            JSON.stringify([meta.notices, meta.instructions]));
    }

    const notesOnly = songToAlphaTex(songFromProgression({ ...progression, instructions: '' }, { library })).text;
    check('notes alone write no \\instructions', notesOnly.includes('\\notices') && !notesOnly.includes('\\instructions'), notesOnly);
    const without = songToAlphaTex(songFromProgression({ ...progression, notices: '', instructions: '' }, { library })).text;
    check('a progression without either writes neither',
        !without.includes('\\instructions') && !without.includes('\\notices'), without);
    const back = progressionFromSong(readSongFromScore(importAlphaTex(without), { library }), { library });
    check('and opens with neither', !('instructions' in back.progression) && !('notices' in back.progression));
}

console.log('\n=== Shown as Markdown ===');
{
    const show = text => markdownToHtml(text, { headingOffset: 0, minLevel: 5 });
    check('a list and a link', show('- one\n- [two](https://example.com/?a=1&b=2)').replace(/\n/g, '') ===
        '<ul role="list"><li>one</li><li><a href="https://example.com/?a=1&amp;b=2">two</a></li></ul>',
        JSON.stringify(show('- one\n- [two](https://example.com/?a=1&b=2)')));
    check('level 5 and 6 headings stay as written', show('##### Five\n###### Six') === '<h5>Five</h5>\n<h6>Six</h6>',
        show('##### Five\n###### Six'));
    check('a heading above level 5 is written at 5', show('# One\n### Three') === '<h5>One</h5>\n<h5>Three</h5>',
        show('# One\n### Three'));
    check('lines run together into a paragraph, a blank line starts another', show('a\nb\n\nc') === '<p>a b</p>\n<p>c</p>',
        show('a\nb\n\nc'));
    // In Song Summary they sit in a list under an h2, so the same text's headings are two levels up.
    const inSummary = text => markdownToHtml(text, { headingOffset: -2, minLevel: 3 });
    check('in Song Summary, level 5 and 6 are h3 and h4, anything above h3',
        inSummary('##### Five\n###### Six\n# One') === '<h3>Five</h3>\n<h4>Six</h4>\n<h3>One</h3>',
        inSummary('##### Five\n###### Six\n# One'));
    const hostile = show('<img src=x onerror="alert(1)"> [x](javascript:alert(1)) [y](https://e.com/"onmouseover="a)');
    check('raw HTML is escaped and only http and https make links',
        !hostile.includes('<img') && !hostile.includes('href="javascript') && !/href="[^"]*"on/.test(hostile), hostile);
    check('the help documents still start at h2 by default', markdownToHtml('# Title') === '<h2>Title</h2>');
    const code = show('Write `[text](https://e.com/)` and ```**x**```, then **bold** and [a](https://e.com/).');
    check('a link or bold in backticks stays literal, outside them it is made',
        code === '<p>Write <code>[text](https://e.com/)</code> and <code>**x**</code>, then <strong>bold</strong> and <a href="https://e.com/">a</a>.</p>', code);
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
