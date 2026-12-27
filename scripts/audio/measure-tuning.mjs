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
//
// Two sets are too short for that. A staccato note is read as it is struck, which is all there is of it,
// and is given the middle of its note's takes; where those disagree, and for every release, which has no
// note in it, the normal recordings of the same pitch say how far the string was out.

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { HAMMER_ON, RELEASE, STACCATO, recordedTechnique } from '../../src/shared/recordingChoice.mjs';
import { recordingError, struckError } from '../lib/recording-pitch.mjs';
import { mappedRecordings, assetPath, TUNING_PATH } from '../lib/recordings.mjs';
import { decodeWav } from '../tuner/wav.mjs';

// Worth a look when a take reads this far from the middle of its note's takes.
const FAR_FROM_OTHERS_CENTS = 5;
// The takes of a staccato note or a hammer-on further apart than this are not trusted.
const TAKES_APART_CENTS = 6;
// Nor is a hammer-on this far from the picked notes of its pitch. The highest, D6, has faded into the noise
// by the time a reading can settle: it read 10 sharp there, and 7 flat, as the picked ones do, while it sounded.
const HAMMER_ON_APART_CENTS = 15;

/** A recording's instrument, technique, string and pitch: all of its name but the loudness. */
const noteOf = name => name.slice(0, name.lastIndexOf('/'));

if (!isMainThread) {
    const results = [];
    for (const { file, key, name } of workerData) {
        const technique = recordedTechnique(name);
        let error = null;
        if (technique !== RELEASE) {
            const { samples, sampleRate } = decodeWav(await fs.readFile(file));
            if (technique === STACCATO) {
                const cents = struckError(samples, sampleRate, key);
                error = cents === null ? null : { cents, by: 'struck' };
            } else error = recordingError(samples, sampleRate, key);
        }
        results.push({ file, key, note: noteOf(name), technique, error });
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
    const readings = note => results.filter(r => r.note === note && r.error);
    for (const { file, note, technique, error } of results) {
        const name = assetPath(file).replace(/^samples\//, '');
        const takes = readings(note).map(r => r.error.cents);
        const agree = takes.length > 0 && Math.max(...takes) - Math.min(...takes) <= TAKES_APART_CENTS;
        if (technique === STACCATO && agree) {
            cents[name] = round(median(takes));
            continue;
        }
        const normal = readings(note.replace(`/${technique}/`, '/normal/')).map(r => r.error.cents);
        const trusted = cents => technique !== HAMMER_ON || (agree && Math.abs(cents - median(normal)) <= HAMMER_ON_APART_CENTS);
        const others = readings(note).filter(r => r.file !== file).map(r => r.error.cents).filter(trusted);
        if (technique === RELEASE || technique === STACCATO || (error && !trusted(error.cents)) || (!error && others.length === 0)) {
            if (normal.length === 0) throw new Error(`${name} could not be read, nor any other recording of its note`);
            cents[name] = round(median(normal));
            borrowed.push(name);
            if (technique !== RELEASE) notable.push(`${name}: given ${cents[name]} from the normal recordings of its note`);
            continue;
        }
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
        `${sizes.filter(c => c > 10).length} more than 10 cents out; ${borrowed.length} given another recording's`);
    console.log(`written to ${path.relative(process.cwd(), TUNING_PATH)}`);
}
