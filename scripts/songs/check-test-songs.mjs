// Checks the made-up test songs, scripts/test-songs, and what unstrung says about them.
//
//   node scripts/songs/check-test-songs.mjs
//
// Five things: the files are what songs.mjs builds; every measure is read as songs.mjs says it
// should be, those readings having been written from the notation and not copied from unstrung; no
// reading, short or full, has "undefined" or "NaN" in it; the song written in three formats reads and
// plays the same in all of them, strums included; and every feature unstrung treats differently,
// listed in scripts/lib/score-features.mjs, is in some test song.
//
// The files read are the committed ones, so this covers opening a file as well as reading a score.
// See docs/test-songs.md.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as alphaTab from '@coderline/alphatab';
import { extractScoreMetadata } from '../../src/shared/scoreMetadata.mjs';
import { buildAudioTrack } from '../../src/shared/audioTrack.mjs';
import { FEATURES, scoreFeatures } from '../lib/score-features.mjs';
import { TEST_SONGS, TEST_SONGS_DIR, buildSongFiles } from '../lib/test-songs.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};
const load = bytes => alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes);
const readings = score => JSON.stringify(extractScoreMetadata(score));

/** Every difference between what was expected and what was read, each with where it is. */
function differences(expected, actual, where) {
    return Object.entries(expected)
        .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(actual[key]))
        .map(([key, value]) => `${where}, ${key}: expected ${JSON.stringify(value)}, read ${JSON.stringify(actual[key])}`);
}

function compareSong(song, meta) {
    const problems = differences(song.song ?? {}, meta, 'song');
    const listed = song.tracks.filter(track => !track.leftOut);
    problems.push(...differences({ names: listed.map(track => track.name) }, { names: meta.tracks.map(track => track.name) }, 'tracks'));
    let measures = 0;
    listed.forEach((track, t) => {
        const read = meta.tracks[t];
        if (!read) return;
        // Fingerings are written shortly in songs.mjs, as [string, fret].
        const facts = { ...read, tuning: read.tuning?.summary,
            chords: read.chords.map(chord => ({ ...chord, fingerings: chord.fingerings.map(f => f.map(({ string, fret }) => [string, fret])) })) };
        problems.push(...differences(track.reads ?? {}, facts, track.name));
        track.measures.forEach((measure, i) => {
            const { tex, ...expected } = typeof measure === 'string' ? {} : measure;
            if (Object.keys(expected).length === 0) return;
            measures++;
            problems.push(...differences(expected, read.measures[i] ?? {}, `${track.name}, measure ${i + 1}`));
        });
    });
    return { problems, measures };
}

const covered = new Set();
for (const song of TEST_SONGS) {
    console.log(`=== ${song.file}`);
    const built = buildSongFiles(song);
    const read = [];
    for (const { fileName, bytes } of built) {
        const file = path.join(TEST_SONGS_DIR, fileName);
        if (!fs.existsSync(file)) {
            check(`${fileName} is there`, false, 'run npm run build:test-songs');
            continue;
        }
        const score = load(new Uint8Array(fs.readFileSync(file)));
        const fresh = load(bytes);
        // Compared as read, since a chord's id in the file is made anew each time.
        const features = s => [...scoreFeatures(s)].sort().join();
        check(`${fileName} is what songs.mjs builds`, readings(score) === readings(fresh) && features(score) === features(fresh),
            'run npm run build:test-songs and commit the files');
        const { problems, measures } = compareSong(song, extractScoreMetadata(score));
        check(`${fileName} is read as it should be, ${measures} measures given`, problems.length === 0,
            `${problems.length} differences\n${problems.slice(0, 12).map(problem => `        ${problem}`).join('\n')}`);
        const words = [true, false].map(terseBeats => JSON.stringify(extractScoreMetadata(score, { terseBeats }))).join();
        check(`${fileName} has no "undefined" or "NaN" in what is read`, !/undefined|NaN/.test(words),
            words.match(/.{0,60}(undefined|NaN).{0,20}/)?.[0]);
        for (const feature of scoreFeatures(score)) covered.add(feature);
        read.push({ fileName, score });
    }
    for (const other of read.slice(1)) {
        const notes = score => JSON.stringify(score.tracks.map((_, i) => buildAudioTrack(score, i).notes
            .map(note => [note.startSeconds.toFixed(4), note.string, note.midi, note.velocity, note.level])));
        check(`${other.fileName} reads the same as ${read[0].fileName}`, readings(other.score) === readings(read[0].score), 'the readings differ');
        check(`${other.fileName} plays the same as ${read[0].fileName}`, notes(other.score) === notes(read[0].score), 'the notes played differ');
    }
}

// The order a file lists a strum's notes in differs between formats and says nothing about the
// stroke, so a strum sounds string 6 first unless the file marks it up.
console.log('=== Strums');
for (const extension of ['gp', 'gpx', 'gp5']) {
    const fileName = `Three Formats.${extension}`;
    const { notes } = buildAudioTrack(load(new Uint8Array(fs.readFileSync(path.join(TEST_SONGS_DIR, fileName)))), 0);
    const strings = (bar, from, to) => notes.filter(note => note.bar === bar).slice(from, to).map(note => note.string).join(' ');
    const heard = [strings(0, 0, 6), strings(5, 0, 6), strings(5, 6, 12)].join('; ');
    check(`${fileName} sounds an unmarked strum and a down from string 6, and an up from string 1`,
        heard === '6 5 4 3 2 1; 6 5 4 3 2 1; 1 2 3 4 5 6', heard);
}

console.log('=== Features');
const missing = FEATURES.filter(feature => !covered.has(feature));
check(`every one of the ${FEATURES.length} features listed is in a test song`, missing.length === 0, missing.join('; '));

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
