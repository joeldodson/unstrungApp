// The play order of a progression's sections: a list of entries, each a section and how many times
// in a row to play it, saying how the whole song is played. A section may be named by more than one
// entry. Each section is made once; the play order repeats it. Measures before the first section are
// played once, at the start, and are not in it. See docs/progression-sections.md, Play order, and
// Times to play, for the count.
//
// `measures` here is anything with an optional `section` on each item, as in sections.mjs: a
// progression's chords, or a song's measures. A section's name is used once among them. The play
// order is `playOrder`, a list of entries { name, times }, or null for the default: every section
// once, in the order they are made. An entry may also be given as a bare name, played once.
//
// Saving writes the sections out in play order, each time with its \section, and an entry played
// more than once inside repeat signs, \ro and \rc, with its count, so the file is plain alphaTex that
// any program plays as meant. Opening reads the labels and repeats in turn back into the play order
// (foldPlayOrder).

import { sectionSpans } from './sections.mjs';

/** The most times an entry may be played in a row. */
export const MAX_PLAY_TIMES = 99;

/** Two section names are the same name when they differ only in case. */
export function sameSectionName(a, b) {
    return String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
}

/** A count of times to play, as a whole number from 1 to MAX_PLAY_TIMES; 1 where it is none. */
export function playTimes(times) {
    const number = Math.trunc(Number(times));
    return Number.isFinite(number) ? Math.max(1, Math.min(MAX_PLAY_TIMES, number)) : 1;
}

/** An entry as { name, times }, from an entry or a bare name. */
export function playOrderEntry(entry) {
    return typeof entry === 'string'
        ? { name: entry, times: 1 }
        : { name: entry?.name ?? '', times: playTimes(entry?.times) };
}

/** The section names, in the order they are made. */
export function sectionNames(measures) {
    return sectionSpans(measures).map(span => span.name);
}

/** The default play order: every section once, in the order they are made. */
export function defaultPlayOrder(measures) {
    return sectionNames(measures).map(name => ({ name, times: 1 }));
}

/**
 * The play order to play, as entries: the one given, without any entry naming no section, or the
 * default where none is given.
 */
export function effectivePlayOrder(measures, playOrder) {
    const names = sectionNames(measures);
    if (!Array.isArray(playOrder)) return defaultPlayOrder(measures);
    return playOrder.map(playOrderEntry).filter(entry => names.includes(entry.name));
}

/** Whether a play order is the default one, so need not be kept. */
export function isDefaultPlayOrder(measures, playOrder) {
    const order = effectivePlayOrder(measures, playOrder);
    const names = sectionNames(measures);
    return order.length === names.length && order.every((entry, index) => entry.name === names[index] && entry.times === 1);
}

/** The play order to keep on a progression: null where it is the default. */
export function keptPlayOrder(measures, playOrder) {
    return isDefaultPlayOrder(measures, playOrder) ? null : effectivePlayOrder(measures, playOrder);
}

/** The sections the play order leaves out, in the order they are made. */
export function sectionsLeftOut(measures, playOrder) {
    const order = effectivePlayOrder(measures, playOrder).map(entry => entry.name);
    return sectionNames(measures).filter(name => !order.includes(name));
}

/**
 * The measures as played, as [{ index, entry, name, time, times }]: `index` is the measure, counted
 * from 0 as made; `entry` is which entry of the play order it is played in, counted from 0, and
 * `name` that entry's section; `time` is which time through the entry, counted from 0, of `times`.
 * `entry` and `name` are null for the measures before the first section, which come first, once.
 * Without sections, every measure once, in order.
 */
export function playOrderBars(measures, playOrder) {
    const spans = sectionSpans(measures);
    const before = spans.length > 0 ? spans[0].first - 1 : measures.length;
    const bars = [];
    for (let index = 0; index < before; index++) bars.push({ index, entry: null, name: null, time: 0, times: 1 });
    effectivePlayOrder(measures, playOrder).forEach(({ name, times }, entry) => {
        const span = spans.find(s => s.name === name);
        for (let time = 0; time < times; time++) {
            for (let index = span.first - 1; index < span.last; index++) bars.push({ index, entry, name, time, times });
        }
    });
    return bars;
}

/**
 * The measures written out in play order, as the player plays them: each entry as many times as it
 * says. With `repeatSigns`, as saving writes them: each entry once, and one played more than once
 * with `repeatStart` on its first measure and `repeatCount`, the times to play it, on its last; those
 * measures are copies, the rest are the items given.
 */
export function measuresInPlayOrder(measures, playOrder, { repeatSigns = false } = {}) {
    const bars = playOrderBars(measures, playOrder);
    if (!repeatSigns) return bars.map(bar => measures[bar.index]);
    const once = bars.filter(bar => bar.time === 0);
    return once.map((bar, i) => {
        if (bar.times === 1) return measures[bar.index];
        const first = i === 0 || once[i - 1].entry !== bar.entry;
        const last = i === once.length - 1 || once[i + 1].entry !== bar.entry;
        if (!first && !last) return measures[bar.index];
        return {
            ...measures[bar.index],
            ...(first ? { repeatStart: true } : {}),
            ...(last ? { repeatCount: bar.times } : {})
        };
    });
}

/**
 * The order the measures are kept in once saved, as indexes counted from 0: those before the first
 * section, then each section in the order the play order first plays it. A section the play order
 * leaves out is not in it, since saving does not write it. This is the order opening the saved file
 * gives, so saving puts the open progression in it too.
 */
export function firstPlayedOrder(measures, playOrder) {
    const order = effectivePlayOrder(measures, playOrder).map(entry => entry.name);
    // Each bar played the first time through the entry that first names its section.
    return playOrderBars(measures, playOrder)
        .filter(bar => bar.entry === null || (order.indexOf(bar.name) === bar.entry && bar.time === 0))
        .map(bar => bar.index);
}

/**
 * Opening: a file's measures, written out in play order, back into each section once and the play
 * order. The \section labels in turn are the play order. A section whose first measure starts a
 * repeat and whose last ends it, with `repeatStart` and `repeatCount`, is an entry played that many
 * times; any other repeat is passed over, as unstrung's player passes over a song's. The first
 * section with a name is its definition; a later one with the name that is the same section, by
 * `same` on each pair of its measures, is that section played again.
 *
 * A later one that differs, from a hand edit, another program or a song, is renamed: it gets a
 * number after its name, counting up from 2, past any name the file already uses, so Chorus, Chorus
 * 2, Chorus 3. A later section matching one of those is that one played again. Names are compared
 * ignoring case.
 *
 * Returns { measures, playOrder, renamed }: the measures kept, in the order they are first played,
 * with renamed sections' first measures copied with their new names; the play order, null where it
 * is the default; and the new names given, in the order given.
 */
export function foldPlayOrder(measures, same) {
    const spans = sectionSpans(measures);
    if (spans.length === 0) return { measures: [...measures], playOrder: null, renamed: [] };
    const kept = measures.slice(0, spans[0].first - 1);
    const used = new Set(spans.map(span => span.name.toLowerCase()));
    const definitions = [];
    const order = [];
    const renamed = [];
    for (const span of spans) {
        const body = measures.slice(span.first - 1, span.last);
        // Only a repeat around the whole section, with no other repeat sign inside it.
        const repeated = body[0]?.repeatStart && body.at(-1)?.repeatCount > 1 &&
            body.every((m, i) => (i === 0 || !m.repeatStart) && (i === body.length - 1 || !(m.repeatCount > 0)));
        const times = repeated ? playTimes(body.at(-1).repeatCount) : 1;
        const candidates = definitions.filter(d => sameSectionName(d.original, span.name));
        const match = candidates.find(d => d.body.length === body.length && d.body.every((m, i) => same(m, body[i])));
        if (match) {
            order.push({ name: match.name, times });
            continue;
        }
        let name = span.name;
        if (candidates.length > 0) {
            let number = 2;
            while (used.has(`${span.name} ${number}`.toLowerCase())) number++;
            name = `${span.name} ${number}`;
            used.add(name.toLowerCase());
            renamed.push(name);
        }
        definitions.push({ original: span.name, name, body });
        order.push({ name, times });
        kept.push(name === span.name ? body[0] : { ...body[0], section: name }, ...body.slice(1));
    }
    return { measures: kept, playOrder: keptPlayOrder(kept, order), renamed };
}

/** "Bridge", "Bridge and Outro" or "Intro, Bridge and Outro". */
export function namesText(names) {
    if (names.length <= 1) return names.join('');
    return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** An entry in words: "Chorus", or "Chorus 20 times" where it is played more than once. */
export function playOrderEntryText(entry) {
    const { name, times } = playOrderEntry(entry);
    return times > 1 ? `${name} ${times} times` : name;
}

/** The play order in words, "Intro, Verse 20 times, Chorus", or "no sections" where it is empty. */
export function playOrderText(measures, playOrder) {
    const order = effectivePlayOrder(measures, playOrder);
    return order.length === 0 ? 'no sections' : order.map(playOrderEntryText).join(', ');
}

/**
 * The checkbox in the dialog that comes up when the play order leaves sections out: "I am
 * intentionally excluding sections Bridge and Outro from the play order and understand they will be
 * lost when the file is saved".
 */
export function leftOutConfirmText(names) {
    return `I am intentionally excluding ${names.length === 1 ? 'section' : 'sections'} ${namesText(names)} ` +
        'from the play order and understand they will be lost when the file is saved';
}

/**
 * What opening says about renamed sections, or '' where there were none: "Renamed 2 sections whose
 * measures differ from an earlier section of the same name: Chorus 2, Verse 2. Saving writes these
 * names to the file. To keep the file as it is, use Save As and choose a different file name."
 */
export function renamedSectionsText(renamed) {
    if (renamed.length === 0) return '';
    const what = renamed.length === 1
        ? 'Renamed 1 section whose measures differ from an earlier section of the same name'
        : `Renamed ${renamed.length} sections whose measures differ from an earlier section of the same name`;
    return `${what}: ${renamed.join(', ')}. Saving writes ${renamed.length === 1 ? 'this name' : 'these names'} to the file. ` +
        'To keep the file as it is, use Save As and choose a different file name.';
}

/**
 * The Metadata list's line, "Play order - Intro, Verse 20 times, Chorus 20 times, Outro", or null
 * where it is the default.
 */
export function playOrderMetadataLine(measures, playOrder) {
    if (isDefaultPlayOrder(measures, playOrder)) return null;
    return `Play order - ${playOrderText(measures, playOrder)}`;
}
