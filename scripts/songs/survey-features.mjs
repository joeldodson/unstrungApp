// Lists the features of the song files under a folder, with how many files of each format have each.
//
//   node scripts/songs/survey-features.mjs <folder> [more folders]
//
// Prints counts and feature names only: no title, note or word of a song. The features are those
// unstrung treats differently, from scripts/lib/score-features.mjs. A feature the made-up test songs
// lack is marked "not in the test songs". See docs/test-songs.md.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as alphaTab from '@coderline/alphatab';
import { scoreFeatures, songFilesUnder } from '../lib/score-features.mjs';

const TEST_SONGS = path.join(import.meta.dirname, '..', 'test-songs');

const folders = process.argv.slice(2);
if (folders.length === 0) {
    console.error('Give one or more folders of song files.');
    process.exit(2);
}

const read = file => scoreFeatures(alphaTab.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(fs.readFileSync(file))));

const files = folders.flatMap(folder => songFilesUnder(fs, path, folder));
const byFeature = new Map();
const formats = new Map();
for (const file of files) {
    const format = path.extname(file).slice(1).toLowerCase();
    formats.set(format, (formats.get(format) ?? 0) + 1);
    for (const feature of read(file)) {
        if (!byFeature.has(feature)) byFeature.set(feature, new Map());
        const counts = byFeature.get(feature);
        counts.set(format, (counts.get(format) ?? 0) + 1);
    }
}

const inTestSongs = new Set(fs.existsSync(TEST_SONGS)
    ? songFilesUnder(fs, path, TEST_SONGS).flatMap(file => [...read(file)]) : []);

console.log(`${files.length} files: ${[...formats].map(([format, n]) => `${n} .${format}`).join(', ')}\n`);
for (const feature of [...byFeature.keys()].sort()) {
    const counts = byFeature.get(feature);
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const missing = inTestSongs.has(feature) ? '' : '  -- not in the test songs';
    console.log(`${String(total).padStart(3)}  ${feature}  (${[...counts].map(([format, n]) => `${n} .${format}`).join(', ')})${missing}`);
}
const lacking = [...byFeature.keys()].filter(feature => !inTestSongs.has(feature));
console.log(`\n${byFeature.size} features, ${lacking.length} not in the test songs.`);
