// The guitar and bass recordings unstrung plays: which there are, and where they are kept.
//
// For the scripts that measure and encode them. The app and the web version read neither the WAVs
// nor the packs' .sfz maps, but the copies and the map scripts/build-web-audio.mjs makes from them.

import fs from 'node:fs/promises';
import path from 'node:path';
import { BASS, GREEN_GRETSCH } from '../../src/shared/recordingChoice.mjs';
import { parseSfzRegions, buildSampleMap } from '../../src/shared/sampleMap.mjs';

export const ASSETS_ROOT = path.join(import.meta.dirname, '..', '..', 'src', 'assets');

/** How far each recording is out of tune, written by scripts/audio/measure-tuning.mjs. */
export const TUNING_PATH = path.join(ASSETS_ROOT, 'samples', 'tuning.json');

// Each pack's instrument, its folder of maps, which the sample paths in a map are relative to, and the
// map used.
// The keys of both are sounding pitch. That is how the guitar pack ships; the bass pack's own maps
// are an octave above sounding, being written for bass notation, and scripts/fetch-bass-samples.mjs
// corrects them when it writes the map read here.
const SAMPLE_MAPS = [
    { instrument: GREEN_GRETSCH, programsDir: 'samples/green-gretsch/Programs', map: 'modules/maps_green/ord.sfz' },
    { instrument: BASS, programsDir: 'samples/black-and-blue-bass/Programs', map: 'modules/maps_black/reg.sfz' }
];

/** A path under src/assets, written with forward slashes, as it is in the JSON and on the web. */
export const assetPath = absolute => path.relative(ASSETS_ROOT, absolute).split(path.sep).join('/');

/** The regions of the packs' maps by recording name, as buildSampleMap gives them. */
async function regionsByName() {
    const sources = [];
    for (const { instrument, programsDir, map } of SAMPLE_MAPS) {
        const base = path.join(ASSETS_ROOT, programsDir);
        sources.push({ instrument, regions: parseSfzRegions(await fs.readFile(path.join(base, map), 'utf8')), base });
    }
    return buildSampleMap(sources);
}

const regionFile = region => path.resolve(region.base, region.sample.replace(/\\/g, '/'));

/** Every recording's takes, as WAV paths in round-robin order: a Map of recording name to a list. */
export async function takesByName() {
    return new Map([...await regionsByName()].map(([name, regions]) => [name, regions.map(regionFile)]));
}

/** Every recording once, as { file, key }, though a round-robin cycle may use one more than once. */
export async function mappedRecordings() {
    const files = new Map();
    for (const region of [...(await regionsByName()).values()].flat()) {
        const file = regionFile(region);
        // It is tuned to its note, so it can have only one.
        if (files.has(file) && files.get(file) !== region.key) throw new Error(`${assetPath(file)} is mapped to two notes`);
        files.set(file, region.key);
    }
    return [...files].map(([file, key]) => ({ file, key }));
}
