/**
 * Which recording plays a note.
 *
 * Each recording has a name, saying everything that sets it apart from the others:
 *
 *   green-gretsch/normal/52/mf          the green Gretsch, picked, E3, medium
 *   bass/normal/28/f                    the bass, picked, low E, loud
 *
 * that is instrument, technique, pitch as a MIDI number, and loudness. An instrument recorded string by
 * string has the string before the pitch, as in steel-string/normal/string-2/64/p. The takes of one
 * recording, its round robins, share its name.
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
export const BASS = 'bass';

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

/**
 * The name of the recording that plays a note, { midi, velocity, technique } and, from a track or a
 * chord, { string, fret }.
 *
 * `technique` is how the note is played, if not picked. An instrument with no recording of it plays the
 * normal one, and `recordedTechnique` tells which it was.
 *
 * `kind` is the kind of track it is in, 'guitar' or 'bass', from `trackKind`. `guitar` is the guitar
 * chosen to play guitar parts; there is only the Gretsch as yet.
 *
 * The kind of track chooses the instrument, for all its notes. Only a note past the end of what its own
 * instrument plays goes to the other: below B1 on a guitar, above G4 on a bass.
 *
 * A note outside the range recorded is named like any other, and no recording has that name.
 */
export function recordingFor({ midi, velocity, technique }, { kind = 'guitar', guitar = GREEN_GRETSCH } = {}) {
    const onBass = kind === 'bass' ? midi <= HIGHEST_BASS_MIDI : midi < LOWEST_GUITAR_MIDI;
    const instrument = onBass ? BASS : guitar;
    return TECHNIQUES[instrument]?.includes(technique)
        ? recordingName({ instrument, technique, midi, velocity: ANY_LOUDNESS })
        : recordingName({ instrument, midi, velocity });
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
