// How many recordings a track loads before it can play, how large they are to download, and how much
// memory they take decoded. A report, not a check: nothing here can fail.
//
//   npm run build:web-audio
//   node scripts/audio/report-sample-loading.mjs [song file or folder ...]
//
// Without a song it reads the made-up ones in scripts/test-songs. The figures are for the whole track, on
// each guitar there is to choose, the first the default; a bass track is the same on either. "One take" is
// what it would be with no round robins, every repeat of a note playing the same recording, as until
// 2026-12-27.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildAudioTrack } from '../../src/shared/audioTrack.mjs';
import { GUITARS, takeOf, trackKind } from '../../src/shared/recordingChoice.mjs';
import { extractScoreMetadata } from '../../src/shared/scoreMetadata.mjs';
import { ASSETS_ROOT } from '../lib/recordings.mjs';
import { wavFormat } from '../tuner/wav.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const audio = path.join(root, 'dist-web', 'audio');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);
const { recordings } = JSON.parse(fs.readFileSync(path.join(audio, 'sample-map.json'), 'utf8'));

const given = process.argv.slice(2);
const files = (given.length > 0 ? given : [path.join(root, 'scripts', 'test-songs')]).flatMap(where =>
    fs.statSync(where).isDirectory()
        ? fs.readdirSync(where).filter(name => /\.(gp|gp[3-5x]|xml|musicxml|mxl)$/i.test(name)).map(name => path.join(where, name))
        : [where]);

/** A recording's length in seconds, from its WAV, and its size as it is downloaded. */
const sizes = new Map();
function sizeOf(file) {
    if (!sizes.has(file)) {
        const wav = path.join(ASSETS_ROOT, file.replace(/\.opus$/, '.wav'));
        const handle = fs.openSync(wav);
        const start = Buffer.alloc(4096);
        fs.readSync(handle, start, 0, 4096, 0);
        fs.closeSync(handle);
        const { sampleRate, bits, channels, dataSize } = wavFormat(start);
        sizes.set(file, { seconds: dataSize / (channels * bits / 8) / sampleRate, bytes: fs.statSync(path.join(audio, file)).size });
    }
    return sizes.get(file);
}

const total = list => list.reduce((sum, file) => {
    const { seconds, bytes } = sizeOf(file);
    // Decoded, a sample is a 4-byte float, 48,000 a second on most machines.
    return { count: sum.count + 1, download: sum.download + bytes / 1e6, memory: sum.memory + seconds * 48000 * 4 / 1e6 };
}, { count: 0, download: 0, memory: 0 });
const say = ({ count, download, memory }) => `${count} recordings, ${download.toFixed(1)} MB to download, ${memory.toFixed(0)} MB in memory`;

for (const file of files) {
    const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(fs.readFileSync(file)));
    for (const { index, name } of extractScoreMetadata(score).tracks) {
        const guitars = trackKind(score.tracks[index]) === 'bass' ? ['bass'] : GUITARS;
        for (const [i, guitar] of guitars.entries()) {
            const { notes, stops } = buildAudioTrack(score, index, { guitar });
            const sounds = [...notes, ...stops.filter(stop => stop.release)];
            const all = new Set(sounds.map(note => takeOf(recordings, note)).filter(Boolean));
            const one = new Set(sounds.map(note => takeOf(recordings, { ...note, take: 0 })).filter(Boolean));
            if (i === 0) console.log(`${path.basename(file)}, ${name}, ${notes.length} notes`);
            console.log(`  ${guitar}: ${say(total([...all]))}`);
            if (one.size < all.size) console.log(`    one take: ${say(total([...one]))}`);
        }
    }
}
