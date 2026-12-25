// Which chords belong to a key, and the limits on a progression's size.
//
// Kept free of the DOM and of Node, like chordProgressions.mjs, so the checks can run it directly.

import { KEY_ROOTS, transpose } from './chordProgressions.mjs';
import { STANDARD_TUNING_MIDI } from './musicTheory.mjs';

export const MAX_MEASURES = 256;
export const MAX_BEATS = 16;

// The three notes of each triad quality a degree can have, in semitones above its root.
const TRIAD_INTERVALS = { major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8] };

/**
 * The pitch classes of a key: every note of every chord its mode is built from.
 *
 * Taken from the model's own degrees rather than from a scale formula, so the answer agrees with
 * what the generator treats as belonging. The minor mode lists both a minor and a major v, which
 * is how a minor key is actually played, so its raised seventh counts as in the key here too.
 */
export function keyPitchClasses(model, mode, key) {
    const pitchClasses = new Set();
    const keyClass = KEY_ROOTS.indexOf(key);
    for (const degree of Object.values(model.modes[mode]?.degrees ?? {})) {
        for (const interval of TRIAD_INTERVALS[degree.suffix] ?? []) {
            pitchClasses.add((keyClass + degree.semitones + interval) % 12);
        }
    }
    return pitchClasses;
}

/**
 * Whether every note a fingering sounds is in the key. `frets` is [{ string, fret }].
 *
 * By notes rather than by name, so G7 counts as belonging to C major -- every one of its notes is
 * in the key -- where a list of the seven triads would call it foreign. By the fingering played, so
 * a chord can be in the key in one and outside it in another: one B7sus4 leaves out its F#, and one
 * has it. Until 2026-12-24 the library's first fingering answered for them all. Joel's decision, in
 * docs/unstrungApp-code-review-astra63-assessment.md, finding 14.
 */
export function areFretsInKey(frets, keyClasses) {
    return !!frets?.length && frets.every(({ string, fret }) => keyClasses.has((STANDARD_TUNING_MIDI[string] + fret) % 12));
}

/**
 * The chords a key is built from, in scale order, each with its degree: "ii" and Dm.
 *
 * What the editor offers before anything is typed, since these are what most progressions use.
 */
export function degreeChords(model, mode, key) {
    return Object.entries(model.modes[mode]?.degrees ?? {})
        .sort((a, b) => a[1].semitones - b[1].semitones)
        .map(([degree, spec]) => ({ degree, root: transpose(key, spec.semitones), suffix: spec.suffix }));
}
