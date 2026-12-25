// Checks printed chords as the app shows them. See docs/chord-forms-in-scores.md.
//
// For any song: every measure heading and every Chord Symbols region the app shows matches the
// metadata built here from the same file, no Anomalies region is left, and no beat is named as a
// power chord.
//
// For the long test song, the default, also the case chord forms started with: open strings 3 and 4
// inside a held chord used to be called "G5/D", and measure 2 of its lead track has them. Its beats,
// headings and Chord Symbols are checked too.
//
// Run: node scripts/songs/verify-chord-symbols-in-app.mjs [song file]

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { launchApp, openSongFile, APP_DIR, VISIBLE_PANEL } from '../lib/app-ui.mjs';
import { LONG_SONG, testSongPath } from '../lib/test-songs.mjs';
import { extractScoreMetadata } from '../../src/shared/scoreMetadata.mjs';

const longSong = testSongPath();
const song = process.argv[2] ?? longSong;
const bytes = new Uint8Array(await readFile(song));
const require = createRequire(path.join(APP_DIR, 'package.json'));
const alphaTab = require('@coderline/alphatab');
const meta = extractScoreMetadata(alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes));

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};

const { app, page, close } = await launchApp();
await openSongFile(app, path.basename(song), bytes);
await page.waitForSelector(`${VISIBLE_PANEL} h2`, { timeout: 15000 });
await new Promise(r => setTimeout(r, 1000)); // the chord library arrives after the panel

// Each track's Chord Symbols, the last row of its details and a collapsed region of its own, and
// the measures of its Measures and Playback region once opened. See docs/measure-practice.md. Each
// track is an h2 and each measure an h4, or an h5 under its section's h4 where the song has sections,
// followed by its Play and Add buttons and then its lyrics and beats.
const tracks = await page.evaluate(async panelSelector => {
    const panel = document.querySelector(panelSelector);
    const result = [];
    // A row's own words: the summary, where the row is a collapsed region.
    const rowText = li => li.querySelector(':scope > details > summary')?.textContent ?? li.textContent;
    for (const h2 of [...panel.querySelectorAll('h2')].filter(h => h.textContent.startsWith('Track '))) {
        const list = h2.nextElementSibling;
        const chordItem = [...list.querySelectorAll(':scope > li')]
            .find(li => rowText(li).startsWith('Chord Symbols'));
        const region = list.nextElementSibling;
        region.open = true;
        for (let i = 0; i < 50 && !region.querySelector('h4'); i++) await new Promise(r => setTimeout(r, 100));
        const beatsAfter = heading => {
            let next = heading.nextElementSibling;
            if (next?.classList.contains('button-row')) next = next.nextElementSibling;
            return [...(next?.querySelectorAll('li') ?? [])].map(li => li.textContent);
        };
        result.push({ name: h2.textContent, rowsOfDetails: [...list.querySelectorAll(':scope > li')].map(rowText), regions: [
            {
                summary: rowText(chordItem),
                text: rowText(chordItem),
                headings: [],
                rows: [...chordItem.querySelectorAll(':scope > details > ul > li')].map(li => ({
                    summary: li.querySelector('summary')?.textContent ?? li.textContent,
                    facts: [...li.querySelectorAll('details > ul > li')].map(x => x.textContent)
                }))
            },
            {
                summary: 'Measures',
                text: null,
                headings: [...region.querySelectorAll('h4, h5')].filter(h => /^Measure \d/.test(h.textContent))
                    .map(h => ({ text: h.textContent, beats: beatsAfter(h) })),
                rows: []
            }
        ] });
    }
    return result;
}, VISIBLE_PANEL);

const region = (track, pattern) => track.regions.find(r => pattern.test(r.summary));

console.log(`=== ${path.basename(song)}: every track as the metadata says ===`);
meta.tracks.forEach((expected, t) => {
    const shown = tracks[t];
    const measures = region(shown, /^Measures/).headings;
    const headings = measures.map(h => h.text);
    const wanted = expected.measures.map((m, i) =>
        [`Measure ${i + 1}`, m.section, m.repeat, m.chords].filter(Boolean).join(' - '));
    const mismatch = wanted.findIndex((w, i) => w !== headings[i]);
    console.log(`  ${shown.name}: ${headings.length} measures, ${expected.measures.filter(m => m.chords).length} with a chord, ${expected.chords.length} chord symbols`);
    check('  every heading matches', mismatch === -1 && headings.length === wanted.length,
        mismatch === -1 ? '' : `measure ${mismatch + 1}: "${headings[mismatch]}", expected "${wanted[mismatch]}"`);
    check('  no heading says "holds"', !headings.some(h => /\bholds\b/.test(h)));
    check('  no Anomalies region', !region(shown, /^Anomalies/));
    const symbols = region(shown, /^Chord Symbols/);
    const wantedRow = expected.chords.length === 0
        ? 'Chord Symbols - none; the file prints no chord symbols over this part'
        : `Chord Symbols - ${expected.chords.length}`;
    check('  Chord Symbols is the last row of the track\'s details', shown.rowsOfDetails.at(-1) === wantedRow, shown.rowsOfDetails.at(-1));
    check('  it lists the printed chords in order', symbols.rows.map(r => r.summary).join(' ') === expected.chords.map(c => c.name).join(' '),
        symbols.rows.map(r => r.summary).join(' '));
    if (expected.chords.length === 0) check('  an empty list says the file prints none', /prints no chord symbols/.test(symbols.text ?? ''), symbols.text);
    // A chord with a diagram in the file shows that fingering and not the library's shape.
    expected.chords.forEach((chord, i) => {
        if (chord.fingerings.length === 0) return;
        const facts = symbols.rows[i]?.facts ?? [];
        console.log(`    ${chord.name}: ${facts.join(' | ')}`);
        check(`  ${chord.name} gives the file's fingering, not the library's`,
            facts.filter(f => f.startsWith('Fingering in the file')).length === chord.fingerings.length
            && !facts.some(f => /^String \d: /.test(f)));
    });
    const power = measures.flatMap(m => m.beats).filter(b => /^[^,]+, [A-G][#b]?5(\/|,)/.test(b));
    check('  no beat is named as a power chord', power.length === 0, power[0]);
});

if (song !== longSong) {
    console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
    await close();
    process.exit(failures === 0 ? 0 : 1);
}

const lead = tracks.find(t => /Acoustic Lead/.test(t.name));
const capo = tracks.find(t => /Capo/.test(t.name));

console.log('\n=== Headings ===');
const leadMeasures = region(lead, /^Measures/).headings;
const capoMeasures = region(capo, /^Measures/).headings;
for (const m of capoMeasures.slice(0, 4)) console.log(`  ${m.text}`);
check('the lead prints no chord over its first measure, so names none', leadMeasures[0].text === 'Measure 1 - Intro', leadMeasures[0].text);
check('a printed chord at beat 1 is "chord C"', capoMeasures[1].text === 'Measure 2 - chord C', capoMeasures[1].text);
check('a measure printing none continues it', capoMeasures[2].text === 'Measure 3 - continues C', capoMeasures[2].text);
// The Outro prints nothing until C at the last measure.
const outro = LONG_SONG.sections.at(-1).measure;
const last = LONG_SONG.measures;
for (const m of capoMeasures.slice(outro - 2, outro + 2)) console.log(`  ${m.text}`);
check('a chord is in force before the Outro', /chord|continues/.test(capoMeasures[outro - 2].text), capoMeasures[outro - 2].text);
check('a chord stops at a section', capoMeasures[outro - 1].text === `Measure ${outro} - Outro`, capoMeasures[outro - 1].text);
check('and the section names none until it prints one',
    capoMeasures.slice(outro, last - 1).every(m => !/chord|continues/.test(m.text)) && capoMeasures[last - 1].text === `Measure ${last} - chord C`,
    capoMeasures[last - 1].text);

console.log('\n=== Beats ===');
const second = leadMeasures[1].beats;
for (const beat of second) console.log(`  ${beat}`);
check('open strings 3 and 4 are listed, not called G5/D', second.includes('eighth note, string 3, open; string 4, open'), second[3]);
check('the full chord still names itself', second.includes('quarter note, C/G, strings 1 through 6'), second[0]);

console.log('\n=== Chord Symbols ===');
const capoChords = region(capo, /^Chord Symbols/).rows;
console.log(`  ${capoChords.map(r => r.summary).join(' | ')}`);
check('the capo track lists what it prints, in order', capoChords.map(r => r.summary).join(' ') === LONG_SONG.capoChords.join(' '));
console.log(`  C: ${capoChords[0]?.facts.join(' | ')}`);
check('each says how often it is printed', /^Printed \d+ times in this track$/.test(capoChords[0]?.facts.at(-1)), capoChords[0]?.facts.at(-1));

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
await close();
process.exit(failures === 0 ? 0 : 1);
