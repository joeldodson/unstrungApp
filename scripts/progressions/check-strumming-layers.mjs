// Checks strumming patterns on some measures and sections of a progression:
// src/shared/strummingLayers.mjs, the writer strumming each measure with its own pattern, its
// section's or the progression's, and a saved file read back into the three layers, also after
// alphaTab's own alphaTex exporter. See docs/strumming-patterns-and-metronome.md, Patterns on some
// measures, and patterns longer than one.
//
//   node scripts/progressions/check-strumming-layers.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong } from '../../src/shared/songScore.mjs';
import { patternsFor, formatStrummingPattern, parseStrummingPattern, fitPattern } from '../../src/shared/strummingPatterns.mjs';
import {
    patternKey, samePattern, layeredPatterns, ownPatternShown, sectionPatternShown, readPatternLayers,
    tidyPatternLayers, unfittingPatterns, setSectionPattern, patternForSectionName, measureNumbersText,
    patternName, patternLabel, layeredStrummingText
} from '../../src/shared/strummingLayers.mjs';
import { buildAudioTrack } from '../../src/shared/audioTrack.mjs';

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

const named = name => {
    const found = patternsFor(4, 4).find(p => p.name === name);
    return { slotsPerBeat: found.slotsPerBeat, slots: found.slots };
};
const strokes = text => {
    const { slots } = parseStrummingPattern(text);
    return { slotsPerBeat: fitPattern(slots, 4).slotsPerBeat, slots };
};
const OLD_FAITHFUL = named('Old Faithful');
const BOOM = named('Boom-Chicka');
const EIGHTHS = named('Eighth-Note Downs');
const DOWN = named('Down Only');
const OWN = strokes('D - - U D - D U');
const text = pattern => (pattern ? formatStrummingPattern(pattern.slots) : null);

console.log('\n=== Patterns compared by sound ===');
{
    check('a pattern on a finer grid is the same pattern', samePattern(DOWN, strokes('D - D - D - D -')));
    check('different strokes differ', !samePattern(OLD_FAITHFUL, BOOM));
    check('no pattern has no key', patternKey(null) === null && samePattern(null, undefined));
}

console.log('\n=== Three layers, the most specific winning ===');
const chords = [
    { root: 'G', suffix: 'major' },
    { root: 'C', suffix: 'major', pattern: BOOM },
    { root: 'G', suffix: 'major', section: 'Chorus', sectionPattern: EIGHTHS },
    { root: 'D', suffix: 'major' },
    { root: 'C', suffix: 'major', pattern: OWN },
    { root: 'G', suffix: 'major', section: 'Verse' },
    { root: 'E', suffix: 'minor', pattern: OLD_FAITHFUL },
    { root: 'C', suffix: 'major', section: 'chorus', sectionPattern: EIGHTHS },
    { root: 'D', suffix: 'major', pattern: EIGHTHS }
];
{
    const layers = layeredPatterns(chords, OLD_FAITHFUL, 4);
    check('each measure strums its own, its section\'s or the progression\'s',
        same(layers.map(l => l.layer), ['progression', 'measure', 'section', 'section', 'measure', 'progression', 'measure', 'section', 'measure']),
        JSON.stringify(layers.map(l => l.layer)));
    check('with the right strokes', same(layers.map(l => text(l.pattern)), [
        text(OLD_FAITHFUL), text(BOOM), text(EIGHTHS), text(EIGHTHS), text(OWN), text(OLD_FAITHFUL), text(OLD_FAITHFUL), text(EIGHTHS), text(EIGHTHS)
    ]), JSON.stringify(layers.map(l => text(l.pattern))));
    const shown = chords.map((_, i) => ownPatternShown(chords, i, OLD_FAITHFUL, 4)).map(p => (p ? patternName(p, 4, 4) : null));
    check('a measure names its pattern only where it differs from what it would strum without it',
        same(shown, [null, 'Boom-Chicka', null, null, 'D - - U D - D U', null, null, null, null]), JSON.stringify(shown));
    const sectionShown = [2, 5, 7].map(i => sectionPatternShown(chords, i, OLD_FAITHFUL, 4)).map(p => (p ? patternName(p, 4, 4) : null));
    check('a section names its pattern only where it differs from the progression\'s',
        same(sectionShown, ['Eighth-Note Downs', null, 'Eighth-Note Downs']), JSON.stringify(sectionShown));
    const fourThree = layeredPatterns(chords, { slotsPerBeat: 1, slots: DOWN.slots.slice(0, 3) }, 3);
    check('patterns that do not fit the measure are passed over', fourThree.every(l => l.layer === 'progression'));
}

console.log('\n=== Wording ===');
{
    check('measure numbers in words', [
        measureNumbersText([5]), measureNumbersText([9, 10, 11, 12]), measureNumbersText([3, 9, 10, 11, 12, 15])
    ].join(' | ') === 'measure 5 | measures 9 to 12 | measures 3, 9 to 12 and 15');
    check('a named pattern by name, another by its strokes',
        patternName(BOOM, 4, 4) === 'Boom-Chicka' && patternName(OWN, 4, 4) === 'D - - U D - D U');
    check('the player\'s own patterns are named too',
        patternName(OWN, 4, 4, [{ name: 'Busy Folk', timeSignature: '4/4', text: 'D - - U D - D U' }]) === 'Busy Folk');
    check('a label gives name and strokes', patternLabel(EIGHTHS, 4, 4) === 'Eighth-Note Downs: D D D D D D D D');
    const line = layeredStrummingText(chords, OLD_FAITHFUL, 4, 4);
    check('the Metadata line adds each section name once, then the measures with their own',
        line === '; Chorus, Eighth-Note Downs: D D D D D D D D; other patterns in measures 2 and 5', line);
    check('nothing is added where there are no other patterns',
        layeredStrummingText([{ root: 'G', suffix: 'major' }], OLD_FAITHFUL, 4, 4) === '');
}

console.log('\n=== Setting a section\'s pattern by name ===');
{
    const sections = chords.map(c => c.section ?? null);
    const result = setSectionPattern(sections, sections.map(() => null), 3, BOOM);
    check('every section with the same name, ignoring case', result.count === 2 && result.name === 'Chorus' &&
        result.sectionPatterns.map(p => (p ? 'B' : '-')).join('') === '--B----B-', JSON.stringify(result.sectionPatterns.map(Boolean)));
    check('a measure before the first section has no section to set', setSectionPattern(sections, sections.map(() => null), 1, BOOM) === null);
    check('a new section with a name in use strums as the others do',
        samePattern(patternForSectionName(sections, chords.map(c => c.sectionPattern ?? null), 'CHORUS', 5), EIGHTHS) &&
        patternForSectionName(sections, chords.map(c => c.sectionPattern ?? null), 'Bridge', 5) === null);
}

console.log('\n=== Tidying and changing beats per measure ===');
{
    const tidied = tidyPatternLayers([
        { root: 'G', suffix: 'major', pattern: OLD_FAITHFUL },
        { root: 'C', suffix: 'major', section: 'Verse', sectionPattern: OLD_FAITHFUL },
        { root: 'G', suffix: 'major', section: 'Chorus', sectionPattern: EIGHTHS },
        { root: 'D', suffix: 'major', pattern: EIGHTHS },
        { root: 'C', suffix: 'major', pattern: OLD_FAITHFUL },
        { root: 'C', suffix: 'major', sectionPattern: BOOM }
    ], OLD_FAITHFUL, 4);
    check('what makes no difference is dropped, what does is kept',
        same(tidied.map(c => [text(c.pattern), text(c.sectionPattern)]), [
            [null, null], [null, null], [null, text(EIGHTHS)], [null, null], [text(OLD_FAITHFUL), null], [null, null]
        ]), JSON.stringify(tidied.map(c => [text(c.pattern), text(c.sectionPattern)])));
    const counts = unfittingPatterns([null, BOOM, OWN, null], [null, null, EIGHTHS, null], 3);
    check('changing to 3/4 drops two measure patterns and one section pattern', same(counts, { measures: 2, sections: 1 }), JSON.stringify(counts));
    check('nothing is dropped where they fit', same(unfittingPatterns([BOOM], [EIGHTHS], 4), { measures: 0, sections: 0 }));
}

console.log('\n=== Reading layers from a file\'s patterns ===');
{
    const p = { a: OLD_FAITHFUL, b: BOOM, c: EIGHTHS, d: DOWN };
    const read = (letters, sections) => {
        const layers = readPatternLayers([...letters].map(l => p[l]), sections);
        const letter = pattern => (pattern ? Object.keys(p).find(k => samePattern(p[k], pattern)) : '-');
        return { base: letter(layers.base), sections: layers.sectionPatterns.map(letter).join(''), measures: layers.measurePatterns.map(letter).join('') };
    };
    let r = read('aaaa', [null, null, null, null]);
    check('one pattern throughout is the progression\'s alone', same(r, { base: 'a', sections: '----', measures: '----' }), JSON.stringify(r));
    r = read('aabbaa', [null, null, null, null, null, null]);
    check('the pattern on most measures is the progression\'s, the rest the measures\' own',
        same(r, { base: 'a', sections: '------', measures: '--bb--' }), JSON.stringify(r));
    r = read('bbaa', [null, null, null, null]);
    check('the earliest on a tie', same(r, { base: 'b', sections: '----', measures: '--aa' }), JSON.stringify(r));
    r = read('aaaaccdc', [null, null, null, null, 'Chorus', null, null, null]);
    check('a section\'s most common pattern is its own, and the rest of it the measures\'',
        same(r, { base: 'a', sections: '----c---', measures: '------d-' }), JSON.stringify(r));
    r = read('ccccaaaa', [null, null, null, null, 'Chorus', null, null, null]);
    check('a section whose pattern is the progression\'s has none of its own',
        r.base === 'c' && r.sections === '----a---' && r.measures === '--------', JSON.stringify(r));
    r = read('aaacbaab', ['Verse', null, null, null, 'Chorus', null, null, null]);
    check('a tie inside a section goes to its earliest pattern', same(r, { base: 'a', sections: '----b---', measures: '---c-aa-' }), JSON.stringify(r));

    // Sections with the same name, ignoring case, are read together, as the editor sets them.
    const sixteen = ['Verse', null, null, null, 'Chorus', null, null, null, 'Verse', null, null, null, 'chorus', null, null, null];
    r = read('aaaaccccaaaabbcc', sixteen);
    check('a chorus with two measures varied comes back as entered: the choruses\' pattern, and the two measures\' own',
        same(r, { base: 'a', sections: '----c-------c---', measures: '------------bb--' }), JSON.stringify(r));
    r = read('aaaaccccaaaabbbb', sixteen);
    check('two choruses strummed differently share the earlier pattern, the other chorus\'s measures their own',
        same(r, { base: 'a', sections: '----c-------c---', measures: '------------bbbb' }), JSON.stringify(r));
    r = read('aaaaccccaaaacccc', [...sixteen.slice(0, 12), 'Chorus 2', null, null, null]);
    check('a different name is a different group', same(r, { base: 'a', sections: '----c-------c---', measures: '----------------' }), JSON.stringify(r));
}

console.log('\n=== Saving and opening ===');
{
    // Three plain measures first, so Old Faithful is on the most measures: six against four.
    const plainThree = [0, 1, 2].map(() => ({ root: 'G', suffix: 'major' }));
    const progression = { key: 'G', mode: 'major', beatsPerBar: 4, beatUnit: 4, chords: [...plainThree, ...chords] };
    const song = songFromProgression(progression, { library, tempo: 90, pattern: OLD_FAITHFUL });
    check('the song strums each measure with its layer\'s pattern',
        same(song.measures.map(m => text(m.pattern)), layeredPatterns(progression.chords, OLD_FAITHFUL, 4).map(l => text(l.pattern))),
        JSON.stringify(song.measures.map(m => text(m.pattern))));
    const written = songToAlphaTex(song);
    check('written without error', !written.error, written.error);
    for (const [label, source] of [['written', written.text], ['exported', exportAlphaTex(importAlphaTex(written.text))]]) {
        const back = progressionFromSong(readSongFromScore(importAlphaTex(source), { library }), { library });
        check(`${label}: a file with several patterns opens as a progression`, !back.error, back.error);
        if (back.error) continue;
        const opened = back.progression;
        check(`${label}: the progression's pattern is the one on most measures`, samePattern(opened.pattern, OLD_FAITHFUL), text(opened.pattern));
        const layers = opened.chords.map(c => [c.section ?? null, text(c.sectionPattern), text(c.pattern)]);
        check(`${label}: the sections and measures come back with their own patterns`, same(layers, [
            [null, null, null], [null, null, null], [null, null, null], [null, null, null], [null, null, text(BOOM)], ['Chorus', text(EIGHTHS), null], [null, null, null],
            [null, null, text(OWN)], ['Verse', null, null], [null, null, null], ['chorus', text(EIGHTHS), null], [null, null, null]
        ]), JSON.stringify(layers));
        const again = songFromProgression(opened, { library, tempo: 90, pattern: opened.pattern });
        check(`${label}: and play the same strokes as before`,
            same(again.measures.map(m => text(m.pattern)), song.measures.map(m => text(m.pattern))));
    }

    const mostly = {
        key: 'C', mode: 'major', beatsPerBar: 4, beatUnit: 4,
        chords: [0, 1, 2, 3, 4].map(i => ({ root: 'C', suffix: 'major', ...(i > 0 ? { pattern: BOOM } : {}) }))
    };
    const back = progressionFromSong(readSongFromScore(importAlphaTex(songToAlphaTex(songFromProgression(mostly,
        { library, pattern: OLD_FAITHFUL })).text), { library }), { library });
    check('measures\' own on most measures come back as the progression\'s pattern, which is what can differ',
        samePattern(back.progression.pattern, BOOM) && samePattern(back.progression.chords[0].pattern, OLD_FAITHFUL) &&
        back.progression.chords.slice(1).every(c => !c.pattern), JSON.stringify(back.progression.chords.map(c => text(c.pattern))));

    const plain = progressionFromSong(readSongFromScore(importAlphaTex(songToAlphaTex(songFromProgression(
        { ...mostly, chords: mostly.chords.map(({ pattern, ...c }) => c) }, { library, pattern: OLD_FAITHFUL })).text), { library }), { library });
    check('a progression with one pattern opens with none on any measure',
        plain.progression.chords.every(c => !('pattern' in c) && !('sectionPattern' in c)));
}

console.log('\n=== Feel, judged by the progression\'s pattern ===');
{
    const sixteenths = strokes('D - D U - U D U D - D U - U D U');
    const progression = {
        key: 'C', mode: 'major', beatsPerBar: 4, beatUnit: 4,
        chords: [{ root: 'C', suffix: 'major' }, { root: 'G', suffix: 'major', pattern: sixteenths }]
    };
    const song = songFromProgression(progression, { library, pattern: OLD_FAITHFUL, feel: 'triplet8th' });
    check('a measure in sixteenths keeps the progression\'s eighth feel', song.feel === 'triplet8th');
    const score = importAlphaTex(songToAlphaTex(song).text);
    const track = buildAudioTrack(score, 0);
    // Where each strum starts: the strings of one strum follow each other by the strum spacing, a
    // small part of a sixteenth.
    const sixteenth = (track.bars[0].endSeconds - track.bars[0].startSeconds) * 1000 / 16;
    const times = [...new Set(track.notes.map(n => n.startSeconds * 1000))].sort((a, b) => a - b);
    const onsets = times.filter((ms, i) => i === 0 || ms - times[i - 1] > sixteenth / 3);
    const inSixteenths = (from, to) => {
        const within = onsets.filter(ms => ms >= from - 1 && ms < to - 1);
        return within.slice(1).map((ms, i) => (ms - within[i]) / sixteenth);
    };
    const whole = gaps => gaps.length > 0 && gaps.every(g => Math.abs(g - Math.round(g)) < 0.05);
    const second = inSixteenths(track.bars[1].startSeconds * 1000, track.bars[1].endSeconds * 1000);
    // Old Faithful in sixteenths strikes sixteenths 1, 3, 4, 6, 7 and 8 of each half measure, every
    // gap a whole number of straight sixteenths.
    check('and plays straight there, since an eighth feel moves only eighths', whole(second),
        JSON.stringify(second.map(g => g.toFixed(2))));
    const first = inSixteenths(track.bars[0].startSeconds * 1000, track.bars[0].endSeconds * 1000);
    check('while the progression\'s measures swing', first.length > 0 && !whole(first), JSON.stringify(first.map(g => g.toFixed(2))));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
