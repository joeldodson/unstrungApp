// The made-up songs unstrung's checks use in place of real ones, written as alphaTex.
//
// Everything here was written for this repository, under its licence. None of it is taken from a
// published song or altered from one: a feature found in a real song file is written again from
// nothing, never copied and changed. docs/test-songs.md has the rule and the reason.
//
//   node scripts/build-test-songs.mjs            writes the files beside this one
//   node scripts/songs/check-test-songs.mjs      checks what unstrung says about them
//
// Each song is { file, about, alsoAs, head, song, tracks }. `alsoAs` lists the older formats it is
// written in too. `head` is alphaTex for the whole song, and `song` what extractScoreMetadata
// should say of it. Each track is { name, setup, measures }, with `reads` for what is said of the
// track, and each measure is alphaTex, or { tex, ... } with what should be said of it: `beats`,
// `section`, `repeat`, `chords`, `voices`, `lyrics`. What is left out is not checked.
//
// In alphaTex a note is fret.string, string 1 the highest, and .4 a quarter note. Marks in braces
// before the length belong to the note, and after it to the beat.

const STEEL_GUITAR = '\\instrument 25';
const CLEAN_GUITAR = '\\instrument 27';
const BASS = '\\instrument 33 \\tuning (G2 D2 A1 E1)';
const REST = 'r.1';

const repeat = (count, make) => Array.from({ length: count }, (_, i) => make(i));

// Open chords as frets from string 1, and each one's strings from the lowest, for picking.
const SHAPES = {
    C: [0, 1, 0, 2, 3, null], G: [3, 0, 0, 0, 2, 3], D: [2, 3, 2, 0, null, null], F: [1, 1, 2, 3, null, null],
    Am: [0, 1, 2, 2, 0, null], Em: [0, 0, 0, 2, 2, 0], Dm: [1, 3, 2, 0, null, null], E7: [0, 0, 1, 0, 2, 0],
    A: [0, 2, 2, 2, 0, null], 'C/G': [0, 1, 0, 2, 3, 3]
};
const noteOn = (shape, string) => `${SHAPES[shape][string - 1]}.${string}`;
const strum = (shape, from = 1, to = 6) => `(${SHAPES[shape]
    .map((fret, i) => (fret === null || i + 1 < from || i + 1 > to ? null : `${fret}.${i + 1}`))
    .filter(Boolean).join(' ')})`;
const lowest = shape => SHAPES[shape].findLastIndex(fret => fret !== null) + 1;

/** A bass note and a pattern of the upper strings, in eighths. */
const picked = (shape, strings = [3, 2, 1, 2, 3, 2, 1]) =>
    `${[lowest(shape), ...strings].map(string => noteOn(shape, string)).join('.8 ')}.8`;

/** A chord strummed quarter, two eighths, quarter, two eighths, the chord's name on the first. */
const strummed = (shape, printed = '') => {
    const beat = strum(shape);
    return `${beat}.4${printed ? `{ch "${printed}"}` : ''} ${beat}.8 ${beat}.8 ${beat}.4 ${beat}.8 ${beat}.8`;
};

// --- Long Song -----------------------------------------------------------------------------------
// The one the app-driving scripts open by default. Its facts are in LONG_SONG, for them to check.

export const LONG_SONG = {
    file: 'Long Song.gp',
    measures: 104,
    lead: 'Acoustic Lead',
    capo: 'Acoustic Capo V',
    // Written over the lead's notes, the file marking no sections, as some real files do.
    sections: [
        { measure: 1, heading: 'Intro' },
        { measure: 11, heading: 'End Intro during beat 3' },
        { measure: 93, heading: 'Outro' }
    ],
    // The capo part rests through measure 1.
    capoStarts: 2,
    // The last chord printed before the Outro, which prints none until the last measure.
    capoChords: ['C', 'G', 'Am', 'F', 'Dm', 'E7']
};

const LONG_CHORDS = ['C', 'C', 'G', 'G', 'Am', 'Am', 'F', 'F', 'C', 'Dm', 'F', 'E7'];
const longChord = measure => LONG_CHORDS[(measure - 2 + LONG_CHORDS.length) % LONG_CHORDS.length];

const longLead = repeat(LONG_SONG.measures, i => {
    const measure = i + 1;
    const marks = [
        measure === 13 ? '\\ro' : '', measure === 28 ? '\\ae (1) \\rc 2' : '', measure === 29 ? '\\ae (2)' : '',
        measure === 45 ? '\\ro' : '', measure === 60 ? '\\rc 3' : '', '\\tf triplet8th'
    ].join(' ');
    if (measure === 1) return { tex: `${marks} 0.3.4{txt "Intro"} 2.3.4 0.2.4 1.2.4`, section: 'Intro' };
    if (measure === 2) {
        return {
            tex: `${marks} ${strum('C/G')}.4 (0.3 2.4).8 1.2.8 (0.3 0.4).8 0.1.8 1.2.4`,
            beats: ['quarter note, C/G, strings 1 through 6', 'eighth note, string 3, open; string 4, fret 2',
                'eighth note, string 2, fret 1', 'eighth note, string 3, open; string 4, open',
                'eighth note, string 1, open', 'quarter note, string 2, fret 1']
        };
    }
    if (measure === 11) return { tex: `${marks} 1.2.4 0.2.4 2.3.8 0.3.8{txt "End Intro"} 2.4.4`, section: 'End Intro during beat 3' };
    if (measure === 93) return { tex: `${marks} 3.5.4{txt "Outro"} 0.4.4 2.4.4 0.3.4`, section: 'Outro' };
    if (measure === LONG_SONG.measures) return { tex: `${marks} ${strum('C')}.1` };
    const chord = longChord(measure);
    return { tex: `${marks} ${measure % 4 === 3 ? `${noteOn(chord, lowest(chord))}.4 ${strum(chord, 1, 3)}.4 ${noteOn(chord, 2)}.4 ${strum(chord, 1, 3)}.4` : picked(chord)}` };
});

const longCapo = repeat(LONG_SONG.measures, i => {
    const measure = i + 1;
    if (measure === 1) return { tex: REST, chords: null };
    if (measure === LONG_SONG.measures) return { tex: `${strum('C')}.1{ch "C"}`, chords: 'chord C' };
    const chord = longChord(measure);
    const outro = measure >= 93;
    // Printed only where it changes, and not at all in the Outro.
    const printed = !outro && (measure === 2 || longChord(measure - 1) !== chord);
    return {
        tex: strummed(chord, printed ? chord : ''),
        // A chord stops at a section, so measure 11 prints nothing it could continue.
        chords: outro ? null : printed ? `chord ${chord}` : `continues ${chord}`
    };
});

const longSong = {
    file: LONG_SONG.file,
    about: 'More than a hundred swung measures, sections written as text, repeats and a part that comes in late.',
    head: '\\title "Long Song" \\artist "unstrung test songs" \\album "Test Songs" \\tempo 96',
    song: { title: 'Long Song', artist: 'unstrung test songs', album: 'Test Songs', tempo: 96, tempoVaries: false,
        feel: 'triplet eighths (swung)', barCount: 104, timeSignature: '4/4', keySignature: 'C', otherTrackCount: 1 },
    tracks: [
        { name: LONG_SONG.lead, setup: STEEL_GUITAR, measures: longLead,
            reads: { capo: null, instrument: 'Acoustic Guitar (steel)' } },
        { name: LONG_SONG.capo, setup: `${STEEL_GUITAR} \\capo 5`, measures: longCapo, reads: { capo: 5 } },
        { name: 'Flute', setup: '\\instrument 73', leftOut: true,
            measures: repeat(LONG_SONG.measures, i => (i < 12 ? REST : 'e5.2 c5.2')) }
    ]
};

// --- Very Long Song ------------------------------------------------------------------------------

const VERY_LONG = ['Em', 'G', 'D', 'A', 'Em', 'C', 'G', 'D'];
const veryLongSong = {
    file: 'Very Long Song.gp',
    about: 'Two hundred and forty measures with a section every sixteen, for anything that slows down with length.',
    head: '\\title "Very Long Song" \\tempo 132',
    song: { barCount: 240, tempo: 132 },
    tracks: [{
        name: 'Guitar', setup: CLEAN_GUITAR, measures: repeat(240, i => ({
            tex: `${i % 16 === 0 ? `\\section "Part ${i / 16 + 1}"` : ''} ${i % 2 ? picked(VERY_LONG[i % 8]) : strummed(VERY_LONG[i % 8])}`,
            section: i % 16 === 0 ? `Part ${i / 16 + 1}` : null
        }))
    }]
};

// --- Band Song -----------------------------------------------------------------------------------

const BAND = ['Em', 'C', 'G', 'D'];
const bandSection = { 3: '"Verse"', 19: '"Chorus"', 27: '"Verse"', 43: '"B" ""' };
const WORDS = ['pa-', 'per', 'boats', 'go'];
const bandSong = {
    file: 'Band Song.gp',
    about: 'Drums, piano and two singers ahead of three guitars and a bass, with words and marked sections.',
    head: '\\title "Band Song" \\artist "unstrung test songs" \\tempo 120',
    song: { otherTrackCount: 4, barCount: 56, tempoVaries: true, keySignature: 'G' },
    tracks: [
        { name: 'Drums', setup: '\\instrument percussion \\articulation defaults', leftOut: true, measures: repeat(56, i => ({
            tex: [i === 0 ? '\\ks g' : '', bandSection[i + 1] ? `\\section ${bandSection[i + 1].includes('""') ? '("B" "")' : bandSection[i + 1]}` : '',
                i === 53 ? '\\tempo 104' : '', i === 54 ? '\\tempo 88' : '',
                '("Kick (hit)" "Hi-Hat (closed)").4 ("Snare (hit)" "Hi-Hat (closed)").4 "Kick (hit)".4 "Snare (hit)".4'].join(' ')
        })) },
        { name: 'Piano', setup: '\\instrument 0', leftOut: true, measures: repeat(56, () => '(c4 e4 g4).2 (b3 d4 g4).2') },
        { name: 'Ada | Lead Vocals', setup: '\\instrument 52', leftOut: true,
            measures: repeat(56, i => (i >= 2 && i < 18 ? WORDS.map((word, n) => `${n % 2 ? 'b4' : 'g4'}.4{lyrics "${word}"}`).join(' ') : REST)) },
        { name: 'Ada | Backing Vocals', setup: '\\instrument 52', leftOut: true,
            measures: repeat(56, i => (i === 4 ? 'd5.2{lyrics "ooh"} b4.2{lyrics "ooh"}' : REST)) },
        { name: 'Rhythm Guitar', setup: CLEAN_GUITAR, measures: repeat(56, i => {
            const chord = BAND[i % 4];
            const measure = i + 1;
            const expected = {
                1: { section: null, lyrics: [] },
                3: { section: 'Verse', lyrics: ['Words, Lead Vocals: paper boats go'] },
                5: { lyrics: ['Words, Lead Vocals: paper boats go', 'Words, Backing Vocals: ooh ooh'] },
                19: { section: 'Chorus', lyrics: [] }, 27: { section: 'Verse' }, 43: { section: 'B' }
            }[measure] ?? {};
            return { tex: `${strum(chord)}.4 (x.1 x.2 x.3).8 ${strum(chord, 1, 4)}.8 ${strum(chord)}.4 (x.1 x.2 x.3).4`, ...expected };
        }) },
        { name: 'Lead Guitar', setup: '\\instrument 29', reads: { instrument: 'Overdriven Guitar' },
            measures: repeat(56, i => (i < 18 ? REST : i % 2 ? '12.2.8 15.2.8 14.3.4 12.3.2' : '15.1.4 12.1.4 15.2.2')) },
        { name: 'Low Guitar', setup: '\\instrument 30 \\tuning (E4 B3 G3 D3 A2 E2 B1)', measures: repeat(56, i => (i === 0
            ? { tex: '0.7.4 3.7.4 (2.5 2.6 0.7).2', beats: ['quarter note, string 7, open', 'quarter note, string 7, fret 3',
                'half note, string 5, fret 2; string 6, fret 2; string 7, open'] }
            : '0.7.2 3.7.2')) },
        { name: 'Bass', setup: BASS, reads: { instrument: 'Electric Bass (finger)' }, measures: repeat(56, i => (i === 1
            ? { tex: '3.3.4 3.3.4 0.4.4 3.4.4', beats: ['quarter note, string 3, fret 3', 'quarter note, string 3, fret 3',
                'quarter note, string 4, open', 'quarter note, string 4, fret 3'] }
            : '0.4.4 0.4.8 0.4.8 2.3.4 0.3.4')) }
    ]
};

// --- Techniques ----------------------------------------------------------------------------------

const q = 'quarter note, string';
const techniques = {
    file: 'Techniques.gp',
    about: 'A measure for each way of playing a note that unstrung names.',
    head: '\\title "Techniques" \\tempo 80',
    song: { barCount: 18 },
    tracks: [{
        name: 'Guitar', setup: STEEL_GUITAR, measures: [
            { tex: '0.1.4 3.2.4 12.3.4 15.6.4', beats: [`${q} 1, open`, `${q} 2, fret 3`, `${q} 3, fret 12`, `${q} 6, fret 15`] },
            { tex: '5.3{h}.4 7.3.4 7.3{h}.4 5.3.4', beats: [`${q} 3, fret 5, hammer-on`, `${q} 3, fret 7`, `${q} 3, fret 7, pull-off`, `${q} 3, fret 5`] },
            { tex: '5.3{sl}.4 7.3.4 7.3{ss}.4 5.3.4', beats: [`${q} 3, fret 5, legato slide`, `${q} 3, fret 7`, `${q} 3, fret 7, shift slide`, `${q} 3, fret 5`] },
            { tex: '5.3{sib}.4 5.3{sia}.4 5.3{sou}.4 5.3{sod}.4', beats: [`${q} 3, fret 5, slide in from below`, `${q} 3, fret 5, slide in from above`,
                `${q} 3, fret 5, slide out upward`, `${q} 3, fret 5, slide out downward`] },
            { tex: '12.6{psd}.4 r.4 12.6{psu}.4 r.4', beats: [`${q} 6, fret 12, pick slide down`, 'quarter note, rest', `${q} 6, fret 12, pick slide up`, 'quarter note, rest'] },
            { tex: '7.3{b (0 4)}.4 7.3{v}.4 7.3{vw}.4 7.3.4', beats: [`${q} 3, fret 7, bend`, `${q} 3, fret 7, slight vibrato`, `${q} 3, fret 7, wide vibrato`, `${q} 3, fret 7`] },
            { tex: '7.3.2{v} 7.3.2{vw}', beats: ['half note, string 3, fret 7, slight vibrato', 'half note, string 3, fret 7, wide vibrato'] },
            { tex: '5.4{g}.4 5.4{pm}.4 5.4{st}.4 x.5.4', beats: [`${q} 4, fret 5, ghost note`, `${q} 4, fret 5, palm mute`, `${q} 4, fret 5, staccato`, `${q} 5, muted (X)`] },
            { tex: '12.1{nh}.4 5.2{ah 12}.4 5.3{ph 12}.4 5.4{th 12}.4', beats: [`${q} 1, fret 12, natural harmonic`, `${q} 2, fret 5, artificial harmonic`,
                `${q} 3, fret 5, pinch harmonic`, `${q} 4, fret 5, tap harmonic`] },
            { tex: '5.3{sh 12}.2 5.3{fh 12}.2', beats: ['half note, string 3, fret 5, semi harmonic', 'half note, string 3, fret 5, feedback harmonic'] },
            // An accent is played louder, and not said.
            { tex: '5.3{ac}.4 5.3{hac}.4 5.3.4 5.3.4', beats: repeat(4, () => `${q} 3, fret 5`) },
            { tex: '3.2.2 -.2.2', beats: ['half note, string 2, fret 3', 'half note, string 2, fret 3, tied'] },
            { tex: '-.2.1', beats: ['whole note, string 2, fret 3, tied'] },
            { tex: '3.5.4 2.4{lr}.4 0.3{lr}.4 1.2{lr}.4', beats: [`${q} 5, fret 3`, `${q} 4, fret 2, let ring begins`, `${q} 3, open`, `${q} 2, fret 1`] },
            { tex: '0.1{lr}.4 3.5.4 1.2{lr}.4 3.5.4', beats: [`${q} 1, open, let ring ends`, `${q} 5, fret 3`, `${q} 2, fret 1, let ring`, `${q} 5, fret 3`] },
            { tex: '5.3{h pm}.4 7.3{pm}.4 7.3{st v}.2', beats: [`${q} 3, fret 5, hammer-on, palm mute`, `${q} 3, fret 7, palm mute`, 'half note, string 3, fret 7, staccato, slight vibrato'] },
            // Dynamics change the recording played, and are not said.
            { tex: '5.3.4{dy pp} 5.3.4{dy mf} 5.3.4{dy f} 5.3.4{dy fff}', beats: repeat(4, () => `${q} 3, fret 5`) },
            // A grace note is an ornament ahead of the next beat, and is read as a beat of its own.
            { tex: '5.3{h}.8{gr} 7.3.2 5.3.2' }
        ]
    }]
};

// --- Strums and Strokes --------------------------------------------------------------------------

const G = strum('G');
const strumsAndStrokes = {
    file: 'Strums and Strokes.gp',
    about: 'Strums with and without a stated stroke, muted strings, part-chords and chords with two names.',
    head: '\\title "Strums and Strokes" \\tempo 80',
    song: { barCount: 8 },
    tracks: [{
        name: 'Guitar', setup: STEEL_GUITAR, measures: [
            { tex: `${G}.4{bd 60} ${G}.4{bu 60} ${G}.4{ad 240} ${G}.4{au 240}`, beats: ['quarter note, G, strings 6 through 1, down stroke',
                'quarter note, G, strings 1 through 6, up stroke', 'quarter note, G, strings 6 through 1, arpeggiated down stroke',
                'quarter note, G, strings 1 through 6, arpeggiated up stroke'] },
            { tex: `${G}.4{sd} ${G}.4{su} ${G}.4 ${G}.4`, beats: ['quarter note, G, strings 6 through 1, down stroke',
                'quarter note, G, strings 1 through 6, up stroke', 'quarter note, G, strings 1 through 6', 'quarter note, G, strings 1 through 6'] },
            { tex: '3.6.4{sd} 0.4.4{su} 0.3.4{sd} 0.2.4{su}', beats: [`${q} 6, fret 3, down stroke`, `${q} 4, open, up stroke`, `${q} 3, open, down stroke`, `${q} 2, open, up stroke`] },
            // Muted inside the run, at the end of it, and all through it.
            { tex: '(0.1 1.2 x.3 2.4 0.5).2 (0.1 1.2 2.3 2.4 0.5 x.6).2', beats: ['half note, Am, strings 1 through 5, string 3 muted', 'half note, Am, strings 1 through 5'] },
            // Notes that name no chord are read in the order the file lists them.
            { tex: '(x.1 x.2 x.3).2 (3.5 5.4).2', beats: ['half note, string 1, muted (X); string 2, muted (X); string 3, muted (X)',
                'half note, string 5, fret 3; string 4, fret 5'] },
            // Strings 2 and 5 of a C are left out, so it is plucked, and listed string by string.
            { tex: '(0.1 0.3 3.5).2 (3.1 0.2 0.3).2', beats: ['half note, string 1, open; string 3, open; string 5, fret 3', 'half note, string 1, fret 3; string 2, open; string 3, open'] },
            { tex: '(0.1 3.2 0.3 2.4 2.5 0.6).2 (2.1 3.2 2.3 0.4 0.5 2.6).2', beats: ['half note, Em7 (G6/E), strings 1 through 6', 'half note, D/F#, strings 1 through 6'] },
            { tex: '(1.1 1.2 2.3 3.4 3.5 1.6).2 (2.1 3.2 4.3 4.4 2.5).2', beats: ['half note, F, strings 1 through 6', 'half note, Bm, strings 1 through 5'] }
        ]
    }]
};

// --- Rhythm --------------------------------------------------------------------------------------

const same = (count, text) => repeat(count, () => text);
const rhythm = {
    file: 'Rhythm.gp',
    about: 'Every length of note, with dots and tuplets.',
    head: '\\title "Rhythm" \\tempo 60',
    song: { barCount: 10, tempo: 60 },
    tracks: [{
        name: 'Guitar', setup: STEEL_GUITAR, measures: [
            { tex: '0.1.1', beats: ['whole note, string 1, open'] },
            { tex: '0.1.2 0.1.4 0.1.8 0.1.16 0.1.32 0.1.64 0.1.64', beats: ['half', 'quarter', 'eighth', 'sixteenth', 'thirty-second', 'sixty-fourth', 'sixty-fourth']
                .map(length => `${length} note, string 1, open`) },
            { tex: '0.1.2{d} 0.1.8{d} 0.1.16', beats: ['dotted half', 'dotted eighth', 'sixteenth'].map(length => `${length} note, string 1, open`) },
            { tex: '0.1.2{dd} 0.1.8', beats: ['double-dotted half note, string 1, open', 'eighth note, string 1, open'] },
            { tex: `${same(3, '0.1.8{tu 3}').join(' ')} ${same(3, '0.1.8{tu 3}').join(' ')} r.2`, beats: [...same(6, 'eighth note triplet, string 1, open'), 'half note, rest'] },
            { tex: `${same(5, '0.1.16{tu 5}').join(' ')} ${same(6, '0.1.16{tu 6}').join(' ')} r.2`,
                beats: [...same(5, 'sixteenth note quintuplet, string 1, open'), ...same(6, 'sixteenth note sextuplet, string 1, open'), 'half note, rest'] },
            { tex: `${same(7, '0.1.16{tu 7}').join(' ')} r.4 ${same(9, '0.1.16{tu 9}').join(' ')}`,
                beats: [...same(7, 'sixteenth note septuplet, string 1, open'), 'quarter note, rest', ...same(9, 'sixteenth note nonuplet, string 1, open')] },
            // A ratio with no everyday name is spelled out.
            { tex: `${same(7, '0.1.8{tu 7 6}').join(' ')} r.4`, beats: [...same(7, 'eighth note, 7 in the time of 6, string 1, open'), 'quarter note, rest'] },
            { tex: '\\ts 6 8 0.1.8{tu 2 3} 0.1.8{tu 2 3} r.4{d}', beats: ['eighth note duplet, string 1, open', 'eighth note duplet, string 1, open', 'dotted quarter note, rest'] },
            { tex: '\\ts 4 4 r.4 0.1.8 r.8 r.2', beats: ['quarter note, rest', 'eighth note, string 1, open', 'eighth note, rest', 'half note, rest'] }
        ]
    }]
};

// --- Swing Feels ---------------------------------------------------------------------------------

const eighths = '0.6.8 2.5.8 2.4.8 0.3.8 0.2.8 0.3.8 2.4.8 2.5.8';
const sixteenths = '0.6.16 2.5.16 2.4.16 0.3.16 0.2.16 0.3.16 2.4.16 2.5.16 0.6.2';
const swingFeels = {
    file: 'Swing Feels.gp',
    about: 'Two measures of each triplet feel, then two played straight.',
    head: '\\title "Swing Feels" \\tempo 90',
    song: { barCount: 14, feel: 'triplet eighths (swung), triplet sixteenths (swung), dotted eighths, dotted sixteenths, ' +
        'Scottish eighths (snapped), Scottish sixteenths (snapped) (in part of the song)' },
    tracks: [{
        name: 'Guitar', setup: STEEL_GUITAR,
        measures: ['triplet8th', 'triplet16th', 'dotted8th', 'dotted16th', 'scottish8th', 'scottish16th', 'none']
            .flatMap(feel => same(2, `\\tf ${feel} ${feel.includes('16') ? sixteenths : eighths}`))
    }]
};

// --- Time and Tempo ------------------------------------------------------------------------------

const timeAndTempo = {
    file: 'Time and Tempo.gp',
    about: 'A pickup, then changes of time signature, key and tempo, one of them partway through a measure.',
    head: '\\title "Time and Tempo" \\tempo 100',
    song: { barCount: 15, tempo: 100, tempoVaries: true, timeSignature: '4/4', timeSignatureVaries: true, keySignature: 'D', keySignatureVaries: true },
    tracks: [{
        name: 'Guitar', setup: STEEL_GUITAR, measures: [
            { tex: '\\ac \\ks d 0.4.4 2.3.4', beats: [`${q} 4, open`, `${q} 3, fret 2`] },
            '3.2.4 2.3.4 0.4.4 2.3.4',
            '\\ts 3 4 0.4.4 2.3.4 3.2.4',
            '\\ts 2 4 2.1.4 3.2.4',
            '\\ts 6 8 0.4.8 2.3.8 3.2.8 2.1.8 3.2.8 2.3.8',
            '\\ts 5 4 0.4.4 2.3.4 3.2.4 2.1.4 3.2.4',
            '\\ts 6 4 0.4.4 2.3.4 3.2.4 2.1.4 3.2.4 2.3.4',
            '\\ts 5 8 0.4.8 2.3.8 3.2.8 2.1.8 3.2.8',
            '\\ts 7 8 0.4.8 2.3.8 3.2.8 2.1.8 3.2.8 2.3.8 0.4.8',
            '\\ts 8 8 0.4.8 2.3.8 3.2.8 2.1.8 3.2.8 2.3.8 0.4.8 2.3.8',
            '\\ts 9 8 0.4.8 2.3.8 3.2.8 2.1.8 3.2.8 2.3.8 0.4.8 2.3.8 3.2.8',
            '\\ts 12 8 0.4.8 2.3.8 3.2.8 2.1.8 3.2.8 2.3.8 0.4.8 2.3.8 3.2.8 2.1.8 3.2.8 2.3.8',
            '\\ts 4 4 \\ks f \\tempo 80 3.4.4 2.3.4 1.2.4 1.1.4',
            '\\ks dminor 0.4.4 2.3.4 3.2.4{tempo 60} 1.1.4',
            '0.4.1'
        ]
    }]
};

// --- Repeats -------------------------------------------------------------------------------------

const repeats = {
    file: 'Repeats.gp',
    about: 'Repeats played twice and four times, with an ending shared by two of the times through.',
    head: '\\title "Repeats" \\tempo 110',
    song: { barCount: 10 },
    tracks: [{
        name: 'Guitar', setup: STEEL_GUITAR, measures: [
            { tex: picked('Am'), repeat: null },
            { tex: `\\ro ${picked('C')}`, repeat: 'repeat starts here' },
            { tex: `\\rc 2 ${picked('G')}`, repeat: 'repeat ends here, played 2 times' },
            { tex: `\\ro ${picked('F')}`, repeat: 'repeat starts here' },
            { tex: picked('C'), repeat: null },
            { tex: `\\ae (1 2) \\rc 4 ${picked('G')}`, repeat: '1st and 2nd ending, repeat ends here, played 4 times' },
            { tex: `\\ae (3) \\rc 4 ${picked('E7')}`, repeat: '3rd ending, repeat ends here, played 4 times' },
            { tex: `\\ae (4) ${picked('Am')}`, repeat: '4th ending' },
            // One measure that is a whole repeat.
            { tex: `\\ro \\rc 3 ${picked('F')}`, repeat: 'repeat starts here, repeat ends here, played 3 times' },
            { tex: `${strum('Am')}.1`, repeat: null }
        ]
    }]
};

// --- Chord Symbols -------------------------------------------------------------------------------

const chordSymbols = {
    file: 'Chord Symbols.gp',
    about: 'Printed chords on and off the beat, over rests and single notes, with diagrams shown, hidden and missing.',
    head: '\\title "Chord Symbols" \\tempo 90',
    song: { barCount: 10 },
    tracks: [{
        name: 'Guitar',
        setup: `${STEEL_GUITAR} \\chord ("G" 3 0 0 0 2 3) \\chord ("D/F#" 2 3 2 0 0 2) \\chord ("Am" 0 1 2 2 0 x) {showdiagram false}`,
        reads: { chords: [
            { name: 'G', printed: 2, fingerings: [[[6, 3], [5, 2], [4, 0], [3, 0], [2, 0], [1, 3]]] },
            { name: 'D/F#', printed: 1, fingerings: [[[6, 2], [5, 0], [4, 0], [3, 2], [2, 3], [1, 2]]] },
            { name: 'Am', printed: 1, fingerings: [] },
            { name: 'C', printed: 3, fingerings: [] },
            { name: 'Em', printed: 1, fingerings: [] },
            { name: 'F', printed: 1, fingerings: [] }
        ] },
        measures: [
            { tex: '3.6.4 0.4.4 0.3.4 0.2.4', chords: null },
            { tex: '3.6.4{ch "G"} 0.4.4 0.3.4 0.2.4', chords: 'chord G', beats: [`${q} 6, fret 3`, `${q} 4, open`, `${q} 3, open`, `${q} 2, open`] },
            { tex: '3.6.4 0.4.4 0.3.4 0.2.4', chords: 'continues G' },
            { tex: '3.6.4 0.4.4 2.6.4{ch "D/F#"} 0.4.4', chords: 'continues G, chord D/F# at beat 3' },
            { tex: 'r.4{ch "Am"} 2.4.4 2.3.8 1.2.8{ch "C"} 0.1.4', chords: 'chord Am, chord C during beat 3' },
            { tex: '3.5.4{ch "C"} 2.4.4{ch "Em"} 0.3.4{ch "F"} 1.2.4{ch "C"}', chords: 'chord C, chord Em at beat 2, chord F at beat 3, chord C at beat 4' },
            // A chord does not carry on into a new section.
            { tex: '\\section "Verse" 3.5.4 2.4.4 0.3.4 1.2.4', section: 'Verse', chords: null },
            { tex: '\\ts 6 8 3.6.8 0.4.8 0.3.8 0.2.8{ch "G"} 0.3.8 0.4.8', chords: 'chord G at beat 4' },
            { tex: '3.6.8 0.4.8 0.3.8 0.2.8 0.3.8 0.4.8', chords: 'continues G' },
            { tex: 'r.2{d}', chords: 'continues G' }
        ]
    }]
};

// --- Fingerstyle ---------------------------------------------------------------------------------

const fingerstyle = {
    file: 'Fingerstyle.gp',
    about: 'Second and third voices, altered tunings with and without a name, and a track of two staves.',
    head: '\\title "Fingerstyle" \\tempo 72 \\instructions "Let the bass notes ring." \\notices "Written for unstrung."',
    song: { barCount: 4, instructions: 'Let the bass notes ring.', notices: 'Written for unstrung.' },
    tracks: [
        { name: 'Two Voices', setup: STEEL_GUITAR, measures: [
            { tex: '0.1.4 1.2.4 0.2.4 1.2.4', voices: ['Voice 2: half note, string 5, fret 3, at beat 1; half note, string 6, fret 3, at beat 3'] },
            { tex: '3.1.4 0.1.4 3.2.4 1.2.4', voices: ['Voice 2: whole note, string 5, fret 3, at beat 1', 'Voice 3: eighth note, string 3, open, during beat 2'] },
            { tex: '0.1.1', voices: [] },
            { tex: '0.1.2 1.2.2', voices: ['Voice 2: half note, string 5, open, at beat 3'] }
        ], voices: [['3.5.2 3.6.2', '3.5.1', REST, 'r.2 0.5.2'], [REST, 'r.4 r.8 0.3.8 r.2', REST, REST]] },
        { name: 'Named Tuning', setup: `${STEEL_GUITAR} \\tuning (D4 A3 G3 D3 A2 D2) {label "DADGAD"}`,
            reads: { tuningName: 'DADGAD', tuning: 'D A D G A D, non-standard: string 6 is D2, 2 semitones below standard; ' +
                'string 2 is A3, 2 semitones below standard; string 1 is D4, 2 semitones below standard' },
            measures: ['0.6.4 0.4.4 2.3.4 0.2.4', '0.6.4 0.4.4 0.3.4 0.1.4', '0.5.4 0.4.4 2.3.4 0.2.4', '(0.1 0.2 2.3 0.4 0.5 0.6).1'] },
        { name: 'Unnamed Tuning', setup: `${STEEL_GUITAR} \\tuning (D4 B3 G3 D3 A2 C2)`,
            reads: { tuning: 'C A D G B D, non-standard: string 6 is C2, 4 semitones below standard; string 1 is D4, 2 semitones below standard' },
            measures: ['0.5.4 0.4.4 0.3.4 0.2.4', '5.5.4 5.4.4 5.3.4 5.2.4', '7.5.4 7.4.4 7.3.4 7.2.4',
                { tex: '(0.1 0.2 0.3 0.4).1', beats: ['whole note, G/D, strings 1 through 4'] }] },
        { name: 'Two Staves', setup: STEEL_GUITAR, measures: ['0.1.1', '1.1.1', '3.1.1', '0.1.1'],
            secondStaff: ['3.5.1', '3.4.1', '3.6.1', '3.5.1'] }
    ]
};

// --- Words and Text ------------------------------------------------------------------------------

const wordsAndText = {
    file: 'Words and Text.gp',
    about: 'Words under a guitar part, text that names a section, and text that does not.',
    head: '\\title "Words and Text" \\tempo 84',
    song: { barCount: 8 },
    tracks: [
        { name: 'Song Guitar', setup: STEEL_GUITAR, measures: [
            { tex: '3.5.4{txt "Use a thumb pick"} 2.4.4 0.3.4 1.2.4', section: null, beats: [`${q} 5, fret 3, text "Use a thumb pick"`, `${q} 4, fret 2`, `${q} 3, open`, `${q} 2, fret 1`] },
            { tex: '0.2.4{txt "Verse 1" lyrics "win-"} 1.2.4{lyrics "ter"} 3.2.4{lyrics "is"} 1.2.4{lyrics "near"}', section: 'Verse 1', lyrics: ['Words: winter is near'],
                beats: [`${q} 2, open, "win-"`, `${q} 2, fret 1, "ter"`, `${q} 2, fret 3, "is"`, `${q} 2, fret 1, "near"`] },
            // The word runs on over the bar line.
            { tex: '0.2.2{lyrics "o-"} 1.2.2', section: null, lyrics: ['Words: o-'] },
            { tex: '0.2.1{lyrics "ver"}', lyrics: ['Words: ver'] },
            { tex: '\\section "Chorus" 0.1.4{txt "[Chorus]"} 1.1.4 3.1.4 1.1.4', section: 'Chorus', beats: [`${q} 1, open`, `${q} 1, fret 1`, `${q} 1, fret 3`, `${q} 1, fret 1`] },
            '0.1.1', '0.1.1', '0.1.1'
        ] },
        // Text on nearly every measure is words or a commentary, and none of it names a section.
        { name: 'Wordy Guitar', setup: STEEL_GUITAR, measures: ['steady', 'Verse', 'louder', 'softer', 'hold', 'Bridge', 'slower', 'end'].map((text, i) => ({
            tex: `3.5.1{txt "${text}"}`, beats: [`whole note, string 5, fret 3, text "${text}"`], ...(i === 5 ? { section: null } : {})
        })) }
    ]
};

// --- Empty Track ---------------------------------------------------------------------------------

const emptyTrack = {
    file: 'Empty Track.gp',
    about: 'A guitar track with nothing in it beside one that plays.',
    head: '\\title "Empty Track" \\tempo 100',
    song: { barCount: 4 },
    tracks: [
        { name: 'Guitar', setup: STEEL_GUITAR, measures: repeat(4, i => picked(BAND[i])) },
        { name: 'Unused Guitar', setup: STEEL_GUITAR, measures: repeat(4, () => ({ tex: REST, beats: ['whole note, rest'] })) }
    ]
};

// --- Three Formats -------------------------------------------------------------------------------

const threeFormats = {
    file: 'Three Formats.gp',
    alsoAs: ['gpx', 'gp5'],
    about: 'One song in the three Guitar Pro formats, which unstrung should read the same way.',
    head: '\\title "Three Formats" \\artist "unstrung test songs" \\album "Test Songs" \\tempo 88',
    song: { title: 'Three Formats', artist: 'unstrung test songs', album: 'Test Songs', tempo: 88, tempoVaries: false, barCount: 12,
        feel: 'triplet eighths (swung)', keySignature: 'G', timeSignatureVaries: true },
    tracks: [
        { name: 'Guitar', setup: `${STEEL_GUITAR} \\chord ("G" 3 0 0 0 2 3) \\chord ("C" 0 1 0 2 3 x)`, reads: { chords: [
            { name: 'G', printed: 2, fingerings: [[[6, 3], [5, 2], [4, 0], [3, 0], [2, 0], [1, 3]]] },
            { name: 'C', printed: 1, fingerings: [[[5, 3], [4, 2], [3, 0], [2, 1], [1, 0]]] }
        ] }, measures: [
            { tex: `\\ks g \\tf triplet8th \\section "Intro" ${G}.4{ch "G"} ${G}.8 ${G}.8 3.6.4 0.4.4`, section: 'Intro', chords: 'chord G',
                beats: ['quarter note, G, strings 1 through 6', 'eighth note, G, strings 1 through 6', 'eighth note, G, strings 1 through 6', `${q} 6, fret 3`, `${q} 4, open`] },
            { tex: `\\tf triplet8th ${strum('C')}.4{ch "C"} 3.5.8 2.4.8 0.3.8 1.2.8 0.1.4`, chords: 'chord C' },
            { tex: '\\tf triplet8th \\ro 5.3{h}.4 7.3.4 7.3{h}.4 5.3.4', repeat: 'repeat starts here', beats: [`${q} 3, fret 5, hammer-on`, `${q} 3, fret 7`, `${q} 3, fret 7, pull-off`, `${q} 3, fret 5`] },
            { tex: '\\tf triplet8th \\ae (1) \\rc 2 5.3{sl}.4 7.3{b (0 4)}.4 7.3{v}.4 x.3.4', repeat: '1st ending, repeat ends here, played 2 times',
                beats: [`${q} 3, fret 5, legato slide`, `${q} 3, fret 7, bend`, `${q} 3, fret 7, slight vibrato`, `${q} 3, muted (X)`] },
            { tex: '\\tf triplet8th \\ae (2) 5.4{g}.4 5.4{pm}.4 5.4{st}.4 12.1{nh}.4', repeat: '2nd ending', beats: [`${q} 4, fret 5, ghost note`, `${q} 4, fret 5, palm mute`, `${q} 4, fret 5, staccato`, `${q} 1, fret 12, natural harmonic`] },
            { tex: `\\tf triplet8th \\section "Verse" ${G}.4{bd 60} ${G}.4{bu 60} (x.1 x.2 x.3).4 (0.1 1.2 x.3 2.4 0.5).4`, section: 'Verse', chords: null,
                beats: ['quarter note, G, strings 6 through 1, down stroke', 'quarter note, G, strings 1 through 6, up stroke',
                    'quarter note, string 1, muted (X); string 2, muted (X); string 3, muted (X)', 'quarter note, Am, strings 1 through 5, string 3 muted'] },
            { tex: '\\tf triplet8th 0.1.8{tu 3} 1.1.8{tu 3} 3.1.8{tu 3} 0.1.4{d} 3.2.8 r.4', beats: ['eighth note triplet, string 1, open', 'eighth note triplet, string 1, fret 1',
                'eighth note triplet, string 1, fret 3', 'dotted quarter note, string 1, open', 'eighth note, string 2, fret 3', 'quarter note, rest'] },
            { tex: '\\tf triplet8th 3.2.2 -.2.2', beats: ['half note, string 2, fret 3', 'half note, string 2, fret 3, tied'] },
            { tex: '\\tf triplet8th 0.1.4 1.2.4 0.2.4 1.2.4', voices: ['Voice 2: half note, string 5, fret 3, at beat 1; half note, string 6, fret 3, at beat 3'] },
            { tex: '\\tf triplet8th \\ts 3 4 5.3{ac}.4{txt "gently"} 5.3{lr}.4 5.3{lr}.4', beats: [`${q} 3, fret 5, text "gently"`, `${q} 3, fret 5, let ring begins`, `${q} 3, fret 5, let ring ends`] },
            { tex: '\\tf triplet8th 5.3{sib}.4 5.3{sod}.4 5.3{ss}.4', beats: [`${q} 3, fret 5, slide in from below`, `${q} 3, fret 5, slide out downward`, `${q} 3, fret 5, shift slide`] },
            { tex: `\\tf triplet8th ${G}.2{d ch "G"}`, chords: 'chord G' }
        ], voices: [[...repeat(8, () => ''), '3.5.2 3.6.2', '', '', '']] },
        { name: 'Capo Guitar', setup: `${STEEL_GUITAR} \\capo 2`, reads: { capo: 2 }, measures: [REST, ...repeat(8, i => strummed(BAND[i % 4])),
            ...repeat(3, () => `${strum('Em')}.2{d}`)] },
        { name: 'Bass', setup: BASS, measures: [...repeat(9, () => '3.4.4 3.4.4 0.2.4 0.2.4'), ...repeat(3, () => '3.4.2{d}')] }
    ]
};

export const TEST_SONGS = [
    longSong, veryLongSong, bandSong, techniques, strumsAndStrokes, rhythm, swingFeels, timeAndTempo, repeats,
    chordSymbols, fingerstyle, wordsAndText, emptyTrack, threeFormats
];

/** A measure's alphaTex, whether or not it says what should be read. */
export const measureTex = measure => (typeof measure === 'string' ? measure : measure.tex);

/** A whole song as alphaTex. */
export function songToTex(song) {
    const bars = measures => measures.map(measureTex).join(' |\n');
    // An extra voice has a line for each measure, '' where it is silent.
    const voices = track => (track.voices ?? []).map(voice => `\\voice\n${voice.map(bar => bar || 'r').join(' |\n')}`);
    const tracks = song.tracks.map(track => [
        `\\track "${track.name}"`, `\\staff {score tabs} ${track.setup}`,
        ...(track.voices ? ['\\voice'] : []), bars(track.measures), ...voices(track),
        ...(track.secondStaff ? [`\\staff {score tabs} ${track.setup}`, bars(track.secondStaff)] : [])
    ].join('\n'));
    return `${song.head}\n${tracks.join('\n')}\n`;
}
