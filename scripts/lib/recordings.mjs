// The guitar and bass recordings unstrung plays: which there are, and where they are kept.
//
// For the scripts that measure and encode them. The app and the web version read neither the WAVs
// nor the packs' .sfz maps, but the copies and the map scripts/build-web-audio.mjs makes from them.

import fs from 'node:fs/promises';
import path from 'node:path';
import { BASS, GREEN_GRETSCH, HAMMER_ON, RELEASE, STACCATO, recordedPitch } from '../../src/shared/recordingChoice.mjs';
import { parseSfzRegions, buildSampleMap } from '../../src/shared/sampleMap.mjs';

export const ASSETS_ROOT = path.join(import.meta.dirname, '..', '..', 'src', 'assets');

/** How far each recording is out of tune, written by scripts/audio/measure-tuning.mjs. */
export const TUNING_PATH = path.join(ASSETS_ROOT, 'samples', 'tuning.json');

/** The notes scripts/make-recordings.mjs makes, by name. */
export const MADE_MAP_PATH = path.join(ASSETS_ROOT, 'samples', 'made.json');

/** The steel-string guitar, and recordings.json, which names its recordings. */
export const STEEL_ROOT = path.join(ASSETS_ROOT, 'samples', 'meta-steel-guitar');

const GRETSCH_PROGRAMS = 'samples/green-gretsch/Programs';
const greenMap = name => `modules/maps_green/${name}.sfz`;

// Each pack's instrument, how its notes were played where they were not picked, its folder of maps, which
// the sample paths in a map are relative to, and the map used.
// The keys of both are sounding pitch. That is how the guitar pack ships; the bass pack's own maps
// are an octave above sounding, being written for bass notation, and scripts/fetch-bass-samples.mjs
// corrects them when it writes the map read here.
const SAMPLE_MAPS = [
    { instrument: GREEN_GRETSCH, programsDir: GRETSCH_PROGRAMS, map: greenMap('ord') },
    { instrument: GREEN_GRETSCH, technique: HAMMER_ON, programsDir: GRETSCH_PROGRAMS, map: greenMap('hammer') },
    { instrument: GREEN_GRETSCH, technique: STACCATO, programsDir: GRETSCH_PROGRAMS, map: greenMap('stac') },
    { instrument: GREEN_GRETSCH, technique: RELEASE, programsDir: GRETSCH_PROGRAMS, map: greenMap('rel_nodecay_tp') },
    { instrument: BASS, programsDir: 'samples/black-and-blue-bass/Programs', map: 'modules/maps_black/reg.sfz' }
];

/** A path under src/assets, written with forward slashes, as it is in the JSON and on the web. */
export const assetPath = absolute => path.relative(ASSETS_ROOT, absolute).split(path.sep).join('/');

const regionFile = region => path.resolve(region.base, region.sample.replace(/\\/g, '/'));

/** The takes of every recording in the packs, as WAV paths in round-robin order, by recording name. */
export async function packTakesByName() {
    const sources = [];
    for (const { instrument, technique, programsDir, map } of SAMPLE_MAPS) {
        const base = path.join(ASSETS_ROOT, programsDir);
        sources.push({ instrument, technique, regions: parseSfzRegions(await fs.readFile(path.join(base, map), 'utf8')), base });
    }
    const steel = JSON.parse(await fs.readFile(path.join(STEEL_ROOT, 'recordings.json'), 'utf8')).recordings;
    return new Map([
        ...[...buildSampleMap(sources)].map(([name, regions]) => [name, regions.map(regionFile)]),
        ...Object.entries(steel).map(([name, files]) => [name, files.map(file => path.join(STEEL_ROOT, file))])
    ]);
}

/** The same for everything there is to play: the packs' recordings, and the notes made from them. */
export async function takesByName() {
    const { recordings } = JSON.parse(await fs.readFile(MADE_MAP_PATH, 'utf8'));
    return new Map([...await packTakesByName(), ...Object.entries(recordings).map(([name, files]) =>
        [name, files.map(file => path.join(ASSETS_ROOT, 'samples', file))])]);
}

/** Every recording once, as { file, key, name }, though a round-robin cycle may use one more than once. */
export async function mappedRecordings() {
    const files = new Map();
    for (const [name, takes] of await takesByName()) {
        const key = recordedPitch(name);
        for (const file of takes) {
            // It is tuned to its note, so it can have only one.
            if (files.has(file) && files.get(file).key !== key) throw new Error(`${assetPath(file)} is mapped to two notes`);
            files.set(file, { file, key, name });
        }
    }
    return [...files.values()];
}
