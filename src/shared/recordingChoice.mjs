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
 * them from. Playing asks for one by the name `recordingFor` gives. In between, the name is only
 * compared: nothing takes it apart but `recordedPitches`. So a new instrument or technique is added
 * where the name is made, and loading, keeping and reporting recordings do not change.
 *
 * Until 2026-12-26 pitch and loudness alone chose a recording. See part 2 of docs/steel-string-guitar.md.
 *
 * No file access and no DOM here.
 */

export const GREEN_GRETSCH = 'green-gretsch';
export const BASS = 'bass';

/** The guitar's lowest recorded note, E2. */
const LOWEST_GUITAR_MIDI = 40;

// General MIDI's basses. alphaTab gives a part that names no instrument program 0, a piano.
const FIRST_BASS_PROGRAM = 32, LAST_BASS_PROGRAM = 39, NO_PROGRAM = 0;

/** The name of a recording. `string` is for an instrument recorded string by string. */
export function recordingName({ instrument, technique = 'normal', string = null, midi, velocity }) {
    return [instrument, technique, ...(string === null ? [] : [`string-${string}`]), midi, velocity].join('/');
}

/** The pitches, as MIDI numbers from the lowest, that a list of recording names covers between them. */
export function recordedPitches(names) {
    return [...new Set([...names].map(name => Number(name.split('/').at(-2))))].sort((a, b) => a - b);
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
    return (tuning.length === 4 || tuning.length === 5) && Math.min(...tuning) < LOWEST_GUITAR_MIDI ? 'bass' : 'guitar';
}

/**
 * The name of the recording that plays a note, { midi, velocity } and, from a track or a chord,
 * { string, fret }.
 *
 * `kind` is the kind of track it is in, 'guitar' or 'bass', from `trackKind`. `guitar` is the guitar
 * chosen to play guitar parts; there is only the Gretsch as yet.
 *
 * As yet the pitch alone chooses the instrument, whatever the kind of track: the bass below E2, the
 * guitar from there up. Part 3 of docs/steel-string-guitar.md has the kind choose it instead.
 *
 * A note outside the range recorded is named like any other, and no recording has that name.
 */
export function recordingFor({ midi, velocity }, { kind = 'guitar', guitar = GREEN_GRETSCH } = {}) {
    return recordingName({ instrument: midi < LOWEST_GUITAR_MIDI ? BASS : guitar, midi, velocity });
}
