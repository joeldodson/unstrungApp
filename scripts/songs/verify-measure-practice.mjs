// Checks a track's Measures and Playback region and practising measure by measure, as the app
// shows them. See docs/measure-practice.md.
//
// Drives the Electron app with musicfiles/Grateful Dead-Ripple-12-20-2025.gp, or the song given:
// the song's headings, Chord Symbols in the track's details, the region's headings and buttons, the
// settings, the measure buttons and their Stop, the l and ? keys, what is said on going from a
// measure back to the track, the Section dropdown, and the Playback Keys dialog's link to Features. Judged from the DOM, ARIA state and the announcement lines, never pixels.
//
// Run: node scripts/songs/verify-measure-practice.mjs [song file]

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { launchApp, openSongFile, currentItemName, APP_DIR, VISIBLE_PANEL } from '../lib/app-ui.mjs';
import { extractScoreMetadata } from '../../src/shared/scoreMetadata.mjs';

const song = process.argv[2] ?? path.join(APP_DIR, 'musicfiles', 'Grateful Dead-Ripple-12-20-2025.gp');
const bytes = new Uint8Array(await readFile(song));
const require = createRequire(path.join(APP_DIR, 'package.json'));
const alphaTab = require('@coderline/alphatab');
const meta = extractScoreMetadata(alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes));

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const { app, page, close } = await launchApp();
await openSongFile(app, path.basename(song), bytes);
await page.waitForSelector(`${VISIBLE_PANEL} h2`, { timeout: 15000 });
await pause(500); // the chord library arrives after the panel

console.log(`=== ${path.basename(song)}: track details ===`);
const songHeadings = await page.evaluate(panelSelector =>
    [...document.querySelector(panelSelector).querySelectorAll('h1, h2, h3, h4, h5, h6')]
        .map(h => `${h.tagName} ${h.textContent}`), VISIBLE_PANEL);
check('Song Summary, then each track, all h2; no Tracks heading',
    JSON.stringify(songHeadings) === JSON.stringify(['H2 Song Summary', ...meta.tracks.map((t, i) => `H2 Track ${i + 1} - ${t.name}`)]),
    songHeadings.join(' | '));

const trackShapes = await page.evaluate(panelSelector => {
    const panel = document.querySelector(panelSelector);
    const rowText = li => li.querySelector(':scope > details > summary')?.textContent ?? li.textContent;
    return [...panel.querySelectorAll('h2')].filter(h => h.textContent.startsWith('Track ')).map(h2 => {
        const list = h2.nextElementSibling;
        const rows = [...list.querySelectorAll(':scope > li')];
        const chordRow = rows.find(li => rowText(li).startsWith('Chord Symbols'));
        const chordRegion = chordRow?.querySelector(':scope > details');
        const region = list.nextElementSibling;
        return {
            name: h2.textContent,
            rows: rows.map(rowText),
            chordRegion: chordRegion ? { open: chordRegion.open, onlyChild: chordRow.childNodes.length === 1 } : null,
            chords: [...(chordRegion?.querySelectorAll(':scope > ul > li summary') ?? [])].map(s => s.textContent),
            regionSummary: region?.tagName === 'DETAILS' ? region.querySelector(':scope > summary').textContent : null,
            otherRegions: [...panel.querySelectorAll('details:not(details details)')]
                .filter(d => !d.closest('li'))
                .map(d => d.querySelector(':scope > summary').textContent)
                .filter(text => /^(Chord Symbols|Measures -|Audio Track)/.test(text))
        };
    });
}, VISIBLE_PANEL);

meta.tracks.forEach((expected, t) => {
    const shown = trackShapes[t];
    console.log(`  ${shown.name}`);
    const wantedRow = expected.chords.length === 0
        ? 'Chord Symbols - none; the file prints no chord symbols over this part'
        : `Chord Symbols - ${expected.chords.length}`;
    check('  Chord Symbols is the last row of the details', shown.rows.at(-1) === wantedRow, shown.rows.at(-1));
    if (expected.chords.length > 0) {
        check('  Chord Symbols is a region of its own, collapsed', shown.chordRegion?.onlyChild && shown.chordRegion.open === false,
            JSON.stringify(shown.chordRegion));
    }
    check('  it lists the printed chords in order',
        shown.chords.join(' ') === expected.chords.map(c => c.name).join(' '), shown.chords.join(' '));
    const n = expected.measures.length;
    check('  then one region, Measures and Playback',
        shown.regionSummary === `Measures and Playback - ${n} measure${n === 1 ? '' : 's'}`, shown.regionSummary);
});
check('no Chord Symbols, Measures or Audio Track disclosures are left', trackShapes[0].otherRegions.length === 0,
    trackShapes[0].otherRegions.join(', '));

// The first track with notes and sections is the one practised on.
const trackIndex = meta.tracks.findIndex(track => track.measures.some(m => m.section)) >= 0
    ? meta.tracks.findIndex(track => track.measures.some(m => m.section)) : 0;
const track = meta.tracks[trackIndex];
const barCount = track.measures.length;
console.log(`\n=== The region of ${track.name}, ${barCount} measures ===`);

// Everything below acts on this region, through the page.
await page.evaluate(({ panelSelector, trackIndex }) => {
    const regions = document.querySelectorAll(`${panelSelector} details.track-region`);
    window.__region = regions[trackIndex];
    window.__region.open = true;
}, { panelSelector: VISIBLE_PANEL, trackIndex });
await pause(300);

const region = () => page.evaluate(() => {
    const r = window.__region;
    const text = selector => r.querySelector(selector)?.textContent ?? null;
    const byLabel = start => [...r.querySelectorAll('label')].find(l => l.textContent.startsWith(start));
    const control = start => document.getElementById(byLabel(start)?.htmlFor);
    const section = control('Section');
    return {
        headings: [...r.querySelectorAll('h1, h2, h3, h4, h5, h6')].map(h => `${h.tagName} ${h.textContent}`),
        keysNote: [...r.querySelectorAll('h3')].find(h => h.textContent === 'Playback Controls')?.nextElementSibling?.textContent ?? null,
        firstButtons: [...([...r.querySelectorAll('h4, h5')].find(h => /^Measure \d/.test(h.textContent))
            ?.nextElementSibling?.querySelectorAll('button') ?? [])].map(b => b.textContent),
        measureButtonCount: r.querySelectorAll('button[data-measure]').length,
        stopButtons: [...r.querySelectorAll('button[data-measure]')].map(b => b.textContent).filter(t => t.startsWith('Stop')),
        play: { text: r.querySelector('.audio-track button[aria-pressed]').textContent,
            pressed: r.querySelector('.audio-track button[aria-pressed]').getAttribute('aria-pressed') },
        summary: text('.audio-track details > summary'),
        first: control('First measure').value,
        last: control('Last measure').value,
        tempo: control('Tempo').value,
        times: control('Times to play').value,
        loop: control('Loop').checked,
        countIn: control('Count in,').checked,
        eachPassHidden: control('Count in before every repeat').closest('p').hidden,
        section: section ? { value: section.value, text: section.selectedOptions[0].textContent,
            options: [...section.options].map(o => o.textContent) } : null,
        announce: r.querySelector('p[aria-live="polite"]:not([role])').textContent,
        status: r.querySelector('p[role="status"]').textContent,
        error: r.querySelector('p[role="alert"]').textContent,
        controls: [...r.querySelectorAll('.audio-track .button-row button')].map(b => b.textContent),
        controlRows: [...r.querySelectorAll('.audio-track .button-row')]
            .map(row => [...row.querySelectorAll('button')].map(b => b.textContent).join(', ')),
        tempoRowAfterTempo: r.querySelector('.audio-track p:has(input[type="number"]) + .button-row') !== null
    };
});
const clickInRegion = name => page.evaluate(name => {
    const button = [...window.__region.querySelectorAll('button')].find(b => b.textContent === name);
    if (!button) throw new Error(`No button "${name}".`);
    button.focus();
    button.click();
}, name);
const press = async key => { await page.keyboard.press(key); await pause(150); };
// Empties the announcement line, so that whether anything was said after it can be told.
const clearAnnounce = () => page.evaluate(() => {
    window.__region.querySelector('p[aria-live="polite"]:not([role])').textContent = '';
});
const waitPlaying = async () => {
    for (let i = 0; i < 100; i++) {
        if ((await region()).play.pressed === 'true') return true;
        await pause(100);
    }
    return false;
};

let r = await region();
// A song with sections has a level 4 heading for each, and its measures at level 5; one without has
// its measures at level 4 (docs/progression-sections.md).
const measureHeadings = r.headings.filter(h => /^H[45] Measure \d/.test(h));
const sectionHeadings = r.headings.filter(h => h.startsWith('H4 ') && !/^H4 Measure \d/.test(h));
const measureLevel = sectionHeadings.length > 0 ? 'H5' : 'H4';
console.log(`  ${sectionHeadings.length} section headings: ${sectionHeadings.join(' | ')}`);
check('headings: Playback Settings, Playback Controls, Measures, all h3, then the sections and measures',
    r.headings[0] === 'H3 Playback Settings' && r.headings[1] === 'H3 Playback Controls' &&
    r.headings[2] === `H3 Measures - ${barCount}` && measureHeadings.length === barCount &&
    r.headings.length === barCount + 3 + sectionHeadings.length &&
    (sectionHeadings.length === 0 || r.headings[3] === sectionHeadings[0]),
    r.headings.slice(0, 5).join(' | '));
check('measure headings are h5 under a section, or h4 without, and read as before',
    measureHeadings.every(h => h.startsWith(measureLevel)) && measureHeadings[0].startsWith(`${measureLevel} Measure 1`),
    measureHeadings[0]);
check('Playback Controls starts by saying how to reach the keys', r.keysNote === 'Type ? for keyboard commands.', r.keysNote);
check('each measure has Play and Add buttons naming it', r.measureButtonCount === barCount * 2 &&
    r.firstButtons.join(' | ') === 'Play measure 1 | Add measure 1 to selection', r.firstButtons.join(' | '));
check('Playback Controls: Play and Where Am I; the tempo; then the moves',
    r.controlRows.join(' / ') === 'Play, Where Am I / Slower, Faster, Default Tempo / ' +
    'Restart Selection, Previous Measure, Next Measure, Start of Measure', r.controlRows.join(' / '));
check('no tempo buttons after the Tempo field', !r.tempoRowAfterTempo);
check('no Create Track button, no printed key list', !r.controls.includes('Create Track') &&
    !r.headings.some(h => /Keyboard Control/.test(h)));
// Count in before every repeat is always shown since 2026-11-12 (docs/one-player.md, decision 1).
check('starts: whole song, count in on, once, loop off', r.summary === 'Measures to Play - Entire Song' &&
    r.countIn && r.times === '1' && !r.loop && !r.eachPassHidden,
    `${r.summary}, count in ${r.countIn}, times ${r.times}, loop ${r.loop}, each pass hidden ${r.eachPassHidden}`);
if (r.section) {
    console.log(`  sections: ${r.section.options.join(' | ')}`);
    check('Section dropdown starts at Entire Song', r.section.text === 'Entire Song');
}

console.log('\n=== Loop ===');
await clickInRegion('Play'); // focus somewhere in the region first, for the keys
await waitPlaying();
await press('l');
r = await region();
check('l turns Loop on and says so', r.loop && r.announce === 'Loop on', `${r.loop} "${r.announce}"`);

console.log('\n=== A measure on its own leaves the track alone ===');
// Paused, then back to the top, so the place is exact.
await press(' ');
await clickInRegion('Restart Selection');
for (let i = 0; i < 4; i++) await press('ArrowRight');
await press('b');
r = await region();
check('the track is paused at measure 5', r.play.pressed === 'false' && r.announce.startsWith(`Measure 5 of ${barCount}`), r.announce);
await clearAnnounce();
await clickInRegion('Play measure 3');
check('Play measure 3 plays', await waitPlaying());
r = await region();
check('its button becomes Stop measure 3, and nothing is said', r.stopButtons.join() === 'Stop measure 3' && r.announce === '',
    `${r.stopButtons.join()} "${r.announce}"`);
await press('b');
r = await region();
check('it plays on its own, and says so', r.announce.startsWith('Measure 3 on its own'), r.announce);
check('the selection is untouched', r.summary === 'Measures to Play - Entire Song' && r.first === '1' && r.last === String(barCount),
    `${r.summary}, fields ${r.first}-${r.last}`);
await clickInRegion('Play measure 7');
await waitPlaying();
await press('b');
r = await region();
check('another measure takes its place', r.announce.startsWith('Measure 7 on its own'), r.announce);
check('only its button is Stop', r.stopButtons.join() === 'Stop measure 7', r.stopButtons.join());
await press(' ');
r = await region();
check('spaceBar stops the measure, and says so', r.play.pressed === 'false' && r.announce === 'Stopped measure 7.' &&
    r.stopButtons.length === 0, `${r.play.pressed} "${r.announce}" ${r.stopButtons.join()}`);
await press(' ');
await waitPlaying();
r = await region();
check('spaceBar again goes back to the track, and says where', r.announce === 'Back to the track at measure 5.', r.announce);
await press('b');
r = await region();
check('which is where it was', r.announce.startsWith(`Measure 5 of ${barCount}`), r.announce);
await clickInRegion('Play measure 3');
await waitPlaying();
await press('ArrowRight');
r = await region();
check('rightArrow from a measure goes back to the track, a measure on, still playing, and says so',
    r.play.pressed === 'true' && r.announce === 'Back to the track at measure 6.', `${r.play.pressed} "${r.announce}"`);
await clickInRegion('Play measure 9');
await waitPlaying();
await press('ArrowUp');
r = await region();
check('upArrow from a measure restarts the selection', r.play.pressed === 'true' && r.announce === 'Back to the track at measure 1.',
    r.announce);
await clickInRegion('Play measure 9');
await waitPlaying();
await clearAnnounce();
await clickInRegion('Stop measure 9');
r = await region();
check('Stop measure 9 stops it, becomes Play again, and says nothing',
    r.play.pressed === 'false' && r.stopButtons.length === 0 && r.announce === '', `${r.play.pressed} "${r.announce}"`);
await press(' ');
await waitPlaying();
r = await region();
check('spaceBar after it goes back to the track, and says so', /^Back to the track at measure \d+\.$/.test(r.announce), r.announce);
await clearAnnounce();
await press(' ');
await press(' ');
await waitPlaying();
r = await region();
// Pausing says where it stopped since Joel chose it at the end of stage 3 of docs/one-player.md;
// playing again adds nothing.
check('pausing the track says where it stopped, and playing says nothing', /^Paused at measure \d+\.$/.test(r.announce), r.announce);
await press('n');
await press('a');
r = await region();
check('n and a do nothing now', r.summary === 'Measures to Play - Entire Song', r.summary);

console.log('\n=== Adding measures ===');
await clickInRegion('Add measure 3 to selection');
r = await region();
check('Add measure 3 with the whole song selected selects it alone, stops, and does not play',
    r.summary === 'Measures to Play - 3' && r.first === '3' && r.last === '3' && r.play.pressed === 'false',
    `${r.summary}, fields ${r.first}-${r.last}, pressed ${r.play.pressed}`);
check('and says what the track is', r.announce === 'Selection started over. Audio track is now measure 3.', r.announce);
if (r.section) check('the dropdown shows the measure itself', r.section.text === 'Measures 3', r.section.text);
await clickInRegion('Add measure 5 to selection');
r = await region();
check('Add measure 5 fills in measure 4: 3 to 5, and says so', r.summary === 'Measures to Play - 3 to 5' &&
    r.announce === 'Audio track is now measures 3 through 5.', `${r.summary} "${r.announce}"`);
await clickInRegion('Play measure 8');
await waitPlaying();
r = await region();
check('Play measure 8 leaves 3 to 5 selected', r.summary === 'Measures to Play - 3 to 5', r.summary);
await clickInRegion('Stop measure 8');
await clickInRegion('Add measure 8 to selection');
r = await region();
check('Add measure 8 stretches it: 3 to 8, without playing', r.summary === 'Measures to Play - 3 to 8' &&
    r.play.pressed === 'false' && r.announce === 'Audio track is now measures 3 through 8.', `${r.summary} "${r.announce}"`);
await clickInRegion('Play');
await waitPlaying();
await clickInRegion('Add measure 1 to selection');
r = await region();
check('Add measure 1 while the track plays stretches it back to 1 to 8, and stops it', r.summary === 'Measures to Play - 1 to 8' &&
    r.play.pressed === 'false' && r.announce === 'Audio track is now measures 1 through 8.', `${r.summary} ${r.play.pressed}`);
await clickInRegion('Add measure 5 to selection');
r = await region();
check('Add measure 5, already inside 1 to 8, makes measure 5 the whole track, and says so',
    r.summary === 'Measures to Play - 5' && r.first === '5' && r.last === '5' && r.announce === 'Selection started over. Audio track is now measure 5.',
    `${r.summary} "${r.announce}"`);
await clickInRegion('Add measure 5 to selection');
r = await region();
check('adding it again changes nothing, so it does not say it started over',
    r.summary === 'Measures to Play - 5' && r.announce === 'Audio track is now measure 5.', `${r.summary} "${r.announce}"`);
await clickInRegion('Add measure 1 to selection');
await clickInRegion('Add measure 8 to selection');
r = await region();
check('adding the old ends back gives 1 to 8 again', r.summary === 'Measures to Play - 1 to 8', r.summary);
await clickInRegion('Add measure 1 to selection');
r = await region();
check('Add on the first measure resets to it too', r.summary === 'Measures to Play - 1', r.summary);
await clickInRegion('Add measure 8 to selection');
await clickInRegion('Play');
await waitPlaying();
await press('b');
r = await region();
check('Play then plays it; b says where it is against the selection', /^Measure \d+ of measures 1 through 8, (.+, )?beat \d+, play \d+$/.test(r.announce), r.announce);

console.log('\n=== Tempo ===');
const songTempo = Number(r.tempo);
await press('s');
r = await region();
check('s is 5 slower and says so', Number(r.tempo) === songTempo - 5 && r.announce === `${songTempo - 5} BPM`, `${r.tempo} "${r.announce}"`);
await clickInRegion('Faster');
await clickInRegion('Faster');
r = await region();
check('Faster twice is 5 above the song', Number(r.tempo) === songTempo + 5, r.tempo);
await clickInRegion('Default Tempo');
r = await region();
check('Default Tempo goes back', Number(r.tempo) === songTempo && r.announce === `Default tempo, ${songTempo} BPM`, r.announce);
check('still playing through the tempo changes', r.play.pressed === 'true');

console.log('\n=== Fields and sections ===');
await page.evaluate(() => {
    const control = start => document.getElementById([...window.__region.querySelectorAll('label')]
        .find(l => l.textContent.startsWith(start)).htmlFor);
    control('First measure').value = '2';
    control('First measure').dispatchEvent(new Event('change'));
});
r = await region();
check('a field change stops and reports', r.summary === 'Measures to Play - 2 to 8' && r.play.pressed === 'false' &&
    r.status === 'Measures 2 to 8. Press Play.', `${r.summary} / ${r.status}`);
if (r.section) {
    const sections = track.measures.map((m, i) => ({ name: m.section, first: i + 1 })).filter(s => s.name);
    const pick = sections[0];
    const pickEnd = sections[1] ? sections[1].first - 1 : barCount;
    await page.evaluate(() => {
        const select = document.getElementById([...window.__region.querySelectorAll('label')]
            .find(l => l.textContent === 'Section').htmlFor);
        select.value = 'section-0';
        select.dispatchEvent(new Event('change'));
    });
    r = await region();
    const span = pick.first === pickEnd ? `${pick.first}` : `${pick.first} to ${pickEnd}`;
    check(`choosing ${pick.name} fills the fields`, r.first === String(pick.first) && r.last === String(pickEnd) &&
        r.summary === `Measures to Play - ${span}, ${pick.name}` && !r.section.options.some(o => o.startsWith('Measures ')),
        `${r.first}-${r.last} ${r.summary}`);
    await page.evaluate(() => {
        const select = document.getElementById([...window.__region.querySelectorAll('label')]
            .find(l => l.textContent === 'Section').htmlFor);
        select.value = 'all';
        select.dispatchEvent(new Event('change'));
    });
    r = await region();
    check('Entire Song selects everything', r.first === '1' && r.last === String(barCount) && r.summary === 'Measures to Play - Entire Song');
}

console.log('\n=== From the whole song ===');
await page.evaluate(barCount => {
    const control = start => document.getElementById([...window.__region.querySelectorAll('label')]
        .find(l => l.textContent.startsWith(start)).htmlFor);
    control('First measure').value = '1';
    control('First measure').dispatchEvent(new Event('change'));
    control('Last measure').value = String(barCount);
    control('Last measure').dispatchEvent(new Event('change'));
}, barCount);
await clickInRegion('Add measure 4 to selection');
await clickInRegion('Play measure 6');
r = await region();
check('Add measure 4 selects it, and Play measure 6 leaves it', r.summary === 'Measures to Play - 4', r.summary);
await clickInRegion('Restart Selection');
await press('b');
r = await region();
check('Restart Selection goes back to measure 4', r.summary === 'Measures to Play - 4' && r.announce.startsWith('Measure 4,'), r.announce);

console.log('\n=== Shorter beat descriptions rebuild the song ===');
// The song's panel is built again, and the region is carried across with its measures redone, so a
// track being played keeps playing.
await clickInRegion('Play measure 4');
await waitPlaying();
const beforeBeats = await page.evaluate(() => [...window.__region.querySelectorAll(':is(h4, h5) + .button-row + ul')].map(ul => ul.textContent).join('|').length);
await page.evaluate(() => {
    const box = document.getElementById('settings-terse-beats-checkbox');
    box.checked = !box.checked;
    box.dispatchEvent(new Event('change'));
});
await pause(800);
const rebuilt = await page.evaluate(() => ({
    same: document.contains(window.__region),
    open: window.__region.open,
    measures: [...window.__region.querySelectorAll('h4, h5')].filter(h => /^Measure \d/.test(h.textContent)).length,
    buttons: window.__region.querySelectorAll('button[data-measure]').length,
    lastBeat: [...window.__region.querySelectorAll(':is(h4, h5) + .button-row + ul')].map(ul => ul.textContent).join('|').length
}));
r = await region();
check('the region is the same one, still open and playing', rebuilt.same && rebuilt.open && r.play.pressed === 'true',
    `${rebuilt.same} ${rebuilt.open} ${r.play.pressed}`);
check('its measures were redone, buttons and all', rebuilt.measures === barCount && rebuilt.buttons === barCount * 2 &&
    rebuilt.lastBeat !== beforeBeats, `"${beforeBeats}" -> "${rebuilt.lastBeat}"`);
await clickInRegion('Add measure 2 to selection');
check('the new measure buttons work', (await region()).summary === 'Measures to Play - 2 to 4');
await page.evaluate(() => {
    const box = document.getElementById('settings-terse-beats-checkbox');
    box.checked = !box.checked;
    box.dispatchEvent(new Event('change'));
});
await pause(500);

console.log('\n=== Playback Keys dialog ===');
await clickInRegion('Play measure 2');
await press('Shift+Slash');
const dialog = await page.evaluate(() => {
    const d = document.getElementById('playback-keys-dialog');
    return { open: d.open, items: d.querySelectorAll('li').length, first: d.querySelector('li')?.textContent,
        link: d.querySelector('a')?.textContent, title: document.title };
});
check('? opens it, listing the keys', dialog.open && dialog.items === 12 && dialog.first === 'spaceBar: play and pause.',
    `${dialog.open} ${dialog.items} "${dialog.first}"`);
check('the window title names it', dialog.title.endsWith('Playback Keys dialog'), dialog.title);
await page.keyboard.press('Escape');
await pause(150);
check('escape closes it and focus goes back', await page.evaluate(() =>
    !document.getElementById('playback-keys-dialog').open && document.activeElement?.textContent === 'Stop measure 2'));
await press('Shift+Slash');
await page.evaluate(() => document.querySelector('#playback-keys-dialog a').click());
await pause(500);
check('the Features link closes it and opens Features', await page.evaluate(() =>
    !document.getElementById('playback-keys-dialog').open) && /Features$/.test(await currentItemName(page)),
    await currentItemName(page));

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
await close();
process.exit(failures === 0 ? 0 : 1);
