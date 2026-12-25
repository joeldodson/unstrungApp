// Writes the made-up test songs, scripts/test-songs/*.gp and the rest, from songs.mjs beside them.
//
//   npm run build:test-songs
//
// Run it after changing songs.mjs, and commit the files with it. scripts/songs/check-test-songs.mjs
// fails when the two do not agree. See docs/test-songs.md.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { TEST_SONGS, TEST_SONGS_DIR, buildSongFiles } from './lib/test-songs.mjs';

const written = new Set();
let failed = 0;
for (const song of TEST_SONGS) {
    try {
        for (const { fileName, bytes } of buildSongFiles(song)) {
            fs.writeFileSync(path.join(TEST_SONGS_DIR, fileName), bytes);
            written.add(fileName);
            console.log(`${fileName}, ${bytes.length} bytes`);
        }
    } catch (error) {
        failed++;
        console.error(`${song.file} could not be built:\n${error.message}`);
    }
}

// A song renamed or removed in songs.mjs leaves no file behind.
if (failed === 0) {
    for (const fileName of fs.readdirSync(TEST_SONGS_DIR)) {
        if (/\.(gp|gpx|gp5)$/.test(fileName) && !written.has(fileName)) {
            fs.rmSync(path.join(TEST_SONGS_DIR, fileName));
            console.log(`${fileName} removed, no longer in songs.mjs`);
        }
    }
}
process.exitCode = failed === 0 ? 0 : 1;
