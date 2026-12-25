// Built-in Practice Progressions, BiPPs: practice progressions that ship with unstrung, in numbered
// levels. Each is a progression of sections, every section three or four chords played over and
// over, with every change between its chords, both ways, each once, and no chord twice in a row.
// See docs/built-in-practice-progressions.md.
//
// No DOM, no Node: the renderer builds the dialog from this, and a web build gets the same.

import { chordDisplayName } from './chordProgressions.mjs';
import { everyBeatDown } from './strummingPatterns.mjs';

/** The tempo a BiPP opens at, in beats a minute, and its time signature. */
export const BIPP_TEMPO = 50;
export const BIPP_BEATS_PER_BAR = 4;
export const BIPP_BEAT_UNIT = 4;

/** The chords BiPPs may use, decided with Joel on 2026-12-05. */
export const BIPP_CHORDS = Object.freeze('G C D A E F Dm Am Em Bm B7 D7 C7 E7 G7 Em7 A7 Am7'.split(' '));

/**
 * Chords a BiPP plays in a voicing other than the chord library's default, by name, string 6 first:
 * F is the small F on four strings, x x 3 2 1 1 (docs/built-in-practice-progressions.md).
 */
export const BIPP_VOICINGS = Object.freeze({
    F: [{ string: 4, fret: 3 }, { string: 3, fret: 2 }, { string: 2, fret: 1 }, { string: 1, fret: 1 }]
});

/**
 * How many times a section is played, by its chords, how many sections its BiPP has and which
 * section it is (from 0), so a BiPP lasts 20 to 22 minutes at 50 beats a minute (Joel, 2026-12-08):
 *
 * - Three chords, five sections: six measures 9 times, 4:19 each, 21:36 in all.
 * - Three chords, four sections, the Blues chords: 11 times, 5:17 each, 21:07. There is no other
 *   trio of dominant sevenths on the list to add as a fifth.
 * - Four chords, four sections: twelve measures, 5 times for the first and third and 6 for the
 *   second and fourth, 4:48 and 5:46, 21:07. No equal number lands in the range, 5 being 19:12 and 6
 *   23:02, and Joel chose the mix.
 */
function timesFor(chordCount, sectionCount, index) {
    if (chordCount === 4) return index % 2 === 0 ? 5 : 6;
    return sectionCount === 5 ? 9 : 11;
}

// The catalog. Each set of chords is written in its usual order, home chord first where it has
// one, and the chord that leads back to it last: the sequence is chosen to start and end so.
const LEVELS = [
    { number: 1, title: 'Open major and minor chords', groups: [
        { key: 'G', mode: 'major', bipps: [
            ['G C D', 'G Em C', 'G Em D', 'G Am D', 'G Am C'],
            ['G Em C D', 'G Am C D', 'G Em Am D', 'G C Em D']
        ] },
        { key: 'C', mode: 'major', bipps: [
            ['C Am G', 'C Dm G', 'C Em G', 'C Am Dm', 'Am Dm G'],
            ['C Am Dm G', 'C Em Am G', 'C Em Dm G', 'C Dm Am G']
        ] },
        { key: 'D', mode: 'major', bipps: [
            ['D G A', 'D Em A', 'D Em G', 'Em G A', 'D C G']
        ] },
        // The changes between A and E. A, D and E is the only trio on the list that stays in A
        // major, so the other sections borrow C, G and Dm, which the tab marks as outside the key.
        { key: 'A', mode: 'major', bipps: [
            ['A D E', 'A Dm E', 'A G E', 'A G D', 'A C D']
        ] },
        { key: 'E', mode: 'minor', bipps: [
            ['Em C D', 'Em Am D', 'Em G D', 'Em Am C', 'Em C G'],
            ['Em C G D', 'Em Am C D', 'Em G Am D', 'Em Am G C']
        ] },
        { key: 'A', mode: 'minor', bipps: [
            ['Am Dm E', 'Am C G', 'Am Dm G', 'Am Em C', 'Am Dm Em'],
            ['Am Dm C E', 'Am C Dm G', 'Am Em C G', 'Am Dm G E']
        ] }
    ] },
    { number: 2, title: 'Sevenths', groups: [
        { key: 'G', mode: 'major', bipps: [
            ['G C D7', 'G Em D7', 'G Am D7', 'G Am7 D7', 'G Em7 D7'],
            ['G Em C D7', 'G C Am D7', 'G Em Am D7', 'G Em7 Am7 D7']
        ] },
        { key: 'C', mode: 'major', bipps: [
            ['C Am G7', 'C Dm G7', 'C Em G7', 'C Am7 G7', 'Am Dm G7'],
            ['C Am Dm G7', 'C Em Am G7', 'C Em Dm G7', 'C Am7 Dm G7']
        ] },
        { key: 'D', mode: 'major', bipps: [
            ['D G A7', 'D Em A7', 'D Em7 A7', 'D D7 G', 'Em G A7'],
            ['D G Em A7', 'D D7 G A7', 'D Em7 G A7', 'D Em D7 G']
        ] },
        { key: 'E', mode: 'minor', bipps: [
            ['Em Am B7', 'Em C B7', 'Em D B7', 'Em G B7', 'Em Am7 B7'],
            ['Em Am C B7', 'Em D C B7', 'Em G Am B7', 'Em G C B7']
        ] },
        // The dominant sevenths of the blues in four keys. A progression has one key, so this one
        // takes A's, and the tab says which chords lie outside it.
        { key: 'A', mode: 'major', label: 'Blues chords', bipps: [
            ['A7 D7 E7', 'E7 A7 B7', 'G7 C7 D7', 'D7 G7 A7']
        ] }
    ] },
    { number: 3, title: 'F and Bm', groups: [
        { key: 'C', mode: 'major', bipps: [
            ['C F G', 'C F G7', 'C Am F', 'Am F G', 'C C7 F'],
            ['C Am F G', 'C Dm F G7', 'C Em F G', 'C C7 F G7']
        ] },
        { key: 'A', mode: 'minor', bipps: [
            ['Am F G', 'Am F E', 'Am Dm F', 'Am F C', 'Am F E7'],
            ['Am G F E', 'Am F C G', 'Am Dm F E7', 'Am Dm F G']
        ] },
        { key: 'D', mode: 'major', bipps: [
            ['D Bm G', 'D Bm A', 'Bm G A', 'D Bm Em', 'Bm Em A7'],
            ['D Bm G A', 'D Bm Em A7', 'D Bm G A7', 'D Bm Em G']
        ] },
        { key: 'G', mode: 'major', bipps: [
            ['G Bm C', 'G Bm Em', 'Bm C D', 'G Bm Am', 'G Bm D7'],
            ['G Bm C D', 'G Bm Em C', 'G Bm Am D7', 'Em Bm C D']
        ] }
    ] }
];

/** "Am7" as a chord library's { root, suffix }: "G" is major, "Em" minor, anything else its suffix. */
export function parseBippChord(symbol) {
    const match = /^([A-G][#b]?)(.*)$/.exec(symbol);
    if (!match) throw new Error(`${symbol} is not a chord name`);
    const [, root, rest] = match;
    return { root, suffix: rest === '' ? 'major' : rest === 'm' ? 'minor' : rest };
}

/**
 * Every sequence of `chords` that has each change between two of them exactly once, as a section
 * played over and over: the last chord goes back to the first, and that is one of the changes.
 * Each starts on the first chord. Three chords give 6 measures, four give 12.
 */
export function changeCircuits(chords) {
    const changes = chords.length * (chords.length - 1);
    const found = [];
    const used = new Set();
    const path = [chords[0]];
    const walk = () => {
        const here = path[path.length - 1];
        if (used.size === changes) {
            if (here === chords[0]) found.push(path.slice(0, -1));
            return;
        }
        for (const next of chords) {
            const change = `${here}>${next}`;
            if (next === here || used.has(change)) continue;
            used.add(change);
            path.push(next);
            walk();
            path.pop();
            used.delete(change);
        }
    };
    walk();
    return found;
}

/**
 * The sequence a section plays: one of changeCircuits that ends on the set's last chord, so the
 * step back to the start is the usual one, and opens with as much of the set's own order as it can.
 */
export function sectionSequence(chords) {
    const score = sequence => {
        let prefix = 0;
        while (prefix < chords.length && sequence[prefix] === chords[prefix]) prefix++;
        return (sequence[sequence.length - 1] === chords[chords.length - 1] ? 100 : 0) + prefix;
    };
    // Sorted by score, then as found, so the choice never depends on the sort's stability.
    return changeCircuits(chords)
        .map((sequence, index) => ({ sequence, index, score: score(sequence) }))
        .sort((a, b) => b.score - a.score || a.index - b.index)[0].sequence;
}

/** "G, C and D". */
export function chordListText(symbols) {
    return symbols.length < 2 ? symbols.join('')
        : `${symbols.slice(0, -1).join(', ')} and ${symbols[symbols.length - 1]}`;
}

/** "16 minutes 48 seconds"; "15 minutes" with no seconds over. */
export function durationText(seconds) {
    const whole = Math.round(seconds);
    const minutes = Math.floor(whole / 60);
    const rest = whole % 60;
    const parts = [];
    if (minutes) parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
    if (rest || !minutes) parts.push(`${rest} second${rest === 1 ? '' : 's'}`);
    return parts.join(' ');
}

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** A key as the dialog names it: "Key of G", "Key of E minor". */
function keyLabel(group) {
    return group.label ?? `Key of ${group.key}${group.mode === 'minor' ? ' minor' : ''}`;
}

/**
 * Every BiPP, by level, in the order the dialog lists them. Each level is
 * { number, title, name, bipps }, and each BiPP:
 *
 * - id: "level-1-g-major-3", kept stable for tests and for a later "last opened".
 * - name: "Key of G, 3 chords", as the dialog lists it within its level; fullName adds the level.
 * - key, mode: the progression's key.
 * - sections: [{ name: "G, C and D", symbols, sequence, chords, times, seconds }].
 * - seconds: the whole BiPP at 50 beats a minute, every section its times.
 */
export function builtInPracticeProgressions() {
    const measureSeconds = BIPP_BEATS_PER_BAR * 60 / BIPP_TEMPO;
    return LEVELS.map(level => {
        const name = `Level ${level.number}: ${level.title}`;
        const bipps = level.groups.flatMap(group => group.bipps.map(sets => {
            const chordCount = sets[0].split(' ').length;
            const sections = sets.map((text, index) => {
                const times = timesFor(chordCount, sets.length, index);
                const symbols = text.split(' ');
                const sequence = sectionSequence(symbols);
                return {
                    name: chordListText(symbols.map(symbol => chordDisplayName(parseBippChord(symbol)))),
                    symbols,
                    sequence,
                    chords: sequence.map(parseBippChord),
                    times,
                    seconds: sequence.length * measureSeconds * times
                };
            });
            const label = keyLabel(group);
            const bippName = `${label}, ${chordCount} chords`;
            return {
                id: `level-${level.number}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${chordCount}`,
                level: level.number,
                levelName: name,
                name: bippName,
                fullName: `Level ${level.number}, ${bippName}`,
                key: group.key,
                mode: group.mode,
                keyLabel: label,
                // How the summary says where the chords come from: " in the key of G", ", the blues chords".
                keyWords: group.label ? `, the ${group.label.toLowerCase()}` : ` in the k${label.slice(1)}`,
                chordCount,
                sections,
                seconds: sections.reduce((sum, section) => sum + section.seconds, 0)
            };
        }));
        return { number: level.number, title: level.title, name, bipps };
    });
}

/** Every BiPP in one list, in the dialog's order. */
export function allPracticeProgressions() {
    return builtInPracticeProgressions().flatMap(level => level.bipps);
}

const LETTERS = 'ABCDEFG';

/**
 * Chord names in alphabetical order, starting from the key's root and going round: in G, "G, Am,
 * C, D and Em". Names on one letter sort as text, so A, A7, Am, Am7. Two sets of the same chords
 * then read alike, and sets that differ show where. Starting from the root keeps apart sets of the
 * same chords in two keys, such as G major's and E minor's. Joel asked for this on 2026-12-06.
 */
export function chordsInKeyOrder(names, keyRoot) {
    const start = LETTERS.indexOf(keyRoot.charAt(0));
    const step = name => (LETTERS.indexOf(name.charAt(0)) - start + LETTERS.length) % LETTERS.length;
    return [...names].sort((a, b) => step(a) - step(b) || (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * A BiPP's button in the dialog: every chord its sections use, once each, in alphabetical order
 * from the key's root, and how many chords a section has. "Chords: G, Am, C, D and Em, 3 per
 * section". The key is left out: it is in the progression once open, and does not matter when
 * choosing changes to practise. Joel asked for this on 2026-12-06.
 */
export function practiceProgressionLabel(bipp) {
    const names = [...new Set(bipp.sections.flatMap(section => section.symbols))]
        .map(symbol => chordDisplayName(parseBippChord(symbol)));
    return `Chords: ${chordListText(chordsInKeyOrder(names, bipp.key))}, ${bipp.chordCount} per section`;
}

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];

/**
 * What a BiPP practises, in a sentence or two: what its Notes say once
 * it is open. "Five sections of three chords in the key of G. Each changes chord on every measure,
 * with every change between its chords both ways, and is played 9 times, 4 minutes 19 seconds."
 * Where sections are played different numbers of times, which ones: "The first and third are
 * played 5 times, 4 minutes 48 seconds, and the second and fourth 6 times, 5 minutes 46 seconds."
 */
export function practiceProgressionSummary(bipp) {
    const count = NUMBER_WORDS[bipp.sections.length] ?? String(bipp.sections.length);
    const opening = `${count.charAt(0).toUpperCase()}${count.slice(1)} sections of ${NUMBER_WORDS[bipp.chordCount]} chords${bipp.keyWords}. ` +
        'Each changes chord on every measure, with every change between its chords both ways';
    const total = `${durationText(bipp.seconds)} in all at ${BIPP_TEMPO} beats a minute.`;
    // The sections by how many times they are played, in the order those first come.
    const byTimes = new Map();
    bipp.sections.forEach((section, index) => {
        if (!byTimes.has(section.times)) byTimes.set(section.times, { section, indexes: [] });
        byTimes.get(section.times).indexes.push(index);
    });
    const played = ({ section }) => `${section.times} times, ${durationText(section.seconds)}`;
    const groups = [...byTimes.values()];
    if (groups.length === 1) return `${opening}, and is played ${played(groups[0])}. ${total}`;
    const which = ({ indexes }) => chordListText(indexes.map(index => ORDINALS[index] ?? `number ${index + 1}`));
    const [first, ...rest] = groups;
    const others = rest.map(group => `${which(group)} ${played(group)}`);
    const firstWhich = which(first);
    return `${opening}. The ${firstWhich} ${first.indexes.length === 1 ? 'is' : 'are'} played ${played(first)}, ` +
        `and the ${chordListText(others)}. ${total}`;
}

/**
 * The Notes a BiPP opens with, in Markdown: its summary, then its sections with their chords in
 * order, then how to slow it down. Saved with it like any progression's notes.
 */
export function practiceProgressionNotes(bipp) {
    const lines = [
        `${bipp.fullName}, a built-in practice progression.`,
        '',
        practiceProgressionSummary(bipp),
        '',
        ...bipp.sections.map(section => `- ${section.name}: ${section.sequence.join(' ')}, ${section.times} times.`),
        '',
        'The tempo, the strumming pattern and the times to play each section can all be changed. ' +
            'At a slower tempo the sections take longer, since they are played as many times.'
    ];
    return lines.join('\n');
}

/**
 * A BiPP as the progression chord practice opens: one measure per chord, each section named on its
 * first measure, played in a play order of every section once with its times, Down Only throughout.
 * Shaped as the progression editor gives one, so the renderer prepares it the same way.
 */
export function practiceProgression(bipp) {
    const chords = bipp.sections.flatMap(section => section.chords.map((chord, index) => ({
        root: chord.root,
        suffix: chord.suffix,
        ...(BIPP_VOICINGS[chordDisplayName(chord)] ? { frets: BIPP_VOICINGS[chordDisplayName(chord)] } : {}),
        laterChords: [],
        ...(index === 0 ? { section: section.name } : {})
    })));
    return {
        key: bipp.key,
        mode: bipp.mode,
        beatsPerBar: BIPP_BEATS_PER_BAR,
        beatUnit: BIPP_BEAT_UNIT,
        origin: { made: 'hand' },
        chords,
        pattern: everyBeatDown(BIPP_BEATS_PER_BAR),
        feel: null,
        notices: practiceProgressionNotes(bipp),
        instructions: '',
        playOrder: bipp.sections.map(section => ({ name: section.name, times: section.times }))
    };
}
