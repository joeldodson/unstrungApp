// Checks Chord Recall's logic (src/shared/chordRecall.mjs), without the app: which chords it deals
// from, that they are shuffled as agreed, how long the exercise is, what each measure plays, what is
// said when, and that Where Am I never gives an answer away. docs/exercises-and-chord-recall.md.
//
//   node scripts/exercises/check-chord-recall.mjs

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chordDisplayName, defaultVoicing, generateProgression, makeRandom, usableKeys } from '../../src/shared/chordProgressions.mjs';
import {
    RECALL_DEFAULTS, RECALL_GAP_BEATS, RECALL_LIMITS, RECALL_TIME_SIGNATURES, SPOKEN_NEXT_CHORD, dealListedChords, dealRecallChords, makeRecallExercise,
    outsideChordCount, readRecallChordList, readRecallSettings, recallChordCount, recallChordSuggestions, recallLengthText, recallPlace, recallPool, recallProgression,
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
check('G major, Beginner, Occasional can add six from outside',
    names(poolFor({ borrowingId: 'occasional' }).outside) === 'A7 B7 Dm E7 F G7', names(poolFor({ borrowingId: 'occasional' }).outside));
{
    // Everything the generator gives in a key can come up in the exercise. All it can have besides is
    // chords from outside the key that the generator leaves out for having no chord to lead to.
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
        const ours = new Set([...pool.inKey, ...pool.outside].map(chordDisplayName));
        const missing = [...generated].filter(name => !ours.has(name));
        const never = pool.inKey.map(chordDisplayName).filter(name => !generated.has(name));
        if (missing.length + never.length > 0) wrong.push(`${key} ${mode} ${levelId}: ${missing.join(' ')} / ${never.join(' ')}`);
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
{
    // By the fingering that is played: another one in the library being easy does not help.
    const barred = chord => !chord.frets && (defaultVoicing(library.chords.find(entry =>
        entry.root === chord.root && entry.suffix === chord.suffix))?.barres ?? []).length > 0;
    const wrong = new Set();
    let looked = 0;
    for (const { levelId, mode, key } of everyKey.filter(k => k.levelId === 'beginner')) {
        const { inKey, outside } = poolFor({ levelId, mode, key, borrowingId: 'frequent' });
        for (const chord of [...inKey, ...outside]) {
            looked++;
            if (barred(chord)) wrong.add(`${chordDisplayName(chord)} in ${key} ${mode}`);
        }
    }
    check(`Beginner never plays a barre chord, ${looked} looked at in every key`, looked > 0 && wrong.size === 0, [...wrong].join(', '));
    check('E major, Beginner, has B7 for its five chord, since B is a barre', names(poolFor({ key: 'E' }).inKey) === 'A B7 E',
        names(poolFor({ key: 'E' }).inKey));
}

console.log('=== The deck ===');
{
    let decks = 0;
    let sameRoot = 0;
    const uneven = new Set();
    const outsideWrong = new Set();
    for (const { levelId, mode, key } of everyKey) {
        for (const borrowingId of ['none', 'occasional', 'frequent']) {
            for (const count of [22, 43]) {
                const where = `${key} ${mode} ${levelId} ${borrowingId} ${count}`;
                const pool = poolFor({ levelId, mode, key, borrowingId });
                const outside = outsideChordCount(model, borrowingId, pool, count);
                const size = pool.inKey.length + outside;
                const turns = dealRecallChords(pool, outside, Math.max(count, size), makeRandom(size * 7 + decks));
                decks++;
                for (let i = 1; i < turns.length; i++) if (turns[i].root === turns[i - 1].root) sameRoot++;
                const times = new Map();
                for (const chord of turns) times.set(chordDisplayName(chord), (times.get(chordDisplayName(chord)) ?? 0) + 1);
                if (times.size !== size || Math.max(...times.values()) - Math.min(...times.values()) > 1) uneven.add(where);
                if (new Set(turns.filter(c => c.borrowed).map(chordDisplayName)).size !== outside) outsideWrong.add(where);
                const least = { none: 0, occasional: 2, frequent: 3 }[borrowingId];
                if (outside < Math.min(least, pool.outside.length)) outsideWrong.add(`${where}: ${outside}`);
                if (levelId === 'beginner' && borrowingId !== 'none' && outside < 2) outsideWrong.add(`${where}: ${outside}`);
            }
        }
    }
    check(`every chord as often as the others, give or take one, in ${decks} exercises`, uneven.size === 0, [...uneven].slice(0, 6).join(', '));
    check('never the same root twice running, reshuffles included', sameRoot === 0, `${sameRoot} times`);
    check('two or more from outside the key for Occasional, three for Frequent where there are that many',
        outsideWrong.size === 0, [...outsideWrong].slice(0, 6).join(', '));
}
{
    const counts = key => ['none', 'occasional', 'frequent'].map(borrowingId => [5, 10].map(minutes => {
        const settings = withSettings({ key, borrowingId, minutes });
        return outsideChordCount(model, borrowingId, poolFor({ key, borrowingId }), recallChordCount(settings));
    }).join('-')).join(' ');
    check('Beginner, five and then ten minutes: none, two then four, three then more',
        counts('C') === '0-0 2-4 3-5' && counts('G') === '0-0 2-4 3-6', `${counts('C')} / ${counts('G')}`);
}
{
    // What Joel ran: 22 chords, Beginner, with some from outside the key.
    const settings = withSettings({ key: 'C', borrowingId: 'occasional' });
    const wrong = [];
    for (let seed = 0; seed < 500; seed++) {
        const times = new Map();
        for (const chord of makeRecallExercise(model, library, settings, { seed }).turns) {
            times.set(chordDisplayName(chord), (times.get(chordDisplayName(chord)) ?? 0) + 1);
        }
        if (times.size !== 7 || Math.min(...times.values()) < 3) wrong.push(`${seed}: ${JSON.stringify([...times])}`);
    }
    check('five minutes in C major, Occasional: seven chords, each three or four times', wrong.length === 0, wrong[0]);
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

console.log('=== The player\'s own list ===');
const listOf = text => readRecallChordList(text, library);
const inList = text => listOf(text).chords?.map(chordDisplayName).join(' ') ?? listOf(text).error;
for (const [label, text, expected] of [
    ['spaces between', 'D Dm D7 Dm7 D6', 'D Dm D7 Dm7 D6'],
    ['commas between, and spare spaces', ' D, Dm,D7 ,  Dm7,D6, ', 'D Dm D7 Dm7 D6'],
    ['without capitals', 'd dm dm7 bb bbm d/f#', 'D Dm Dm7 Bb Bbm D/F#'],
    ['roots the library spells another way', 'G#m Db A#7 d/gb', 'Abm C# Bb7 D/F#'],
    ['a capital M before a number is major', 'CM7', 'Cmaj7'],
    ['a chord typed twice is there once', 'G#m D Abm D', 'Abm D'],
    ['nothing typed', '  , ', 'There are no chords in your list yet.'],
    ['a name the library does not have', 'D Dzz', 'There is no chord named Dzz in the chord library.'],
    ['two of them', 'H D Dzz H', 'There is no chord named H or Dzz in the chord library.']
]) check(label, inList(text) === expected, inList(text));
{
    const wrong = library.chords.map(chordDisplayName).filter(name => inList(name) !== name);
    check(`every one of the ${library.chords.length} chords in the library reads as itself`, wrong.length === 0, wrong.slice(0, 6).join(' '));
    const offered = recallChordSuggestions('dm', library);
    check('dm offers Dm first, and only names starting that way', offered[0] === 'Dm' && offered.includes('Dm7') &&
        offered.every(name => /^dm/i.test(name)), offered.slice(0, 8).join(' '));
    check('g# offers the chords spelled Ab', recallChordSuggestions('g#', library)[0] === 'Ab');
    check('nothing typed offers nothing', recallChordSuggestions('', library).length === 0);
}
{
    /** The longest run of one chord in `turns`. */
    const longestRun = turns => {
        let longest = 1;
        for (let i = 1, run = 1; i < turns.length; i++) {
            run = turns[i] === turns[i - 1] ? run + 1 : 1;
            longest = Math.max(longest, run);
        }
        return longest;
    };
    const uneven = [];
    const runs = [];
    for (const [size, most] of [[1, 200], [2, 3], [3, 2], [5, 2], [12, 2], [30, 2]]) {
        const chords = library.chords.slice(0, size);
        for (const count of [1, 2, 3, 5, 22, 43, 200]) {
            for (let seed = 0; seed < 60; seed++) {
                const turns = dealListedChords(chords, count, makeRandom(seed));
                const times = chords.map(chord => turns.filter(turn => turn === chord).length);
                if (turns.length !== count || Math.max(...times) - Math.min(...times) > 1) uneven.push(`${size} chords, ${count}: ${times}`);
                if (longestRun(turns) > most) runs.push(`${size} chords, ${count}: ${longestRun(turns)}`);
            }
        }
    }
    check('every chord as often as the others, give or take one, whatever the list and the length', uneven.length === 0, uneven[0]);
    check('never three times running, or four from a list of two', runs.length === 0, runs.slice(0, 3).join('; '));

    // Joel's own example, in five minutes.
    const five = listOf('D Dm D7 Dm7 D6').chords;
    let twice = 0;
    let oneOfEach = 0;
    const firsts = new Map();
    for (let seed = 0; seed < 2000; seed++) {
        const turns = dealListedChords(five, 22, makeRandom(seed));
        firsts.set(turns[0], (firsts.get(turns[0]) ?? 0) + 1);
        if (longestRun(turns) === 2) twice++;
        // Whether the fifth chord is the one not yet heard, which a deck of five always gives away.
        if (new Set(turns.slice(0, 5)).size === 5) oneOfEach++;
    }
    check('from five chords with one root, the same one often comes twice running', twice > 1800, `${twice} of 2000 exercises`);
    check('and the first five are seldom one of each', oneOfEach < 200, `${oneOfEach} of 2000`);
    check('any of them can come first', firsts.size === 5 && [...firsts.values()].every(n => n > 320 && n < 480), [...firsts.values()].join(' '));
}
{
    const settings = withSettings({ chooseBy: 'list', chordList: 'D, Dm, D7, Dm7, D6' });
    const { turns, deck } = makeRecallExercise(model, library, settings, { seed: 4 });
    check('an exercise from a list has its chords and no others, 22 in five minutes',
        turns.length === 22 && deck.map(chordDisplayName).join(' ') === 'D D6 D7 Dm Dm7', deck.map(chordDisplayName).join(' '));
    const read = readRecallSettings({ chooseBy: 'list', chordList: ' D Dm ' });
    check('the list is kept with the settings', read.chooseBy === 'list' && read.chordList === 'D Dm');
    const older = readRecallSettings({ key: 'C', levelId: 'beginner' });
    check('choices kept before there was a list still choose by level and key', older.chooseBy === 'level' && older.chordList === '');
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

{
    // The same chord twice running still has its silences and its "next chord" between.
    const settings = withSettings({ chooseBy: 'list', chordList: 'D Dm', lengthBy: 'chords', chords: 8 });
    const exercise = makeRecallExercise(model, library, settings, { seed: 1 });
    const track = trackOf(exercise);
    const again = exercise.turns.findIndex((turn, i) => i > 0 && chordDisplayName(turn) === chordDisplayName(exercise.turns[i - 1]));
    const start = recallTurnStart(exercise, again);
    const struck = [start - 1, start, start + 1, start + 2].map(bar => track.notes.some(n => n.bar === bar)).join();
    check('a chord that comes twice running is a turn of its own each time', again > 0 && struck === 'false,true,false,true' &&
        Math.abs(track.totalSeconds - recallSeconds(settings, 8)) < 0.01, `turn ${again + 1}: ${struck}`);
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
        // Any chord in the library can be in a player's own list.
        for (const { phrase } of recallSpeech({ settings: RECALL_DEFAULTS, turns: library.chords })) {
            if (!phrases[phrase]) missing.add(`${voice}: ${phrase}`);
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
