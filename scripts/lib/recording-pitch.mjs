// How far a recording of one note is out of tune.
//
// Used to measure the WAVs (scripts/audio/measure-tuning.mjs) and to check what ships
// (scripts/progressions/verify-sample-range.mjs), which runs it inside the app's page, so nothing
// here may use Node.
//
// Two ways of reading. The tuner's own detector, detectPitch, reads the whole sound, overtones
// included, which is nearest to what an ear or a tuner hears, and it decides wherever it can. On
// a few of the high notes it cannot: a soft one dies away within half a second, or its
// overtones, which on a real string are not exact multiples of the note, drift against it and pull
// the reading about by up to 15 cents. There the fundamental alone is followed instead, by how its
// phase advances, which stays steady on the same recordings.
//
// The fundamental never decides below middle C. A low string's is weak, and its overtones run
// sharp of it, so it reads up to 8 cents flatter than the detector does.
// See Tuning every recording in docs/steel-string-guitar.md.

import { detectPitch, foldOctave, frequencyToMidi, midiToFrequency } from '../../src/shared/pitchDetection.mjs';

const WINDOW_SECONDS = 0.17;
// A string starts sharp and settles. These windows run from 0.8 to about 1.6 seconds in.
const SETTLED = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4];
const EARLY = [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7];
// Below middle C the detector always decides.
const LOW_BELOW = 60;
// Readings needed, how clear each must be, and how far they may spread.
const ENOUGH = 4;
const CLEAR = 0.95;
const STEADY_CENTS = 3;
// The overtones of a heavy string waver more: two takes of F#2 by more than 4 cents.
const LOW_STEADY_CENTS = 6;
// A fundamental this far below its loudest has faded into the noise.
const FADED = 10 ** (-30 / 20);

const median = values => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = sorted.length >> 1;
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const spread = values => Math.max(...values) - Math.min(...values);
/** The spread of the middle half, which one or two stray readings do not widen. */
const middleSpread = values => {
    const sorted = [...values].sort((a, b) => a - b);
    const cut = Math.floor(sorted.length / 4);
    return spread(sorted.slice(cut, sorted.length - cut));
};

function windowAt(samples, sampleRate, seconds, extra = 0) {
    const from = Math.round(seconds * sampleRate);
    const length = Math.round(WINDOW_SECONDS * sampleRate);
    return from + length + extra <= samples.length ? { from, length } : null;
}

function detected(samples, sampleRate, midi, seconds) {
    const window = windowAt(samples, sampleRate, seconds);
    if (!window) return null;
    const expected = midiToFrequency(midi);
    const reading = detectPitch(samples.subarray(window.from, window.from + window.length), sampleRate,
        { minHz: expected / 2.5, maxHz: expected * 2.5 });
    if (!reading || reading.clarity < CLEAR) return null;
    // The octave above can outlast the note as it dies away.
    return (foldOctave(frequencyToMidi(reading.frequency), midi) - midi) * 100;
}

/**
 * How many octaves above its note a recording sounds: 0 for one mapped to the right note, 1 or -1 for
 * one mapped an octave out, null where nothing could be read. recordingError cannot tell, since it takes
 * a reading an octave out for a string dying away. `struck` reads it as struckError does, for a note too
 * short for more.
 */
export function octavesOff(samples, sampleRate, midi, { struck = false } = {}) {
    const readings = struck ? struckReadings(samples, sampleRate, midi) : [0.2, 0.3, 0.4, 0.5, 0.6].map(seconds => {
        const expected = midiToFrequency(midi);
        const window = windowAt(samples, sampleRate, seconds);
        return window && detectPitch(samples.subarray(window.from, window.from + window.length), sampleRate,
            { minHz: expected / 2.5, maxHz: expected * 2.5 });
    }).filter(reading => reading && reading.clarity >= CLEAR);
    if (readings.length === 0) return null;
    return Math.round((median(readings.map(r => frequencyToMidi(r.frequency))) - midi) / 12);
}

/**
 * The fundamental's error in cents and its level, from how far its phase moves over a few
 * thousandths of a second against a steady tone at the pitch it should have.
 */
export function fundamentalAt(samples, sampleRate, midi, seconds) {
    const hop = Math.round(0.0115 * sampleRate);
    const window = windowAt(samples, sampleRate, seconds, hop);
    if (!window) return null;
    const expected = midiToFrequency(midi);
    const step = (2 * Math.PI * expected) / sampleRate;
    const phaseFrom = start => {
        let re = 0;
        let im = 0;
        for (let i = 0; i < window.length; i++) {
            const v = (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / window.length)) * samples[start + i];
            re += v * Math.cos(step * (start + i));
            im -= v * Math.sin(step * (start + i));
        }
        return { phase: Math.atan2(im, re), level: Math.hypot(re, im) };
    };
    const a = phaseFrom(window.from);
    const b = phaseFrom(window.from + hop);
    let turn = b.phase - a.phase;
    turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
    return { cents: 1200 * Math.log2(1 + (turn * sampleRate) / hop / (2 * Math.PI) / expected), level: a.level };
}

/** What the detector reads over a recording's first fifth of a second, in windows short enough to fit there. */
function struckReadings(samples, sampleRate, midi) {
    const expected = midiToFrequency(midi);
    const length = Math.round(0.12 * sampleRate);
    return [0.04, 0.06, 0.08, 0.1, 0.12].map(seconds => {
        const from = Math.round(seconds * sampleRate);
        return from + length <= samples.length && detectPitch(samples.subarray(from, from + length), sampleRate,
            { minHz: expected / 2.5, maxHz: expected * 2.5 });
    }).filter(reading => reading && reading.clarity >= 0.9);
}

/**
 * How far a note is out as it is struck, in cents, over its first fifth of a second: for a staccato note,
 * which has no more. A string starts sharp, so a note that rings reads up to 9 cents sharper this way than
 * by recordingError. Null where nothing could be read.
 */
export function struckError(samples, sampleRate, midi) {
    const cents = struckReadings(samples, sampleRate, midi)
        .map(reading => (foldOctave(frequencyToMidi(reading.frequency), midi) - midi) * 100);
    return cents.length > 0 ? median(cents) : null;
}

/**
 * How far a recording is from the note it is meant to be: { cents, by }, positive for sharp.
 *
 * `by` is 'detector', or 'fundamental' where the detector had too little to go on. Null where
 * neither holds steady. `samples` is a Float32Array of one channel.
 */
export function recordingError(samples, sampleRate, midi) {
    const read = times => times.map(t => detected(samples, sampleRate, midi, t)).filter(cents => cents !== null);
    const settled = read(SETTLED);
    if (midi < LOW_BELOW) {
        const steady = settled.length >= ENOUGH && middleSpread(settled) <= LOW_STEADY_CENTS;
        return steady ? { cents: median(settled), by: 'detector' } : null;
    }
    // A high note falls by a cent or so as it settles, so reading it early costs little.
    for (const cents of [settled, read(EARLY)]) {
        if (cents.length >= ENOUGH && spread(cents) <= STEADY_CENTS) return { cents: median(cents), by: 'detector' };
    }

    const levels = [SETTLED, EARLY].map(times => times.map(t => fundamentalAt(samples, sampleRate, midi, t)).filter(Boolean));
    const loudest = Math.max(0, ...levels.flat().map(r => r.level));
    for (const list of levels) {
        const cents = list.filter(r => r.level >= loudest * FADED).map(r => r.cents);
        if (cents.length >= ENOUGH && middleSpread(cents) <= STEADY_CENTS) return { cents: median(cents), by: 'fundamental' };
    }
    return null;
}
