// Writes an alphaTab Score as a Guitar Pro 6 (.gpx) or Guitar Pro 5 (.gp5) file, for the made-up
// test songs. alphaTab writes only the Guitar Pro 7 and 8 format, .gp.
//
// Both follow what alphaTab reads, which is what unstrung opens files with. They have not been
// opened in Guitar Pro itself. The .gp5 writer covers what the test songs use and throws on what
// it does not, rather than leaving something out of the file without saying so.
//
// See docs/test-songs.md.

import { inflateRawSync } from 'node:zlib';

const SECTOR = 4096;

/**
 * A .gpx from the bytes of the same score as a .gp. Both hold the score as one XML document,
 * score.gpif: a .gp in a zip file, a .gpx in Guitar Pro 6's own container of 4096-byte sectors.
 * It is written uncompressed (BCFS), one of the two forms alphaTab reads.
 */
export function gpxFromGp(gpBytes) {
    const xml = zipEntry(Buffer.from(gpBytes), 'Content/score.gpif');
    const count = Math.ceil(xml.length / SECTOR);
    // Sector 0 is empty, sector 1 the file's entry, and its contents follow.
    if (count > (SECTOR - 148) / 4 - 1) throw new Error('The score is too long for one .gpx file entry.');
    const container = Buffer.alloc((2 + count) * SECTOR);
    const entry = SECTOR;
    container.writeInt32LE(2, entry); // a file, as opposed to a folder
    container.write('score.gpif', entry + 4, 'latin1');
    container.writeInt32LE(xml.length, entry + 140);
    for (let i = 0; i < count; i++) container.writeInt32LE(2 + i, entry + 148 + 4 * i);
    xml.copy(container, 2 * SECTOR);
    return new Uint8Array(Buffer.concat([Buffer.from('BCFS', 'latin1'), container]));
}

/** One file out of a zip, found through the zip's central directory. */
function zipEntry(zip, name) {
    const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
    let at = zip.readUInt32LE(end + 16);
    for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
        const nameLength = zip.readUInt16LE(at + 28);
        if (zip.toString('utf8', at + 46, at + 46 + nameLength) === name) {
            const local = zip.readUInt32LE(at + 42);
            const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
            const data = zip.subarray(start, start + zip.readUInt32LE(at + 20));
            return zip.readUInt16LE(at + 10) === 0 ? data : inflateRawSync(data);
        }
        at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    }
    throw new Error(`The zip has no ${name}.`);
}

// --- Guitar Pro 5 --------------------------------------------------------------------------------

class Writer {
    parts = [];
    byte(...values) { this.parts.push(Buffer.from(values.map(value => value & 255))); }
    zeros(count) { this.parts.push(Buffer.alloc(count)); }
    short(value) { const b = Buffer.alloc(2); b.writeInt16LE(value); this.parts.push(b); }
    int(value) { const b = Buffer.alloc(4); b.writeInt32LE(value); this.parts.push(b); }
    /** The length plus one as an integer, the length as a byte, then the text. */
    text(value) {
        const bytes = Buffer.from(value ?? '', 'latin1');
        if (bytes.length > 255) throw new Error(`Too long for a .gp5 text: ${value}`);
        this.int(bytes.length + 1);
        this.byte(bytes.length);
        this.parts.push(bytes);
    }
    /** The length as a byte, then the text in a field of a fixed size. */
    field(value, size) {
        const bytes = Buffer.from(value, 'latin1');
        if (bytes.length > size) throw new Error(`Longer than ${size} characters: ${value}`);
        this.byte(bytes.length);
        this.parts.push(bytes, Buffer.alloc(size - bytes.length));
    }
    done() { return new Uint8Array(Buffer.concat(this.parts)); }
}

const DURATION = { 1: -2, 2: -1, 4: 0, 8: 1, 16: 2, 32: 3, 64: 4 };
const TUPLET_OVER = { 3: 2, 5: 4, 6: 4, 7: 4, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8 };
const FEEL = { 0: 0, 1: 2, 2: 1 };
const SLIDE_OUT = { 0: 0, 1: 1, 2: 2, 3: 8, 4: 4 };
const SLIDE_IN = { 0: 0, 1: 16, 2: 32 };

const lookup = (table, value, what) => {
    if (!(value in table)) throw new Error(`The .gp5 writer has no ${what} ${value}.`);
    return table[value];
};
const refuse = (condition, what) => { if (condition) throw new Error(`The .gp5 writer does not write ${what}.`); };

/** A score as a Guitar Pro 5.00 file. */
export function scoreToGp5(score) {
    const out = new Writer();
    out.field('FICHIER GUITAR PRO v5.00', 30);
    for (const value of [score.title, score.subTitle, score.artist, score.album, score.words, score.music,
        score.copyright, score.tab, score.instructions]) out.text(value);
    const notices = score.notices ? score.notices.split(/\r?\n/) : [];
    out.int(notices.length);
    notices.forEach(line => out.text(line));

    // Lyrics: no track, then five empty lines.
    out.int(0);
    for (let i = 0; i < 5; i++) { out.int(1); out.int(0); }
    // Page setup: sizes, which headers are shown, and their ten templates.
    out.zeros(28);
    out.short(0);
    for (let i = 0; i < 10; i++) out.text('');

    out.text('');
    out.int(score.tempo);
    out.int(0);
    out.byte(0);

    // 64 channels, two to a track.
    for (let channel = 0; channel < 64; channel++) {
        out.int(score.tracks[channel]?.playbackInfo.program ?? 0);
        out.byte(13, 8);
        out.zeros(6);
    }
    for (let i = 0; i < 19; i++) out.short(-1); // codas, segnos and jumps
    out.zeros(4);

    out.int(score.masterBars.length);
    out.int(score.tracks.length);
    score.masterBars.forEach(masterBar => writeMasterBar(out, masterBar));
    score.tracks.forEach((track, index) => writeTrack(out, track, index));
    for (const masterBar of score.masterBars) {
        for (const track of score.tracks) writeBar(out, track.staves[0].bars[masterBar.index]);
    }
    return out.done();
}

function writeMasterBar(out, bar) {
    refuse(bar.isAnacrusis, 'a pickup');
    refuse(bar.index > 0 && bar.tempoAutomations.length > 0, 'tempo changes');
    const previous = bar.previousMasterBar;
    const newTime = !previous || previous.timeSignatureNumerator !== bar.timeSignatureNumerator ||
        previous.timeSignatureDenominator !== bar.timeSignatureDenominator;
    const newKey = !previous || previous.keySignature !== bar.keySignature || previous.keySignatureType !== bar.keySignatureType;
    const ends = bar.repeatCount > 0;
    out.byte((newTime ? 3 : 0) | (bar.isRepeatStart ? 4 : 0) | (ends ? 8 : 0) | (bar.section ? 32 : 0) | (newKey ? 64 : 0));
    if (newTime) out.byte(bar.timeSignatureNumerator, bar.timeSignatureDenominator);
    if (ends) out.byte(bar.repeatCount);
    if (bar.section) { out.text(bar.section.text || bar.section.marker); out.zeros(4); }
    if (newKey) out.byte(bar.keySignature, bar.keySignatureType);
    if (newTime) out.zeros(4);
    out.byte(bar.alternateEndings, lookup(FEEL, bar.tripletFeel, 'triplet feel'), 0);
}

function writeTrack(out, track, index) {
    refuse(track.isPercussion || track.staves.length !== 1, 'percussion or a second staff');
    const staff = track.staves[0];
    refuse(staff.tuning.length > 7, 'more than 7 strings');
    out.byte(8);
    out.field(track.name, 40);
    out.int(staff.tuning.length);
    for (let i = 0; i < 7; i++) out.int(staff.tuning[i] ?? 0);
    out.int(1);
    out.int(index + 1);
    out.int(index + 2);
    out.int(24);
    out.int(staff.capo);
    out.zeros(4);
    out.byte(3, 0, 0, 0, 0); // tablature and notation shown
    out.zeros(12 + 10 + 2 + 16);
}

function writeBar(out, bar) {
    refuse(bar.voices.slice(2).some(voice => !voice.isEmpty), 'more than two voices');
    out.byte(0);
    for (let i = 0; i < 2; i++) {
        const beats = bar.voices[i] && (i === 0 || !bar.voices[i].isEmpty) ? bar.voices[i].beats : [];
        out.int(beats.length);
        for (const beat of beats) writeBeat(out, beat, bar.staff.tuning.length);
    }
}

function writeBeat(out, beat, stringCount) {
    refuse(beat.dots > 1, 'double dots');
    refuse(beat.graceType > 0, 'grace notes');
    refuse(beat.hasTuplet && TUPLET_OVER[beat.tupletNumerator] !== beat.tupletDenominator, 'that tuplet');
    refuse(beat.brushType > 2, 'arpeggios');
    const chord = beat.hasChord ? beat.chord : null;
    const effects = beat.brushType > 0 || beat.pickStroke > 0 || beat.vibrato > 0;
    out.byte((beat.dots ? 1 : 0) | (chord ? 2 : 0) | (beat.text ? 4 : 0) | (effects ? 8 : 0) |
        (beat.hasTuplet ? 32 : 0) | (beat.isRest ? 64 : 0));
    if (beat.isRest) out.byte(2);
    out.byte(lookup(DURATION, beat.duration, 'duration'));
    if (beat.hasTuplet) out.int(beat.tupletNumerator);
    if (chord) writeChord(out, chord, stringCount);
    if (beat.text) out.text(beat.text);
    if (effects) {
        out.byte((beat.vibrato ? 2 : 0) | (beat.brushType ? 64 : 0), beat.pickStroke ? 2 : 0);
        // 60 ticks across the strings, up then down.
        if (beat.brushType) out.byte(beat.brushType === 1 ? 3 : 0, beat.brushType === 2 ? 3 : 0);
        if (beat.pickStroke) out.byte(beat.pickStroke);
    }
    // One bit for each string, the highest first; the notes follow in the same order.
    const tabString = note => stringCount - note.string + 1;
    const notes = [...beat.notes].sort((a, b) => tabString(a) - tabString(b));
    out.byte(notes.reduce((bits, note) => bits | 1 << (7 - tabString(note)), 0));
    notes.forEach(note => writeNote(out, note));
    out.short(0);
}

function writeChord(out, chord, stringCount) {
    out.zeros(17);
    out.field(chord.name, 21);
    out.zeros(4);
    out.int(chord.firstFret);
    for (let i = 0; i < 7; i++) out.int(i < stringCount ? chord.strings[i] ?? -1 : -1);
    out.zeros(6 + 26);
}

function writeNote(out, note) {
    refuse(note.harmonicType > 1, 'harmonics other than natural ones');
    refuse(note.vibrato > 1, 'wide vibrato');
    refuse(note.dynamics > 7, 'that dynamic');
    const slide = lookup(SLIDE_OUT, note.slideOutType, 'slide') | lookup(SLIDE_IN, note.slideInType, 'slide in');
    const first = (note.hasBend ? 1 : 0) | (note.isHammerPullOrigin ? 2 : 0) | (note.isLetRing ? 8 : 0);
    const second = (note.isStaccato ? 1 : 0) | (note.isPalmMute ? 2 : 0) | (slide ? 8 : 0) |
        (note.harmonicType ? 16 : 0) | (note.vibrato ? 64 : 0);
    const effects = first !== 0 || second !== 0;
    out.byte(32 | 16 | (effects ? 8 : 0) | (note.isGhost ? 4 : 0) |
        (note.accentuated === 2 ? 2 : 0) | (note.accentuated === 1 ? 64 : 0));
    out.byte(note.isDead ? 3 : note.isTieDestination ? 2 : 1);
    out.byte(note.dynamics + 1);
    out.byte(note.isDead ? 0 : note.fret);
    out.byte(0);
    if (!effects) return;
    out.byte(first, second);
    if (note.hasBend) {
        out.byte(1);
        out.int(100);
        out.int(note.bendPoints.length);
        // A quarter tone is 1 in alphaTab and 25 in the file.
        for (const point of note.bendPoints) { out.int(point.offset); out.int(point.value * 25); out.byte(0); }
    }
    if (slide) out.byte(slide);
    if (note.harmonicType) out.byte(1);
}
