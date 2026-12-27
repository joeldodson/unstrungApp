// Checks which recording each note plays (src/shared/recordingChoice.mjs), against the sample packs' own
// maps and every track of the made-up songs in scripts/test-songs:
//
// - From B0 to D6, at each loudness, on a guitar track and a bass track, there is a recording by the name
//   playing asks for, of that pitch, on the instrument of the track. Outside that there is none.
// - No recording is left that no note can ask for.
// - Every note of every guitar and bass track carries the name of a recording of its own pitch.
// - A bass line and a drop D riff that cross E2 are each on one instrument throughout.
// - A repeated note steps through its recording's takes, the same way each time the track is built.
// - The kind of track: what the file says, and for a part that names no instrument its strings.
//
//   node scripts/audio/check-recording-choice.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildAudioTrack } from '../../src/shared/audioTrack.mjs';
import {
    HAMMER_ON, RELEASE, STACCATO, assignTakes, recordedPitches, recordedTechnique, recordingFor, recordingName, takeOf, trackKind
} from '../../src/shared/recordingChoice.mjs';
import { extractScoreMetadata } from '../../src/shared/scoreMetadata.mjs';
import { assetPath, mappedRecordings, takesByName } from '../lib/recordings.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};

const LOWEST = 23, B1 = 35, G4 = 67, HIGHEST = 86;
const VELOCITIES = ['p', 'mf', 'f'];
const takes = await takesByName();
const takesList = Object.fromEntries(takes);
const pitchOf = new Map((await mappedRecordings()).map(({ file, key }) => [file, key]));

console.log('\n=== Every pitch and loudness ===');
{
    const wrong = [], asked = new Set();
    for (let midi = B1; midi <= HIGHEST; midi++) {
        for (const technique of [HAMMER_ON, STACCATO, RELEASE]) {
            const names = new Set(VELOCITIES.map(velocity => recordingFor({ midi, velocity, technique })));
            const [name] = names;
            asked.add(name);
            const files = takes.get(name) ?? [];
            if (names.size !== 1 || recordedTechnique(name) !== technique || files.length < 2 ||
                !files.every(file => pitchOf.get(file) === midi)) wrong.push(name);
        }
    }
    check('B1 to D6 on the Gretsch have a hammer-on, a staccato note and a release, one loudness to each', wrong.length === 0, wrong.join(', '));
    check('the bass has none, and plays its normal notes', [HAMMER_ON, STACCATO, RELEASE].every(technique =>
        recordingFor({ midi: 40, velocity: 'mf', technique }, { kind: 'bass' }) === 'bass/normal/40/mf' &&
        recordingFor({ midi: 34, velocity: 'mf', technique }) === 'bass/normal/34/mf'));
    wrong.length = 0;
    for (const kind of ['guitar', 'bass']) {
        for (let midi = LOWEST; midi <= HIGHEST; midi++) {
            const onBass = kind === 'bass' ? midi <= G4 : midi < B1;
            for (const velocity of VELOCITIES) {
                const name = recordingFor({ midi, velocity }, { kind });
                asked.add(name);
                const files = takes.get(name) ?? [];
                const pack = `samples/${onBass ? 'black-and-blue-bass' : 'green-gretsch'}/`;
                const right = files.length > 0 && files.every(file => pitchOf.get(file) === midi &&
                    assetPath(file).startsWith(pack) && path.basename(file).includes(`_${velocity}_rr`));
                if (!right) wrong.push(`${kind}: ${name}`);
            }
        }
    }
    check('B0 to D6 play a recording of their pitch and loudness, a guitar track the Gretsch from B1 and a bass track the bass to G4',
        wrong.length === 0, wrong.join(', '));
    check('a semitone past either end has no recording', [LOWEST - 1, HIGHEST + 1].every(midi => VELOCITIES.every(velocity =>
        ['guitar', 'bass'].every(kind => !takes.has(recordingFor({ midi, velocity }, { kind }))))));
    const unasked = [...takes.keys()].filter(name => !asked.has(name));
    check('there is no recording that no note can ask for', unasked.length === 0, unasked.join(', '));
    const pitches = recordedPitches(takes.keys());
    check('the pitches read from the names are B0 to D6, in order', pitches.length === HIGHEST - LOWEST + 1 &&
        pitches.every((midi, i) => midi === LOWEST + i), pitches.join(' '));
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

console.log('\n=== One instrument throughout ===');
{
    const { Settings, importer } = alphaTab;
    const read = tex => importer.ScoreLoader.loadAlphaTex(tex, new Settings());
    const instruments = score => {
        const { notes } = buildAudioTrack(score, 0);
        return { pitches: notes.map(n => n.midi), names: [...new Set(notes.map(n => n.recording.split('/')[0]))].join(' and ') };
    };
    // Four strings from E1, up past E2 and its octave; and a riff from an open D2 to A2.
    const bass = instruments(read('\\track "Bass" \\instrument 33 \\tuning G2 D2 A1 E1\n0.4.8 3.4.8 0.3.8 0.2.8 2.2.8 0.1.8 2.1.8 9.1.8'));
    check('a bass line from E1 to E3 is on the bass', bass.names === 'bass' && Math.min(...bass.pitches) === 28 && Math.max(...bass.pitches) === 52,
        `${bass.names}: ${bass.pitches.join(' ')}`);
    const dropD = instruments(read('\\track "Guitar" \\instrument 25 \\tuning E4 B3 G3 D3 A2 D2\n0.6.8 1.6.8 2.6.8 3.6.8 0.5.8 0.6.8 0.4.8 2.6.8'));
    check('a drop D riff from D2 to D3 is on the guitar', dropD.names === 'green-gretsch' && Math.min(...dropD.pitches) === 38 && Math.max(...dropD.pitches) === 50,
        `${dropD.names}: ${dropD.pitches.join(' ')}`);
}

console.log('\n=== Repeated notes ===');
{
    const { Settings, importer } = alphaTab;
    const score = importer.ScoreLoader.loadAlphaTex('\\tempo 120\n2.3.8 2.3.8 2.3.8 2.3.8 2.3.8 5.3.8 2.3.8 5.3.8', new Settings());
    const played = () => buildAudioTrack(score, 0).notes.map(note => path.basename(takeOf(takesList, note)));
    const files = played();
    const A3 = files.filter((_, i) => i !== 5 && i !== 7);
    check('a note played six times goes through its four takes in the pack\'s order, and round again',
        A3.join() === [0, 1, 2, 3, 0, 1].map(take => path.basename(takesList['green-gretsch/normal/57/f'][take])).join(), A3.join(', '));
    check('and another note has a count of its own', files[5] !== files[7], `${files[5]}, ${files[7]}`);
    check('building the track again plays the same takes', played().join() === files.join());
    const soft = assignTakes(Array.from({ length: 3 }, () => ({ recording: 'green-gretsch/normal/57/p' }))).map(note => takeOf(takesList, note));
    check('a soft note, with two takes, alternates them', soft[0] !== soft[1] && soft[2] === soft[0]);
    check('a note with no recording has no file', takeOf(takesList, { recording: 'green-gretsch/normal/99/f', take: 2 }) === undefined);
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
