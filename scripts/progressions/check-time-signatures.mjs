// Checks which time signatures and beats a progression can be written in, and that what cannot be is
// refused with a reason before it is written. See `progressionProblem` in src/shared/songScore.mjs and
// `checkOwnPattern` in src/shared/strummingPatterns.mjs. Findings 1 and 3 of
// docs/unstrungApp-code-review-astra63.html: until 2026-12-24 a progression in 4/3 closed the editor
// and was lost, and one over 1 MB was saved and could not be opened again.
//
//   node scripts/progressions/check-time-signatures.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong, progressionProblem
} from '../../src/shared/songScore.mjs';
import { patternsFor, checkOwnPattern, BEAT_UNITS, slotsCanBeWritten } from '../../src/shared/strummingPatterns.mjs';
import { MAX_MEASURES } from '../../src/shared/keyChords.mjs';
import { fileBytes, tooLargeToSave } from '../../src/shared/fileLimits.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const library = JSON.parse(fs.readFileSync(path.join(root, 'src', 'assets', 'chords', 'chord-library.json'), 'utf8'));
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};

const C = { root: 'C', suffix: 'major' };
const F = { root: 'F', suffix: 'major' };
const inSignature = (beatsPerBar, beatUnit, chords = [C, F]) => ({ key: 'C', mode: 'major', beatsPerBar, beatUnit, chords });
const withLater = beat => ({ ...C, laterChords: [{ ...F, beat }] });

/** 'ok' where a progression is written and read back with the same chords on the same beats, else why not. */
function roundTrip(progression, pattern) {
    const written = songToAlphaTex(songFromProgression(progression, { library, tempo: 81, pattern }));
    if (written.error) return written.error;
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(written.text, new alphaTab.Settings());
    const read = progressionFromSong(readSongFromScore(importer.readScore(), { library }), { library, maxMeasures: MAX_MEASURES });
    if (read.error) return read.error;
    const said = chords => chords.map(c => [c, ...(c.laterChords ?? [])].map(x => `${x.root}@${x.beat ?? 1}`).join(' ')).join(' | ');
    const before = said(progression.chords);
    const after = said(read.progression.chords);
    return before === after ? 'ok' : `${before} came back as ${after}`;
}

console.log('\n=== Every note value, with every pattern offered for it ===');
for (let beatUnit = 1; beatUnit <= 16; beatUnit++) {
    if (!BEAT_UNITS.includes(beatUnit)) {
        const problem = progressionProblem(inSignature(4, beatUnit), { library, pattern: patternsFor(4, beatUnit)[0] });
        check(`4/${beatUnit} is refused, for its note value`, problem?.field === 'beatUnit', JSON.stringify(problem));
        continue;
    }
    const wrong = [];
    for (const beats of [1, 2, 3, 4, 5, 6, 12, 16]) {
        for (const pattern of patternsFor(beats, beatUnit)) {
            const progression = inSignature(beats, beatUnit);
            const problem = progressionProblem(progression, { library, pattern });
            const result = roundTrip(progression, pattern);
            if (problem || result !== 'ok') wrong.push(`${beats}/${beatUnit} ${pattern.name}: ${problem?.reason ?? result}`);
        }
    }
    check(`over ${beatUnit}, every pattern is written and read back`, wrong.length === 0, wrong.join('; '));
}

console.log('\n=== Where a chord can start ===');
for (const beatUnit of BEAT_UNITS) {
    const wrong = [];
    for (const beat of [1.25, 1.5, 1.75, 2, 2.25, 4.5, 4.75]) {
        for (const pattern of patternsFor(4, beatUnit)) {
            const progression = inSignature(4, beatUnit, [C, withLater(beat)]);
            const problem = progressionProblem(progression, { library, pattern });
            const result = roundTrip(progression, pattern);
            const refused = beatUnit === 16 && !Number.isInteger(beat * 2);
            const right = refused ? problem?.field === 'chords' && problem.measure === 2 : !problem && result === 'ok';
            if (!right) wrong.push(`beat ${beat}, ${pattern.name}: ${problem?.reason ?? result}`);
        }
    }
    check(`over ${beatUnit}, on every quarter of a beat${beatUnit === 16 ? ' but the first and third, which are refused' : ''}`,
        wrong.length === 0, wrong.join('; '));
}
{
    const { reason } = progressionProblem(inSignature(4, 16, [withLater(1.25)]), { library, pattern: patternsFor(4, 16)[0] });
    check('the reason names the measure, the chord and a beat that works',
        reason === 'Measure 1 has F on beat 1.25. In 4/16, a chord can start only on a beat or halfway between two, such as beat 1.5.', reason);
}

console.log('\n=== Patterns of the player\'s own ===');
{
    const own = (beatsPerBar, beatUnit, text) => checkOwnPattern({ name: 'Mine', beatsPerBar, beatUnit, text });
    const sixteenths = 'D U D U D U D D D U D U D U D D';
    check('one over 3 is refused, at its note value', own(4, 3, 'D - D D').field === 'beatUnit', JSON.stringify(own(4, 3, 'D - D D')));
    check('four strokes a beat is refused over 16', own(4, 16, sixteenths).field === 'strokes', JSON.stringify(own(4, 16, sixteenths)));
    check('and kept over 8', !!own(4, 8, sixteenths).pattern, JSON.stringify(own(4, 8, sixteenths)));
    check('two strokes a beat is kept over 16', !!own(4, 16, 'D D D U D U D U').pattern, JSON.stringify(own(4, 16, 'D D D U D U D U')));

    // One kept before 2026-12-24, given to a progression all the same.
    const pattern = { slotsPerBeat: 4, slots: Array(16).fill({ stroke: 'down', accent: false }) };
    const problem = progressionProblem(inSignature(4, 16), { library, pattern });
    check('one kept from before is refused as a pattern', !slotsCanBeWritten(4, 16) && problem?.field === 'pattern', JSON.stringify(problem));
}

console.log('\n=== The largest file ===');
{
    const limit = 1000;
    check('one byte under and exactly the limit are saved',
        tooLargeToSave('a'.repeat(limit - 1), limit) === null && tooLargeToSave('a'.repeat(limit), limit) === null);
    check('one byte over is not', tooLargeToSave('a'.repeat(limit + 1), limit) !== null);
    check('letters of two and four bytes are counted as written', fileBytes('é😀') === Buffer.from('é😀', 'utf8').length &&
        tooLargeToSave('é'.repeat(500), limit) === null && tooLargeToSave('é'.repeat(501), limit) !== null);
    const said = tooLargeToSave('a'.repeat(1024 * 1024 + 1), 1024 * 1024);
    check('the reason gives a size over the limit', said === 'the file would be 1025 KB, and unstrung opens files of up to 1024 KB', said);
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
