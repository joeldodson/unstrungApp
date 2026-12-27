// Checks the guitar and bass recordings as the app actually loads them.
//
// Every recording that ships is asked for through the app, decoded in its page as playback decodes
// it, and measured, so this covers the map, the encoding and the tuning together:
//
// 1. The range: B0 to D6, no gaps, three loudnesses each, by the names playing asks for them under.
// 2. The octave. The bass pack's own .sfz maps sit an octave above where its recordings sound, because
//    they are written for bass notation, and the guitar pack's do not. Getting that wrong would play
//    every bass note an octave high and nothing would throw.
// 3. The tuning: within 3 cents once settled. The recordings are up to 25 cents out as they were
//    made, and scripts/build-web-audio.mjs corrects each as it encodes it. The few that could not be
//    measured, listed under "borrowed" in src/assets/samples/tuning.json, are left out.
//
// Run: node scripts/progressions/verify-sample-range.mjs              the source tree
//      node scripts/progressions/verify-sample-range.mjs --packaged   release/win-unpacked, which
//                                                                     npm run dist makes

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { HAMMER_ON, RELEASE, STACCATO, STEEL_STRING, recordedPitches, recordingFor } from '../../src/shared/recordingChoice.mjs';
import { APP_DIR, launchApp } from '../lib/app-ui.mjs';
import { TUNING_PATH } from '../lib/recordings.mjs';

const MOST_CENTS_OUT = 3;

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = midi => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

// The measuring code, bundled so that it can be run inside the page.
const { outputFiles: [{ text: measuringCode }] } = await esbuild.build({
    entryPoints: [path.join(APP_DIR, 'scripts', 'lib', 'recording-pitch.mjs')],
    bundle: true, write: false, format: 'iife', globalName: 'recordingPitch'
});

const { app, page, close } = await launchApp({ packaged: process.argv.includes('--packaged') });
try {
    // Read by the app's own main process, so in the packaged app these are the packaged files.
    const shipped = await app.evaluate(({ app: electronApp }) => {
        const fs = process.mainModule.require('node:fs');
        const nodePath = process.mainModule.require('node:path');
        const root = electronApp.getAppPath();
        return {
            packaged: electronApp.isPackaged,
            map: JSON.parse(fs.readFileSync(nodePath.join(root, 'dist-web', 'audio', 'sample-map.json'), 'utf8')),
            wavs: ['samples', 'speech'].filter(name => fs.existsSync(nodePath.join(root, 'src', 'assets', name)))
        };
    });
    console.log(`Driving ${shipped.packaged ? 'the packaged app' : 'the source tree'}`);
    if (shipped.packaged) check('the WAVs are not packaged', shipped.wavs.length === 0, shipped.wavs.join(', '));

    console.log('=== The pooled range the app reports ===');
    const listed = await page.evaluate(() => window.unstrung.getGuitarRecordings());
    check('the app lists what was built', JSON.stringify(listed) === JSON.stringify(shipped.map.recordings));
    const names = Object.keys(listed);
    const keys = recordedPitches(names);
    console.log(`  ${keys.length} notes, ${noteName(keys[0])} (${keys[0]}) to ${noteName(keys.at(-1))} (${keys.at(-1)})`);
    check('reaches the low B of a 5-string bass', keys[0] === 23, `lowest is ${noteName(keys[0])}`);
    check('still reaches the top of the guitar', keys.at(-1) === 86, `highest is ${noteName(keys.at(-1))}`);
    check('every semitone in between is covered', keys.every((k, i) => i === 0 || k === keys[i - 1] + 1));
    check('a 4-string bass low E is there', keys.includes(28));
    check('drop tunings are covered down to drop A', keys.includes(33) && keys.includes(35) && keys.includes(38));
    const asked = keys.flatMap(midi => ['p', 'mf', 'f'].flatMap(velocity => ['guitar', 'bass'].flatMap(kind =>
        ['normal', HAMMER_ON, STACCATO, RELEASE].map(technique => recordingFor({ midi, velocity, technique }, { kind })))));
    for (let string = 1; string <= 6; string++) {
        for (const midi of keys.filter(key => key >= 35)) {
            // Every fret a pitch could be written at on that string.
            for (let fret = 0; fret <= 24; fret++) {
                for (const velocity of ['p', 'mf', 'f']) asked.push(recordingFor({ midi, velocity, string, fret }, { guitar: STEEL_STRING }));
            }
        }
    }
    const gaps = asked.filter(name => !(shipped.map.recordings[name]?.length > 0));
    check('every note has all three loudnesses', gaps.length === 0, gaps.join(', '));
    const unasked = new Set(names).difference(new Set(asked));
    check('and there is no recording that nothing asks for', unasked.size === 0, [...unasked].join(', '));

    console.log('=== Every recording, measured as it is played ===');
    // Its return value would be the bundle itself, which cannot be sent back.
    await page.evaluate(`${measuringCode}; window.__recordingPitch = recordingPitch; undefined;`);
    const measured = await page.evaluate(async recordings => {
        const { recordingError, struckError, octavesOff } = window.__recordingPitch;
        const context = new OfflineAudioContext(1, 1, 48000);
        const jobs = Object.entries(recordings).map(([name, files]) => ({ name, key: Number(name.split('/').at(-2)), files }));
        const results = [];
        const seen = new Set();
        const work = async () => {
            while (jobs.length > 0) {
                const { key, name, files } = jobs.shift();
                for (const file of files) {
                    if (seen.has(file)) continue;
                    seen.add(file);
                    try {
                        const bytes = await window.unstrung.getGuitarSampleAudio(file);
                        const buffer = await context.decodeAudioData(
                            bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
                        const samples = buffer.getChannelData(0);
                        const staccato = name.includes('/staccato/');
                        results.push({
                            key, name, file, error: staccato ? null : recordingError(samples, buffer.sampleRate, key),
                            struck: staccato ? struckError(samples, buffer.sampleRate, key) : null,
                            octaves: octavesOff(samples, buffer.sampleRate, key, { struck: !name.includes('/normal/') })
                        });
                    } catch (error) {
                        results.push({ key, name, file, failed: error.message });
                    }
                }
            }
        };
        await Promise.all(Array.from({ length: 6 }, work));
        return results;
    }, shipped.map.recordings);

    const { borrowed, cents } = JSON.parse(await readFile(TUNING_PATH, 'utf8'));
    const wavName = file => file.replace(/^samples\//, '').replace(/\.opus$/, '.wav');
    const list = results => results.slice(0, 12).map(r => path.basename(r.file)).join(', ');

    const broken = measured.filter(r => r.failed);
    for (const r of broken.slice(0, 5)) console.log(`        ${r.file}: ${r.failed}`);
    check('every recording loads and decodes', broken.length === 0, `${measured.length - broken.length} of ${measured.length}`);
    check('every recording measured is one that was tuned, and none is missing',
        measured.length === Object.keys(cents).length && measured.every(r => wavName(r.file) in cents));

    // One take that dies away may read an octave up. A note mapped wrongly reads so in all of them.
    // A release has no note in it to read.
    const notes = Map.groupBy(measured.filter(r => !r.failed && !r.name.includes('/release/')), r => r.name.slice(0, r.name.lastIndexOf('/')));
    const wrongOctave = [...notes].filter(([, takes]) => takes.filter(r => r.octaves === 0).length <= takes.length / 2);
    check('every note of every instrument sounds in its own octave', wrongOctave.length === 0, wrongOctave.map(([note]) => note).join(', '));

    // A staccato note is tuned by the middle of its takes, read as they are struck.
    const staccato = Map.groupBy(measured.filter(r => r.struck !== null && r.struck !== undefined && !borrowed.includes(wavName(r.file))), r => r.name);
    const middles = [...staccato].map(([name, takes]) => {
        const sorted = takes.map(r => r.struck).sort((a, b) => a - b);
        return { name, cents: (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2 };
    });
    const outOfTune = middles.filter(({ cents }) => Math.abs(cents) > MOST_CENTS_OUT);
    check(`every staccato note read is within ${MOST_CENTS_OUT} cents as it is struck`, middles.length > 0 && outOfTune.length === 0,
        `${middles.length} notes, at most ${Math.max(...middles.map(m => Math.abs(m.cents))).toFixed(2)}${outOfTune.map(m => `; ${m.name} ${m.cents.toFixed(1)}`).join('')}`);

    const unread = measured.filter(r => !r.failed && !r.error && r.struck === null && !borrowed.includes(wavName(r.file)));
    check('every recording can be read, bar those listed as not', unread.length === 0, list(unread));
    const read = measured.filter(r => r.error && !borrowed.includes(wavName(r.file)));
    const out = read.filter(r => Math.abs(r.error.cents) > MOST_CENTS_OUT);
    for (const r of out) console.log(`        ${r.file} (${noteName(r.key)}): ${r.error.cents.toFixed(1)} cents`);
    const sizes = read.map(r => Math.abs(r.error.cents)).sort((a, b) => a - b);
    check(`every recording is within ${MOST_CENTS_OUT} cents of its note`, read.length > 0 && out.length === 0,
        `${read.length} read, typically ${sizes[sizes.length >> 1]?.toFixed(2)} cents out, at most ${sizes.at(-1)?.toFixed(2)}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
