// Checks the voicing a progression's chord can have: that a default is never kept, that any other
// voicing comes back from the saved file, and that the built-in practice progressions play the
// small F. See docs/chord-voicings-in-progressions.md.
//
//   node scripts/progressions/check-chord-voicings.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong, voicingChoices, voicingFrets,
    defaultFrets, ownFrets, fretsText, sameFrets
} from '../../src/shared/songScore.mjs';
import { keepVoicings, measureNumbersText } from '../../src/shared/measureChords.mjs';
import { chordDisplayName } from '../../src/shared/chordProgressions.mjs';
import { allPracticeProgressions, practiceProgression } from '../../src/shared/practiceProgressions.mjs';
import { parseStrummingPattern } from '../../src/shared/strummingPatterns.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);
const library = JSON.parse(fs.readFileSync(path.join(root, 'src', 'assets', 'chords', 'chord-library.json'), 'utf8'));

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};

const F = { root: 'F', suffix: 'major' };
const C = { root: 'C', suffix: 'major' };
const entryOf = chord => library.chords.find(e => e.root === chord.root && e.suffix === chord.suffix);
const SMALL_F = [{ string: 4, fret: 3 }, { string: 3, fret: 2 }, { string: 2, fret: 1 }, { string: 1, fret: 1 }];

const downs = { slotsPerBeat: 1, slots: Array.from({ length: 4 }, () => ({ stroke: 'down', accent: false })) };
const slotsOf = strokes => ({
    slotsPerBeat: 2,
    slots: strokes.split(' ').map(s => ({ stroke: { D: 'down', U: 'up', '-': 'miss' }[s], accent: false }))
});

const write = (chords, pattern = downs, extra = {}) => {
    const progression = { key: 'C', mode: 'major', beatsPerBar: 4, beatUnit: 4, chords, ...extra };
    const written = songToAlphaTex(songFromProgression(progression, {
        library, tempo: 60, pattern, inPlayOrder: true, repeatSigns: true
    }));
    if (written.error) throw new Error(written.error);
    return written.text;
};
const open = text => {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(text, new alphaTab.Settings());
    return progressionFromSong(readSongFromScore(importer.readScore(), { library }), { library });
};
// "F x x 3 2 1 1", or "F" alone where the chord is in its default.
const said = chord => chordDisplayName(chord) + (chord.frets ? ` ${fretsText(chord.frets)}` : '');
const allSaid = result => result.error
    ?? result.progression.chords.map(c => [c, ...(c.laterChords ?? [])].map(said).join(' + ')).join(' | ');

console.log('\n=== Helpers ===');
{
    check('the default F is the six-string barre', fretsText(defaultFrets(library, F)) === '1 3 3 2 1 1');
    check('the default is not kept', ownFrets(library, F, defaultFrets(library, F)) === null);
    check('another voicing is', sameFrets(ownFrets(library, F, SMALL_F), SMALL_F));
    const numbers = name => voicingChoices(entryOf({ root: name, suffix: 'major' })).map(c => c.number).join(' ');
    check('every F voicing is offered', numbers('F') === '1 2 3 4 5', numbers('F'));
    check('G voicings with the same frets are offered once', numbers('G') === '1 3 4 5 6', numbers('G'));
    const wrong = library.chords.filter(e => !sameFrets(voicingChoices(e)[0]?.frets, defaultFrets(library, e)));
    check('the default is every chord\'s first choice', wrong.length === 0, wrong.map(e => e.name).join(', '));
    const kept = keepVoicings([{ ...F, beat: 1, frets: SMALL_F }], [{ ...F, beat: 1 }, { ...C, beat: 3 }]);
    check('typing F C over a small F keeps it, and C has none', kept.map(said).join(' ') === 'F x x 3 2 1 1 C');
    check('measure numbers in words', measureNumbersText([3]) === 'measure 3' && measureNumbersText([1, 1, 2, 3, 7]) === 'measures 1 to 3 and 7'
        && measureNumbersText([1, 3, 5]) === 'measures 1, 3 and 5');
}

console.log('\n=== Saved and opened again ===');
{
    check('a progression in default voicings writes the barre and opens without frets',
        write([F, C]).includes('(1.6 3.5 3.4 2.3 1.2 1.1)') && allSaid(open(write([F, C]))) === 'F | C', allSaid(open(write([F, C]))));
    const small = write([{ ...F, frets: SMALL_F }, C]);
    check('a small F is written on four strings only', small.includes('(3.4 2.3 1.2 1.1)') && !small.includes('1.6'));
    check('and opens as the small F', allSaid(open(small)) === 'F x x 3 2 1 1 | C', allSaid(open(small)));
    check('saved again, the file is the same', write(open(small).progression.chords) === small);

    // The two F shapes share their top four strings, which is all an upstroke writes.
    const both = [{ ...F, frets: SMALL_F }, C, F, C, { ...F, frets: SMALL_F }];
    for (const strokes of ['D - D - D - D -', 'D - D U - U D U', '- U - U D - D -', '- U D U - U D U']) {
        const got = allSaid(open(write(both, slotsOf(strokes))));
        check(`both F shapes in one progression, ${strokes}`, got === 'F x x 3 2 1 1 | C | F | C | F x x 3 2 1 1', got);
    }
    const later = [{ ...C, laterChords: [{ ...F, beat: 3, frets: SMALL_F }] }];
    check('a later chord in a measure keeps its voicing', allSaid(open(write(later))) === 'C + F x x 3 2 1 1', allSaid(open(write(later))));

    const sections = [{ ...F, section: 'Verse' }, C, { ...F, section: 'Chorus', frets: SMALL_F }, C];
    const order = [{ name: 'Verse', times: 2 }, { name: 'Chorus', times: 1 }, { name: 'Verse', times: 1 }];
    const folded = open(write(sections, downs, { playOrder: order }));
    check('sections and play order fold as before', allSaid(folded) === 'F | C | F x x 3 2 1 1 | C'
        && folded.progression.playOrder?.length === 3, allSaid(folded));

    // Not in the library: kept as the file plays it.
    const odd = [{ ...C, frets: [{ string: 5, fret: 3 }, { string: 4, fret: 2 }, { string: 3, fret: 0 }] }];
    check('frets the library does not have are kept', allSaid(open(write(odd))) === 'C x 3 2 0 x x', allSaid(open(write(odd))));
    const retuned = small.replace(/^\\tempo.*$/m, m => `${m}\n\\tuning (E4 B3 G3 D3 A2 D2)`);
    check('a file in another tuning opens in default voicings', allSaid(open(retuned)) === 'F | C', allSaid(open(retuned)));
}

console.log('\n=== Every voicing in the library ===');
{
    // Each chord's voicings one after another, all chords in runs of 200 measures.
    const measures = library.chords.flatMap(entry => voicingChoices(entry).map(({ frets }) => {
        const own = ownFrets(library, entry, frets);
        return { root: entry.root, suffix: entry.suffix, ...(own ? { frets: own } : {}) };
    }));
    const problems = [];
    for (const strokes of ['D - D - D - D -', '- U D U - U D U']) {
        for (let start = 0; start < measures.length; start += 200) {
            const chords = measures.slice(start, start + 200);
            const result = open(write(chords, slotsOf(strokes)));
            if (result.error) { problems.push(result.error); continue; }
            // Counted first: the loop only sees what came back.
            if (result.progression.chords.length !== chords.length) {
                problems.push(`${chords.length} measures came back as ${result.progression.chords.length}`);
            }
            result.progression.chords.forEach((chord, i) => {
                if (said(chord) !== said(chords[i])) problems.push(`${said(chords[i])} came back as ${said(chord)}`);
            });
        }
    }
    check(`all ${measures.length} come back, on downstrokes and starting on an upstroke`, problems.length === 0,
        `${problems.length}: ${problems.slice(0, 8).join('; ')}`);
}

console.log('\n=== Built-in practice progressions ===');
{
    const all = allPracticeProgressions();
    const fs_ = all.flatMap(bipp => practiceProgression(bipp).chords).filter(c => chordDisplayName(c) === 'F');
    check('every F is the small F', fs_.length > 0 && fs_.every(c => sameFrets(c.frets, SMALL_F)));
    check('the small F is a voicing in the library', entryOf(F).voicings.some(v => sameFrets(voicingFrets(v), SMALL_F)));
    const wrong = all.filter(bipp => {
        const progression = practiceProgression(bipp);
        const opened = open(write(progression.chords, downs, { playOrder: progression.playOrder }));
        return allSaid(opened) !== progression.chords.map(said).join(' | ');
    });
    check(`all ${all.length} open again with their voicings`, wrong.length === 0, wrong.map(b => b.id).join(', '));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
