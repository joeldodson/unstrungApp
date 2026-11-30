// Strumming patterns on some measures and sections of a progression, as well as the progression's
// own: three layers, the most specific winning. A measure's own pattern, then its section's, then
// the progression's. See docs/strumming-patterns-and-metronome.md, Patterns on some measures, and
// patterns longer than one.
//
// A progression's measures are its `chords`, one item a measure. A measure's own pattern is its
// `pattern`, and a section's is the `sectionPattern` of the measure where the section starts, the
// one with `section` (sections.mjs). Both are { slotsPerBeat, slots }, as the progression's
// `pattern` is, and either may be absent. A saved file holds only strokes, measure by measure;
// readPatternLayers works the layers out again when it is opened.
//
// Any of the three can be a pattern of several measures (strummingPatterns.mjs). A run of
// consecutive measures strumming the same pattern plays its measures in turn, starting from its
// first wherever it takes over: at the start of a section, and wherever the measure before strums
// something else (Step 2 of the same design).

import { formatPatternText, namedPatternLike, patternKey, patternMeasures, patternParts } from './strummingPatterns.mjs';
import { sectionSpans } from './sections.mjs';

export { patternKey };

/** Whether two patterns sound the same. Two absent patterns are the same. */
export function samePattern(a, b) {
    return patternKey(a) === patternKey(b);
}

/** Whether a pattern fills whole measures of `beatsPerBar` beats: one, or as many as it says. */
export function patternFits(pattern, beatsPerBar) {
    return !!pattern?.slots && pattern.slots.length === patternMeasures(pattern) * beatsPerBar * pattern.slotsPerBeat;
}

/**
 * The pattern of the section each measure is in, or null where the section has none or the
 * measure is before the first section. Patterns that do not fit are passed over.
 */
export function sectionPatternsByMeasure(chords, beatsPerBar) {
    const result = [];
    let current = null;
    for (const chord of chords) {
        if (chord?.section) current = patternFits(chord.sectionPattern, beatsPerBar) ? chord.sectionPattern : null;
        result.push(current);
    }
    return result;
}

/**
 * What each measure strums, as [{ pattern, layer, part, strokes }]: `pattern` is the measure's own,
 * its section's or the progression's, as `layer` says ("measure", "section" or "progression");
 * `part` is which of that pattern's measures it plays, counted from 0; `strokes` is that measure
 * of it, a pattern of one measure, which is what is written and played. `base` is the
 * progression's pattern, which always fits.
 *
 * A run of measures strumming the same pattern takes its measures in turn. The run starts again
 * at the start of a section, and wherever the measure before strums another pattern.
 */
export function layeredPatterns(chords, base, beatsPerBar) {
    const sections = sectionPatternsByMeasure(chords, beatsPerBar);
    const result = [];
    chords.forEach((chord, index) => {
        let entry;
        if (patternFits(chord?.pattern, beatsPerBar)) entry = { pattern: chord.pattern, layer: 'measure' };
        else if (sections[index]) entry = { pattern: sections[index], layer: 'section' };
        else entry = { pattern: base, layer: 'progression' };
        const before = result[index - 1];
        const continues = before && !chord?.section && patternKey(before.pattern) === patternKey(entry.pattern);
        entry.part = continues ? (before.part + 1) % patternMeasures(entry.pattern) : 0;
        entry.strokes = patternParts(entry.pattern)[entry.part];
        result.push(entry);
    });
    return result;
}

/** Which measure of its pattern measure `index` plays, counted from 0. */
export function patternPartAt(chords, index, base, beatsPerBar) {
    return layeredPatterns(chords, base, beatsPerBar)[index]?.part ?? 0;
}

/**
 * A measure's own pattern where it differs from what the measure would strum without it, its
 * section's or the progression's; null otherwise. This is what the lists name: a measure strumming
 * what its section strums reads as before.
 */
export function ownPatternShown(chords, index, base, beatsPerBar) {
    const own = chords[index]?.pattern;
    if (!patternFits(own, beatsPerBar)) return null;
    const below = sectionPatternsByMeasure(chords, beatsPerBar)[index] ?? base;
    return samePattern(own, below) ? null : own;
}

/** A section's pattern, from the measure starting it, where it differs from the progression's. */
export function sectionPatternShown(chords, firstIndex, base, beatsPerBar) {
    const pattern = chords[firstIndex]?.sectionPattern;
    if (!patternFits(pattern, beatsPerBar)) return null;
    return samePattern(pattern, base) ? null : pattern;
}

/** The most common of a list of patterns, the earliest on a tie. Null for an empty list. */
function mostCommon(patterns) {
    const counts = new Map();
    for (const pattern of patterns) {
        const key = patternKey(pattern);
        if (!counts.has(key)) counts.set(key, { pattern, count: 0 });
        counts.get(key).count++;
    }
    let best = null;
    // A Map keeps the order keys were first seen, so the first of equal counts is the earliest.
    for (const entry of counts.values()) if (!best || entry.count > best.count) best = entry;
    return best?.pattern ?? null;
}

/**
 * A file's patterns, one measure each, with the runs that match a named pattern of several
 * measures put back as that pattern, measure by measure. A run must start at the pattern's first
 * measure and take in all of its measures at least, going on as long as the measures follow it in
 * turn, and it stops at the start of a section, where playing it would start again. The longest
 * pattern that matches is taken. A shorter run, as where a section ends before the pattern does,
 * is left as patterns of one measure, which play the same: taking it as the pattern would also
 * take every lone measure that happens to match a pattern's first measure.
 *
 * `multi` is the named patterns of more than one measure, built-in or the player's own.
 */
export function recognizeLongPatterns(patterns, sections, multi) {
    const result = [...patterns];
    const candidates = [...multi].sort((a, b) => patternMeasures(b) - patternMeasures(a));
    const parts = candidates.map(pattern => patternParts(pattern));
    let i = 0;
    while (i < result.length) {
        let best = null;
        candidates.forEach((pattern, c) => {
            const count = patternMeasures(pattern);
            let k = 0;
            while (i + k < result.length && (k === 0 || !sections[i + k]) &&
                samePattern(result[i + k], parts[c][k % count])) k++;
            if (k >= count && (!best || k > best.k)) best = { pattern, k };
        });
        if (!best) { i++; continue; }
        for (let j = i; j < i + best.k; j++) result[j] = best.pattern;
        i += best.k;
    }
    return result;
}

/**
 * The layers of a file's patterns, measure by measure, as decided on 2026-11-29: the pattern on
 * the most measures is the progression's, the earliest on a tie; for each section name, the
 * pattern on most of the measures of all the sections with that name, ignoring case, the earliest
 * on a tie, is theirs where it differs from the progression's; what is left differing is the
 * measures' own.
 *
 * Sections with the same name are read together because the editor sets them together, so a
 * chorus with a measure or two strummed differently comes back as it was entered. Each section was
 * at first read on its own, which in a chorus of four with two measures varied gave that chorus the
 * variation as its pattern. Changed by Joel the same day.
 *
 * `patterns` is each measure's pattern; `sections` each measure's section name or null; `multi`
 * the named patterns of several measures to look for first (recognizeLongPatterns). Returns
 * { base, sectionPatterns, measurePatterns }, the last two measure by measure, null where there is
 * none: a section's pattern sits on the measure starting it. A pattern of several measures counts
 * every measure of its runs.
 */
export function readPatternLayers(measureStrokes, sections, { multi = [] } = {}) {
    const patterns = recognizeLongPatterns(measureStrokes, sections, multi);
    const base = mostCommon(patterns);
    const sectionPatterns = patterns.map(() => null);
    const measurePatterns = patterns.map(() => null);
    const groups = new Map();
    for (const span of sectionSpans(sections.map(section => ({ section })))) {
        const name = span.name.toLowerCase();
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(span);
    }
    const below = patterns.map(() => base);
    for (const spans of groups.values()) {
        const own = mostCommon(spans.flatMap(span => patterns.slice(span.first - 1, span.last)));
        if (samePattern(own, base)) continue;
        for (const span of spans) {
            sectionPatterns[span.first - 1] = own;
            for (let i = span.first - 1; i < span.last; i++) below[i] = own;
        }
    }
    patterns.forEach((pattern, index) => {
        if (!samePattern(pattern, below[index])) measurePatterns[index] = pattern;
    });
    return { base, sectionPatterns, measurePatterns };
}

/**
 * The measures with only what makes a difference: a section's pattern the same as the
 * progression's is dropped, and so is a measure's own the same as what it would strum without it,
 * as reading the saved file back would drop them. Patterns that do not fit are dropped too.
 * Returns new measures; the ones given are not changed.
 */
export function tidyPatternLayers(chords, base, beatsPerBar) {
    const tidied = chords.map(chord => {
        const copy = { ...chord };
        if (!copy.section || !patternFits(copy.sectionPattern, beatsPerBar) || samePattern(copy.sectionPattern, base)) {
            delete copy.sectionPattern;
        }
        return copy;
    });
    const sections = sectionPatternsByMeasure(tidied, beatsPerBar);
    tidied.forEach((chord, index) => {
        if (!patternFits(chord.pattern, beatsPerBar) || samePattern(chord.pattern, sections[index] ?? base)) delete chord.pattern;
    });
    return tidied;
}

/**
 * How many measure and section patterns do not fit a measure of `beatsPerBar` beats, as
 * { measures, sections }: what changing the beats per measure drops.
 */
export function unfittingPatterns(measurePatterns, sectionPatterns, beatsPerBar) {
    const count = list => list.filter(pattern => pattern && !patternFits(pattern, beatsPerBar)).length;
    return { measures: count(measurePatterns), sections: count(sectionPatterns) };
}

/**
 * Sets a section's pattern on every section with the same name, ignoring case, as Joel chose.
 * `sections` is each measure's section name or null, `sectionPatterns` each measure's section
 * pattern; `index` is any measure in the section. `pattern` null takes the sections' patterns
 * away. Returns { sectionPatterns, name, count }, or null where the measure is in no section.
 */
export function setSectionPattern(sections, sectionPatterns, index, pattern) {
    let start = -1;
    for (let i = index; i >= 0; i--) if (sections[i]) { start = i; break; }
    if (start < 0) return null;
    const name = sections[start];
    const folded = name.toLowerCase();
    const next = [...sectionPatterns];
    let count = 0;
    sections.forEach((section, i) => {
        if (section && section.toLowerCase() === folded) {
            next[i] = pattern;
            count++;
        }
    });
    return { sectionPatterns: next, name, count };
}

/**
 * The pattern a section newly named `name` takes on: that of the first other section with the same
 * name, ignoring case, so a third chorus strums as the other two. Null where there is none.
 */
export function patternForSectionName(sections, sectionPatterns, name, exceptIndex) {
    const folded = String(name ?? '').toLowerCase();
    for (const [i, section] of sections.entries()) {
        if (i !== exceptIndex && section && section.toLowerCase() === folded && sectionPatterns[i]) return sectionPatterns[i];
    }
    return null;
}

/** "measure 5", "measures 9 to 12", "measures 3, 9 to 12 and 15": measure numbers in words. */
export function measureNumbersText(numbers) {
    const sorted = [...new Set(numbers)].sort((a, b) => a - b);
    const runs = [];
    for (const number of sorted) {
        const last = runs.at(-1);
        if (last && number === last.to + 1) last.to = number;
        else runs.push({ from: number, to: number });
    }
    const parts = runs.map(run => (run.from === run.to ? String(run.from) : `${run.from} to ${run.to}`));
    const joined = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
    return `${sorted.length === 1 ? 'measure' : 'measures'} ${joined}`;
}

/**
 * A pattern's name, built-in or the player's own, or its strokes where it has none: what a measure
 * or a section heading says after "strumming".
 */
export function patternName(pattern, beatsPerBar, beatUnit, own = []) {
    return namedPatternLike(pattern, beatsPerBar, beatUnit, own)?.name ?? formatPatternText(pattern);
}

/**
 * What a measure strumming its own pattern says after "strumming": the pattern's name, and for a
 * pattern of several measures which of them it plays, "Folk Eight part 2".
 */
export function measurePatternWords(pattern, part, beatsPerBar, beatUnit, own = []) {
    const name = patternName(pattern, beatsPerBar, beatUnit, own);
    return patternMeasures(pattern) > 1 ? `${name} part ${part + 1}` : name;
}

/** A pattern as the Metadata list and the pattern lists say it: "Old Faithful: D - D U - U D U". */
export function patternLabel(pattern, beatsPerBar, beatUnit, own = []) {
    const named = namedPatternLike(pattern, beatsPerBar, beatUnit, own);
    return named ? `${named.name}: ${named.text}` : formatPatternText(pattern);
}

/**
 * What the Metadata list's Strumming line adds after the progression's pattern: each section with
 * a pattern of its own, by name, then the measures with their own. Empty where there are neither.
 * "; Chorus, Eighth-Note Downs: D D D D D D D D; other patterns in measures 9 to 12".
 *
 * A name used by several sections is given once for each pattern they strum, usually once.
 */
export function layeredStrummingText(chords, base, beatsPerBar, beatUnit, own = []) {
    const parts = [];
    const seen = new Set();
    for (const span of sectionSpans(chords)) {
        const pattern = sectionPatternShown(chords, span.first - 1, base, beatsPerBar);
        if (!pattern) continue;
        const key = `${span.name.toLowerCase()}|${patternKey(pattern)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        parts.push(`${span.name}, ${patternLabel(pattern, beatsPerBar, beatUnit, own)}`);
    }
    const measures = chords.map((_, index) => index).filter(index => ownPatternShown(chords, index, base, beatsPerBar));
    if (measures.length > 0) parts.push(`other patterns in ${measureNumbersText(measures.map(index => index + 1))}`);
    return parts.map(part => `; ${part}`).join('');
}
