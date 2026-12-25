// Checks the small sound calculations no other check reaches: where a recording's attack is and when to
// start it (src/shared/sampleAttack.mjs), the silent file for the media keys (src/shared/silentWav.mjs),
// and where each beat falls in a song of many tempos (src/shared/audioTrack.mjs, segmentAt). Asked for
// in docs/unstrungApp-code-review-astra63.html, 2026-12-24.
//
//   node scripts/audio/check-sound-helpers.mjs

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { attackSeconds, attackAlignedStart } from '../../src/shared/sampleAttack.mjs';
import { silentWav } from '../../src/shared/silentWav.mjs';
import { buildAudioTrack } from '../../src/shared/audioTrack.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};
const near = (a, b) => Math.abs(a - b) < 1e-9;

console.log('\n=== The attack in a recording ===');
for (const rate of [44100, 48000]) {
    const recording = (attackAt, noise = 0) => {
        const samples = new Float32Array(rate);
        samples.fill(noise, 0, attackAt);
        samples[attackAt] = 0.8;
        return samples;
    };
    check(`${rate}: silence has none`, attackSeconds(new Float32Array(rate), rate) === 0);
    check(`${rate}: on the first sample it is 0`, attackSeconds(recording(0), rate) === 0);
    const at = Math.round(rate * 0.022);
    check(`${rate}: after 22 ms of pick noise it is where the note begins`, near(attackSeconds(recording(at, 0.05), rate), at / rate));
}

console.log('\n=== When a recording starts ===');
{
    const early = attackAlignedStart(0.02, 5, 0, 1);
    check('early by its attack', near(early.begin, 4.98) && near(early.offset, 0), JSON.stringify(early));
    const late = attackAlignedStart(0.02, 5, 0, 4.99);
    check('with no time for that, now, and the attack still on the beat',
        near(late.begin, 4.99) && near(late.begin + 0.02 - late.offset, 5), JSON.stringify(late));
    const ringing = attackAlignedStart(0.02, 5, 1.5, 4);
    check('a note already ringing starts on the beat, that far past its attack',
        near(ringing.begin, 5) && near(ringing.offset, 1.52), JSON.stringify(ringing));
}

console.log('\n=== The silent file ===');
{
    const bytes = silentWav();
    const view = new DataView(bytes.buffer);
    const text = (from, length) => String.fromCharCode(...bytes.slice(from, from + length));
    check('is 80,000 bytes of sound after 44 of heading', bytes.length === 80044 && view.getUint32(40, true) === 80000);
    check('is a WAV of that length', text(0, 4) === 'RIFF' && text(8, 4) === 'WAVE' && view.getUint32(4, true) === bytes.length - 8);
    check('is mono, 8-bit, 8,000 samples a second',
        view.getUint16(22, true) === 1 && view.getUint16(34, true) === 8 && view.getUint32(24, true) === 8000);
    check('is silent, which in 8 bits is 128', bytes.slice(44).every(byte => byte === 128));
}

console.log('\n=== Beats in a song that changes tempo at every measure ===');
{
    // Measures of 4/4 and 3/4 in turn, at 60 and 120: 4 seconds, then a second and a half.
    const measures = Array.from({ length: 200 }, (_, i) => (i % 2 === 0
        ? '\\ts (4 4) \\tempo 60 (3.6).4 3.6 3.6 3.6' : '\\ts (3 4) \\tempo 120 (3.6).4 3.6 3.6'));
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(`\\tempo 60\n.\n${measures.join(' |\n')}`, new alphaTab.Settings());
    const track = buildAudioTrack(importer.readScore(), 0);
    const expected = [];
    for (let i = 0; i < 200; i++) {
        const start = Math.floor(i / 2) * 5.5 + (i % 2) * 4;
        for (let beat = 0; beat < (i % 2 === 0 ? 4 : 3); beat++) expected.push(start + beat * (i % 2 === 0 ? 1 : 0.5));
    }
    const same = track.notes.length === expected.length &&
        track.notes.every((note, i) => Math.abs(note.startSeconds - expected[i]) < 1e-6);
    check('each of the 700 notes is where the tempos put it', same,
        `${track.notes.length} notes; ${track.notes.slice(0, 9).map(n => n.startSeconds).join(' ')}`);
    const clicks = track.bars.flatMap(bar => bar.beats);
    check('and so is each click', clicks.length === expected.length && clicks.every((at, i) => Math.abs(at - expected[i]) < 1e-6));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
