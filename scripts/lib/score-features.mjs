// Which features of a score unstrung treats differently, and which of them a given score has.
//
// Used two ways. scripts/songs/survey-features.mjs lists them over a folder of real song files, and
// scripts/songs/check-test-songs.mjs makes sure the made-up test songs have every one, so a feature
// met in a real song and added here has to be added to a test song too.
//
// A feature is named for what unstrung does with it, not for every mark Guitar Pro can hold. One
// that no code in src/shared reads does not belong here.
//
// See docs/test-songs.md.

const DURATIONS = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: 'sixteenth', 32: 'thirty-second', 64: 'sixty-fourth' };
const FEELS = { 1: 'triplet sixteenths', 2: 'triplet eighths', 3: 'dotted sixteenths', 4: 'dotted eighths', 5: 'Scottish sixteenths', 6: 'Scottish eighths' };
const HARMONICS = { 1: 'natural', 2: 'artificial', 3: 'pinch', 4: 'tap', 5: 'semi', 6: 'feedback' };
const SLIDES_IN = { 1: 'from below', 2: 'from above' };
const SLIDES_OUT = { 1: 'shift', 2: 'legato', 3: 'out upward', 4: 'out downward', 5: 'pick slide down', 6: 'pick slide up' };
const BRUSHES = { 1: 'brush up', 2: 'brush down', 3: 'arpeggio up', 4: 'arpeggio down' };
const PICKS = { 1: 'pick up', 2: 'pick down' };
const VIBRATOS = { 1: 'slight', 2: 'wide' };
const STANDARD_TUNING = '64,59,55,50,45,40';

const isGuitarOrBass = track => !track.isPercussion &&
    track.playbackInfo.program >= 24 && track.playbackInfo.program <= 39;

const range = (value, steps) => steps.filter(step => value >= step).at(-1);

const named = (prefix, table) => Object.values(table).map(name => `${prefix}: ${name}`);

/** Every feature, each of which has to be in a test song. */
export const FEATURES = [
    'beat text: a section name', 'beat text: a section name off the first beat', 'beat text: on most measures', 'beat text: something else',
    'chord symbol: at beat 1', 'chord symbol: between beats', 'chord symbol: later in the measure', 'chord symbol: over a rest',
    'chord symbol: over one note', 'chord symbol: several in a measure', 'chord symbol: with a bass note, such as D/F#',
    'chord symbol: with a diagram hidden', 'chord symbol: with a diagram shown', 'chord symbol: with no diagram',
    ...named('duration', DURATIONS), 'duration: dotted', 'duration: double-dotted',
    'dynamics: loud', 'dynamics: medium', 'dynamics: soft',
    ...named('feel', FEELS), 'feel: part of the song only', 'grace note', ...named('harmonic', HARMONICS),
    'key: changes', 'key: flats', 'key: minor', 'key: sharps',
    'length: 1 measures or more', 'length: 50 measures or more', 'length: 100 measures or more', 'length: 200 measures or more',
    'measures: a pickup',
    'note: accent', 'note: bend', 'note: fret 12 or higher', 'note: ghost', 'note: hammer-on', 'note: heavy accent', 'note: let ring',
    'note: muted', 'note: open string', 'note: palm mute', 'note: pull-off', 'note: staccato', 'note: tied', 'note: tied across a bar line',
    'repeats: a measure used for two endings', 'repeats: a start', 'repeats: alternate endings', 'repeats: played three times or more',
    'repeats: played twice', 'rest',
    'sections: a letter with no name', 'sections: markers', 'sections: the first is after measure 1', 'sections: two of the same name',
    ...named('slide in', SLIDES_IN), ...named('slide', SLIDES_OUT),
    'song: album', 'song: artist', 'song: instructions', 'song: notices',
    ...named('stroke', BRUSHES), ...named('stroke', PICKS),
    'strum: every string muted', 'strum: skips a string', 'strum: some strings muted', 'strum: the same shape again', 'strum: three strings or more',
    'tempo: changes at a measure', 'tempo: changes within a measure',
    ...['2/4', '3/4', '4/4', '5/4', '6/4', '5/8', '6/8', '7/8', '8/8', '9/8', '12/8'].map(signature => `time signature: ${signature}`),
    'time signature: changes',
    'track: capo', 'track: no notes at all', 'track: starts after measure 1', 'track: two staves',
    'tracks: a bass', 'tracks: another instrument, left out', 'tracks: one left out comes before one listed', 'tracks: one only',
    'tracks: percussion, left out', 'tracks: several guitars or basses',
    'tuning: 4 strings', 'tuning: 6 strings', 'tuning: 7 strings', 'tuning: not standard, 6 strings', 'tuning: not standard, and unnamed',
    ...['2 in the time of 3', '3 in the time of 2', '5 in the time of 4', '6 in the time of 4', '7 in the time of 4', '9 in the time of 8']
        .map(ratio => `tuplet: ${ratio}`),
    ...named('vibrato', VIBRATOS), ...named('vibrato', VIBRATOS).map(name => `${name}, on the beat`),
    'voice: 1', 'voice: 2', 'voice: 3',
    'words: on a guitar track', 'words: one singer', 'words: several singers', 'words: syllables joined by a hyphen'
];
const KNOWN = new Set(FEATURES);

// Time signatures, tuplets and tunings a song may have beyond those listed. A new one is reported
// by survey-features.mjs as not in the test songs, to be added to FEATURES and a song if it matters.
const OPEN_ENDED = /^(time signature: \d|tuplet: |tuning: \d|duration: |voice: )/;

/** The features of one alphaTab Score, as a Set of names. */
export function scoreFeatures(score) {
    const found = new Set();
    const add = (name, condition = true) => {
        if (!condition) return;
        if (!KNOWN.has(name) && !OPEN_ENDED.test(name)) throw new Error(`"${name}" is not in FEATURES.`);
        found.add(name);
    };

    songFeatures(score, add);
    const listed = score.tracks.filter(isGuitarOrBass);
    add('tracks: several guitars or basses', listed.length > 1);
    add('tracks: one only', score.tracks.length === 1);
    add('tracks: a bass', listed.some(track => track.playbackInfo.program >= 32));
    add('tracks: percussion, left out', score.tracks.some(track => track.isPercussion));
    add('tracks: another instrument, left out', score.tracks.some(track => !track.isPercussion && !isGuitarOrBass(track)));
    add('tracks: one left out comes before one listed', score.tracks.findIndex(isGuitarOrBass) > 0);
    const singing = score.tracks.filter(track => trackBeats(track).some(({ beat }) => sings(beat)));
    add('words: one singer', singing.length === 1);
    add('words: several singers', singing.length > 1);
    add('words: on a guitar track', singing.some(isGuitarOrBass));
    add('words: syllables joined by a hyphen', singing.some(track => trackBeats(track)
        .some(({ beat }) => (beat.lyrics ?? []).some(text => text?.trim().endsWith('-')))));

    for (const track of listed) trackFeatures(track, score, add);
    return found;
}

const sings = beat => (beat.lyrics ?? []).some(text => text && text.trim() !== '');

function trackBeats(track) {
    return track.staves.flatMap(staff => staff.bars.flatMap(bar => bar.voices.flatMap(voice =>
        voice.beats.map(beat => ({ staff, bar, voice, beat })))));
}

function songFeatures(score, add) {
    const bars = score.masterBars;
    add(`length: ${range(bars.length, [1, 50, 100, 200])} measures or more`);
    add('song: artist', !!score.artist);
    add('song: album', !!score.album);
    add('song: notices', !!score.notices);
    add('song: instructions', !!score.instructions);

    const signatures = new Set(bars.map(bar => `${bar.timeSignatureNumerator}/${bar.timeSignatureDenominator}`));
    for (const signature of signatures) add(`time signature: ${signature}`);
    add('time signature: changes', signatures.size > 1);
    add('key: changes', new Set(bars.map(bar => `${bar.keySignature} ${bar.keySignatureType}`)).size > 1);
    add('key: minor', bars.some(bar => bar.keySignatureType === 1));
    add('key: sharps', bars.some(bar => bar.keySignature > 0));
    add('key: flats', bars.some(bar => bar.keySignature < 0));

    const tempos = bars.flatMap((bar, index) => bar.tempoAutomations.map(automation => ({ index, automation })));
    add('tempo: changes at a measure', tempos.some(({ index, automation }) => index > 0 && !(automation.ratioPosition > 0)));
    add('tempo: changes within a measure', tempos.some(({ automation }) => automation.ratioPosition > 0));

    for (const bar of bars) if (bar.tripletFeel) add(`feel: ${FEELS[bar.tripletFeel]}`);
    const swung = bars.filter(bar => bar.tripletFeel).length;
    add('feel: part of the song only', swung > 0 && swung < bars.length);

    add('measures: a pickup', bars.some(bar => bar.isAnacrusis));
    add('repeats: a start', bars.some(bar => bar.isRepeatStart));
    add('repeats: played twice', bars.some(bar => bar.repeatCount === 2));
    add('repeats: played three times or more', bars.some(bar => bar.repeatCount > 2));
    add('repeats: alternate endings', bars.some(bar => bar.alternateEndings));
    add('repeats: a measure used for two endings', bars.some(bar => (bar.alternateEndings & (bar.alternateEndings - 1)) !== 0));

    const sections = bars.filter(bar => (bar.section?.text || bar.section?.marker || '').trim());
    add('sections: markers', sections.length > 0);
    add('sections: the first is after measure 1', sections.length > 0 && sections[0].index > 0);
    add('sections: two of the same name', new Set(sections.map(bar => bar.section.text)).size < sections.length);
    add('sections: a letter with no name', sections.some(bar => !bar.section.text && bar.section.marker));
}

const SECTION_WORD = /^\W*(end |start )?(\w+ )?(intro|outro|verse|chorus|bridge|solo|interlude|break|refrain|coda|ending)( [0-9ivx]+)?\W*$/i;

function trackFeatures(track, score, add) {
    const staff = track.staves[0];
    const strings = staff.tuning.length;
    add('track: no notes at all', !trackBeats(track).some(({ beat }) => beat.notes.length > 0));
    add('track: starts after measure 1', staff.bars[0].voices.every(voice => voice.beats.every(beat => beat.notes.length === 0)));
    add('track: capo', staff.capo > 0);
    add('track: two staves', track.staves.length > 1);
    add(`tuning: ${strings} strings`);
    add('tuning: not standard, 6 strings', strings === 6 && staff.tuning.join() !== STANDARD_TUNING);
    add('tuning: not standard, and unnamed', strings === 6 && staff.tuning.join() !== STANDARD_TUNING && !staff.tuningName);

    const texts = trackBeats(track).filter(({ beat }) => beat.text);
    add('beat text: a section name', texts.some(({ beat }) => SECTION_WORD.test(beat.text)));
    add('beat text: a section name off the first beat', texts.some(({ beat }) => SECTION_WORD.test(beat.text) && beat.playbackStart > 0));
    add('beat text: something else', texts.some(({ beat }) => !SECTION_WORD.test(beat.text)));
    add('beat text: on most measures', texts.length > Math.max(3, score.masterBars.length / 8));

    const previous = new Map();
    for (const { bar, voice, beat } of trackBeats(track)) {
        beatFeatures(beat, voice, add);
        chordFeatures(beat, voice, bar, add);
        if (beat.notes.length > 1) {
            const key = beat.notes.map(note => `${note.string}:${note.fret}`).sort().join();
            add('strum: the same shape again', previous.get(voice.index) === key);
            previous.set(voice.index, key);
        }
    }
}

function chordFeatures(beat, voice, bar, add) {
    if (!beat.hasChord || !beat.chord?.name) return;
    add('chord symbol: at beat 1', beat.playbackStart === 0);
    add('chord symbol: later in the measure', beat.playbackStart > 0);
    add('chord symbol: between beats', beat.playbackStart % (3840 / bar.masterBar.timeSignatureDenominator) !== 0);
    add('chord symbol: over a rest', beat.isRest);
    add('chord symbol: over one note', beat.notes.length === 1);
    add('chord symbol: with a bass note, such as D/F#', beat.chord.name.includes('/'));
    const frets = (beat.chord.strings ?? []).filter(fret => fret >= 0).length;
    add('chord symbol: with a diagram shown', beat.chord.showDiagram && frets >= 3);
    add('chord symbol: with a diagram hidden', !beat.chord.showDiagram && frets >= 3);
    add('chord symbol: with no diagram', frets === 0);
    add('chord symbol: several in a measure', voice.beats.filter(other => other.hasChord).length > 1);
}

function beatFeatures(beat, voice, add) {
    if (beat.isRest) { add('rest', !voice.isEmpty); return; }
    if (beat.notes.length === 0) return;
    add(`voice: ${voice.index + 1}`);
    add(`duration: ${DURATIONS[beat.duration] ?? beat.duration}`);
    add('duration: dotted', beat.dots === 1);
    add('duration: double-dotted', beat.dots === 2);
    if (beat.hasTuplet) add(`tuplet: ${beat.tupletNumerator} in the time of ${beat.tupletDenominator}`);
    if (beat.brushType) add(`stroke: ${BRUSHES[beat.brushType]}`);
    if (beat.pickStroke) add(`stroke: ${PICKS[beat.pickStroke]}`);
    add('grace note', beat.graceType > 0);
    if (beat.vibrato) add(`vibrato: ${VIBRATOS[beat.vibrato]}, on the beat`);

    const strings = beat.notes.map(note => note.string).sort((a, b) => a - b);
    const dead = beat.notes.filter(note => note.isDead).length;
    add('strum: three strings or more', beat.notes.length >= 3);
    add('strum: skips a string', strings.at(-1) - strings[0] + 1 > strings.length);
    add('strum: some strings muted', dead > 0 && dead < beat.notes.length);
    add('strum: every string muted', beat.notes.length > 1 && dead === beat.notes.length);
    beat.notes.forEach(note => noteFeatures(note, add));
}

function noteFeatures(note, add) {
    add('note: open string', !note.isDead && note.fret === 0);
    add('note: fret 12 or higher', note.fret >= 12);
    add('note: muted', note.isDead);
    add('note: tied', note.isTieDestination);
    add('note: tied across a bar line', note.isTieDestination && note.tieOrigin && note.tieOrigin.beat.voice.bar !== note.beat.voice.bar);
    add('note: let ring', note.isLetRing);
    add('note: palm mute', note.isPalmMute);
    add('note: ghost', note.isGhost);
    add('note: staccato', note.isStaccato);
    add('note: bend', note.hasBend);
    add('note: accent', note.accentuated === 1);
    add('note: heavy accent', note.accentuated === 2);
    if (note.isHammerPullOrigin && note.hammerPullDestination) {
        add(note.hammerPullDestination.fret < note.fret ? 'note: pull-off' : 'note: hammer-on');
    }
    if (note.harmonicType) add(`harmonic: ${HARMONICS[note.harmonicType]}`);
    if (note.slideInType) add(`slide in: ${SLIDES_IN[note.slideInType]}`);
    if (note.slideOutType) add(`slide: ${SLIDES_OUT[note.slideOutType]}`);
    if (note.vibrato) add(`vibrato: ${VIBRATOS[note.vibrato]}`);
    add(`dynamics: ${note.dynamics <= 2 ? 'soft' : note.dynamics <= 4 ? 'medium' : 'loud'}`, note.dynamics <= 7);
}

/** Every Guitar Pro file under a folder, in a fixed order. */
export function songFilesUnder(fs, path, folder) {
    return fs.readdirSync(folder, { withFileTypes: true, recursive: true })
        .filter(entry => entry.isFile() && /\.(gp|gp3|gp4|gp5|gpx)$/i.test(entry.name))
        .map(entry => path.join(entry.parentPath, entry.name))
        .sort((a, b) => a.localeCompare(b));
}
