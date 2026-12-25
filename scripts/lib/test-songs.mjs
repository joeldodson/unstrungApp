// The made-up test songs, for the scripts that need a song to open: where their files are, and how
// one is built from its source. See docs/test-songs.md.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as alphaTab from '@coderline/alphatab';
import { LONG_SONG, TEST_SONGS, songToTex } from '../test-songs/songs.mjs';
import { gpxFromGp, scoreToGp5 } from './older-formats.mjs';

export { LONG_SONG, TEST_SONGS };

export const TEST_SONGS_DIR = path.join(import.meta.dirname, '..', 'test-songs');

/** The path of a test song's file, by its name; the long one when none is given. */
export function testSongPath(fileName = LONG_SONG.file) {
    return path.join(TEST_SONGS_DIR, fileName);
}

/** A test song as { fileName, bytes }, ready for openSongFile in app-ui.mjs. */
export async function readTestSong(fileName = LONG_SONG.file) {
    return { fileName, bytes: new Uint8Array(await readFile(testSongPath(fileName))) };
}

/** Reads alphaTex into a score, with every problem it has in the error's message. */
export function scoreFromTex(tex) {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.logErrors = false;
    importer.initFromString(tex, new alphaTab.Settings());
    try {
        return importer.readScore();
    } catch (error) {
        const problems = [importer.lexerDiagnostics, importer.parserDiagnostics, importer.semanticDiagnostics]
            .flatMap(list => [...(list?.items ?? list ?? [])])
            .filter(item => item.severity === alphaTab.importer.alphaTex.AlphaTexDiagnosticsSeverity.Error)
            .map(item => `line ${item.start?.line}, column ${item.start?.col}: ${item.message}`);
        throw new Error(problems.length > 0 ? problems.slice(0, 5).join('\n') : error.message, { cause: error });
    }
}

/** Builds a song's files from its source: [{ fileName, bytes }], the .gp and then `alsoAs`. */
export function buildSongFiles(song) {
    const score = scoreFromTex(songToTex(song));
    const gp = new alphaTab.exporter.Gp7Exporter().export(score, new alphaTab.Settings());
    const named = extension => song.file.replace(/\.gp$/, `.${extension}`);
    const write = { gpx: () => gpxFromGp(gp), gp5: () => scoreToGp5(score) };
    return [
        { fileName: song.file, bytes: gp },
        ...(song.alsoAs ?? []).map(extension => ({ fileName: named(extension), bytes: write[extension]() }))
    ];
}
