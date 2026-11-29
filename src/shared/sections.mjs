// Sections of a song or progression: a name on the measure where each starts, running to the next
// start or to the end, as alphaTex, Guitar Pro and MusicXML mark them. Measures before the first
// section belong to none. See docs/progression-sections.md.
//
// `measures` here is anything with an optional `section` on each item: a song track's measures, or
// a progression's chords, where each item is a measure.

/**
 * The names the progression editor's section field offers. Any name can be typed instead, such as
 * Verse 2 or A. In the order a song usually runs, then the rarer ones.
 */
export const COMMON_SECTION_NAMES = [
    'Intro', 'Verse', 'Pre-Chorus', 'Chorus', 'Bridge', 'Solo', 'Interlude', 'Break', 'Instrumental',
    'Refrain', 'Tag', 'Vamp', 'Coda', 'Ending', 'Outro'
];

/** A section name as typed, with its spaces tidied, or null where nothing is left. */
export function cleanSectionName(text) {
    const name = String(text ?? '').split(/\s+/).join(' ').trim();
    return name === '' ? null : name;
}

/**
 * The sections, as [{ name, first, last }] with measures counted from 1. A name used twice, as a
 * chorus is, is two sections.
 */
export function sectionSpans(measures) {
    const sections = [];
    measures.forEach((measure, index) => {
        if (!measure?.section) return;
        if (sections.length > 0) sections.at(-1).last = index;
        sections.push({ name: measure.section, first: index + 1, last: measures.length });
    });
    return sections;
}

/**
 * The groups a list of measures is shown in: one per section, with the measures before the first
 * section as a group of their own, whose name is null. Empty where there are no sections, which is
 * shown as one list, as before sections were added.
 */
export function sectionGroups(measures) {
    const sections = sectionSpans(measures);
    if (sections.length === 0) return [];
    const before = sections[0].first > 1 ? [{ name: null, first: 1, last: sections[0].first - 1 }] : [];
    return [...before, ...sections];
}

/** "measures 9 to 16", or "measure 9". */
function measureRangeText(first, last) {
    return first === last ? `measure ${first}` : `measures ${first} to ${last}`;
}

/**
 * A section's heading, or its entry in a Section dropdown: "Chorus, measures 9 to 16". The group
 * before the first section is "Before the first section, measures 1 to 2".
 */
export function sectionGroupText(group) {
    return `${group.name ?? 'Before the first section'}, ${measureRangeText(group.first, group.last)}`;
}

/** The Metadata list's line, "Sections - Intro, Verse 1, Chorus", or null where there are none. */
export function sectionsMetadataLine(measures) {
    const sections = sectionSpans(measures);
    return sections.length === 0 ? null : `Sections - ${sections.map(section => section.name).join(', ')}`;
}

/**
 * What a measure's section start becomes when it is removed: it passes to the measure after it,
 * which then starts the section, unless that measure starts one of its own or there is none.
 * `sections` is the per-measure list of names or nulls. Returns the new list and the section moved,
 * as { sections, moved }, where moved is the name or null.
 */
export function removeMeasureSection(sections, index) {
    const next = [...sections];
    const name = next[index] ?? null;
    next.splice(index, 1);
    if (name && index < next.length && !next[index]) {
        next[index] = name;
        return { sections: next, moved: name };
    }
    return { sections: next, moved: null };
}

/**
 * The section a measure is in, counted from 0, or null before the first section: its own start, or
 * the nearest start before it.
 */
export function sectionOfMeasure(sections, index) {
    for (let i = index; i >= 0; i--) if (sections[i]) return sections[i];
    return null;
}
