// Checks Chord Recall's logic (src/shared/chordRecall.mjs), without the app: which chords it deals
// from, that they are shuffled as agreed, how long the exercise is, what each measure plays, what is
// said when, and that Where Am I never gives an answer away. docs/exercises-and-chord-recall.md.
//
//   node scripts/exercises/check-chord-recall.mjs

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chordDisplayName, generateProgression, makeRandom, usableKeys } from '../../src/shared/chordProgressions.mjs';
import {
    RECALL_DEFAULTS, RECALL_GAP_BEATS, RECALL_LIMITS, RECALL_TIME_SIGNATURES, SPOKEN_NEXT_CHORD, dealRecallChords, makeRecallExercise,
    outsidePerRound, readRecallSettings, recallChordCount, recallLengthText, recallPlace, recallPool, recallProgression,
    recallSeconds, recallSpeech, recallTurnStart, recallWhere, setRecallGaps
} from '../../src/shared/chordRecall.mjs';
import { songFromProgression, songToAlphaTex, progressionQuarterTempo } from '../../src/shared/songScore.mjs';
import { buildAudioTrack } from '../../src/shared/audioTrack.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const readJson = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const model = await readJson('src/assets/progressions/progression-model.json');
const library = await readJson('src/assets/chords/chord-library.json');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};
const names = chords => chords.map(chordDisplayName).sort().join(' ');
const withSettings = changes => ({ ...RECALL_DEFAULTS, ...changes });
const poolFor = changes => recallPool(model, library, withSettings(changes));

/** Every key usable at every level, in both modes. */
const everyKey = ['beginner', 'intermediate', 'advanced'].flatMap(levelId => ['major', 'minor'].flatMap(mode =>
    usableKeys(model, mode, levelId, library).filter(k => k.usable).map(({ key }) => ({ levelId, mode, key }))));

console.log('=== Which chords ===');
check('G major, Beginner', names(poolFor({}).inKey) === 'Am C D Em G' && poolFor({}).outside.length === 0);
check('G major, Beginner, Occasional adds seven from outside',
    names(poolFor({ borrowingId: 'occasional' }).outside) === 'A7 B7 Cm Dm E7 F G7', names(poolFor({ borrowingId: 'occasional' }).outside));
{
    // Everything the generator gives in a key can come up in the exercise, and nothing else.
    const wrong = [];
    for (const [key, mode, levelId, borrowingId] of [
        ['G', 'major', 'beginner', 'frequent'], ['A', 'minor', 'beginner', 'frequent'],
        ['C', 'major', 'intermediate', 'occasional'], ['D', 'major', 'intermediate', 'none']
    ]) {
        const generated = new Set();
        for (let seed = 0; seed < 3000; seed++) {
            const { chords } = generateProgression(model, { key, mode, levelId, borrowingId, chordCount: 12, seed, library });
            for (const chord of chords) generated.add(chordDisplayName(chord));
        }
        const pool = poolFor({ key, mode, levelId, borrowingId });
        const ours = names([...pool.inKey, ...pool.outside]);
        const theirs = [...generated].sort().join(' ');
        if (ours !== theirs) wrong.push(`${key} ${mode} ${levelId}: ${ours} / ${theirs}`);
    }
    check('the same chords as Generate Practice Progression can choose', wrong.length === 0, wrong.join('; '));
}
{
    const written = chord => [6, 5, 4, 3, 2, 1].map(s => chord.frets?.find(f => f.string === s)?.fret ?? 'x').join(' ');
    const beginner = poolFor({ key: 'C' }).inKey.find(c => chordDisplayName(c) === 'F');
    const intermediate = poolFor({ key: 'C', levelId: 'intermediate' }).inKey.find(c => chordDisplayName(c) === 'F');
    check('Beginner plays F on four strings', written(beginner) === 'x x 3 2 1 1', written(beginner));
    check('Intermediate plays the full F', !intermediate.frets);
}

console.log('=== The deck ===');
{
    let rounds = 0;
    let sameRoot = 0;
    let outsideWrong = 0;
    const uneven = new Set();
    for (const { levelId, mode, key } of everyKey) {
        for (const borrowingId of ['none', 'occasional', 'frequent']) {
            const pool = poolFor({ levelId, mode, key, borrowingId });
            const per = outsidePerRound(model, borrowingId, pool);
            const size = pool.inKey.length + per;
            const turns = dealRecallChords(pool, per, size * 12, makeRandom(size * 7 + rounds));
            for (let i = 1; i < turns.length; i++) if (turns[i].root === turns[i - 1].root) sameRoot++;
            for (let r = 0; r < 12; r++) {
                rounds++;
                const round = turns.slice(r * size, (r + 1) * size);
                if (new Set(round.map(chordDisplayName)).size !== size) uneven.add(`${key} ${mode} ${levelId}`);
                if (round.filter(c => c.borrowed).length !== per) outsideWrong++;
            }
        }
    }
    check(`every chord once in each time through the deck, ${rounds} times through`, uneven.size === 0, [...uneven].join(', '));
    check('never the same root twice running, reshuffles included', sameRoot === 0, `${sameRoot} times`);
    check('as many outside chords in each time through as in any other', outsideWrong === 0, `${outsideWrong}`);
}
check('five chords in the key: none, 1 or 3 from outside each time, for the three choices',
    ['none', 'occasional', 'frequent'].map(id => outsidePerRound(model, id, poolFor({ borrowingId: id }))).join() === '0,1,3');
{
    const pool = poolFor({ borrowingId: 'occasional' });
    const guests = dealRecallChords(pool, 1, 6 * 7, makeRandom(3)).filter(c => c.borrowed).map(chordDisplayName);
    check('every outside chord is dealt before one comes again', guests.length === 7 && new Set(guests).size === 7, guests.join(' '));
}
{
    const pool = poolFor({});
    const firsts = new Map();
    for (let seed = 0; seed < 5000; seed++) {
        const name = chordDisplayName(dealRecallChords(pool, 0, 1, makeRandom(seed))[0]);
        firsts.set(name, (firsts.get(name) ?? 0) + 1);
    }
    check('any chord can come first, about as often as another',
        firsts.size === 5 && [...firsts.values()].every(n => n > 850 && n < 1150), JSON.stringify([...firsts]));
}

console.log('=== Length ===');
check('five minutes at 60 in 4/4 with one measure to recall is 22 chords', recallChordCount(RECALL_DEFAULTS) === 22);
check('and lasts 22 times 12 seconds, with 2 between', recallSeconds(RECALL_DEFAULTS, 22) === 306, String(recallSeconds(RECALL_DEFAULTS, 22)));
check('said so', recallLengthText(RECALL_DEFAULTS) === '22 chords, about 5 minutes', recallLengthText(RECALL_DEFAULTS));
check('by number of chords', recallChordCount(withSettings({ lengthBy: 'chords', chords: 7 })) === 7);
{
    const one = recallLengthText(withSettings({ lengthBy: 'chords', chords: 1 }));
    check('one chord', one === '1 chord, about 12 seconds', one);
}
check('never more than 200 chords', recallChordCount(withSettings({ minutes: 30, tempo: 300 })) === 200);

console.log('=== Settings kept from last time ===');
check('nothing kept gives the defaults', JSON.stringify(readRecallSettings(undefined)) === JSON.stringify(RECALL_DEFAULTS));
check('the defaults Joel chose', RECALL_DEFAULTS.timeSignature === '4/4' && RECALL_DEFAULTS.tempo === 60 &&
    RECALL_DEFAULTS.recallMeasures === 1 && RECALL_DEFAULTS.sayName && RECALL_DEFAULTS.metronome && RECALL_DEFAULTS.minutes === 5);
{
    const read = readRecallSettings({
        tempo: 5000, minutes: '', chords: 'x', recallMeasures: 3.2, timeSignature: '7/9', sayName: 'yes', key: 'C', mode: 'odd'
    });
    check('wrong values are left out and numbers held to their limits',
        read.tempo === RECALL_LIMITS.tempo[1] && read.minutes === 5 && read.chords === 20 && read.recallMeasures === 3 &&
        read.timeSignature === '4/4' && read.sayName === true && read.key === 'C' && read.mode === 'major', JSON.stringify(read));
}

console.log('=== What each measure plays ===');
function trackOf(exercise) {
    const progression = recallProgression(exercise);
    const written = songToAlphaTex(songFromProgression(progression,
        { library, tempo: exercise.settings.tempo, pattern: progression.pattern }));
    if (written.error) throw new Error(written.error);
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(written.text, new alphaTab.Settings());
    return setRecallGaps(buildAudioTrack(importer.readScore(), 0,
        { targetTempo: progressionQuarterTempo(exercise.settings.tempo, progression.beatUnit) }), exercise);
}
for (const timeSignature of RECALL_TIME_SIGNATURES) {
    for (const recallMeasures of [1, 3]) {
        const settings = withSettings({
            timeSignature, recallMeasures, lengthBy: 'chords', chords: 6, key: 'C', borrowingId: 'frequent'
        });
        const exercise = makeRecallExercise(model, library, settings, { seed: 5 });
        const track = trackOf(exercise);
        const beats = Number(timeSignature.split('/')[0]);
        const problems = [];
        if (track.barCount !== 6 * (recallMeasures + 3) - 1) problems.push(`${track.barCount} measures`);
        if (Math.abs(track.totalSeconds - recallSeconds(settings, 6)) > 0.01) problems.push(`${track.totalSeconds} seconds`);
        for (const [i, bar] of track.bars.entries()) {
            const { part } = recallPlace(exercise, i);
            const struck = track.notes.filter(n => n.bar === i);
            const sounding = part === 'intro' || part === 'answer';
            // Each measure starts where the last ended, and only "next chord" is not a whole one.
            const itsBeats = part === 'next' ? RECALL_GAP_BEATS : beats;
            const long = itsBeats * 60 / settings.tempo;
            if (Math.abs(bar.endSeconds - bar.startSeconds - long) > 1e-6) problems.push(`measure ${i + 1} is ${bar.endSeconds - bar.startSeconds} seconds`);
            if (i > 0 && Math.abs(bar.startSeconds - track.bars[i - 1].endSeconds) > 1e-6) problems.push(`measure ${i + 1} does not follow on`);
            if (bar.beats.length !== itsBeats) problems.push(`measure ${i + 1} clicks ${bar.beats.length} times`);
            if (bar.beats.some((at, b) => Math.abs(at - bar.startSeconds - b * bar.beatSeconds) > 1e-6)) problems.push(`measure ${i + 1} clicks off the beat`);
            const strums = new Set(struck.map(n => Math.floor((n.startSeconds - bar.startSeconds) / bar.beatSeconds + 0.01)));
            if (sounding && strums.size !== beats) problems.push(`measure ${i + 1} strums ${strums.size} times`);
            if (!sounding && struck.length > 0) problems.push(`measure ${i + 1} is not silent`);
            // Every string of the chord before it is stopped as a silent part starts.
            if (!sounding && recallPlace(exercise, i - 1).part !== part) {
                const before = new Set(track.notes.filter(n => n.bar === i - 1).map(n => n.string));
                const stopped = new Set(track.stops.filter(s => s.bar === i).map(s => s.string));
                if ([...before].some(string => !stopped.has(string))) problems.push(`a string rings on into measure ${i + 1}`);
            }
        }
        check(`${timeSignature}, ${recallMeasures} to recall: a strum on every beat, silence between, nothing ringing on`,
            problems.length === 0, problems.slice(0, 4).join('; '));
    }
}

for (const tempo of [40, 200]) {
    const track = trackOf(makeRecallExercise(model, library, withSettings({ tempo, lengthBy: 'chords', chords: 3 }), { seed: 3 }));
    const gaps = [3, 7].map(i => track.bars[i].endSeconds - track.bars[i].startSeconds);
    check(`"next chord" has two beats at ${tempo} as well`, gaps.every(gap => Math.abs(gap - 120 / tempo) < 1e-6), gaps.join(', '));
}

console.log('=== What is said ===');
{
    const exercise = makeRecallExercise(model, library, withSettings({ lengthBy: 'chords', chords: 3 }), { seed: 11 });
    const when = e => recallSpeech(e).map(s => `${s.measure}.${s.beat}`).join(' ');
    check('the name on the last beat of the intro and the first of the answer, then "next chord", but not after the last',
        when(exercise) === '0.3 2.0 3.0 4.3 6.0 7.0 8.3 10.0', when(exercise));
    const phrases = recallSpeech(exercise).map(s => s.phrase);
    check('the same name both times', phrases[0] === phrases[1] && phrases[2] === SPOKEN_NEXT_CHORD, phrases.join(' | '));
    const quiet = { ...exercise, settings: { ...exercise.settings, sayName: false } };
    check('without the name before your turn, only the answer says it', when(quiet) === '2.0 3.0 6.0 7.0 10.0', when(quiet));

    const first = chordDisplayName(exercise.turns[0]);
    const where = [0, 1, 2, 3].map(i => recallWhere(exercise, i)).join(' ');
    check('Where Am I', where === `Chord 1 of 3, listen. Chord 1 of 3, ${first}, your turn. Chord 1 of 3, ${first}, the answer. ` +
        `Chord 1 of 3, ${first}, is done. Chord 2 is next.`, where);
    check('and with the name kept back, your turn does not give it away', recallWhere(quiet, 1) === 'Chord 1 of 3, your turn.');
    check('a chord starts at its intro', recallTurnStart(exercise, 2) === 8 && recallPlace(exercise, 8).part === 'intro');
}
{
    const { deck } = makeRecallExercise(model, library, RECALL_DEFAULTS, { seed: 2 });
    check('the chords listed are each used once, in alphabetical order', deck.map(chordDisplayName).join(' ') === 'Am C D Em G',
        deck.map(chordDisplayName).join(' '));
}
{
    const missing = new Set();
    for (const voice of ['zira', 'david']) {
        const { phrases } = await readJson(`src/assets/speech/${voice}/manifest.json`);
        for (const { levelId, mode, key } of everyKey) {
            const { inKey, outside } = poolFor({ levelId, mode, key, borrowingId: 'frequent' });
            for (const { phrase } of recallSpeech({ settings: RECALL_DEFAULTS, turns: [...inKey, ...outside] })) {
                if (!phrases[phrase]) missing.add(`${voice}: ${phrase}`);
            }
        }
    }
    check('everything it can say is recorded, in both voices', missing.size === 0, [...missing].slice(0, 6).join(', '));
}
{
    const longest = withSettings({ lengthBy: 'chords', chords: 200, recallMeasures: 4 });
    const started = performance.now();
    const track = trackOf(makeRecallExercise(model, library, longest, { seed: 1 }));
    console.log(`  The longest exercise, ${track.barCount} measures, is laid out in ${Math.round(performance.now() - started)} ms.`);
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
