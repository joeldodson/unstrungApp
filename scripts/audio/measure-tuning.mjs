// Measures how far every guitar and bass recording is out of tune, for the build to correct.
//
//   npm run measure:tuning
//
// Writes src/assets/samples/tuning.json, which is committed: for each recording, its error in
// cents, positive for sharp. scripts/build-web-audio.mjs reads it and corrects each recording as it
// encodes it. The WAVs are never changed. Run it again only when recordings are added or changed;
// the build stops and says so if one has no entry.
//
// How a recording is read is in scripts/lib/recording-pitch.mjs. The report lists what to look at
// before committing: every reading far from the other takes of its note, and every one the
// tuner's detector could not make. One that could not be read at all is given the middle of its
// note's other takes, and is listed in the file under "borrowed". See Tuning every recording in
// docs/steel-string-guitar.md.

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { recordingError } from '../lib/recording-pitch.mjs';
import { mappedRecordings, assetPath, TUNING_PATH } from '../lib/recordings.mjs';
import { decodeWav } from '../tuner/wav.mjs';

// Worth a look when a take reads this far from the middle of its note's takes.
const FAR_FROM_OTHERS_CENTS = 5;

/** A recording's instrument, technique, string and pitch: all of its name but the loudness. */
const noteOf = name => name.slice(0, name.lastIndexOf('/'));

if (!isMainThread) {
    const results = [];
    for (const { file, key, name } of workerData) {
        const { samples, sampleRate } = decodeWav(await fs.readFile(file));
        results.push({ file, key, note: noteOf(name), error: recordingError(samples, sampleRate, key) });
    }
    parentPort.postMessage(results);
} else {
    const recordings = await mappedRecordings();
    const count = Math.max(1, Math.min(os.availableParallelism() - 1, 8));
    const results = (await Promise.all(Array.from({ length: count }, (_, i) => new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: recordings.filter((_, at) => at % count === i) });
        worker.once('message', resolve);
        worker.once('error', reject);
    })))).flat().sort((a, b) => a.key - b.key || a.file.localeCompare(b.file));

    const median = values => {
        const sorted = [...values].sort((a, b) => a - b);
        const middle = sorted.length >> 1;
        return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    };
    const round = cents => Math.round(cents * 10) / 10;

    const cents = {};
    const borrowed = [];
    const notable = [];
    for (const { file, note, error } of results) {
        const name = assetPath(file).replace(/^samples\//, '');
        const others = results.filter(r => r.note === note && r.file !== file && r.error).map(r => r.error.cents);
        if (!error && others.length === 0) throw new Error(`${name} could not be read, nor any other take of its note`);
        const usual = others.length > 0 ? median(others) : error.cents;
        cents[name] = round(error ? error.cents : usual);
        if (!error) {
            borrowed.push(name);
            notable.push(`${name}: not read, given ${round(usual)} from its other takes`);
        } else if (Math.abs(error.cents - usual) > FAR_FROM_OTHERS_CENTS) {
            notable.push(`${name}: ${round(error.cents)}, its other takes ${round(usual)}`);
        } else if (error.by === 'fundamental') {
            notable.push(`${name}: ${round(error.cents)}, read from the fundamental, its other takes ${round(usual)}`);
        }
    }
    await fs.writeFile(TUNING_PATH, `${JSON.stringify({
        about: 'How far each recording is out of tune, in cents, positive for sharp. Written by scripts/audio/measure-tuning.mjs.',
        borrowed, cents
    }, null, 2)}\n`);

    for (const line of notable) console.log(`  ${line}`);
    const sizes = Object.values(cents).map(Math.abs);
    console.log(`${results.length} recordings, typically ${median(sizes).toFixed(1)} cents out, at most ${Math.max(...sizes)}; ` +
        `${sizes.filter(c => c > 10).length} more than 10 cents out; ${borrowed.length} not read`);
    console.log(`written to ${path.relative(process.cwd(), TUNING_PATH)}`);
}
