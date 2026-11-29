// Checks sections in progressions: src/shared/sections.mjs, and a progression's sections written as
// alphaTex, read by alphaTab, and opened again as a progression, also after alphaTab's own alphaTex
// exporter. See docs/progression-sections.md.
//
//   node scripts/progressions/check-progression-sections.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong } from '../../src/shared/songScore.mjs';
import {
    cleanSectionName, sectionSpans, sectionGroups, sectionGroupText, sectionsMetadataLine,
    removeMeasureSection, sectionOfMeasure, COMMON_SECTION_NAMES
} from '../../src/shared/sections.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);
const library = JSON.parse(fs.readFileSync(path.join(root, 'src', 'assets', 'chords', 'chord-library.json'), 'utf8'));

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function importAlphaTex(text) {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(text, new alphaTab.Settings());
    return importer.readScore();
}
const exportAlphaTex = score => new alphaTab.exporter.AlphaTexExporter().exportToString(score, new alphaTab.Settings());

console.log('\n=== Sections from measures ===');
{
    const measures = [{}, {}, { section: 'Verse' }, {}, { section: 'Chorus' }, {}, { section: 'Chorus' }];
    check('spans run from each start to the next, or the end',
        same(sectionSpans(measures), [
            { name: 'Verse', first: 3, last: 4 }, { name: 'Chorus', first: 5, last: 6 }, { name: 'Chorus', first: 7, last: 7 }
        ]), JSON.stringify(sectionSpans(measures)));
    const groups = sectionGroups(measures);
    check('measures before the first section are a group of their own',
        same(groups[0], { name: null, first: 1, last: 2 }), JSON.stringify(groups[0]));
    check('group headings', same(groups.map(sectionGroupText), [
        'Before the first section, measures 1 to 2', 'Verse, measures 3 to 4', 'Chorus, measures 5 to 6', 'Chorus, measure 7'
    ]), JSON.stringify(groups.map(sectionGroupText)));
    check('no groups without sections', sectionGroups([{}, {}]).length === 0);
    check('no before group when measure 1 starts a section',
        sectionGroups([{ section: 'Intro' }, {}])[0].name === 'Intro');
    check('metadata line', sectionsMetadataLine(measures) === 'Sections - Verse, Chorus, Chorus', sectionsMetadataLine(measures));
    check('no metadata line without sections', sectionsMetadataLine([{}]) === null);
    check('names are tidied', cleanSectionName('  Verse   2 ') === 'Verse 2' && cleanSectionName('   ') === null);
    check('the common names include the ones the design names',
        ['Intro', 'Verse', 'Pre-Chorus', 'Chorus', 'Bridge', 'Solo', 'Interlude', 'Outro'].every(n => COMMON_SECTION_NAMES.includes(n)));
    check('the section a measure is in', sectionOfMeasure([null, 'Verse', null], 2) === 'Verse' && sectionOfMeasure([null, 'Verse'], 0) === null);
}

console.log('\n=== Removing a measure that starts a section ===');
{
    let r = removeMeasureSection([null, 'Chorus', null, null], 1);
    check('the start passes to the measure after it', same(r, { sections: [null, 'Chorus', null], moved: 'Chorus' }), JSON.stringify(r));
    r = removeMeasureSection([null, 'Chorus', 'Bridge'], 1);
    check('not where that measure starts a section of its own', same(r, { sections: [null, 'Bridge'], moved: null }), JSON.stringify(r));
    r = removeMeasureSection([null, 'Outro'], 1);
    check('not from the last measure', same(r, { sections: [null], moved: null }), JSON.stringify(r));
    r = removeMeasureSection(['Verse', null, null], 2);
    check('a measure starting none changes nothing else', same(r, { sections: ['Verse', null], moved: null }), JSON.stringify(r));
}

console.log('\n=== Saving and opening ===');
{
    const progression = {
        key: 'G', mode: 'major', beatsPerBar: 4, beatUnit: 4,
        chords: [
            { root: 'G', suffix: 'major' },
            { root: 'G', suffix: 'major', section: 'Verse 1' },
            { root: 'C', suffix: 'major', laterChords: [{ root: 'D', suffix: 'major', beat: 3 }] },
            { root: 'E', suffix: 'minor', section: 'Chorus' },
            { root: 'C', suffix: 'major' },
            { root: 'D', suffix: 'major', section: 'Pre-Chorus "A"' }
        ]
    };
    const song = songFromProgression(progression, { library, tempo: 90 });
    check('the song carries each section', same(song.measures.map(m => m.section),
        [null, 'Verse 1', null, 'Chorus', null, 'Pre-Chorus "A"']), JSON.stringify(song.measures.map(m => m.section)));
    const written = songToAlphaTex(song);
    check('written without error', !written.error, written.error);
    check('\\section written for each start', (written.text.match(/\\section/g) ?? []).length === 3, written.text);
    check('a section names its first chord even where the measure before has it',
        (written.text.match(/ch "G"/g) ?? []).length === 2, written.text);
    const expected = [null, 'Verse 1', null, 'Chorus', null, "Pre-Chorus 'A'"];
    for (const [label, text] of [['written', written.text], ['exported', exportAlphaTex(importAlphaTex(written.text))]]) {
        const read = readSongFromScore(importAlphaTex(text), { library });
        const back = progressionFromSong(read, { library });
        check(`${label}: opens as a progression`, !back.error, back.error);
        const sections = (back.progression?.chords ?? []).map(c => c.section ?? null);
        check(`${label}: the sections come back on their measures`, same(sections, expected), JSON.stringify(sections));
        check(`${label}: the chords come back`, (back.progression?.chords ?? []).map(c => c.root).join(' ') === 'G G C E C D');
    }
    const plain = songFromProgression({ ...progression, chords: progression.chords.map(({ section, ...c }) => c) }, { library });
    const plainText = songToAlphaTex(plain).text;
    check('a progression without sections writes no \\section', !plainText.includes('\\section'), plainText);
    const back = progressionFromSong(readSongFromScore(importAlphaTex(plainText), { library }), { library });
    check('and opens with no section on any measure', back.progression.chords.every(c => !('section' in c)));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
