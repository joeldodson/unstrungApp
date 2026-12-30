// Chord Recall, the first of unstrung's exercises: a chord is played, the player plays it back, and
// then it is played again and named. It is ear training, for learning the sounds of the chords. The
// design, and why, is in docs/exercises-and-chord-recall.md.
//
// Like the rest of src/shared, no DOM and no audio. This chooses the chords, writes the exercise as
// a progression for the track player, and says what is spoken when; renderer.js does the rest.
//
// Each chord is a TURN of measures, whole ones but for the last:
//   intro    one measure, the chord strummed on every beat; its name on the last beat, if wanted
//   recall   one to four measures of silence, for the player to play it
//   answer   one measure, the chord on every beat again, its name on the first
//   next     RECALL_GAP_BEATS beats in which "next chord" is said and nothing is played; none after
//            the last

import { chordPool, chordDisplayName, makeRandom } from './chordProgressions.mjs';
import { chordNameLookup, libraryChordSpelling } from './measureChords.mjs';
import { everyBeatDown } from './strummingPatterns.mjs';
import { spokenChordName } from './spokenPhrases.mjs';
import { MIN_TEMPO, MAX_TEMPO } from './tempo.mjs';

/** Said between one chord and the next. Recorded with the chord names. */
export const SPOKEN_NEXT_CHORD = 'next chord';

/**
 * How many beats "next chord" has, from the end of the answer to the next chord. Joel's choice of
 * 2026-12-25, after trying a whole measure, too long at 60, and 2.5 seconds, which broke the beat.
 */
export const RECALL_GAP_BEATS = 2;

export const RECALL_TIME_SIGNATURES = ['2/4', '3/4', '4/4', '5/4', '6/8'];

/**
 * How many different chords from outside the key an exercise has, by the level of borrowing: `least`
 * however short it is, and one for every `chordsEach` chords it deals. Joel's choice of 2026-12-27:
 * two or three in five minutes, which is 22 chords, and more in ten.
 */
const OUTSIDE_CHORDS = { occasional: { least: 2, chordsEach: 11 }, frequent: { least: 3, chordsEach: 7 } };

/** The least and most of each number in the settings. */
export const RECALL_LIMITS = {
    minutes: [1, 30], chords: [1, 200], recallMeasures: [1, 4], tempo: [MIN_TEMPO, MAX_TEMPO]
};

// Joel's defaults of 2026-12-25. G major, because its Beginner chords are all open shapes.
// `chooseBy` is where the chords come from: 'level' for the level, key and borrowing, or 'list' for
// the player's own, as typed, in `chordList`.
export const RECALL_DEFAULTS = {
    chooseBy: 'level', chordList: '',
    levelId: 'beginner', key: 'G', mode: 'major', borrowingId: 'none',
    sayName: true, lengthBy: 'minutes', minutes: 5, chords: 20,
    timeSignature: '4/4', tempo: 60, recallMeasures: 1, metronome: true
};

/**
 * Settings from the dialog, or kept from last time, with a default in place of anything missing or
 * wrong and numbers held to their limits. Whether the level has the key is the dialog's to check.
 */
export function readRecallSettings(saved) {
    const given = saved && typeof saved === 'object' ? saved : {};
    const settings = { ...RECALL_DEFAULTS };
    for (const name of ['levelId', 'key', 'borrowingId']) {
        if (typeof given[name] === 'string' && given[name] !== '') settings[name] = given[name];
    }
    for (const name of ['sayName', 'metronome']) {
        if (typeof given[name] === 'boolean') settings[name] = given[name];
    }
    if (['level', 'list'].includes(given.chooseBy)) settings.chooseBy = given.chooseBy;
    if (typeof given.chordList === 'string') settings.chordList = given.chordList.trim();
    if (['major', 'minor'].includes(given.mode)) settings.mode = given.mode;
    if (['minutes', 'chords'].includes(given.lengthBy)) settings.lengthBy = given.lengthBy;
    if (RECALL_TIME_SIGNATURES.includes(given.timeSignature)) settings.timeSignature = given.timeSignature;
    for (const [name, [least, most]] of Object.entries(RECALL_LIMITS)) {
        const value = given[name];
        if (value === undefined || value === null || String(value).trim() === '') continue;
        const number = Number(value);
        if (Number.isFinite(number)) settings[name] = Math.max(least, Math.min(most, Math.round(number)));
    }
    return settings;
}

const beatsOf = settings => settings.timeSignature.split('/').map(Number);

/** How many measures of the timeline a turn takes, "next chord" included. */
const turnMeasures = settings => settings.recallMeasures + 3;

/** How many beats one chord lasts, from its intro to the end of its answer. */
const chordBeats = settings => (settings.recallMeasures + 2) * beatsOf(settings)[0];

/** How long `chords` turns last, in seconds. The last has no "next chord" after it. */
export function recallSeconds(settings, chords) {
    return (chords * chordBeats(settings) + (chords - 1) * RECALL_GAP_BEATS) * 60 / settings.tempo;
}

/**
 * How many chords the exercise has: the number asked for, or as many as come nearest to the minutes
 * asked for, since it always finishes on a whole chord.
 */
export function recallChordCount(settings) {
    const [least, most] = RECALL_LIMITS.chords;
    if (settings.lengthBy === 'chords') return settings.chords;
    const chords = (settings.minutes * settings.tempo + RECALL_GAP_BEATS) / (chordBeats(settings) + RECALL_GAP_BEATS);
    return Math.max(least, Math.min(most, Math.round(chords)));
}

/** "19 chords, about 5 minutes", for `count` chords at the settings' tempo. */
export function recallLengthText(settings, count = recallChordCount(settings)) {
    const seconds = recallSeconds(settings, count);
    const minutes = Math.round(seconds / 60);
    const time = seconds < 60 ? `${Math.round(seconds)} seconds` : `${minutes} minute${minutes === 1 ? '' : 's'}`;
    return `${count} chord${count === 1 ? '' : 's'}, about ${time}`;
}

/** A chord name with capitals for its root and bass note, "D/F#" for "d/f#". The rest stays as typed. */
const capitalized = name => name.replace(/^[a-g]/, root => root.toUpperCase())
    .replace(/\/[a-g]/, bass => bass.toUpperCase());

/**
 * Reads the player's own list, chord names with spaces or commas between: { chords: [{ root, suffix }] }
 * in the order typed, or { error }, a sentence to say to them. A chord typed twice is in it once.
 */
export function readRecallChordList(text, library) {
    const words = text.split(/[\s,]+/).filter(Boolean);
    if (words.length === 0) return { error: 'There are no chords in your list yet.' };
    const byName = new Map(library.chords.map(entry => [chordDisplayName(entry), entry]));
    const lookUp = chordNameLookup({ chordByName: name => byName.get(name) ?? null, names: byName.keys() });
    const chords = new Map();
    const unknown = new Set();
    for (const word of words) {
        const entry = lookUp(capitalized(word));
        if (entry) chords.set(chordDisplayName(entry), { root: entry.root, suffix: entry.suffix });
        else unknown.add(word);
    }
    if (unknown.size > 0) return { error: `There is no chord named ${[...unknown].join(' or ')} in the chord library.` };
    return { chords: [...chords.values()] };
}

/** The most chord names offered for what has been typed. */
const MOST_SUGGESTIONS = 40;

/** The names in the chord library that start as `text` does, however it spells the root, shortest first. */
export function recallChordSuggestions(text, library) {
    if (text === '') return [];
    const starts = [capitalized(text), libraryChordSpelling(capitalized(text))].map(start => start.toLowerCase());
    return library.chords.map(chordDisplayName)
        .filter(name => starts.some(start => name.toLowerCase().startsWith(start)))
        .sort((a, b) => a.length - b.length || a.localeCompare(b))
        .slice(0, MOST_SUGGESTIONS);
}

/** The chords the settings allow, { inKey, outside }, each with `frets` where it is not the default voicing. */
export function recallPool(model, library, settings) {
    return chordPool(model, { ...settings, library, anyOrder: true });
}

function shuffled(list, random) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/**
 * The chords in random order with no two of the same root running, `lastRoot` being the one before
 * them. G7 after G is a finger moved, not another chord to recall.
 *
 * Drawn one at a time from what may come next. A root that makes up more than half of what is left
 * has to be taken now, or its chords would end up side by side. Where it cannot be done at all, as
 * with chords of one root alone, the rule gives way rather than a chord being left out.
 */
function shuffleApart(chords, random, lastRoot) {
    const left = shuffled(chords, random);
    const out = [];
    let previous = lastRoot;
    while (left.length > 0) {
        const counts = new Map();
        for (const chord of left) counts.set(chord.root, (counts.get(chord.root) ?? 0) + 1);
        const pressing = [...counts].find(([root, count]) => root !== previous && count * 2 > left.length)?.[0];
        const index = left.findIndex(chord => chord.root !== previous && (pressing === undefined || chord.root === pressing));
        const [chord] = left.splice(Math.max(0, index), 1);
        out.push(chord);
        previous = chord.root;
    }
    return out;
}

/** How many of `chords` have each root. */
function rootCounts(chords) {
    const counts = new Map();
    for (const { root } of chords) counts.set(root, (counts.get(root) ?? 0) + 1);
    return counts;
}

/**
 * How many different chords from outside the key an exercise of `count` chords has. The number grows
 * with the exercise, and with the chords in the key, so that a level with many of those still has
 * about the share from outside that the level of borrowing asks for.
 *
 * Never more than there are, nor so many of one root that they would make up more than half the deck
 * and have to be dealt side by side: E, Em and E7 among five chords.
 */
export function outsideChordCount(model, borrowingId, { inKey, outside }, count) {
    const share = model.borrowing.tiers.find(tier => tier.id === borrowingId)?.probability ?? 0;
    const rule = OUTSIDE_CHORDS[borrowingId];
    if (!rule || share <= 0) return 0;
    let wanted = Math.min(outside.length, Math.max(rule.least,
        Math.round(inKey.length * share / (1 - share)), Math.round(count / rule.chordsEach)));
    const inside = rootCounts(inKey);
    const fits = () => {
        const most = Math.floor((inKey.length + wanted) / 2);
        const room = [...rootCounts(outside)].reduce((sum, [root, there]) =>
            sum + Math.max(0, Math.min(there, most - (inside.get(root) ?? 0))), 0);
        return room >= wanted;
    };
    while (wanted > 0 && !fits()) wanted--;
    return wanted;
}

/**
 * Deals `count` chords. The deck is every chord in the key and `outsideCount` from outside it,
 * shuffled, and shuffled again once it has all been dealt, so each comes up as often as the others,
 * give or take one (Joel, 2026-12-25). The chords from outside are chosen once and stay for the whole
 * exercise. Until 2026-12-27 they changed each time through the deck, so each was heard once in five
 * minutes, which is too little to learn its sound.
 */
export function dealRecallChords(pool, outsideCount, count, random) {
    const deck = [...pool.inKey];
    const size = pool.inKey.length + outsideCount;
    for (const chord of shuffled(pool.outside, random)) {
        if (deck.length === size) break;
        if ((rootCounts(deck).get(chord.root) ?? 0) < Math.floor(size / 2)) deck.push(chord);
    }
    const dealt = [];
    while (dealt.length < count) dealt.push(...shuffleApart(deck, random, dealt[dealt.length - 1]?.root));
    return dealt.slice(0, count);
}

/**
 * Deals `count` chords from the player's own list: each as often as the others, give or take one, with
 * the whole exercise shuffled together. A deck dealt out and shuffled again, as for a key, would give
 * answers away, since a list can be short and the last chord of a deck is known before it is played.
 *
 * Any root can follow any other, and the same chord can come twice running: hearing that it has not
 * changed is part of the test (Joel, 2026-12-29). It never comes three times. A list of two chords
 * allows three, since stopping at two would give away the chord after every pair.
 */
export function dealListedChords(chords, count, random) {
    const mostRunning = chords.length > 2 ? 2 : 3;
    const left = shuffled(chords, random).flatMap((chord, index) =>
        Array(Math.floor(count / chords.length) + (index < count % chords.length ? 1 : 0)).fill(chord));
    const dealt = [];
    while (left.length > 0) {
        const last = dealt[dealt.length - 1];
        const full = dealt.length >= mostRunning && dealt.slice(-mostRunning).every(chord => chord === last);
        const counts = new Map();
        for (const chord of left) counts.set(chord, (counts.get(chord) ?? 0) + 1);
        // A chord with so many left that the rest could no longer keep them apart has to come now.
        const pressing = [...counts].find(([, number]) => number > mostRunning * (left.length - number))?.[0];
        const allowed = left.filter(chord => (pressing ? chord === pressing : !(full && chord === last)));
        const chosen = allowed[Math.floor(random() * allowed.length)];
        left.splice(left.indexOf(chosen), 1);
        dealt.push(chosen);
    }
    return dealt;
}

/**
 * An exercise: { settings, turns, deck }. `turns` are its chords in the order they are played.
 * `deck` is each chord used once, by name, which says nothing about the order, so that the chords can
 * be looked over beforehand without giving the answers away.
 *
 * `seed` is for the checks, which need the same exercise twice.
 */
export function makeRecallExercise(model, library, settings, { seed = Math.floor(Math.random() * 2 ** 31) } = {}) {
    const count = recallChordCount(settings);
    const random = makeRandom(seed);
    let turns;
    if (settings.chooseBy === 'list') {
        const { chords, error } = readRecallChordList(settings.chordList, library);
        if (error) throw new Error(error);
        turns = dealListedChords(chords, count, random);
    } else {
        const pool = recallPool(model, library, settings);
        turns = dealRecallChords(pool, outsideChordCount(model, settings.borrowingId, pool, count), count, random);
    }
    const deck = [...new Map(turns.map(chord => [chordDisplayName(chord), chord])).entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1)).map(([, chord]) => chord);
    return { settings, turns, deck };
}

/**
 * The exercise as the progression the track player plays, every measure with a pattern of its own.
 * A silent measure is a mute on beat 1 and nothing more: it strikes no note and stops the strings of
 * the chord before it, which would otherwise ring on into the player's turn. The one for "next chord"
 * is a whole measure here, and setRecallGaps gives it its length.
 */
export function recallProgression({ settings, turns }) {
    const [beatsPerBar, beatUnit] = beatsOf(settings);
    const { slotsPerBeat, slots } = everyBeatDown(beatsPerBar);
    const strummed = { slotsPerBeat, slots };
    const silent = {
        slotsPerBeat, slots: slots.map((_, i) => ({ stroke: i === 0 ? 'mute' : 'miss', accent: false }))
    };
    const chords = turns.flatMap(({ root, suffix, frets }, turn) => {
        const measure = pattern => ({ root, suffix, ...(frets ? { frets } : {}), pattern });
        return [
            measure(strummed), ...Array.from({ length: settings.recallMeasures }, () => measure(silent)),
            measure(strummed), ...(turn < turns.length - 1 ? [measure(silent)] : [])
        ];
    });
    return { key: settings.key, mode: settings.mode, beatsPerBar, beatUnit, pattern: strummed, chords };
}

/**
 * Cuts each "next chord" to its RECALL_GAP_BEATS, in a timeline from buildAudioTrack, and moves
 * everything after it to suit. The score has it as a whole measure, as every measure of a progression
 * is. Changes `track` and returns it; call it before resolveRingLengths.
 */
export function setRecallGaps(track, exercise) {
    const shifts = [];
    let shift = 0;
    for (const [index, bar] of track.bars.entries()) {
        shifts.push(shift);
        bar.startSeconds += shift;
        bar.beats = bar.beats.map(at => at + shifts[index]);
        if (recallPlace(exercise, index).part === 'next') {
            shift -= (bar.beats.length - RECALL_GAP_BEATS) * bar.beatSeconds;
            bar.beats.length = RECALL_GAP_BEATS;
        }
        bar.endSeconds += shift;
    }
    for (const event of [...track.notes, ...track.stops]) event.startSeconds += shifts[event.bar];
    track.barStartSeconds = track.bars.map(bar => bar.startSeconds);
    track.totalSeconds += shift;
    return track;
}

/** Which turn measure `index` is in, and which part of it, both counted from 0. */
export function recallPlace({ settings }, index) {
    const measures = turnMeasures(settings);
    const within = index % measures;
    const part = within === 0 ? 'intro' : within <= settings.recallMeasures ? 'recall'
        : within === measures - 2 ? 'answer' : 'next';
    return { turn: Math.floor(index / measures), part };
}

/** The first measure of a turn, counted from 0. */
export const recallTurnStart = ({ settings }, turn) => turn * turnMeasures(settings);

/**
 * What is spoken, as [{ measure, beat, phrase }], both counted from 0. The answer always says the
 * chord's name, on its first beat; the intro says it on its last, where `sayName` is on.
 */
export function recallSpeech({ settings, turns }) {
    const [beatsPerBar] = beatsOf(settings);
    return turns.flatMap(({ root, suffix }, turn) => {
        const phrase = spokenChordName(root, suffix);
        const start = recallTurnStart({ settings }, turn);
        const answer = start + settings.recallMeasures + 1;
        return [
            ...(settings.sayName ? [{ measure: start, beat: beatsPerBar - 1, phrase }] : []),
            { measure: answer, beat: 0, phrase },
            ...(turn < turns.length - 1 ? [{ measure: answer + 1, beat: 0, phrase: SPOKEN_NEXT_CHORD }] : [])
        ];
    });
}

/**
 * Where Am I, for measure `index`: "Chord 5 of 19, your turn." The chord is named only once the
 * exercise has said its name, so asking never gives the answer away.
 */
export function recallWhere(exercise, index) {
    const { turn, part } = recallPlace(exercise, index);
    const { turns, settings } = exercise;
    const place = `Chord ${turn + 1} of ${turns.length}`;
    const name = chordDisplayName(turns[turn]);
    if (part === 'intro') return `${place}, listen.`;
    if (part === 'recall') return `${place}${settings.sayName ? `, ${name}` : ''}, your turn.`;
    if (part === 'answer') return `${place}, ${name}, the answer.`;
    return `${place}, ${name}, is done. Chord ${turn + 2} is next.`;
}
