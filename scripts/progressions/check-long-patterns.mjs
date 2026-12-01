// Checks strumming patterns longer than one measure: the notation with bar lines, the player's own
// patterns of several measures, the metronome's clicks for them, where each measure of a pattern
// falls in a progression, and a saved file read back with the runs found again. See
// docs/strumming-patterns-and-metronome.md, Step 2: patterns longer than one measure.
//
//   node scripts/progressions/check-long-patterns.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong } from '../../src/shared/songScore.mjs';
import {
    parseStrummingPattern, fitStrokes, formatPatternText, patternParts, patternMeasures, describeStrummingPattern,
    checkOwnPattern, mergeImportedPatterns, patternsFor, namedPatternLike, formatStrummingPattern, MAX_PATTERN_MEASURES
} from '../../src/shared/strummingPatterns.mjs';
import {
    layeredPatterns, readPatternLayers, recognizeLongPatterns, measurePatternWords, patternLabel, samePattern,
    layeredStrummingText, patternChanges
} from '../../src/shared/strummingLayers.mjs';
import { metronomeClicks, formatMetronomeClicks, describeMetronomeClicks } from '../../src/shared/metronome.mjs';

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
const exportAlphaTex = score => new alphaTab.exporter.AlphaTexExporter().exportToString(score, new alphaTab.Settings());

const fit = text => fitStrokes(parseStrummingPattern(text), 4);
const strokes = text => fit(text).pattern;

// The player's own patterns, as settings keep them.
const OWN = [
    { name: 'Folk Eight', timeSignature: '4/4', text: 'D - D U - U D U | D - D U D U D U' },
    { name: 'Three Bar', timeSignature: '4/4', text: 'D D D D | D U D U D U D U | D - D U D - D U' }
];
const listed = name => patternsFor(4, 4, OWN).find(p => p.name === name);
const FOLK = (({ slotsPerBeat, slots, measures }) => ({ slotsPerBeat, slots, measures }))(listed('Folk Eight'));
const THREE = (({ slotsPerBeat, slots, measures }) => ({ slotsPerBeat, slots, measures }))(listed('Three Bar'));
const DOWN = strokes('D D D D');
const BOOM = strokes('D - D U D - D U');
const text = pattern => (pattern ? formatPatternText(pattern) : null);

console.log('\n=== Pattern changes, for the spoken chords ===');
{
    const G = { root: 'G', suffix: 'major' };
    // Folk Eight, two measures, on four G measures, then Down Only on a fifth.
    const chords = [G, G, G, G, { ...G, pattern: DOWN }];
    const changes = patternChanges(chords, FOLK, 4);
    check('a pattern of several measures going on, or starting over, is no change; another pattern is',
        same(changes, [false, false, false, false, true]), JSON.stringify(changes));
}

console.log('\n=== The notation ===');
{
    const read = parseStrummingPattern('d - d u - u d u|d - d u d u d u');
    check('a bar line splits the measures', read.parts?.length === 2 && read.slots.length === 16, JSON.stringify(read.parts?.map(p => p.length)));
    check('a pattern of one measure has one part, as before', parseStrummingPattern('D D D D').parts.length === 1);
    check('an empty measure is refused', parseStrummingPattern('D D D D | ').error === 'Measure 2 of the pattern is empty.',
        parseStrummingPattern('D D D D | ').error);
    check(`more than ${MAX_PATTERN_MEASURES} measures are refused`,
        parseStrummingPattern('D D D D|D D D D|D D D D|D U D U D U D U|D D D D').error === 'A pattern can be at most 4 measures long.');
    check('a bad slot says which measure', parseStrummingPattern('D D D D | D Q D D').error === 'Measure 2, slot 2, "Q", is not D, U, x or a dash.',
        parseStrummingPattern('D D D D | D Q D D').error);
    const mixed = fit('D D D D | D U D U D U D U');
    check('measures on different grids share the finest', mixed.pattern?.slotsPerBeat === 2 && mixed.pattern.slots.length === 16 &&
        mixed.pattern.measures === 2, JSON.stringify(mixed));
    check('written back, each measure on its own coarsest grid', formatPatternText(mixed.pattern) === 'D D D D | D U D U D U D U',
        formatPatternText(mixed.pattern));
    check('a measure that does not fill a measure is refused, by number',
        fit('D D D D | D D').error === 'Measure 2: it has 2 slots; a measure of 4 beats needs 4, 8, 16.', fit('D D D D | D D').error);
    check('measures all the same are refused', fit('D D D D | D - D - D - D -').error ===
        'Every measure of the pattern is the same; write it as one measure.', fit('D D D D | D - D - D - D -').error);
    check('a pattern of one measure has no measures field', !('measures' in fit('D D D D').pattern));
    check('the words say "measure 2" at the bar line', describeStrummingPattern(FOLK.slots, FOLK.slotsPerBeat, 2) ===
        '1 down, and miss, 2 down, and up, 3 miss, and up, 4 down, and up, measure 2, 1 down, and miss, 2 down, and up, 3 down, and up, 4 down, and up',
        describeStrummingPattern(FOLK.slots, FOLK.slotsPerBeat, 2));
    check('its parts', same(patternParts(THREE).map(p => formatStrummingPattern(p.slots)), ['D D D D', 'D U D U D U D U', 'D - D U D - D U']));
}

console.log('\n=== Your own patterns of several measures ===');
{
    const made = checkOwnPattern({ name: 'Busy Two', beatsPerBar: 4, beatUnit: 4, text: 'd d d d |  d u d u d u d u' });
    check('kept tidy, with " | " between measures', made.pattern?.text === 'D D D D | D U D U D U D U', JSON.stringify(made));
    const twin = checkOwnPattern({ name: 'Other', beatsPerBar: 4, beatUnit: 4, text: 'D - D U - U D U | D - D U D U D U' }, { own: OWN });
    check('the same strokes as another of yours are refused', twin.error === 'Those strokes are already Folk Eight in 4/4.', twin.error);
    check('listed with its measures', listed('Folk Eight')?.measures === 2 && listed('Three Bar')?.measures === 3);
    check('named by its strokes', namedPatternLike(FOLK, 4, 4, OWN)?.name === 'Folk Eight' && namedPatternLike(FOLK, 4, 4)?.name === undefined);
    check('a label gives the name and every measure', patternLabel(FOLK, 4, 4, OWN) === 'Folk Eight: D - D U - U D U | D - D U D U D U',
        patternLabel(FOLK, 4, 4, OWN));
    check('without a name, its strokes', patternLabel(FOLK, 4, 4) === 'D - D U - U D U | D - D U D U D U');
    const merged = mergeImportedPatterns([], '4/4, Folk Eight: D - D U - U D U | D - D U D U D U\n4/4, Bad: D D D D | D D\n');
    check('an export line takes the bar line as it is', merged.added === 1 && merged.own[0].text === 'D - D U - U D U | D - D U D U D U' &&
        merged.problems.length === 1 && merged.problems[0].reason.startsWith('measure 2:'), JSON.stringify(merged));
}

console.log('\n=== The metronome ===');
{
    const clicks = metronomeClicks(FOLK);
    check('each measure starts on the higher click', formatMetronomeClicks(clicks) ===
        'high-strong-down - down up - up down up high-strong-down - down up down up down up', formatMetronomeClicks(clicks));
    const words = describeMetronomeClicks(clicks, FOLK.slotsPerBeat, 2);
    check('the words count each measure from 1 and say "measure 2"', words.includes('4 and up, measure 2, 1 high strong down, 2 down'), words);
}

console.log('\n=== Where each measure of a pattern falls ===');
{
    const plain = (n, extra = {}) => Array.from({ length: n }, () => ({ root: 'G', suffix: 'major', ...extra }));
    let layers = layeredPatterns(plain(5), FOLK, 4);
    check('a run takes the pattern\'s measures in turn', same(layers.map(l => l.part), [0, 1, 0, 1, 0]), JSON.stringify(layers.map(l => l.part)));
    check('each measure plays its part\'s strokes', same(layers.map(l => formatStrummingPattern(l.strokes.slots)),
        ['D - D U - U D U', 'D - D U D U D U', 'D - D U - U D U', 'D - D U D U D U', 'D - D U - U D U']));
    const withSection = plain(5);
    withSection[3] = { ...withSection[3], section: 'Chorus' };
    layers = layeredPatterns(withSection, THREE, 4);
    check('it starts again at the start of a section', same(layers.map(l => l.part), [0, 1, 2, 0, 1]), JSON.stringify(layers.map(l => l.part)));
    const interrupted = plain(6);
    interrupted[2] = { ...interrupted[2], pattern: BOOM };
    layers = layeredPatterns(interrupted, FOLK, 4);
    check('and after a measure with another pattern', same(layers.map(l => l.part), [0, 1, 0, 0, 1, 0]), JSON.stringify(layers.map(l => l.part)));
    const own = plain(6);
    for (const i of [1, 2, 3]) own[i] = { ...own[i], pattern: FOLK };
    layers = layeredPatterns(own, DOWN, 4);
    check('a measure\'s own pattern of several measures starts where it takes over',
        same(layers.map(l => l.part), [0, 0, 1, 0, 0, 0]) && same(layers.map(l => l.layer), ['progression', 'measure', 'measure', 'measure', 'progression', 'progression']),
        JSON.stringify(layers.map(l => [l.layer, l.part])));
    check('a single measure gets the first', layeredPatterns([{ root: 'G', suffix: 'major', pattern: FOLK }], DOWN, 4)[0].part === 0);
    check('a measure names its part', measurePatternWords(FOLK, 1, 4, 4, OWN) === 'Folk Eight part 2' &&
        measurePatternWords(BOOM, 0, 4, 4, OWN) === 'Boom-Chicka');
    check('the Metadata line names a section\'s pattern of several measures by name and strokes',
        layeredStrummingText([{ root: 'G', suffix: 'major', section: 'Chorus', sectionPattern: FOLK }], DOWN, 4, 4, OWN) ===
            '; Chorus, Folk Eight: D - D U - U D U | D - D U D U D U');
}

console.log('\n=== Finding the runs in a file ===');
{
    const parts = patternParts(FOLK);
    const threeParts = patternParts(THREE);
    const none = n => Array(n).fill(null);
    let found = recognizeLongPatterns([DOWN, parts[0], parts[1], parts[0], parts[1], DOWN], none(6), [FOLK, THREE]);
    check('a run of a named pattern\'s measures in turn reads as it', found.slice(1, 5).every(p => p === FOLK) && found[0] === DOWN && found[5] === DOWN);
    found = recognizeLongPatterns([parts[0], parts[1], parts[0]], none(3), [FOLK]);
    check('ending partway through the pattern', found.every(p => p === FOLK));
    found = recognizeLongPatterns([parts[0], DOWN], none(2), [FOLK]);
    check('one measure alone is not the pattern', found[0] === parts[0]);
    found = recognizeLongPatterns([parts[0], parts[1], parts[0]], [null, null, 'Chorus'], [FOLK]);
    check('a run stops at a section, where it would start again', found[0] === FOLK && found[1] === FOLK && found[2] === parts[0]);
    found = recognizeLongPatterns([threeParts[0], threeParts[1]], none(2), [THREE]);
    check('a run shorter than the pattern is left as it is', found[0] === threeParts[0] && found[1] === threeParts[1]);

    const layers = readPatternLayers([DOWN, DOWN, DOWN, parts[0], parts[1], parts[0], parts[1], DOWN, DOWN], none(9), { multi: [FOLK] });
    check('measures with their own pattern of several measures come back as it',
        samePattern(layers.base, DOWN) && layers.measurePatterns.map(p => (p === FOLK ? 'F' : '-')).join('') === '---FFFF--',
        JSON.stringify(layers.measurePatterns.map(text)));
    const asBase = readPatternLayers([parts[0], parts[1], parts[0], parts[1], BOOM], none(5), { multi: [FOLK] });
    check('and as the progression\'s pattern, counting every measure of its runs', asBase.base === FOLK &&
        samePattern(asBase.measurePatterns[4], BOOM), text(asBase.base));
}

console.log('\n=== Saving and opening ===');
{
    // Down Only on five measures, Folk Eight on four, Three Bar on three, so Down Only is the
    // progression's when the file is read back.
    const chords = ['G', 'C', 'D', 'G', 'C', 'D', 'G', 'C', 'D', 'G', 'C', 'G'].map(root => ({ root, suffix: 'major' }));
    for (const i of [5, 6, 7, 8]) chords[i] = { ...chords[i], pattern: FOLK };
    chords[9] = { ...chords[9], section: 'Outro', sectionPattern: THREE };
    const progression = { key: 'G', mode: 'major', beatsPerBar: 4, beatUnit: 4, chords };
    const song = songFromProgression(progression, { library, tempo: 90, pattern: DOWN });
    const written = song.measures.map(m => formatStrummingPattern(m.pattern.slots));
    check('the file writes each measure\'s part', same(written, [
        'D D D D', 'D D D D', 'D D D D', 'D D D D', 'D D D D', 'D - D U - U D U', 'D - D U D U D U', 'D - D U - U D U', 'D - D U D U D U',
        'D D D D', 'D U D U D U D U', 'D - D U D - D U'
    ]), JSON.stringify(written));
    const tex = songToAlphaTex(song);
    check('written without error', !tex.error, tex.error);
    for (const [label, source] of [['written', tex.text], ['exported', exportAlphaTex(importAlphaTex(tex.text))]]) {
        const back = progressionFromSong(readSongFromScore(importAlphaTex(source), { library }), { library, own: OWN });
        check(`${label}: opens as a progression`, !back.error, back.error);
        if (back.error) continue;
        const layers = back.progression.chords.map(c => [text(c.sectionPattern), text(c.pattern)]);
        check(`${label}: with your own patterns, the runs come back as them`, same(layers, [
            [null, null], [null, null], [null, null], [null, null], [null, null], [null, text(FOLK)], [null, text(FOLK)], [null, text(FOLK)], [null, text(FOLK)],
            [text(THREE), null], [null, null], [null, null]
        ]), JSON.stringify(layers));
        check(`${label}: only strokes are kept`, Object.keys(back.progression.chords[5].pattern ?? {}).join(',') === 'slotsPerBeat,slots,measures',
            Object.keys(back.progression.chords[5].pattern ?? {}).join(','));
        const again = songFromProgression(back.progression, { library, tempo: 90, pattern: back.progression.pattern });
        check(`${label}: and play the same`, same(again.measures.map(m => formatStrummingPattern(m.pattern.slots)), written));
    }
    const without = progressionFromSong(readSongFromScore(importAlphaTex(tex.text), { library }), { library });
    check('without your patterns, the measures read as patterns of one measure, which play the same', !without.error &&
        without.progression.chords.every(c => patternMeasures(c.pattern ?? {}) === 1 && patternMeasures(c.sectionPattern ?? {}) === 1) &&
        same(songFromProgression(without.progression, { library, pattern: without.progression.pattern })
            .measures.map(m => formatStrummingPattern(m.pattern.slots)), written));

    const baseLong = songFromProgression({ ...progression, chords: progression.chords.map(({ pattern, sectionPattern, ...c }) => c) },
        { library, pattern: FOLK, feel: 'triplet8th' });
    check('a pattern of several measures as the progression\'s keeps an eighth feel', baseLong.feel === 'triplet8th');
    const back = progressionFromSong(readSongFromScore(importAlphaTex(songToAlphaTex(baseLong).text), { library }), { library, own: OWN });
    check('and opens as the progression\'s pattern, with the feel', samePattern(back.progression?.pattern, FOLK) &&
        back.progression.pattern.measures === 2 && back.progression.feel === 'triplet8th', JSON.stringify(back.progression?.pattern?.measures));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
