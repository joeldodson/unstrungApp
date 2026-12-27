// Checks how hammer-ons, pull-offs, staccato notes and dead notes are played: which recording each asks
// for, and how it is shaped. Rules 8 to 10 in src/shared/audioTrack.mjs, and How the Gretsch sets would
// play in docs/steel-string-guitar.md.
//
// Builds its scores from alphaTex, and reads the Techniques test song. verify-techniques.mjs checks in
// the app that they are scheduled this way.
//
//   node scripts/audio/check-techniques.mjs

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildAudioTrack, resolveRingLengths, ringLengthsInRange } from '../../src/shared/audioTrack.mjs';
import { recordedTechnique, takeOf } from '../../src/shared/recordingChoice.mjs';
import { takesByName } from '../lib/recordings.mjs';
import { readTestSong } from '../lib/test-songs.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);
const { importer: { AlphaTexImporter, ScoreLoader }, Settings } = alphaTab;

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};
const takes = Object.fromEntries(await takesByName());

/** One track from alphaTex, at 60 beats a minute so a quarter note is a second. */
function trackOf(bars, { header = '', ...options } = {}) {
    const importer = new AlphaTexImporter();
    importer.initFromString(`${header}\n\\tempo 60\n${bars.join(' |\n')} |`, new Settings());
    const track = buildAudioTrack(importer.readScore(), 0, options);
    resolveRingLengths(track.notes, track.stops);
    return track;
}
const BASS_TRACK = '\\track "Bass" \\instrument 33 \\tuning G2 D2 A1 E1';
const show = notes => notes.map(n => `${n.recording} level ${n.level?.toFixed(2)} skip ${n.skip ?? 0} fade ${n.fadeIn ?? 0} ring ${n.ringSeconds}`).join('; ');
const near = (value, wanted) => Math.abs(value - wanted) < 1e-6;

console.log('\n=== Hammer-ons and pull-offs ===');
{
    const { notes } = trackOf(['5.3{h}.4 7.3{h}.4 5.3.4 7.3.4']);
    const [picked, hammered, pulled, last] = notes;
    check('a picked note plays the normal recording, whole and at its own level', picked.recording === 'green-gretsch/normal/60/f' &&
        picked.level === 1 && !picked.skip && !picked.fadeIn, show([picked]));
    check('the higher fret it slurs to is a hammer-on', hammered.recording === 'green-gretsch/hammer-on/62/any' && !hammered.skip && hammered.fadeIn > 0, show([hammered]));
    check('the lower fret after it is a pull-off: the normal recording, past its attack and faded in',
        pulled.recording === 'green-gretsch/normal/60/f' && pulled.skip > 0 && pulled.fadeIn > 0 && pulled.level === 1, show([pulled]));
    check('and the next note is picked again', last.recording === 'green-gretsch/normal/62/f' && !last.skip, show([last]));
    const [, same] = trackOf(['5.3{h}.4 5.3.4 r.2']).notes;
    check('a slur to the same fret is played as a pull-off is', same.recording === 'green-gretsch/normal/60/f' &&
        same.skip === pulled.skip && same.fadeIn === pulled.fadeIn && same.level === 1, show([same]));
    check('each ends where the next begins', notes.slice(0, 3).every(n => near(n.ringSeconds, 1)), show(notes));
    const at = dynamic => trackOf([`5.3{h}.4 {dy ${dynamic}} 7.3.4 {dy ${dynamic}} r.2`]).notes[1];
    const [soft, medium, loud] = ['p', 'mf', 'f'].map(at);
    check('the dynamic sets the level, one recording serving all three', soft.recording === loud.recording &&
        soft.level < medium.level && medium.level < loud.level, show([soft, medium, loud]));
}
{
    const { notes } = trackOf(['5.3{h}.4 7.3{h}.4 5.3.4 r.4'], { header: BASS_TRACK });
    check('on the bass both play its normal recordings, past the attack', notes.length === 3 &&
        notes.every(n => n.recording.startsWith('bass/normal/')) && !notes[0].skip && notes[1].skip > 0 && notes[2].skip > 0, show(notes));
}
{
    // Hammered over the bar line into measure 2, which is then played alone and over and over.
    const track = trackOf(['r.2 r.4 5.3{h}.4', '7.3.4 r.4 5.3{h}.4 7.3.4']);
    const notes = ringLengthsInRange(track, { startSeconds: 4, endSeconds: 8 });
    check('a selection that begins on a hammer-on still plays one', recordedTechnique(notes[0].recording) === 'hammer-on', show(notes));
    check('and repeating, the hammer-on at its end rings until the one at its start', near(notes[2].ringLoop, 1) && notes[2].ringFinal === null,
        `${notes[2].ringLoop}, ${notes[2].ringFinal}`);
}

console.log('\n=== Staccato ===');
{
    const { notes } = trackOf(['5.3{st}.2 5.3.2']);
    check('plays the staccato recording, which ends itself', notes[0].recording === 'green-gretsch/staccato/60/any' && notes[0].maxRing === undefined, show(notes));
    const track = trackOf(['5.3{st}.2 5.2.2'], { header: BASS_TRACK });
    const [short] = track.notes;
    check('on the bass, the normal recording ended at half its written length', short.recording.startsWith('bass/normal/') &&
        near(short.maxRing, 1), show([short]));
    const inRange = ringLengthsInRange(track, { startSeconds: 0, endSeconds: 4 })[0];
    check('in a selection too, repeating or not', near(inRange.ringFinal, 1) && near(inRange.ringLoop, 1), `${inRange.ringFinal}, ${inRange.ringLoop}`);
    const both = trackOf(['5.3{h}.2 7.3{st}.2']).notes[1];
    check('a hammer-on marked staccato is a hammer-on, damped at half its length',
        both.recording === 'green-gretsch/hammer-on/62/any' && near(both.maxRing, 1), show([both]));
}

console.log('\n=== Dead notes ===');
{
    const track = trackOf(['(3.6 2.5).4 (x.6 x.5 x.4).4 (x.6 x.5).4 r.4']);
    const heard = track.stops.map(s => `${s.string}:${s.recording}`);
    check('damping a ringing string is heard as the release of the note it stops', track.stops[0].recording === 'green-gretsch/release/43/any' &&
        track.stops[1].recording === 'green-gretsch/release/47/any', heard.join(' '));
    check('and a quiet one as the release at the dead note\'s own fret', track.stops[2].recording === 'green-gretsch/release/50/any' &&
        track.stops.slice(3).map(s => s.midi).join(' ') === '40 45', heard.join(' '));
    check('much more quietly than the notes', track.stops.every(s => s.level < 0.5 && s.fadeIn > 0));
    check('they are not counted among the notes', track.notes.length === 2, String(track.notes.length));
    const inRange = ringLengthsInRange(track, { startSeconds: 0, endSeconds: 4 });
    check('a selection has them with its notes, marked', inRange.length === 7 && inRange.filter(n => n.release).length === 5, String(inRange.length));
    const long = trackOf(['3.6.1', 'r.1', 'x.6.4 r.2 r.4']);
    check('a string struck eight seconds before is quiet by then', long.stops[0].recording === 'green-gretsch/release/40/any', long.stops[0].recording);
    const progression = trackOf(['(3.6 2.5).4 (x.6 x.5).4 r.2'], { releases: false });
    check('asked for without them, as for Chord Recall, dead notes are silent', progression.stops.length === 2 && progression.stops.every(s => !s.recording));
    const bass = trackOf(['3.4.4 x.4.4 r.2'], { header: BASS_TRACK });
    check('and on the bass, which has no releases', bass.stops.length === 1 && !bass.stops[0].recording && near(bass.notes[0].ringSeconds, 1));
}

console.log('\n=== On the steel-string ===');
{
    const track = trackOf(['5.3{h}.4 7.3{h}.4 5.3.4 5.3{st}.4', '3.6.4 x.6.4 r.2'], { guitar: 'steel-string' });
    const [picked, hammered, pulled, staccato, low] = track.notes;
    check('hammer-ons and pull-offs play its normal recordings, past the attack and faded in', !picked.skip &&
        hammered.recording === 'steel-string/normal/string-3/62/f' && pulled.recording === 'steel-string/normal/string-3/60/f' &&
        [hammered, pulled].every(n => n.skip > 0 && n.fadeIn > 0 && near(n.level, picked.level)), show(track.notes));
    check('a staccato note ends at half its length', near(staccato.maxRing, 0.5), show([staccato]));
    check('a muted note stops the string and sounds nothing', near(low.ringSeconds, 1) && track.stops.length === 1 && !track.stops[0].release);
    check('the whole guitar plays at one level, lower than recorded', track.notes.every(n => near(n.level, picked.level)) && picked.level < 1, show(track.notes));
    check('an accent is as much louder as on the Gretsch', near(trackOf(['5.3{ac}.1'], { guitar: 'steel-string' }).notes[0].level / picked.level,
        trackOf(['5.3{ac}.1']).notes[0].level));
}

console.log('\n=== The Techniques test song ===');
{
    const { bytes } = await readTestSong('Techniques.gp');
    const track = buildAudioTrack(ScoreLoader.loadScoreFromBytes(new Uint8Array(bytes), new Settings()), 0);
    const sounds = [...track.notes, ...track.stops.filter(s => s.release)];
    const counts = Object.groupBy(sounds, s => recordedTechnique(s.recording));
    console.log(`  ${Object.entries(counts).map(([name, list]) => `${name} ${list.length}`).join(', ')}, pull-offs ${track.notes.filter(n => n.skip).length}`);
    check('has every technique in it', ['normal', 'hammer-on', 'staccato', 'release'].every(name => counts[name]?.length > 0) && track.notes.some(n => n.skip));
    check('and a recording for every sound', sounds.every(s => takeOf(takes, s) !== undefined));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
