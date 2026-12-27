// Checks which recording each note plays (src/shared/recordingChoice.mjs), against the sample packs' own
// maps and every track of the made-up songs in scripts/test-songs:
//
// - From B0 to D6, at each loudness, on a guitar track and a bass track, there is a recording by the name
//   playing asks for, of that pitch, on the instrument of the track. Outside that there is none.
// - No recording is left that no note can ask for.
// - The steel-string plays each note from its string and fret, by the rule under Choosing the steel-string
//   recording in docs/steel-string-guitar.md: in standard tuning, every tuning in TUNINGS, with a capo, on
//   seven strings, with no string, and for the notes the pack does not have.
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
import { TUNINGS } from '../../src/shared/musicTheory.mjs';
import {
    GUITARS, HAMMER_ON, RELEASE, STACCATO, STEEL_STRING, assignTakes, recordedPitches, recordedTechnique, recordingFor,
    recordingName, takeOf, trackKind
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

const steel = { guitar: STEEL_STRING };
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
    // Every pitch at every string and fret there could be, on the steel-string.
    for (let string = 1; string <= 6; string++) {
        for (let midi = B1; midi <= HIGHEST; midi++) {
            for (const velocity of VELOCITIES) {
                for (let fret = 0; fret <= 24; fret++) {
                    const name = recordingFor({ midi, velocity, string, fret }, steel);
                    asked.add(name);
                    const files = takes.get(name) ?? [];
                    if (files.length !== 1 || pitchOf.get(files[0]) !== midi || !name.startsWith('steel-string/normal/string-') ||
                        !name.endsWith(`/${velocity}`)) wrong.push(`string ${string} fret ${fret}, ${midi}: ${name}`);
                }
            }
        }
    }
    check('the steel-string has a recording of B1 to D6 whatever string and fret asks for it', wrong.length === 0, wrong.slice(0, 5).join(', '));
    const unasked = [...takes.keys()].filter(name => !asked.has(name));
    check('there is no recording that no note can ask for', unasked.length === 0, unasked.join(', '));
    const pitches = recordedPitches(takes.keys());
    check('the pitches read from the names are B0 to D6, in order', pitches.length === HIGHEST - LOWEST + 1 &&
        pitches.every((midi, i) => midi === LOWEST + i), pitches.join(' '));
}

console.log('\n=== The steel-string\'s strings ===');
{
    const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
    const nameFor = note => recordingFor({ velocity: 'mf', ...note }, steel);
    const played = note => nameFor(note).match(/string-(\d)\/(\d+)/).slice(1).join(':');
    const wrongFrets = tuning => Object.entries(tuning).flatMap(([string, open]) => Array.from({ length: 21 }, (_, fret) => ({ string: Number(string), fret, midi: open + fret })))
        .filter(note => played(note) !== `${note.string}:${note.midi}`).map(note => `string ${note.string} fret ${note.fret} plays ${played(note)}`);
    const standard = wrongFrets(OPEN);
    check('in standard tuning every fret plays its own recording, but B2 on string 6, which comes from string 5',
        standard.join() === 'string 6 fret 7 plays 5:47', standard.join(', '));

    const file = note => path.basename(takesList[nameFor(note)][0]);
    check('DADGAD\'s open string 1 is string 1 lowered, not the D4 of string 2', file({ string: 1, fret: 0, midi: 62 }) === 'INSGuitarSteel_StringHighE_Vel02_E4_01_down2.wav',
        file({ string: 1, fret: 0, midi: 62 }));
    check('and its first fret too, being lower than string 1 open', file({ string: 1, fret: 1, midi: 63 }) === 'INSGuitarSteel_StringHighE_Vel02_E4_01_down1.wav',
        file({ string: 1, fret: 1, midi: 63 }));
    for (const { id, name, midi: tuning } of TUNINGS) {
        // Its own string wherever that string has the pitch: only what is past fret 20 of a string tuned up, or
        // B2 on string 6, is played by another.
        const others = Object.entries(tuning).flatMap(([string, open]) => Array.from({ length: 21 }, (_, fret) => ({ string: Number(string), fret, midi: open + fret })))
            .filter(note => played(note) !== `${note.string}:${note.midi}`);
        const allowed = note => (note.string === 6 && note.midi === 47) || note.midi > OPEN[note.string] + 20;
        check(`${name}: every note plays on its own string where that has it`, others.every(allowed),
            others.filter(note => !allowed(note)).map(note => `${id} ${note.string}:${note.midi} plays ${played(note)}`).join(', '));
    }
    check('with a capo at fret 3, open string 5 plays its own fret 3', played({ string: 5, fret: 0, midi: 48 }) === '5:48');
    check('a string tuned down further than that takes the pitch from another string', played({ string: 5, fret: 0, midi: 41 }) === '6:41',
        played({ string: 5, fret: 0, midi: 41 }));
    // Strings 1 to 7 of a seven-string, whose lowest is B1.
    const seven = (string, fret, open) => played({ string, fret, midi: open + fret, strings: 7 });
    check('a seven-string plays strings 1 to 6 as they are, and string 7 on string 6', [[1, 64], [2, 59], [3, 55], [4, 50], [5, 45], [6, 40]].every(([string, open]) =>
        seven(string, 2, open) === `${string}:${open + 2}`) && seven(7, 0, 35) === '6:35' && seven(7, 5, 35) === '6:40');
    check('on a tie, the higher string', played({ string: 2, fret: 0, midi: 57, strings: 4 }) === '2:57', played({ string: 2, fret: 0, midi: 57, strings: 4 }));
    const none = [[35, 6], [40, 6], [44, 6], [45, 5], [47, 5], [49, 5], [50, 4], [54, 4], [55, 3], [59, 3], [60, 2], [63, 2], [64, 1], [84, 1], [86, 1]];
    check('with no string or fret, the lowest string that reaches it by fret 4, and string 1 from E4 up',
        none.every(([midi, string]) => played({ midi }) === `${string}:${midi}` && played({ midi, string: null, fret: null }) === `${string}:${midi}`),
        none.map(([midi]) => played({ midi })).join(' '));
    check('C#6 and D6 are made from C6', file({ string: 1, fret: 21, midi: 85 }) === 'INSGuitarSteel_StringHighE_Vel02_C6_01_up1.wav' &&
        file({ string: 1, fret: 22, midi: 86 }) === 'INSGuitarSteel_StringHighE_Vel02_C6_01_up2.wav', file({ string: 1, fret: 22, midi: 86 }));
    check('the medium G on string 6 is made from fret 4, in place of the pack\'s own',
        file({ string: 6, fret: 3, midi: 43 }) === 'INSGuitarSteel_StringLowE_Vel02_Gs2_01_down1.wav', file({ string: 6, fret: 3, midi: 43 }));
    check('and D6 written on string 2 is played on string 1', played({ string: 2, fret: 27, midi: 86 }) === '1:86');
    check('lower than B1 is the bass, and a bass track is the bass whichever guitar is chosen', nameFor({ string: 6, fret: 0, midi: 34 }) === 'bass/normal/34/mf' &&
        recordingFor({ midi: 45, velocity: 'mf', string: 3, fret: 7, strings: 4 }, { kind: 'bass', ...steel }) === 'bass/normal/45/mf');
    check('it has no hammer-ons, staccato or releases, and plays its normal notes', [HAMMER_ON, STACCATO, RELEASE].every(technique =>
        nameFor({ string: 3, fret: 2, midi: 57, technique }) === 'steel-string/normal/string-3/57/mf'));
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
    let notes = 0, tracks = 0, ownString = 0;
    for (const file of fs.readdirSync(folder).filter(name => /\.gp/.test(name))) {
        const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(fs.readFileSync(path.join(folder, file))));
        for (const { index } of extractScoreMetadata(score).tracks) {
            tracks++;
            for (const guitar of GUITARS) {
                for (const note of buildAudioTrack(score, index, { guitar }).notes) {
                    if (guitar === GUITARS[0]) notes++;
                    if (note.recording.includes(`/string-${note.string}/`)) ownString++;
                    const files = takes.get(note.recording) ?? [];
                    if (files.length === 0 || files.some(f => pitchOf.get(f) !== note.midi)) wrong.push(`${file}: ${note.midi} asks for ${note.recording}`);
                }
            }
        }
    }
    check(`all ${notes} notes of ${tracks} tracks name a recording of their own pitch, on either guitar`, notes > 0 && wrong.length === 0, wrong.slice(0, 5).join('; '));
    check(`and on the steel-string ${ownString} are on the string written`, ownString > notes / 2);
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
