/**
 * Which recording plays a note.
 *
 * Each recording has a name, saying everything that sets it apart from the others:
 *
 *   green-gretsch/normal/52/mf          the green Gretsch, picked, E3, medium
 *   bass/normal/28/f                    the bass, picked, low E, loud
 *   steel-string/normal/string-2/64/p   the steel-string, picked, E4 on its second string, soft
 *
 * that is instrument, technique, the string where an instrument is recorded string by string, pitch as a
 * MIDI number, and loudness. The takes of one recording, its round robins, share its name.
 *
 * The build names every recording with `recordingName`, in the map the app and the web version load
 * them from, which lists each one's takes. Playing asks for one by the name `recordingFor` gives, and
 * `takeOf` says which file that is. So a new instrument or technique is added where the name is made, and
 * loading, keeping and reporting recordings do not change.
 *
 * Until 2026-12-26 pitch and loudness alone chose a recording: the bass below E2 and the guitar from
 * there up, whatever the track, so a bass line crossing E2 changed instrument. See parts 2 and 3 of
 * docs/steel-string-guitar.md.
 *
 * No file access and no DOM here.
 */

export const GREEN_GRETSCH = 'green-gretsch';
export const STEEL_STRING = 'steel-string';
export const BASS = 'bass';

/** The guitars there are to choose from, in Settings. The first is played unless another is chosen. */
export const GUITARS = [GREEN_GRETSCH, STEEL_STRING];

// The packs are not recorded equally loud. This is the level an instrument plays at where that is not as
// recorded: the steel-string's medium and loud notes are about 5 dB above the Gretsch's, going by the
// middle of all the recordings over their first quarter of a second. To be set by ear.
const INSTRUMENT_LEVEL = { [STEEL_STRING]: 10 ** (-5 / 20) };

/** The level a recording plays at, from its name, for its instrument to match the others. */
export const recordingLevel = name => INSTRUMENT_LEVEL[name.split('/')[0]] ?? 1;

// The guitar plays down to B1, the lowest string of a seven-string, on notes made from its E2, and the
// bass up to G4, the 24th fret of its highest string, on notes made from its E4.
const LOWEST_GUITAR_MIDI = 35;
const HIGHEST_BASS_MIDI = 67;
/** A guitar's open low string, E2. */
const LOW_E_MIDI = 40;

// General MIDI's basses. alphaTab gives a part that names no instrument program 0, a piano.
const FIRST_BASS_PROGRAM = 32, LAST_BASS_PROGRAM = 39, NO_PROGRAM = 0;

/** The name of a recording. `string` is for an instrument recorded string by string. */
export function recordingName({ instrument, technique = 'normal', string = null, midi, velocity }) {
    return [instrument, technique, ...(string === null ? [] : [`string-${string}`]), midi, velocity].join('/');
}

/** The pitch of the recording a name is for, as a MIDI number. */
export const recordedPitch = name => Number(name.split('/').at(-2));

/** The pitches, as MIDI numbers from the lowest, that a list of recording names covers between them. */
export function recordedPitches(names) {
    return [...new Set([...names].map(recordedPitch))].sort((a, b) => a - b);
}

/**
 * The kind of track an alphaTab track is, 'guitar' or 'bass', once for all its notes.
 *
 * It is what the file says it is. A tablature part that names no instrument, which MusicXML allows, is a
 * bass where it has four or five strings and the lowest is tuned below E2, and otherwise a guitar.
 */
export function trackKind(track) {
    const program = track.playbackInfo?.program ?? NO_PROGRAM;
    if (program >= FIRST_BASS_PROGRAM && program <= LAST_BASS_PROGRAM) return 'bass';
    if (program !== NO_PROGRAM) return 'guitar';
    const tuning = track.staves?.[0]?.tuning ?? [];
    return (tuning.length === 4 || tuning.length === 5) && Math.min(...tuning) < LOW_E_MIDI ? 'bass' : 'guitar';
}

/** Notes played some other way than picked, that a recording can be of. */
export const HAMMER_ON = 'hammer-on';
export const STACCATO = 'staccato';
/** The short sound of a string let go or damped, with no note in it. */
export const RELEASE = 'release';

// The instruments with recordings of those. They are at one loudness, so their names say "any".
const TECHNIQUES = { [GREEN_GRETSCH]: [HAMMER_ON, STACCATO, RELEASE] };
export const ANY_LOUDNESS = 'any';

/** What a recording is of, from its name: 'normal' or one of the techniques. */
export const recordedTechnique = name => name.split('/')[1];

// The steel-string's strings: the pitch of each open, and the range there are recordings of. Each was
// recorded from open to fret 20. What is outside that was made from the recording at the end of it.
export const STEEL_STRINGS = [
    { string: 1, open: 64, from: 62, to: 86 },
    { string: 2, open: 59, from: 57, to: 79 },
    { string: 3, open: 55, from: 53, to: 75 },
    { string: 4, open: 50, from: 48, to: 70 },
    { string: 5, open: 45, from: 43, to: 65 },
    { string: 6, open: 40, from: 35, to: 60 }
];
const LOWEST_STRING_FIRST = [...STEEL_STRINGS].reverse();
const RECORDED_FRETS = 20;
// Fret 7 of string 6 is missing from the pack.
const MISSING = { string: 6, midi: 47 };

/**
 * Which of the steel-string's strings plays a note, by the numbered rule under Choosing the steel-string
 * recording in docs/steel-string-guitar.md. `strings` is how many the track has.
 */
function steelString({ midi, string = null, fret = null, strings = 6 }) {
    const has = s => midi >= s.from && midi <= s.to && !(s.string === MISSING.string && midi === MISSING.midi);
    const recorded = s => has(s) && midi >= s.open && midi <= s.open + RECORDED_FRETS;
    // The first of a list whose open string is nearest a pitch, so the list's order says which wins a tie.
    const nearest = (list, pitch) => list.reduce((best, s) =>
        (best === null || Math.abs(s.open - pitch) < Math.abs(best.open - pitch) ? s : best), null);

    // 5. No string or fret, in a file without tab.
    if (string === null || fret === null) {
        if (midi >= STEEL_STRINGS[0].open) return 1;
        return LOWEST_STRING_FIRST.find(s => midi >= s.open && midi <= s.open + 4)?.string ?? 6;
    }
    // 1. The note's own string, or on a guitar without six the one tuned most like it, a capo included.
    const open = midi - fret;
    const own = strings === 6 ? STEEL_STRINGS[string - 1] : nearest(STEEL_STRINGS, open);
    // 2 and 3. It has the pitch, as recorded, or as its open string lowered.
    if (has(own)) return own.string;
    // 4. Another string has it.
    return (nearest(LOWEST_STRING_FIRST.filter(recorded), open) ??
        nearest(LOWEST_STRING_FIRST.filter(has), open) ?? own).string;
}

/**
 * The name of the recording that plays a note, { midi, velocity, technique } and, from a track or a
 * chord, { string, fret, strings }, `strings` being how many the track has, six if not given.
 *
 * `technique` is how the note is played, if not picked. An instrument with no recording of it plays the
 * normal one, and `recordedTechnique` tells which it was.
 *
 * `kind` is the kind of track it is in, 'guitar' or 'bass', from `trackKind`. `guitar` is the guitar
 * chosen to play guitar parts, one of GUITARS. Only the steel-string is recorded string by string, so
 * only its choice looks at `string` and `fret`.
 *
 * The kind of track chooses the instrument, for all its notes. Only a note past the end of what its own
 * instrument plays goes to the other: below B1 on a guitar, above G4 on a bass.
 *
 * A note outside the range recorded is named like any other, and no recording has that name.
 */
export function recordingFor(note, { kind = 'guitar', guitar = GREEN_GRETSCH } = {}) {
    const { midi, velocity, technique } = note;
    const onBass = kind === 'bass' ? midi <= HIGHEST_BASS_MIDI : midi < LOWEST_GUITAR_MIDI;
    const instrument = onBass ? BASS : guitar;
    return TECHNIQUES[instrument]?.includes(technique)
        ? recordingName({ instrument, technique, midi, velocity: ANY_LOUDNESS })
        : recordingName({ instrument, string: instrument === STEEL_STRING ? steelString(note) : null, midi, velocity });
}

/**
 * Puts `take` on each note, counting from 0 how many times its recording has been asked for before, so a
 * repeated note steps through the takes there are, as a player never plays it quite the same way twice.
 *
 * `notes` are in the order they sound. Counted once for a whole track, so a passage sounds the same
 * each time it is played.
 */
export function assignTakes(notes) {
    const counts = new Map();
    for (const note of notes) {
        note.take = counts.get(note.recording) ?? 0;
        counts.set(note.recording, note.take + 1);
    }
    return notes;
}

/**
 * The file that plays a note, { recording, take }, from the takes listed for every recording, by name,
 * or undefined where there is no such recording. A pack's order can use a file more than once.
 */
export function takeOf(recordings, { recording, take = 0 }) {
    const takes = recordings[recording];
    return takes?.[take % takes.length];
}
