// Checks the Built-in Practice Progressions, BiPPs, in src/shared/practiceProgressions.mjs: every
// chord on the list and in the chord library, every section with every change both ways once and
// no chord held, every BiPP 20 to 22 minutes, and every BiPP saved as alphaTex and opened again
// with its sections, play order, times and tempo. See docs/built-in-practice-progressions.md.
//
//   node scripts/progressions/check-practice-progressions.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
    builtInPracticeProgressions, allPracticeProgressions, practiceProgression, changeCircuits, sectionSequence,
    chordListText, durationText, parseBippChord, BIPP_CHORDS, BIPP_TEMPO
} from '../../src/shared/practiceProgressions.mjs';
import { songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong } from '../../src/shared/songScore.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);
const library = JSON.parse(fs.readFileSync(path.join(root, 'src', 'assets', 'chords', 'chord-library.json'), 'utf8'));

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function importAlphaTex(text) {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(text, new alphaTab.Settings());
    return importer.readScore();
}

// Whether the library has an entry for { root, suffix }, however chord-library.json lays them out.
function findInLibrary({ root: wantedRoot, suffix }) {
    const stack = [library];
    while (stack.length) {
        const value = stack.pop();
        if (Array.isArray(value)) stack.push(...value);
        else if (value && typeof value === 'object') {
            if (value.root === wantedRoot && value.suffix === suffix) return true;
            stack.push(...Object.values(value));
        }
    }
    return false;
}

console.log('\n=== Helpers ===');
{
    check('chord names read', same(['G', 'Em', 'D7', 'Am7'].map(parseBippChord), [
        { root: 'G', suffix: 'major' }, { root: 'E', suffix: 'minor' }, { root: 'D', suffix: '7' }, { root: 'A', suffix: 'm7' }
    ]));
    const circuits = changeCircuits(['G', 'C', 'D']);
    check('three chords have six sequences from the first, all different', circuits.length === 6 &&
        new Set(circuits.map(c => c.join(' '))).size === 6, JSON.stringify(circuits));
    check('the chosen one ends on the last chord', same(sectionSequence(['G', 'C', 'D']), ['G', 'C', 'D', 'C', 'G', 'D']),
        sectionSequence(['G', 'C', 'D']).join(' '));
    check('four chords give twelve measures, opening in their order',
        same(sectionSequence(['G', 'Em', 'C', 'D']).slice(0, 4), ['G', 'Em', 'C', 'D']) &&
        sectionSequence(['G', 'Em', 'C', 'D']).length === 12, sectionSequence(['G', 'Em', 'C', 'D']).join(' '));
    check('a list of chords in words', chordListText(['G', 'C', 'D']) === 'G, C and D' && chordListText(['G', 'C']) === 'G and C');
    check('a length in words', durationText(1008) === '16 minutes 48 seconds' && durationText(900) === '15 minutes' &&
        durationText(61) === '1 minute 1 second', `${durationText(1008)}; ${durationText(900)}; ${durationText(61)}`);
}

console.log('\n=== The catalog ===');
const levels = builtInPracticeProgressions();
const all = allPracticeProgressions();
{
    check('three levels, numbered in order', same(levels.map(l => l.number), [1, 2, 3]));
    check('every level has progressions', levels.every(l => l.bipps.length > 0));
    check('ids are unique', new Set(all.map(b => b.id)).size === all.length);
    check('names are unique within a level', levels.every(l => new Set(l.bipps.map(b => b.name)).size === l.bipps.length));
    const used = new Set(all.flatMap(b => b.sections.flatMap(s => s.symbols)));
    const offList = [...used].filter(symbol => !BIPP_CHORDS.includes(symbol));
    check('every chord is on the list', offList.length === 0, offList.join(', '));
    const unused = BIPP_CHORDS.filter(symbol => !used.has(symbol));
    // Introducing Chords on eyesunstrung.vip names this among the changes to practice first.
    const together = (level, a, b) => levels[level - 1].bipps.some(bipp =>
        bipp.sections.some(s => s.symbols.includes(a) && s.symbols.includes(b)));
    check('Level 1 has the change between A and E', together(1, 'A', 'E'));
    check('every chord on the list is used', unused.length === 0, unused.join(', '));
    const missing = BIPP_CHORDS.filter(symbol => !findInLibrary(parseBippChord(symbol)));
    check('every chord is in the chord library', missing.length === 0, missing.join(', '));
    check('the library check finds nothing that is not there', !findInLibrary({ root: 'G', suffix: 'no-such-suffix' }) && findInLibrary({ root: 'G', suffix: 'major' }));
}

console.log('\n=== Every section ===');
{
    const problems = [];
    for (const bipp of all) {
        const sizes = new Set(bipp.sections.map(s => s.symbols.length));
        if (sizes.size !== 1) problems.push(`${bipp.id}: sections of different sizes`);
        if (new Set(bipp.sections.map(s => s.name.toLowerCase())).size !== bipp.sections.length) problems.push(`${bipp.id}: a section name twice`);
        for (const section of bipp.sections) {
            const { symbols, sequence } = section;
            const where = `${bipp.id}, ${section.name}`;
            if (symbols.length < 3 || symbols.length > 4) problems.push(`${where}: ${symbols.length} chords`);
            if (new Set(symbols).size !== symbols.length) problems.push(`${where}: a chord twice in the set`);
            if (sequence.length !== symbols.length * (symbols.length - 1)) problems.push(`${where}: ${sequence.length} measures`);
            if (sequence[0] !== symbols[0]) problems.push(`${where}: starts on ${sequence[0]}`);
            const changes = sequence.map((chord, i) => `${chord}>${sequence[(i + 1) % sequence.length]}`);
            if (changes.some(change => change.split('>')[0] === change.split('>')[1])) problems.push(`${where}: a chord held`);
            if (new Set(changes).size !== changes.length) problems.push(`${where}: a change twice`);
            for (const a of symbols) for (const b of symbols) {
                if (a !== b && !changes.includes(`${a}>${b}`)) problems.push(`${where}: no change from ${a} to ${b}`);
            }
            if (section.seconds < 240 || section.seconds > 360) problems.push(`${where}: ${durationText(section.seconds)}`);
        }
        if (bipp.sections.length < 4 || bipp.sections.length > 5) problems.push(`${bipp.id}: ${bipp.sections.length} sections`);
    }
    check('every change both ways, each once, no chord held, 4 to 6 minutes, 4 or 5 sections',
        problems.length === 0, problems.slice(0, 10).join('; '));
    // Decided with Joel on 2026-12-08 (timesFor in src/shared/practiceProgressions.mjs).
    check('three chords play 9 times in five sections and 11 in four; four chords 5 and 6 in turn',
        all.every(b => b.sections.every((s, i) => s.symbols.length === 3
            ? s.times === (b.sections.length === 5 ? 9 : 11)
            : s.times === (i % 2 === 0 ? 5 : 6))));
    check('every BiPP lasts 20 to 22 minutes', all.every(b => b.seconds >= 1200 && b.seconds <= 1320),
        all.filter(b => b.seconds < 1200 || b.seconds > 1320).map(b => `${b.id} ${durationText(b.seconds)}`).join(', '));
    const lengths = [...new Set(all.map(b => durationText(b.seconds)))];
    console.log(`  lengths: ${lengths.join('; ')}`);
}

console.log('\n=== Saved and opened again ===');
{
    const problems = [];
    for (const bipp of all) {
        const progression = practiceProgression(bipp);
        const song = songFromProgression(progression, {
            library, tempo: BIPP_TEMPO, pattern: progression.pattern, inPlayOrder: true, repeatSigns: true
        });
        const written = songToAlphaTex(song);
        if (written.error) { problems.push(`${bipp.id}: ${written.error}`); continue; }
        const opened = progressionFromSong(readSongFromScore(importAlphaTex(written.text), { library }), { library });
        if (opened.error) { problems.push(`${bipp.id}: ${opened.error}`); continue; }
        const back = opened.progression;
        const chords = back.chords.map(c => `${c.root}${c.suffix}`);
        if (!same(chords, progression.chords.map(c => `${c.root}${c.suffix}`))) problems.push(`${bipp.id}: chords differ`);
        const sections = back.chords.filter(c => c.section).map(c => c.section);
        if (!same(sections, bipp.sections.map(s => s.name))) problems.push(`${bipp.id}: sections ${sections.join(' | ')}`);
        const order = (back.playOrder ?? []).map(e => `${e.name} x${e.times}`);
        if (!same(order, bipp.sections.map(s => `${s.name} x${s.times}`))) problems.push(`${bipp.id}: play order ${order.join(', ')}`);
        if (Math.round(back.tempo) !== BIPP_TEMPO) problems.push(`${bipp.id}: tempo ${back.tempo}`);
        if (back.key !== bipp.key || back.mode !== bipp.mode) problems.push(`${bipp.id}: key ${back.key} ${back.mode}`);
        if (!back.notices.includes(bipp.fullName)) problems.push(`${bipp.id}: notes lost`);
        // Written once inside repeat signs: the file holds each section's measures once.
        const fileMeasures = song.measures.length;
        if (fileMeasures !== progression.chords.length) problems.push(`${bipp.id}: ${fileMeasures} measures in the file`);
    }
    check(`all ${all.length} saved with repeat signs and opened again as made, at ${BIPP_TEMPO} beats a minute`,
        problems.length === 0, problems.slice(0, 10).join('; '));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
