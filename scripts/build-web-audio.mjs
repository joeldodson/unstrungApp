// Encodes the guitar and bass recordings and the spoken chord names as Opus, and tunes the recordings.
// The desktop app and the web version both play the result. The WAVs under src/assets are the masters,
// and neither ships them.
//
//   npm run build:web-audio
//
// npm start, npm run dist and npm run build:web all run it first.
//
// Writes dist-web/audio, which is generated and not committed:
//   samples/...            every recording the sample maps use, as .opus, in the same folders as
//                          under src/assets/samples
//   sample-map.json        which file plays for each MIDI key and velocity tier, in round-robin
//                          order, read from the .sfz maps by src/shared/sampleMap.mjs
//   speech/<voice>/...     every spoken chord name, as .opus, and each voice's manifest.json with
//                          its file names changed to .opus
//   speech/voices.json     the voices, for the Settings dialog
//
// Tuning: src/assets/samples/tuning.json says how many cents each recording is out, measured by
// scripts/audio/measure-tuning.mjs. Each is corrected here by playing it that much slower or
// faster, about 1 percent at most. See Tuning every recording in docs/steel-string-guitar.md.
//
// Why Opus: the WAVs are 415 MB, far too much to send to a browser. Opus is decoded by Chrome's
// decodeAudioData, so playback code is unchanged; it switches to short frames on transients, which
// keeps the pick attack. 96 kbps mono for the instruments, 32 kbps for speech.
//
// Only a file whose WAV is newer than its Opus copy, or whose tuning has changed, is encoded again, so
// a second run is quick. All of them are where the encoding settings have changed since. encoding.json
// records both. Each is
// written under a temporary name and renamed once whole, so an encode that is stopped is not taken for
// a finished one, and a file no longer used is removed. Finding 21 of
// docs/unstrungApp-code-review-astra63.html.
// The encoder is ffmpeg, from the ffmpeg-static package: a build tool only, never shipped.

import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import ffmpegPath from 'ffmpeg-static';
import { ASSETS_ROOT, TUNING_PATH, assetPath, recordingsByKey } from './lib/recordings.mjs';
import { wavFormat } from './tuner/wav.mjs';

const run = promisify(execFile);
const root = path.join(import.meta.dirname, '..');
const outRoot = path.join(root, 'dist-web', 'audio');

const SAMPLE_BITRATE = '96k';
const SPEECH_BITRATE = '32k';
// Everything given to ffmpeg but the files and the bitrate.
const ENCODER_OPTIONS = [
    '-ac', '1',
    '-c:a', 'libopus', '-vbr', 'on', '-application', 'audio',
    // No metadata: the files are named by the map, and it would only add bytes.
    '-map_metadata', '-1'
];

// Opus is always 48 kHz, so every recording is resampled anyway. This is done more finely than ffmpeg
// does by default, since it is also what corrects the tuning.
const RESAMPLER = 'aresample=48000:filter_size=64';

const opusName = relative => relative.replace(/\.wav$/i, '.opus');

const settingsPath = path.join(outRoot, 'encoding.json');
const { stdout: ffmpegVersion } = await run(ffmpegPath, ['-version']);
const settings = {
    samples: SAMPLE_BITRATE, speech: SPEECH_BITRATE, options: ENCODER_OPTIONS, resampler: RESAMPLER,
    encoder: ffmpegVersion.split(/\r?\n/)[0]
};
const encodedBefore = await readEncoding();
const sameSettings = JSON.stringify(encodedBefore?.settings) === JSON.stringify(settings);

/** What the last whole run recorded, or null where there was none, or one from before it kept tuning. */
async function readEncoding() {
    let text;
    try {
        text = await fs.readFile(settingsPath, 'utf8');
    } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
    }
    return JSON.parse(text);
}

async function isUpToDate({ source, target, cents }) {
    if (!sameSettings) return false;
    if (cents !== undefined && encodedBefore.cents[assetPath(source)] !== cents) return false;
    try {
        const [s, t] = await Promise.all([fs.stat(source), fs.stat(target)]);
        return t.mtimeMs >= s.mtimeMs;
    } catch {
        return false;
    }
}

/** The ffmpeg filter that brings a recording `cents` sharp into tune: read as if at a slower rate. */
async function tuningFilter(source, cents) {
    const file = await fs.open(source);
    try {
        const { buffer, bytesRead } = await file.read(Buffer.alloc(4096), 0, 4096, 0);
        const { sampleRate } = wavFormat(buffer.subarray(0, bytesRead));
        if (!sampleRate) throw new Error(`No sample rate found in ${source}`);
        // A whole number of samples a second, which at 44,100 is within 0.02 cents.
        return `asetrate=${Math.round(sampleRate * 2 ** (-cents / 1200))},${RESAMPLER}`;
    } finally {
        await file.close();
    }
}

async function encode({ source, target, bitrate, cents }) {
    await fs.mkdir(path.dirname(target), { recursive: true });
    // Still ends in .opus, which is how ffmpeg knows what to write.
    const partial = target.replace(/\.opus$/, '.partial.opus');
    await run(ffmpegPath, [
        '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
        ...(cents === undefined ? [] : ['-af', await tuningFilter(source, cents)]),
        ...ENCODER_OPTIONS, '-b:a', bitrate, partial
    ]);
    await fs.rename(partial, target);
}

/** Runs `work` on every job a few at a time, one per processor, and gives the results in order. */
async function forAll(jobs, work) {
    const results = new Array(jobs.length);
    let next = 0;
    const worker = async () => {
        while (next < jobs.length) {
            const at = next++;
            results[at] = await work(jobs[at]);
        }
    };
    await Promise.all(Array.from({ length: Math.max(1, os.cpus().length) }, worker));
    return results;
}

/** The jobs whose Opus copy is missing or out of date. */
async function outOfDate(jobs) {
    const upToDate = await forAll(jobs, isUpToDate);
    return jobs.filter((_, i) => !upToDate[i]);
}

// --- Samples -------------------------------------------------------------------------------

const sampleMap = { format: 1, velocities: ['p', 'mf', 'f'], notes: {} };
const sampleFiles = new Set();
for (const [key, byVelocity] of await recordingsByKey()) {
    const entry = {};
    for (const [velocity, wavs] of Object.entries(byVelocity)) {
        entry[velocity] = wavs.map(wav => {
            sampleFiles.add(wav);
            return opusName(assetPath(wav));
        });
    }
    sampleMap.notes[key] = entry;
}

const tuning = JSON.parse(await fs.readFile(TUNING_PATH, 'utf8')).cents;
const sampleJobs = [...sampleFiles].map(source => {
    const cents = tuning[assetPath(source).replace(/^samples\//, '')];
    if (cents === undefined) {
        throw new Error(`${assetPath(source)} has not been measured. Run npm run measure:tuning.`);
    }
    return { source, target: path.join(outRoot, opusName(assetPath(source))), bitrate: SAMPLE_BITRATE, cents };
});

// --- Speech --------------------------------------------------------------------------------

const speechRoot = path.join(ASSETS_ROOT, 'speech');
const speechJobs = [];
const manifests = [];
for (const voice of await fs.readdir(speechRoot)) {
    let manifest;
    try {
        manifest = JSON.parse(await fs.readFile(path.join(speechRoot, voice, 'manifest.json'), 'utf8'));
    } catch (error) {
        // A folder without one is not a voice. One that cannot be read is a broken voice.
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') continue;
        throw new Error(`The manifest of the voice ${voice} could not be read: ${error.message}`);
    }
    const phrases = {};
    for (const [text, file] of Object.entries(manifest.phrases)) {
        phrases[text] = opusName(file);
        speechJobs.push({
            source: path.join(speechRoot, voice, file),
            target: path.join(outRoot, 'speech', voice, opusName(file)),
            bitrate: SPEECH_BITRATE
        });
    }
    manifests.push({ voice, manifest: { ...manifest, phrases } });
}

// --- Write ---------------------------------------------------------------------------------

const started = Date.now();
const samplesToEncode = await outOfDate(sampleJobs);
const speechToEncode = await outOfDate(speechJobs);
// The record goes before anything it describes changes, and is written again once all of it has. So a
// run that is stopped leaves none, and the next encodes everything.
if (samplesToEncode.length + speechToEncode.length > 0) await fs.rm(settingsPath, { force: true });
await forAll([...samplesToEncode, ...speechToEncode], encode);

await fs.mkdir(outRoot, { recursive: true });
await fs.writeFile(path.join(outRoot, 'sample-map.json'), JSON.stringify(sampleMap));
for (const { voice, manifest } of manifests) {
    await fs.writeFile(path.join(outRoot, 'speech', voice, 'manifest.json'), JSON.stringify(manifest, null, 2));
}
// The voices on offer, as the desktop app's speech:list-voices lists them, since a browser cannot
// read the folder to find them.
await fs.writeFile(path.join(outRoot, 'speech', 'voices.json'), JSON.stringify(
    manifests.map(({ manifest }) => ({ id: manifest.voice, label: manifest.label }))
        .sort((a, b) => a.label.localeCompare(b.label)), null, 2));

await fs.writeFile(settingsPath, JSON.stringify({
    settings, cents: Object.fromEntries(sampleJobs.map(job => [assetPath(job.source), job.cents]))
}, null, 2));

// Whatever else is in the folder is from an earlier build.
const wanted = new Set([
    ...sampleJobs.map(job => job.target), ...speechJobs.map(job => job.target), settingsPath,
    path.join(outRoot, 'sample-map.json'), path.join(outRoot, 'speech', 'voices.json'),
    ...manifests.map(({ voice }) => path.join(outRoot, 'speech', voice, 'manifest.json'))
].map(file => path.resolve(file)));
let removed = 0;
for (const entry of await fs.readdir(outRoot, { recursive: true, withFileTypes: true })) {
    const file = path.resolve(entry.parentPath, entry.name);
    if (!entry.isFile() || wanted.has(file)) continue;
    await fs.rm(file);
    removed++;
}

async function totalBytes(files) {
    let sum = 0;
    for (const file of files) sum += (await fs.stat(file)).size;
    return sum;
}
const mb = bytes => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

console.log('=== audio build ===');
console.log(`samples: ${sampleJobs.length} files (${samplesToEncode.length} encoded, ${sampleJobs.length - samplesToEncode.length} up to date), ` +
    `${mb(await totalBytes(sampleJobs.map(j => j.source)))} WAV -> ${mb(await totalBytes(sampleJobs.map(j => j.target)))} Opus`);
console.log(`speech:  ${speechJobs.length} files (${speechToEncode.length} encoded, ${speechJobs.length - speechToEncode.length} up to date), ` +
    `${mb(await totalBytes(speechJobs.map(j => j.source)))} WAV -> ${mb(await totalBytes(speechJobs.map(j => j.target)))} Opus`);
console.log(`keys:    ${Object.keys(sampleMap.notes).length}, voices: ${manifests.map(m => m.voice).join(', ')}`);
if (removed > 0) console.log(`removed: ${removed} files no longer used`);
console.log(`output:  ${path.relative(root, outRoot)}, in ${((Date.now() - started) / 1000).toFixed(0)} s`);
