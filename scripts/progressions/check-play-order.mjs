// Checks the play order of a progression's sections: src/shared/playOrder.mjs, and a progression
// saved with its sections written out in play order, read by alphaTab, and opened again with each
// section once and the play order back, also after alphaTab's own alphaTex exporter. See
// docs/progression-sections.md, Play order.
//
//   node scripts/progressions/check-play-order.mjs

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong } from '../../src/shared/songScore.mjs';
import {
    defaultPlayOrder, effectivePlayOrder, isDefaultPlayOrder, keptPlayOrder, sectionsLeftOut, playOrderBars,
    measuresInPlayOrder, firstPlayedOrder, foldPlayOrder, renamedSectionsText, leftOutConfirmText, playOrderMetadataLine
} from '../../src/shared/playOrder.mjs';
import { layeredPatterns } from '../../src/shared/strummingLayers.mjs';
import { parseStrummingPattern } from '../../src/shared/strummingPatterns.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const alphaTab = await import(pathToFileURL(path.join(root, 'node_modules', '@coderline', 'alphatab', 'dist', 'alphaTab.mjs')).href);
const library = JSON.parse(fs.readFileSync(path.join(root, 'src', 'assets', 'chords', 'chord-library.json'), 'utf8'));

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// A play order's entries as words, "Verse" or "Verse x20", to compare with a list of names.
const words = order => order?.map(e => (typeof e === 'string' ? e : e.times > 1 ? `${e.name} x${e.times}` : e.name)) ?? null;

function importAlphaTex(text) {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(text, new alphaTab.Settings());
    return importer.readScore();
}
const exportAlphaTex = score => new alphaTab.exporter.AlphaTexExporter().exportToString(score, new alphaTab.Settings());

console.log('\n=== The play order ===');
{
    // Two measures before the first section, then Intro (1), Verse (2), Chorus (1), Bridge (1).
    const measures = [{}, {}, { section: 'Intro' }, { section: 'Verse' }, {}, { section: 'Chorus' }, { section: 'Bridge' }];
    check('the default is every section once, in order',
        same(words(defaultPlayOrder(measures)), ['Intro', 'Verse', 'Chorus', 'Bridge']), JSON.stringify(defaultPlayOrder(measures)));
    check('no play order is the default', same(effectivePlayOrder(measures, null), defaultPlayOrder(measures)));
    check('a name no section has is passed over',
        same(words(effectivePlayOrder(measures, ['Intro', 'Coda', 'Verse'])), ['Intro', 'Verse']));
    check('the default is known as the default', isDefaultPlayOrder(measures, ['Intro', 'Verse', 'Chorus', 'Bridge']));
    check('and not kept', keptPlayOrder(measures, ['Intro', 'Verse', 'Chorus', 'Bridge']) === null);
    const order = ['Intro', 'Verse', 'Chorus', 'Verse', 'Chorus'];
    check('another order is kept', same(words(keptPlayOrder(measures, order)), order));
    check('the sections it leaves out', same(sectionsLeftOut(measures, order), ['Bridge']));
    check('none left out of the default', sectionsLeftOut(measures, null).length === 0);

    const bars = playOrderBars(measures, order);
    check('measures before the first section come first, in no entry',
        same(bars.slice(0, 2), [{ index: 0, entry: null, name: null, time: 0, times: 1 }, { index: 1, entry: null, name: null, time: 0, times: 1 }]), JSON.stringify(bars.slice(0, 2)));
    check('then each entry\'s measures', same(bars.slice(2).map(b => `${b.index}:${b.entry}`),
        ['2:0', '3:1', '4:1', '5:2', '3:3', '4:3', '5:4']), JSON.stringify(bars.slice(2)));
    check('written out in play order', measuresInPlayOrder(measures, order).length === 9);
    check('without sections, every measure once', same(playOrderBars([{}, {}], null).map(b => b.index), [0, 1]));

    // The design's example: made as Chorus 1, Verse, Chorus 2, Intro; played Intro, Verse, Chorus
    // 1, Verse, Chorus 2, Verse, Chorus 1. Kept as Intro, Verse, Chorus 1, Chorus 2.
    const made = [{ section: 'Chorus 1' }, { section: 'Verse' }, {}, { section: 'Chorus 2' }, { section: 'Intro' }];
    const played = ['Intro', 'Verse', 'Chorus 1', 'Verse', 'Chorus 2', 'Verse', 'Chorus 1'];
    const kept = firstPlayedOrder(made, played).map(i => made[i].section ?? '-');
    check('saved, sections are kept in the order first played', same(kept, ['Intro', 'Verse', '-', 'Chorus 1', 'Chorus 2']), JSON.stringify(kept));
    check('a section left out is not kept', same(firstPlayedOrder(measures, order), [0, 1, 2, 3, 4, 5]),
        JSON.stringify(firstPlayedOrder(measures, order)));

    check('the Metadata line, only where the order is not the default',
        playOrderMetadataLine(measures, order) === 'Play order - Intro, Verse, Chorus, Verse, Chorus' &&
        playOrderMetadataLine(measures, null) === null, playOrderMetadataLine(measures, order));
    check('the checkbox for one section left out', leftOutConfirmText(['Bridge']) ===
        'I am intentionally excluding section Bridge from the play order and understand they will be lost when the file is saved',
        leftOutConfirmText(['Bridge']));
    check('and for two', leftOutConfirmText(['Bridge', 'Outro']).startsWith('I am intentionally excluding sections Bridge and Outro from'));
}

console.log('\n=== Opening: folding the sections written out ===');
{
    const m = (section, chord) => ({ ...(section ? { section } : {}), chord });
    const sameChord = (a, b) => a.chord === b.chord;
    let folded = foldPlayOrder([m(null, 'G'), m('Verse', 'C'), m(null, 'D'), m('Chorus', 'E'), m('Verse', 'C'), m(null, 'D'), m('Chorus', 'E')], sameChord);
    check('a section played again is folded into the first',
        same(folded.measures.map(x => x.chord), ['G', 'C', 'D', 'E']), JSON.stringify(folded.measures));
    check('with the play order', same(words(folded.playOrder), ['Verse', 'Chorus', 'Verse', 'Chorus']), JSON.stringify(folded.playOrder));
    check('and nothing renamed', folded.renamed.length === 0);

    folded = foldPlayOrder([m('Verse', 'C'), m('Chorus', 'E')], sameChord);
    check('every section once is the default, kept as null', folded.playOrder === null);

    // Chorus, a different Chorus, the first again, a third, and the second again; and a file
    // already using "Chorus 2" as a name.
    folded = foldPlayOrder([m('Chorus', 'A'), m('chorus', 'B'), m('Chorus', 'A'), m('Chorus', 'C'), m('Chorus', 'B')], sameChord);
    check('differing ones are renamed, counting up',
        same(folded.measures.map(x => x.section), ['Chorus', 'chorus 2', 'Chorus 3']), JSON.stringify(folded.measures));
    check('a later one matching a renamed one is that one again',
        same(words(folded.playOrder), ['Chorus', 'chorus 2', 'Chorus', 'Chorus 3', 'chorus 2']), JSON.stringify(folded.playOrder));
    check('the new names are given back', same(folded.renamed, ['chorus 2', 'Chorus 3']), JSON.stringify(folded.renamed));
    folded = foldPlayOrder([m('Chorus', 'A'), m('Chorus 2', 'B'), m('Chorus', 'C')], sameChord);
    check('a number already used as a name is skipped',
        same(folded.measures.map(x => x.section), ['Chorus', 'Chorus 2', 'Chorus 3']), JSON.stringify(folded.measures));
    folded = foldPlayOrder([m('Chorus', 'A'), m('Verse', 'B'), m('CHORUS', 'A')], sameChord);
    check('names are compared ignoring case', same(words(folded.playOrder), ['Chorus', 'Verse', 'Chorus']), JSON.stringify(folded.playOrder));
    check('a section of a different length differs',
        foldPlayOrder([m('V', 'A'), m(null, 'A'), m('V', 'A')], sameChord).renamed.length === 1);
    check('the announcement', renamedSectionsText(['Chorus 2', 'Verse 2']) ===
        'Renamed 2 sections whose measures differ from an earlier section of the same name: Chorus 2, Verse 2. ' +
        'Saving writes these names to the file. To keep the file as it is, use Save As and choose a different file name.',
        renamedSectionsText(['Chorus 2', 'Verse 2']));
    check('said in the singular for one', renamedSectionsText(['Chorus 2']).startsWith('Renamed 1 section whose'));
}

console.log('\n=== Saving and opening ===');
{
    const slots = text => parseStrummingPattern(text).slots;
    const eighths = { slotsPerBeat: 2, slots: slots('D U D U D U D U') };
    const quarters = { slotsPerBeat: 1, slots: slots('D - D -') };
    const progression = {
        key: 'G', mode: 'major', beatsPerBar: 4, beatUnit: 4,
        pattern: { slotsPerBeat: 1, slots: slots('D D D D') },
        chords: [
            { root: 'G', suffix: 'major' },
            { root: 'G', suffix: 'major', section: 'Intro' },
            { root: 'C', suffix: 'major', section: 'Verse', laterChords: [{ root: 'D', suffix: 'major', beat: 3 }] },
            { root: 'E', suffix: 'minor', pattern: quarters },
            { root: 'C', suffix: 'major', section: 'Chorus 1', sectionPattern: eighths },
            { root: 'D', suffix: 'major' },
            { root: 'A', suffix: 'minor', section: 'Chorus 2' },
            { root: 'E', suffix: 'minor', section: 'Bridge' }
        ],
        playOrder: ['Intro', 'Verse', 'Chorus 1', 'Verse', 'Chorus 2', 'Chorus 1']
    };
    const asMade = songFromProgression(progression, { library, tempo: 90 });
    check('as made, each section once', asMade.measures.length === 8);
    const song = songFromProgression(progression, { library, tempo: 90, inPlayOrder: true, repeatSigns: true });
    check('in play order, written out', song.measures.length === 1 + 1 + 2 + 2 + 2 + 1 + 2, song.measures.length);
    check('each copy has its \\section', same(song.measures.map(x => x.section),
        [null, 'Intro', 'Verse', null, 'Chorus 1', null, 'Verse', null, 'Chorus 2', 'Chorus 1', null]), JSON.stringify(song.measures.map(x => x.section)));
    const strokes = layeredPatterns(progression.chords, progression.pattern, 4).map(p => JSON.stringify(p.strokes.slots));
    check('a section strums as made wherever it is played',
        JSON.stringify(song.measures[9].pattern.slots) === strokes[4] && JSON.stringify(song.measures[7].pattern.slots) === strokes[3]);
    const written = songToAlphaTex(song);
    check('written without error', !written.error, written.error);
    check('\\section written for every entry', (written.text.match(/\\section/g) ?? []).length === 6, written.text);

    for (const [label, text] of [['written', written.text], ['exported', exportAlphaTex(importAlphaTex(written.text))]]) {
        const back = progressionFromSong(readSongFromScore(importAlphaTex(text), { library }), { library });
        check(`${label}: opens as a progression`, !back.error, back.error);
        if (back.error) continue;
        const opened = back.progression;
        check(`${label}: each section once, the one left out lost`, same(opened.chords.map(c => c.section ?? null),
            [null, 'Intro', 'Verse', null, 'Chorus 1', null, 'Chorus 2']), JSON.stringify(opened.chords.map(c => c.section ?? null)));
        check(`${label}: the play order comes back`, same(words(opened.playOrder), progression.playOrder), JSON.stringify(opened.playOrder));
        check(`${label}: nothing renamed`, back.renamed.length === 0, JSON.stringify(back.renamed));
        check(`${label}: the chords come back`, opened.chords.map(c => c.root).join(' ') === 'G G C E C D A',
            opened.chords.map(c => c.root).join(' '));
        check(`${label}: the section's pattern comes back on it`, same(opened.chords[4].sectionPattern?.slots, eighths.slots),
            JSON.stringify(opened.chords[4]));
        check(`${label}: and the measure's own`, same(opened.chords[3].pattern?.slots, quarters.slots), JSON.stringify(opened.chords[3]));
        check(`${label}: the chord later in a measure`, opened.chords[2].laterChords?.[0]?.beat === 3);
        // Saved again, it is the same file.
        const again = songToAlphaTex(songFromProgression(opened, { library, tempo: 90, inPlayOrder: true, repeatSigns: true }));
        check(`${label}: saved again, the same file`, again.text === written.text);
    }

    // Saving reorders what is open in the same way.
    const order = firstPlayedOrder(progression.chords, progression.playOrder);
    check('saving keeps the sections in the order opening gives',
        same(order.map(i => progression.chords[i].section ?? null), [null, 'Intro', 'Verse', null, 'Chorus 1', null, 'Chorus 2']));

    // A file whose same-named sections differ: the chorus written with another chord the second
    // time, as by hand.
    const lines = written.text.split('\n');
    const notesOf = name => lines.find(line => line.includes(`\\section ("${name}")`)).match(/\((?:\d+\.\d+ ?)+\)/)[0];
    const gNotes = notesOf('Intro');
    const cNotes = notesOf('Chorus 1');
    const last = lines.findLastIndex(line => line.includes('\\section ("Chorus 1")'));
    lines[last] = lines[last].replaceAll(cNotes, gNotes).replace('ch "C"', 'ch "G"');
    const differing = lines.join('\n');
    check('the file was changed for the test', differing !== written.text);
    const back = progressionFromSong(readSongFromScore(importAlphaTex(differing), { library }), { library });
    check('a differing Chorus 1 opens', !back.error, back.error);
    if (!back.error) {
        check('renamed with a number', same(back.renamed, ['Chorus 1 2']), JSON.stringify(back.renamed));
        check('and played in its place', same(words(back.progression.playOrder),
            ['Intro', 'Verse', 'Chorus 1', 'Verse', 'Chorus 2', 'Chorus 1 2']), JSON.stringify(back.progression.playOrder));
    }
}

console.log('\n=== Times to play ===');
{
    // One measure before the first section, then Verse (2 measures), Chorus (1), Bridge (2).
    const measures = [{}, { section: 'Verse' }, {}, { section: 'Chorus' }, { section: 'Bridge' }, {}];
    const order = [{ name: 'Verse', times: 3 }, 'Chorus', { name: 'Bridge', times: 2 }];
    check('a bare name is played once, beside entries with counts',
        same(words(effectivePlayOrder(measures, order)), ['Verse x3', 'Chorus', 'Bridge x2']));
    check('counts are whole numbers from 1 to 99', same(effectivePlayOrder(measures, [
        { name: 'Verse', times: 0 }, { name: 'Chorus', times: 250 }, { name: 'Bridge', times: 2.7 }]).map(e => e.times), [1, 99, 2]));
    check('every section once with a count above 1 is not the default',
        !isDefaultPlayOrder(measures, [{ name: 'Verse', times: 2 }, 'Chorus', 'Bridge']));
    const bars = playOrderBars(measures, order);
    check('each entry is played its times in a row', same(bars.map(b => `${b.index}:${b.entry}:${b.time + 1}/${b.times}`), [
        '0:null:1/1', '1:0:1/3', '2:0:1/3', '1:0:2/3', '2:0:2/3', '1:0:3/3', '2:0:3/3',
        '3:1:1/1', '4:2:1/2', '5:2:1/2', '4:2:2/2', '5:2:2/2']), JSON.stringify(bars));
    check('the player writes every time out', measuresInPlayOrder(measures, order).length === 12);
    const signed = measuresInPlayOrder(measures, order, { repeatSigns: true });
    check('saving writes each entry once', signed.length === 6, signed.length);
    check('inside repeat signs with its count', same(signed.map(m => `${m.repeatStart ? 'ro' : ''}${m.repeatCount ? `rc${m.repeatCount}` : ''}`),
        ['', 'ro', 'rc3', '', 'ro', 'rc2']), JSON.stringify(signed));
    check('the measures given are not changed', !measures.some(m => m.repeatStart || m.repeatCount));
    const oneMeasure = measuresInPlayOrder([{ section: 'Chorus' }], [{ name: 'Chorus', times: 20 }], { repeatSigns: true });
    check('a section of one measure starts and ends its repeat', oneMeasure[0].repeatStart === true && oneMeasure[0].repeatCount === 20);
    check('saving keeps each section once, the first time through',
        same(firstPlayedOrder(measures, order), [0, 1, 2, 3, 4, 5]), JSON.stringify(firstPlayedOrder(measures, order)));
    check('the Metadata line says the counts',
        playOrderMetadataLine(measures, order) === 'Play order - Verse 3 times, Chorus, Bridge 2 times', playOrderMetadataLine(measures, order));

    // A practice progression: each section 20 times, saved and opened again.
    const slots = text => parseStrummingPattern(text).slots;
    const progression = {
        key: 'G', mode: 'major', beatsPerBar: 4, beatUnit: 4,
        pattern: { slotsPerBeat: 1, slots: slots('D D D D') },
        chords: [
            { root: 'G', suffix: 'major', section: 'G to C' },
            { root: 'C', suffix: 'major' },
            { root: 'D', suffix: 'major', section: 'D to G' },
            { root: 'G', suffix: 'major' },
            { root: 'E', suffix: 'minor', section: 'E minor' }
        ],
        playOrder: [{ name: 'G to C', times: 20 }, { name: 'D to G', times: 20 }, 'G to C', { name: 'E minor', times: 4 }]
    };
    const played = songFromProgression(progression, { library, tempo: 90, inPlayOrder: true });
    check('played, every time written out', played.measures.length === 40 + 40 + 2 + 4, played.measures.length);
    check('with no repeat signs', !played.measures.some(m => m.repeatStart || m.repeatCount));
    const written = songToAlphaTex(songFromProgression(progression, { library, tempo: 90, inPlayOrder: true, repeatSigns: true }));
    check('saved without error', !written.error, written.error);
    check('saved with repeat signs', (written.text.match(/\\ro\b/g) ?? []).length === 3 &&
        written.text.includes('\\rc 20') && written.text.includes('\\rc 4'), written.text);
    const score = importAlphaTex(written.text);
    check('alphaTab reads seven bars', score.masterBars.length === 7, score.masterBars.length);
    check('and the repeats, with their counts', same(score.masterBars.map(b => `${b.isRepeatStart ? 'ro' : ''}${b.repeatCount > 0 ? `rc${b.repeatCount}` : ''}`),
        ['ro', 'rc20', 'ro', 'rc20', '', '', 'ro'.concat('rc4')]), JSON.stringify(score.masterBars.map(b => [b.isRepeatStart, b.repeatCount])));
    for (const [label, text] of [['written', written.text], ['exported', exportAlphaTex(score)]]) {
        const back = progressionFromSong(readSongFromScore(importAlphaTex(text), { library }), { library });
        check(`${label}: opens as a progression`, !back.error, back.error);
        if (back.error) continue;
        check(`${label}: each section once`, back.progression.chords.length === 5, back.progression.chords.length);
        check(`${label}: the counts come back`, same(words(back.progression.playOrder), ['G to C x20', 'D to G x20', 'G to C', 'E minor x4']),
            JSON.stringify(back.progression.playOrder));
        check(`${label}: no repeat signs on the chords`, !back.progression.chords.some(c => 'repeatStart' in c || 'repeatCount' in c));
        const again = songToAlphaTex(songFromProgression(back.progression, { library, tempo: 90, inPlayOrder: true, repeatSigns: true }));
        check(`${label}: saved again, the same file`, again.text === written.text, again.text);
    }

    // A repeat that does not cover a whole section, as another program might write, is passed over.
    const m = (section, chord, extra = {}) => ({ ...(section ? { section } : {}), chord, ...extra });
    const folded = foldPlayOrder([m('Verse', 'C', { repeatStart: true }), m(null, 'D', { repeatCount: 2 }), m(null, 'E', { repeatCount: 3 })],
        (a, b) => a.chord === b.chord);
    check('a repeat ending inside a section is passed over', folded.playOrder === null, JSON.stringify(folded.playOrder));
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
