// Fetches the steel-string acoustic guitar: Meta Steel Guitar 1.0.1, from Meta Open Sound, CC0.
//
//   npm run fetch:steel-guitar
//   node scripts/fetch-steel-guitar.mjs --zip <file>     from a copy already downloaded
//
// Downloads the full-quality release, 661 MB, and checks it and every file in it against their published
// checksums. Writes the 375 WAVs unchanged to src/assets/samples/meta-steel-guitar with the pack's
// license, and recordings.json, which says what each is of. All of it is committed.
//
// Each string is recorded on its own, from open to fret 20, but for B2 on string 6, at three loudnesses,
// one take of each. The names say which, as in INSGuitarSteel_StringHighE_Vel02_G4_01.wav. The pack's own
// SFZ map is not used: it chooses strings by a MIDI controller. See docs/steel-string-guitar.md.

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { STEEL_STRING, recordingName } from '../src/shared/recordingChoice.mjs';
import { download } from './lib/download.mjs';
import { STEEL_ROOT } from './lib/recordings.mjs';
import { zipEntries } from './lib/zip.mjs';

const RELEASE = 'https://github.com/facebookincubator/Meta-open-sound/releases/download/meta-steel-guitar-v1.0.1/' +
    'meta-open-sound-meta-steel-guitar-wav.zip';
const RELEASE_SHA256 = 'c48be95e9caf6eea324e6f60022b118b5097537765243b243dbd7af0a4952928';

const STRINGS = { LowE: 6, A: 5, D: 4, G: 3, B: 2, HighE: 1 };
const LOUDNESSES = { '01': 'p', '02': 'mf', '03': 'f' };
const PITCH_CLASSES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
const NAME = /^INSGuitarSteel_String(LowE|A|D|G|B|HighE)_Vel(01|02|03)_([A-G]s?)(\d)_01\.wav$/;

const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');

const local = process.argv.indexOf('--zip');
if (local < 0) console.log(`Downloading ${RELEASE}`);
const archive = local < 0 ? await download(RELEASE) : await fs.readFile(process.argv[local + 1]);
if (sha256(archive) !== RELEASE_SHA256) throw new Error('The download is not the release this script was written for');

const files = new Map(zipEntries(archive).map(({ name, read }) => [path.posix.basename(name), read]));
const sums = files.get('SHA256SUMS')().toString('utf8').trim().split(/\r?\n/).map(line => line.split(/\s+/));

await fs.mkdir(STEEL_ROOT, { recursive: true });
const recordings = {};
let bytes = 0;
for (const [sum, file] of sums) {
    const match = file.match(NAME);
    if (!match && file !== 'LICENSE') continue;
    const data = files.get(file)();
    if (sha256(data) !== sum) throw new Error(`${file} does not match its checksum`);
    await fs.writeFile(path.join(STEEL_ROOT, file), data);
    if (!match) continue;
    bytes += data.length;
    const [, string, loudness, pitch, octave] = match;
    recordings[recordingName({
        instrument: STEEL_STRING, string: STRINGS[string],
        midi: PITCH_CLASSES.indexOf(pitch) + 12 * (Number(octave) + 1), velocity: LOUDNESSES[loudness]
    })] = [file];
}
await fs.writeFile(path.join(STEEL_ROOT, 'recordings.json'), `${JSON.stringify({
    about: 'What each recording is of. Written by scripts/fetch-steel-guitar.mjs.',
    recordings
}, null, 2)}\n`);
console.log(`${Object.keys(recordings).length} recordings, ${(bytes / 1e6).toFixed(1)} MB`);
