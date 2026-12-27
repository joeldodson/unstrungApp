// Makes the notes no sample pack has, from the nearest one that it does, played slower or faster. Also any
// that takes the place of one a pack has, where that one sounds wrong: `replaces` in the table.
//
//   npm run make:recordings
//
// Writes WAVs in a "made" folder beside the recordings they come from, in the same format but always in
// mono, as they are played, and src/assets/samples/made.json, which names them. All of it is committed. From there they are like any
// other recording: npm run measure:tuning measures them, and the build tunes and encodes them.
//
// Pitch and speed change together, as when a sampler plays a note off its own key. Joel compared that
// with shifting the pitch alone, and with the bass, on 2026-12-26: see Lower tunings in
// docs/steel-string-guitar.md. Run it again only if the notes it makes from, or the table, change.

import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegPath from 'ffmpeg-static';
import {
    ANY_LOUDNESS, BASS, GREEN_GRETSCH, HAMMER_ON, RELEASE, STACCATO, STEEL_STRING, recordingName
} from '../src/shared/recordingChoice.mjs';
import { ASSETS_ROOT, MADE_MAP_PATH, assetPath, packTakesByName } from './lib/recordings.mjs';
import { wavFormat } from './tuner/wav.mjs';

const run = promisify(execFile);
const LOUDNESSES = ['p', 'mf', 'f'];
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const B1 = 35, E2 = 40, G2 = 43, E4 = 64, G4 = 67, C6 = 84;

// What is made: the notes, and the recordings each is made from, one for each loudness or technique.
const MAKE = [
    // A guitar tuned down, to the lowest string of a seven-string.
    ...LOUDNESSES.map(velocity => ({ from: { instrument: GREEN_GRETSCH, midi: E2, velocity }, notes: range(B1, E2 - 1) })),
    ...[HAMMER_ON, STACCATO, RELEASE].map(technique => (
        { from: { instrument: GREEN_GRETSCH, technique, midi: E2, velocity: ANY_LOUDNESS }, notes: range(B1, E2 - 1) })),
    // The top three frets of a 24-fret bass.
    ...LOUDNESSES.map(velocity => ({ from: { instrument: BASS, midi: E4, velocity }, notes: range(E4 + 1, G4) })),
    // The steel-string has a recording for each string: string 6 down as far as the Gretsch, the others as
    // far as any tuning in TUNINGS lowers them, and the two notes the Gretsch has above its highest.
    ...LOUDNESSES.flatMap(velocity => [
        { from: { instrument: STEEL_STRING, string: 6, midi: E2, velocity }, notes: range(B1, E2 - 1) },
        ...[[5, 45], [4, 50], [3, 55], [2, 59], [1, E4]].map(([string, open]) => (
            { from: { instrument: STEEL_STRING, string, midi: open, velocity }, notes: range(open - 2, open - 1) })),
        { from: { instrument: STEEL_STRING, string: 1, midi: C6, velocity }, notes: range(C6 + 1, C6 + 2) }
    ]),
    // The steel-string's medium G on string 6 starts with a knock, heard as a click under every G chord. Made
    // from fret 4 instead, Joel's choice by ear on 2026-12-27.
    { from: { instrument: STEEL_STRING, string: 6, midi: G2 + 1, velocity: 'mf' }, notes: [G2], replaces: true }
];

const packs = await packTakesByName();
const recordings = {};
const jobs = [];
for (const { from, notes, replaces = false } of MAKE) {
    const takes = packs.get(recordingName(from));
    if (!takes) throw new Error(`There is no recording named ${recordingName(from)} to make notes from`);
    for (const midi of notes) {
        const name = recordingName({ ...from, midi });
        // takesByName gives a made note before a pack's own.
        if (packs.has(name) !== replaces) throw new Error(`${name} is ${replaces ? 'not in a sample pack' : 'in a sample pack already'}`);
        recordings[name] = takes.map(source => {
            // Named after the note it comes from and how far it was moved, since the packs' own names are
            // an octave above where their notes sound.
            const semitones = midi - from.midi;
            const file = `${path.basename(source, '.wav')}_${semitones < 0 ? 'down' : 'up'}${Math.abs(semitones)}.wav`;
            const target = path.join(path.dirname(source), 'made', file);
            if (!jobs.some(job => job.target === target)) jobs.push({ source, target, semitones });
            return assetPath(target).replace(/^samples\//, '');
        });
    }
}

async function make({ source, target, semitones }) {
    const { sampleRate, bits } = wavFormat(await fs.readFile(source));
    if (bits !== 24) throw new Error(`${source} is ${bits}-bit, and only 24-bit is expected`);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await run(ffmpegPath, [
        '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
        // Read as if at another rate, then put back to its own.
        '-af', `asetrate=${Math.round(sampleRate * 2 ** (semitones / 12))},aresample=${sampleRate}:filter_size=64`,
        // Nothing in the file that changes from one run to the next.
        '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
        '-ac', '1', '-c:a', 'pcm_s24le', target
    ]);
}

const waiting = [...jobs];
await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism() - 1) }, async () => {
    while (waiting.length > 0) await make(waiting.shift());
}));

await fs.writeFile(MADE_MAP_PATH, `${JSON.stringify({
    about: 'The notes no sample pack has, or that replace one it has, by name, made from another. Written by scripts/make-recordings.mjs.',
    recordings
}, null, 2)}\n`);

let bytes = 0;
for (const { target } of jobs) bytes += (await fs.stat(target)).size;
console.log(`${Object.keys(recordings).length} notes made, ${jobs.length} recordings, ${(bytes / 1e6).toFixed(1)} MB`);
console.log(`named in ${path.relative(path.join(ASSETS_ROOT, '..', '..'), MADE_MAP_PATH)}`);
