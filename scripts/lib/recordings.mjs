// The guitar and bass recordings unstrung plays: which there are, and where they are kept.
//
// For the scripts that measure and encode them. The app and the web version read neither the WAVs
// nor the packs' .sfz maps, but the copies and the map scripts/build-web-audio.mjs makes from them.

import fs from 'node:fs/promises';
import path from 'node:path';
import { parseSfzRegions, buildSampleMap } from '../../src/shared/sampleMap.mjs';

export const ASSETS_ROOT = path.join(import.meta.dirname, '..', '..', 'src', 'assets');

/** How far each recording is out of tune, written by scripts/audio/measure-tuning.mjs. */
export const TUNING_PATH = path.join(ASSETS_ROOT, 'samples', 'tuning.json');

// Each pack's folder of maps, which the sample paths in a map are relative to, and the map used.
// The keys of both are sounding pitch. That is how the guitar pack ships; the bass pack's own maps
// are an octave above sounding, being written for bass notation, and scripts/fetch-bass-samples.mjs
// corrects them when it writes the map read here.
const SAMPLE_MAPS = [
    { programsDir: 'samples/green-gretsch/Programs', map: 'modules/maps_green/ord.sfz' },
    { programsDir: 'samples/black-and-blue-bass/Programs', map: 'modules/maps_black/reg.sfz' }
];

/** A path under src/assets, written with forward slashes, as it is in the JSON and on the web. */
export const assetPath = absolute => path.relative(ASSETS_ROOT, absolute).split(path.sep).join('/');

/** Which recordings play for each MIDI key and velocity: a Map of key to { p, mf, f }, each WAV paths. */
export async function recordingsByKey() {
    const sources = [];
    for (const { programsDir, map } of SAMPLE_MAPS) {
        const base = path.join(ASSETS_ROOT, programsDir);
        sources.push({ regions: parseSfzRegions(await fs.readFile(path.join(base, map), 'utf8')), base });
    }
    const byKey = new Map();
    for (const [key, byVelocity] of [...buildSampleMap(sources)].sort((a, b) => a[0] - b[0])) {
        byKey.set(key, Object.fromEntries(Object.entries(byVelocity).map(([velocity, regions]) =>
            [velocity, regions.map(region => path.resolve(region.base, region.sample.replace(/\\/g, '/')))])));
    }
    return byKey;
}

/** Every recording once, as { file, key }, though a round-robin cycle may use one more than once. */
export async function mappedRecordings() {
    const files = new Map();
    for (const [key, byVelocity] of await recordingsByKey()) {
        for (const file of Object.values(byVelocity).flat()) {
            // It is tuned to its note, so it can have only one.
            if (files.has(file) && files.get(file) !== key) throw new Error(`${assetPath(file)} is mapped to two notes`);
            files.set(file, key);
        }
    }
    return [...files].map(([file, key]) => ({ file, key }));
}
