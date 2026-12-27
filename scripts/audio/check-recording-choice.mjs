// Checks which recording each note plays (src/shared/recordingChoice.mjs), against the sample packs' own
// maps and every track of the made-up songs in scripts/test-songs:
//
// - From B0 to D6, at each loudness, there is a recording by the name playing asks for, it is of that
//   pitch, and it is the bass's below E2 and the Gretsch's from there up. Outside that there is none.
// - No recording is left that no note can ask for.
// - Every note of every guitar and bass track carries the name of a recording of its own pitch.
// - The kind of track: what the file says, and for a part that names no instrument its strings.
//
//   node scripts/audio/check-recording-choice.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildAudioTrack } from '../../src/shared/audioTrack.mjs';
import { recordedPitches, recordingFor, recordingName, trackKind } from '../../src/shared/recordingChoice.mjs';
import { extractScoreMetadata } from '../../src/shared/scoreMetadata.mjs';
import { assetPath, mappedRecordings, takesByName } from '../lib/recordings.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};

const LOW_B = 23, LOW_E = 40, HIGH_D = 86;
const VELOCITIES = ['p', 'mf', 'f'];
const takes = await takesByName();
const pitchOf = new Map((await mappedRecordings()).map(({ file, key }) => [file, key]));

console.log('\n=== Every pitch and loudness ===');
{
    const wrong = [], asked = new Set();
    for (let midi = LOW_B; midi <= HIGH_D; midi++) {
        for (const velocity of VELOCITIES) {
            const name = recordingFor({ midi, velocity });
            asked.add(name);
            const files = takes.get(name) ?? [];
            const pack = `samples/${midi < LOW_E ? 'black-and-blue-bass' : 'green-gretsch'}/`;
            const right = files.length > 0 && files.every(file => pitchOf.get(file) === midi &&
                assetPath(file).startsWith(pack) && path.basename(file).includes(`_${velocity}_rr`));
            if (!right) wrong.push(name);
        }
    }
    check('B0 to D6 play a recording of their pitch and loudness, the bass below E2 and the Gretsch from there',
        wrong.length === 0, wrong.join(', '));
    check('a semitone past either end has no recording', [LOW_B - 1, HIGH_D + 1].every(midi =>
        VELOCITIES.every(velocity => !takes.has(recordingFor({ midi, velocity })))));
    const unasked = [...takes.keys()].filter(name => !asked.has(name));
    check('there is no recording that no note can ask for', unasked.length === 0, unasked.join(', '));
    const pitches = recordedPitches(takes.keys());
    check('the pitches read from the names are B0 to D6, in order', pitches.length === HIGH_D - LOW_B + 1 &&
        pitches.every((midi, i) => midi === LOW_B + i), pitches.join(' '));
}

console.log('\n=== Names ===');
{
    const note = { instrument: 'a', midi: 64, velocity: 'p' };
    const names = [recordingName(note), recordingName({ ...note, instrument: 'b' }), recordingName({ ...note, technique: 'staccato' }),
        recordingName({ ...note, string: 1 }), recordingName({ ...note, string: 2 }), recordingName({ ...note, midi: 65 }),
        recordingName({ ...note, velocity: 'f' })];
    check('instrument, technique, string, pitch and loudness each make a different name', new Set(names).size === names.length, names.join(', '));
    check('and the pitch is read from a name with a string in it', recordedPitches(names).join(' ') === '64 65', recordedPitches(names).join(' '));
}

console.log('\n=== Every note of the test songs ===');
{
    const folder = path.join(root, 'scripts', 'test-songs');
    const wrong = [];
    let notes = 0, tracks = 0;
    for (const file of fs.readdirSync(folder).filter(name => /\.gp/.test(name))) {
        const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(fs.readFileSync(path.join(folder, file))));
        for (const { index } of extractScoreMetadata(score).tracks) {
            tracks++;
            for (const note of buildAudioTrack(score, index).notes) {
                notes++;
                const files = takes.get(note.recording) ?? [];
                if (files.length === 0 || files.some(f => pitchOf.get(f) !== note.midi)) wrong.push(`${file}: ${note.midi} asks for ${note.recording}`);
            }
        }
    }
    check(`all ${notes} notes of ${tracks} tracks name a recording of their own pitch`, notes > 0 && wrong.length === 0, wrong.slice(0, 5).join('; '));
}

console.log('\n=== The kind of track ===');
{
    const E4 = 64, B3 = 59, G3 = 55, D3 = 50, A2 = 45, E2 = 40;
    const track = (program, ...tuning) => ({ playbackInfo: { program }, staves: [{ tuning }] });
    const cases = [
        ['a guitar program is a guitar', track(25, E4, B3, G3, D3, A2, E2), 'guitar'],
        ['and still one tuned down to B1', track(30, E4, B3, G3, D3, A2, E2, 35), 'guitar'],
        ['the first bass program is a bass', track(32, 43, 38, 33, 28), 'bass'],
        ['the last bass program is a bass, six strings and all', track(39, 48, 43, 38, 33, 28, 23), 'bass'],
        ['no instrument named, four strings from E1, is a bass', track(0, 43, 38, 33, 28), 'bass'],
        ['no instrument named, five strings from B0, is a bass', track(0, 43, 38, 33, 28, 23), 'bass'],
        ['no instrument named, six strings, is a guitar', track(0, E4, B3, G3, D3, A2, E2), 'guitar'],
        ['no instrument named, six strings with the lowest at D2, is a guitar', track(0, E4, B3, G3, D3, A2, 38), 'guitar'],
        ['no instrument named, four strings no lower than E2, is a guitar', track(0, E4, B3, G3, D3), 'guitar'],
        ['no strings and no instrument is a guitar', { staves: [] }, 'guitar']
    ];
    for (const [label, given, expected] of cases) check(label, trackKind(given) === expected, trackKind(given));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
