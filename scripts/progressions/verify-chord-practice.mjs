// Verifies the Chord Practice dialog and the tab it opens, against the real app.
//
// Asserts on structure, labelling and scheduling rather than on anything visual: that every key
// offered is one the level can actually play, that each chord is a collapsed region with only its
// name as the summary, that a chord with no fingering says so inside, and that the spoken name of
// a chord is scheduled on the last beat of the bar before it.

const APP_DIR = `${import.meta.dirname}/../..`.replace(/\\/g, '/');
import { launchApp, runMenuCommand } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};

// On a scratch profile, so nothing here reaches the real settings or recent files.
const { app, page, close } = await launchApp();

await runMenuCommand(page, 'chord-practice');
await page.waitForTimeout(3000);

console.log('=== The dialog ===');
const dialog = await page.evaluate(() => {
    const element = document.getElementById('chord-practice-dialog');
    const controls = [...element.querySelectorAll('select, input, button')];
    return {
        open: element.open,
        focusInside: element.contains(document.activeElement),
        levels: [...document.getElementById('chord-practice-level-select').options].map(o => o.value),
        keys: [...document.getElementById('chord-practice-key-select').options].map(o => o.textContent),
        prose: [...element.querySelectorAll('p')].filter(p => !p.querySelector('label') && !p.id).length,
        speechNoteHidden: document.getElementById('chord-practice-speech-note').hidden,
        speechNote: document.getElementById('chord-practice-speech-note').textContent,
        speakDisabled: document.getElementById('chord-practice-speak-checkbox').disabled,
        unlabelled: controls.filter(el => el.tagName === 'BUTTON'
            ? !el.textContent.trim()
            : !document.querySelector(`label[for="${el.id}"]`) && !el.getAttribute('aria-label')
        ).map(el => el.id || el.tagName)
    };
});
check('dialog is open and focused', dialog.open && dialog.focusInside);
check('three levels offered', dialog.levels.length === 3, dialog.levels.join(', '));
check('every control is labelled', dialog.unlabelled.length === 0, dialog.unlabelled.join(', '));
check('no explanatory text, only controls (explanations are in Features)', dialog.prose === 0, `${dialog.prose} paragraphs`);
check('the speech note shows only when the recordings are missing', dialog.speechNoteHidden === !dialog.speakDisabled);
console.log(`  speech: ${dialog.speakDisabled ? 'disabled' : 'available'} -- ${dialog.speechNote}`);

console.log(`\n  beginner keys (${dialog.keys.length}): ${dialog.keys.join(', ')}`);
check('beginner offers fewer than all 24 key and mode pairs', dialog.keys.length < 24,
    `${dialog.keys.length}`);
check('C major is offered at beginner level', dialog.keys.includes('C major'));
check('C# major is not offered at beginner level', !dialog.keys.includes('C# major'));

await page.selectOption('#chord-practice-level-select', 'advanced');
await page.waitForTimeout(500);
const advancedKeys = await page.evaluate(() =>
    [...document.getElementById('chord-practice-key-select').options].map(o => o.textContent));
check('advanced offers every key and mode', advancedKeys.length === 24, `${advancedKeys.length}`);
await page.selectOption('#chord-practice-level-select', 'beginner');
await page.waitForTimeout(300);

console.log('\n=== Borrowing is offered and reaches the tab ===');
const borrowing = await page.evaluate(() =>
    [...document.getElementById('chord-practice-borrowing-select').options]
        .map(o => ({ value: o.value, selected: o.selected })));
console.log(`  tiers: ${borrowing.map(b => b.value).join(', ')}`);
check('three borrowing tiers offered', borrowing.length === 3, borrowing.map(b => b.value).join(','));
check('occasional is the default', borrowing.find(b => b.selected)?.value === 'occasional',
    borrowing.find(b => b.selected)?.value);

// Advanced in C major with frequent borrowing, long enough that something is very likely to fire.
await page.selectOption('#chord-practice-level-select', 'advanced');
await page.waitForTimeout(400);
await page.selectOption('#chord-practice-key-select', 'C|major');
await page.selectOption('#chord-practice-borrowing-select', 'frequent');
await page.fill('#chord-practice-count-input', '16');
await page.click('#chord-practice-generate-button');
await page.waitForTimeout(1500);

const borrowedTab = await page.evaluate(() => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    const meta = [...[...panel.querySelectorAll('ul:not(.chord-progression)')]
        .find(ul => !ul.closest('details')).querySelectorAll('li')].map(li => li.textContent);
    const rows = [...panel.querySelectorAll('ul.chords-used > li > details')].map(d => ({
        name: d.querySelector('summary').textContent,
        rows: [...d.querySelectorAll('li')].map(li => li.textContent)
    }));
    return { meta, rows };
});
const borrowedRows = borrowedTab.rows.filter(r => r.rows.some(x => x.startsWith('From outside the key')));
console.log(`  ${borrowedTab.meta.find(m => m.startsWith('Chords from outside the key'))}`);
console.log(`  chords: ${borrowedTab.rows.map(r => r.name).join('  ')}`);
check('the metadata names the borrowing setting',
    borrowedTab.meta.some(m => /Chords from outside the key - Frequent/.test(m)),
    borrowedTab.meta.find(m => m.startsWith('Chords from outside')));
check('at least one chord came from outside the key', borrowedRows.length > 0,
    `${borrowedRows.length}`);
if (borrowedRows.length > 0) {
    const first = borrowedRows[0];
    console.log(`  ${first.name}: ${first.rows.find(x => x.startsWith('From outside the key'))}`);
    check('a borrowed chord explains itself inside, not on its name',
        !/outside|borrow/i.test(first.name), first.name);
    const pointer = first.rows.find(x => x.startsWith('Points at'));
    if (pointer) console.log(`  ${pointer}`);
}

// Generating closed the dialog, so the sections below have to open it again before they can set
// anything. Everything after this point expects beginner, C major and no borrowing.
await runMenuCommand(page, 'chord-practice');
await page.waitForTimeout(1200);
await page.selectOption('#chord-practice-borrowing-select', 'none');
await page.selectOption('#chord-practice-level-select', 'beginner');
await page.waitForTimeout(400);

console.log('\n=== Generating opens a tab ===');
await page.selectOption('#chord-practice-key-select', 'C|major');
await page.fill('#chord-practice-beats-input', '4');
    await page.selectOption('#chord-practice-beat-unit-select', '4');
await page.fill('#chord-practice-tempo-input', '70');
await page.fill('#chord-practice-count-input', '8');
await page.setChecked('#chord-practice-speak-checkbox', true).catch(() => {});
await page.click('#chord-practice-generate-button');
await page.waitForTimeout(1500);

const tab = await page.evaluate(() => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    if (!panel) return null;
    // Only the chord rows, which are the one list carrying that class.
    const details = [...panel.querySelectorAll('ul.chords-used > li > details')];
    return {
        dialogClosed: !document.getElementById('chord-practice-dialog').open,
        tabName: document.querySelector('#open-items-list button[aria-current="true"]')?.textContent,
        headings: [...panel.querySelectorAll('h2, h3')].map(h => `${h.tagName}: ${h.textContent}`),
        // The metadata list: the only plain list outside a chord's own disclosure.
        summaryItems: [...[...panel.querySelectorAll('ul:not(.chord-progression)')]
            .find(ul => !ul.closest('details')).querySelectorAll('li')].map(li => li.textContent),
        buttons: [...panel.querySelectorAll('button')].map(b => b.textContent),
        liveRegions: [...panel.querySelectorAll('[aria-live]')].length,
        chordCount: panel.querySelectorAll('ul.progression-list > li').length,
        progressionNames: [...panel.querySelectorAll('ul.progression-list > li')].map(li => li.firstChild.textContent.trim()),
        progressionHasDetails: panel.querySelectorAll('ul.progression-list details').length,
        summaries: details.map(d => d.querySelector('summary').textContent),
        // Collapsed content must stay out of the accessibility tree, which is what keeps the
        // progression readable as a plain list of chord names.
        allCollapsed: details.every(d => !d.open),
        firstDetailRows: [...details[0].querySelectorAll('li')].map(li => li.textContent)
    };
});

check('a tab opened and the dialog closed', tab !== null && tab.dialogClosed);
console.log(`  tab: ${tab.tabName}`);
console.log(`  headings: ${tab.headings.join(' | ')}`);
// The same shape as a song track's playback: Playback Settings, then Playback Controls, last. How
// many distinct chords a run produces varies, so the counts are matched rather than spelled out.
const headingShape = tab.headings.map(h => h.replace(/\(\d+[^)]*\)/, '(n)')).join(' | ');
check('the sections are laid out in order',
    headingShape ===
    'H2: Chord Practice - C major | H3: Metadata | H3: Chords Used (n) | H3: Progression (n) | ' +
    'H3: Playback Settings | H3: Playback Controls',
    headingShape);
check('playback has a transport', tab.buttons.includes('Play'), tab.buttons.join(', '));
check('there is a live region for playback state', tab.liveRegions >= 1);

console.log(`  summary: ${tab.summaryItems.join(' | ')}`);
check('no seed is stated', !tab.summaryItems.some(row => /seed/i.test(row)),
    tab.summaryItems.join(' | '));
check('no button offers to copy a seed', !tab.buttons.some(b => /seed/i.test(b)), tab.buttons.join(', '));
// Tempo is no longer in the summary: it is adjustable during playback, so it lives in a field
// where it can be changed and read back rather than in text that would go stale.
check('the time signature is stated', tab.summaryItems.some(r => r.includes('4/4')),
    tab.summaryItems.join(' | '));

console.log(`\n  chords used: ${tab.summaries.join('  ')}`);
console.log(`  progression: ${tab.progressionNames.join('  ')}`);
check('the progression lists all eight measures', tab.chordCount === 8, `${tab.chordCount}`);
// The fingerings live once in Chords Used; repeating them per measure would mean reading the same
// shape four times to get through eight measures.
check('the progression is names only, with nothing to expand',
    tab.progressionHasDetails === 0, `${tab.progressionHasDetails} disclosures`);
// Beginner's F is the small F, which Chords Used names as a voicing.
const listedAs = name => (name === 'F' ? 'F, voicing 3' : name);
check('every distinct chord in the progression appears in Chords Used',
    [...new Set(tab.progressionNames)].every(name => tab.summaries.includes(listedAs(name))),
    `${[...new Set(tab.progressionNames)].join(', ')} against ${tab.summaries.join(', ')}`);
check('Chords Used lists each chord once', tab.summaries.length === new Set(tab.summaries).size,
    tab.summaries.join(', '));
check('every chord is collapsed', tab.allCollapsed);
check('a summary is the chord name and nothing else, but for the small F',
    tab.summaries.every(s => s === listedAs('F') || (s !== 'F' && /^[A-G](#|b)?[^\s]*$/.test(s))), tab.summaries.join(', '));
console.log(`  first chord details: ${tab.firstDetailRows.join(' | ')}`);
check('the details carry the fingering or say it is missing',
    tab.firstDetailRows.some(r => r.startsWith('String ')) ||
    tab.firstDetailRows.some(r => r.includes('no fingering configured')));

console.log('\n=== A chord with no fingering says so inside, not on its name ===');
const unfingered = await page.evaluate(() => {
    // Generated at the advanced level, which admits chords the library has no shape for.
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    return [...panel.querySelectorAll('ul.chords-used > li > details')].map(d => ({
        summary: d.querySelector('summary').textContent,
        rows: [...d.querySelectorAll('li')].map(li => li.textContent)
    }));
});
const missing = unfingered.filter(d => d.rows.some(r => r.includes('no fingering configured')));
console.log(`  chords without a fingering in this progression: ${missing.length}`);
check('no summary mentions a missing fingering',
    unfingered.every(d => !/fingering/i.test(d.summary)),
    unfingered.map(d => d.summary).join(', '));

console.log('\n=== Spoken names land on the last beat of the previous bar ===');
const timing = await page.evaluate(async () => {
    window.__starts = [];
    const realStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
        window.__starts.push({ when, hasDuration: duration !== undefined, channels: this.buffer?.numberOfChannels });
        return realStart.call(this, when, offset, duration);
    };
    return true;
});
check('instrumentation installed', timing === true);

// One button toggles: it reads Play, then Pause once running.
const clickTransport = () => page.evaluate(() => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    [...panel.querySelectorAll('button')].find(b => /^(Play|Pause)$/.test(b.textContent)).click();
});
await clickTransport();
await page.waitForTimeout(9000);
await clickTransport();

const starts = await page.evaluate(() => window.__starts);
// Speech sources are the only ones started with an explicit duration.
const speech = starts.filter(s => s.hasDuration);
const secondsPerBeat = 60 / 70;
console.log(`  buffers scheduled: ${starts.length}, of which spoken names: ${speech.length}`);
check('something was scheduled', starts.length > 0);
if (speech.length >= 2) {
    const gaps = speech.slice(1).map((s, i) => s.when - speech[i].when);
    const expected = 4 * secondsPerBeat;
    console.log(`  gaps between spoken names: ${gaps.map(g => g.toFixed(2)).join(', ')} s ` +
        `(one bar at 70 bpm in 4/4 is ${expected.toFixed(2)} s)`);
    check('spoken names are one bar apart',
        gaps.every(g => Math.abs(g - expected) < 0.05), gaps.map(g => g.toFixed(3)).join(', '));
} else {
    console.log('  (speech unavailable or off; the timing assertion needs it)');
}

console.log('\n=== Transport matches the audio track ===');
const panelState = () => page.evaluate(() => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    const play = [...panel.querySelectorAll('button')].find(b => /^(Play|Pause)$/.test(b.textContent));
    return {
        playLabel: play.textContent,
        pressed: play.getAttribute('aria-pressed'),
        announcement: panel.querySelector('[aria-live]').textContent,
        // A track's controls since progressions moved to the audio track player, picked by id.
        tempo: panel.querySelector('input[id^="audio-track-tempo-input"]').value,
        repeats: panel.querySelector('input[id^="audio-track-times-input"]').value,
        loop: panel.querySelector('input[id^="audio-track-loop-checkbox"]').checked,
        metronome: panel.querySelector('input[id^="audio-track-metronome-checkbox"]').checked
    };
});

const controls = await page.evaluate(() => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    const labelled = [...panel.querySelectorAll('input, select')].every(el =>
        panel.querySelector(`label[for="${el.id}"]`));
    const listStyle = getComputedStyle(panel.querySelector('ul.chord-progression')).listStyleType;
    const headingNamed = text => [...panel.querySelectorAll('h3')].find(h => h.textContent === text);
    const after = (heading, until) => {
        const found = [];
        for (let el = heading?.nextElementSibling; el && el !== until && el.tagName !== 'H3'; el = el.nextElementSibling) found.push(el);
        return found;
    };
    const settings = after(headingNamed('Playback Settings'));
    const controlsHeading = headingNamed('Playback Controls');
    const controlsAfter = after(controlsHeading);
    const labelOf = el => panel.querySelector(`label[for="${el.id}"]`)?.textContent;
    return {
        buttons: [...panel.querySelectorAll('button')].map(b => b.textContent),
        labelled, listStyle,
        settings: settings.filter(el => el.tagName === 'P').map(p => p.querySelector('input, select')).filter(Boolean).map(labelOf),
        measuresSummary: settings.find(el => el.tagName === 'DETAILS')?.querySelector('summary')?.textContent ?? null,
        keysNote: controlsHeading?.nextElementSibling?.textContent ?? null,
        controlRows: controlsAfter.filter(el => el.classList.contains('button-row'))
            .map(row => [...row.querySelectorAll('button')].map(b => b.textContent).join(', ')),
        plainLists: controlsAfter.filter(el => el.tagName === 'UL').length,
        countIn: panel.querySelector('input[id^="audio-track-count-in-checkbox"]')?.checked ?? null,
        eachPassHidden: panel.querySelector('input[id^="audio-track-count-in-each-pass-checkbox"]')?.closest('p').hidden ?? null
    };
});
check('the chord list carries no bullet or number', controls.listStyle === 'none',
    controls.listStyle);
check('the panel has tempo, repeats and metronome, all labelled', controls.labelled);
console.log(`  settings: ${controls.settings.join(' | ')}`);
// A track's, since progressions moved to the audio track player (docs/one-player.md, stage 3),
// with the pattern and Feel after the tempo.
check('Playback Settings: a track\'s, with pattern and feel after the tempo',
    controls.settings.join(' | ') === 'Tempo in beats per minute, 15 to 300 | Time signature | Strumming pattern | Feel | ' +
    'Speak the next measure | Metronome | Count in, one measure of clicks before playing starts | ' +
    'Times to play, 1 to 50 | Loop | Count in before every repeat | Number of beats to count in',
    controls.settings.join(' | '));
check('then Measures to Play, collapsed, the whole progression',
    controls.measuresSummary === 'Measures to Play - Entire Progression', controls.measuresSummary);
check('Count in starts checked', controls.countIn === true, String(controls.countIn));
check('Count in before every repeat is always shown', controls.eachPassHidden === false);
check('Playback Controls starts by saying how to reach the keys', controls.keysNote === 'Type ? for keyboard commands.',
    controls.keysNote);
check('Playback Controls: Play and Where Am I; the tempo; then the moves',
    controls.controlRows.join(' / ') === 'Play, Where Am I / Slower, Faster, Default Tempo / ' +
    'Restart Selection, Previous Measure, Next Measure, Start of Measure', controls.controlRows.join(' / '));
check('no printed key list', controls.plainLists === 0, `${controls.plainLists} lists`);

console.log('\n=== The Playback Keys dialog ===');
await page.evaluate(() => document.querySelector('#item-panels > section:not([hidden])').focus());
await page.keyboard.press('Shift+Slash');
await page.waitForTimeout(300);
const keysDialog = await page.evaluate(() => {
    const d = document.getElementById('playback-keys-dialog');
    return { open: d.open, intro: d.querySelector('#playback-keys-intro').textContent,
        rows: [...d.querySelectorAll('li')].map(li => li.textContent) };
});
check('? opens it', keysDialog.open);
check('it is about the progression', keysDialog.intro === 'These keys play the progression.', keysDialog.intro);
check('thirteen keys, a track\'s, l included', keysDialog.rows.length === 13 && keysDialog.rows.includes('l: loop on or off.'),
    `${keysDialog.rows.length}: ${keysDialog.rows.map(r => r.split(':')[0]).join(' ')}`);
check('upArrow as a track\'s, and d worded for a progression',
    keysDialog.rows.includes('upArrow: back to the start of the selection, counting in again.') &&
    keysDialog.rows.some(r => r.startsWith('d: back to the default tempo: the progression\'s own')),
    keysDialog.rows.join(' | '));
check('the tempo keys name their step size',
    keysDialog.rows.includes('s: slower by 5 beats per minute.') && keysDialog.rows.includes('f: faster by 5 beats per minute.'));
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
check('escape closes it', await page.evaluate(() => !document.getElementById('playback-keys-dialog').open));

const eachPassHiddenAt = times => page.evaluate(times => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    const repeats = panel.querySelector('input[id^="audio-track-times-input"]');
    repeats.value = String(times);
    repeats.dispatchEvent(new Event('change'));
    return panel.querySelector('input[id^="audio-track-count-in-each-pass-checkbox"]').closest('p').hidden;
}, times);
check('Count in before every repeat stays when it plays once', await eachPassHiddenAt(1) === false);
check('and when it plays more than once', await eachPassHiddenAt(3) === false);
await eachPassHiddenAt(1);

// Focus the panel itself so the bare keys reach the transport.
await page.evaluate(() => {
    document.querySelector('#item-panels > section:not([hidden])').focus();
});

const press = async key => {
    await page.keyboard.press(key);
    await page.waitForTimeout(700);
    return panelState();
};

// The speech timing run above left the position partway in, so start from a known bar rather
// than assuming one.
await press('ArrowUp');

const afterB = await press('b');
console.log(`  B  -> ${afterB.announcement}`);
// The measure, its chords, the beat, and which time through only when it plays more than once
// (docs/one-player.md, decision 8).
check('B announces the measure, the chord, the beat, and which time through while Loop is on',
    /^Measure 1 of 8, [A-G][^,]*, beat 1, play 1$/.test(afterB.announcement), afterB.announcement);

// Moving around is silent, as in the audio track. Where a seek landed is confirmed with B, which
// is the key that exists to ask.
const beforeSeek = (await panelState()).announcement;
const afterRight = await press('ArrowRight');
check('Right says nothing', afterRight.announcement === beforeSeek, afterRight.announcement);
const rightThenB = await press('b');
console.log(`  Right then B -> ${rightThenB.announcement}`);
check('Right moved forward a measure', /^Measure 2 of 8\b/.test(rightThenB.announcement),
    rightThenB.announcement);

await press('ArrowLeft');
const leftThenB = await press('b');
check('Left moved back a measure', /^Measure 1 of 8\b/.test(leftThenB.announcement),
    leftThenB.announcement);

await press('ArrowDown');
const downThenB = await press('b');
check('Down returns to the start of this measure', /^Measure 1 of 8\b/.test(downThenB.announcement),
    downThenB.announcement);
check('B names the chord as well as the measure, as a song\'s does where it prints chords',
    /^Measure \d+ of \d+, [A-G][^,]*, beat \d+, play \d+$/.test(downThenB.announcement), downThenB.announcement);

const afterSlower = await press('s');
console.log(`  S  -> "${afterSlower.announcement}", tempo box now ${afterSlower.tempo}`);
check('S slows the tempo by five', afterSlower.tempo === '65', afterSlower.tempo);
check('the tempo announcement is the value alone, as the audio track does it',
    afterSlower.announcement === '65 BPM', afterSlower.announcement);
const afterFaster = await press('f');
check('F speeds it back up', afterFaster.tempo === '70', afterFaster.tempo);

// Pressing B twice on the same measure has to speak twice. It did not: clearing a live region and
// refilling it in one task is coalesced into a single mutation, so an unchanged string looked like
// no change. It worked while playing, where the answer keeps moving, and went silent when paused.
await page.evaluate(() => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    const region = panel.querySelector('[aria-live]');
    window.__announcements = [];
    new MutationObserver(() => {
        const text = region.textContent;
        if (text) window.__announcements.push(text);
    }).observe(region, { childList: true, characterData: true, subtree: true });
});
await press('b');
await press('b');
await press('b');
const repeated = await page.evaluate(() => window.__announcements);
console.log(`  B pressed three times while paused -> ${repeated.length} announcements`);
check('the same answer is spoken every time it is asked for',
    repeated.length === 3 && new Set(repeated).size === 1,
    `${repeated.length} announcements: ${[...new Set(repeated)].join(' | ')}`);

const afterM = await press('m');
console.log(`  M  -> metronome ${afterM.metronome}, announcement "${afterM.announcement}"`);
check('M toggles the metronome and the checkbox follows', afterM.metronome === false);
// The checkbox carries the state and the clicks stopping is its own answer.
check('M says nothing', !/metronome/i.test(afterM.announcement), afterM.announcement);
await press('m');

console.log('\n=== Space plays and pauses, Up restarts ===');
const afterSpace = await press(' ');
await page.waitForTimeout(2500);
const playing = await panelState();
console.log(`  Space -> button "${playing.playLabel}", ${playing.announcement}`);
check('Space starts playback and the button becomes Pause',
    playing.playLabel === 'Pause' && playing.pressed === 'true',
    `${playing.playLabel} / ${playing.pressed}`);
void afterSpace;

const afterPause = await press(' ');
console.log(`  Space -> button "${afterPause.playLabel}", ${afterPause.announcement}`);
// Pausing says where it stopped, for a song's track and a progression alike (Joel, at the end of
// stage 3 of docs/one-player.md).
check('Space pauses and says where it stopped',
    afterPause.playLabel === 'Play' && /^Paused at measure \d+\./.test(afterPause.announcement),
    afterPause.announcement);

// Up says nothing, as the audio track's restart says nothing: the count-in is the answer.
const beforeUp = (await panelState()).announcement;
const afterUp = await press('ArrowUp');
console.log(`  Up -> announcement unchanged: "${afterUp.announcement}"`);
check('Up says nothing', afterUp.announcement === beforeUp, afterUp.announcement);
const afterUpB = await press('b');
check('but B still confirms it went back to measure 1',
    /^Measure 1 of 8\b/.test(afterUpB.announcement), afterUpB.announcement);

console.log('\n=== Looping ===');
const loopState = await panelState();
console.log(`  Times to play reads "${loopState.repeats}", Loop ${loopState.loop}`);
check('Times to play starts at 1 and Loop on, as the dialog had them', loopState.repeats === '1' && loopState.loop === true,
    `${loopState.repeats} ${loopState.loop}`);

// Eight bars of 4/4 at 70 bpm is 27.4 s, too long to wait for a wrap; push the tempo up so a
// whole pass fits inside the check, then confirm playback survives past the end of pass one.
await page.evaluate(() => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    const tempo = panel.querySelector('input[id^="audio-track-tempo-input"]');
    tempo.value = '240';
    tempo.dispatchEvent(new Event('change'));
    const loop = panel.querySelector('input[id^="audio-track-loop-checkbox"]');
    if (!loop.checked) loop.click();
});
await page.waitForTimeout(500);
await page.evaluate(() => {
    document.querySelector('#item-panels > section:not([hidden])').focus();
});
await page.keyboard.press(' ');
// One pass at 240 bpm is 8 s; wait past it and confirm it is still going.
await page.waitForTimeout(13000);
const looping = await panelState();
console.log(`  after 13 s at 240 bpm: button "${looping.playLabel}", announcement "${looping.announcement}"`);
check('playback is still running past the end of the first pass',
    looping.playLabel === 'Pause', looping.playLabel);
// A live region firing every time round would talk over the music it is counting.
check('nothing is announced on a repeat', !/repeat/i.test(looping.announcement),
    looping.announcement);
const afterLoopB = await press('b');
console.log(`  B while looping -> ${afterLoopB.announcement}`);
check('B says which time round you are on while looping',
    /, play [2-9]\d*\.?$/.test(afterLoopB.announcement), afterLoopB.announcement);
await page.keyboard.press(' ');
await page.waitForTimeout(400);

console.log('\n=== The dialog has no seed field ===');
await runMenuCommand(page, 'chord-practice');
await page.waitForTimeout(1000);
const seedless = await page.evaluate(() => {
    const dialog = document.getElementById('chord-practice-dialog');
    return {
        field: Boolean(document.getElementById('chord-practice-seed-input')),
        mentions: /seed/i.test(dialog.textContent)
    };
});
check('there is no seed field', !seedless.field);
check('the dialog does not mention a seed', !seedless.mentions);
// A fresh tab with the dialog's defaults, which have speaking the names off: the section below
// turns them on and needs that to be a change.
await page.click('#chord-practice-generate-button');
await page.waitForTimeout(1500);

console.log('\n=== Speaking the names is a control on the tab, not only a choice in the dialog ===');
const speakUi = await page.evaluate(() => {
    const panel = document.querySelector('#item-panels > section:not([hidden])');
    const box = panel.querySelector('input[id^="audio-track-speak-checkbox"]');
    const settings = [...panel.querySelectorAll('h3')].find(h => h.textContent === 'Playback Settings');
    const meta = [...[...panel.querySelectorAll('ul:not(.chord-progression)')]
        .find(ul => !ul.closest('details')).querySelectorAll('li')].map(li => li.textContent);
    return {
        inSettings: Boolean(box) && settings.compareDocumentPosition(box) === Node.DOCUMENT_POSITION_FOLLOWING,
        label: box ? panel.querySelector(`label[for="${box.id}"]`)?.textContent
            .replace(/\s+/g, ' ').trim() : '',
        checked: box?.checked,
        disabled: box?.disabled,
        meta
    };
});
check('the checkbox is under Playback Settings', speakUi.inSettings);
console.log(`  label: "${speakUi.label}"`);
// Since progressions moved to the audio track player, changing it carries on from where playback
// is, as a track's does, so the label no longer warns of a restart.
check('the label is a track\'s, Speak the next measure', speakUi.label === 'Speak the next measure', speakUi.label);
// A static line in the metadata saying speech is off would contradict the checkbox the moment it
// is ticked, so the checkbox is the only place that answer lives now.
check('the metadata no longer states it as well',
    !speakUi.meta.some(row => /spoken chord names/i.test(row)),
    speakUi.meta.filter(row => /spoken/i.test(row)).join(' | '));

if (speakUi.disabled) {
    console.log('  (no recordings available, so the toggle is disabled and cannot be exercised)');
} else {
    // Speaking is on by default, and this checks turning it on, so it is turned off first.
    await page.evaluate(() => {
        const panel = document.querySelector('#item-panels > section:not([hidden])');
        const box = panel.querySelector('input[id^="audio-track-speak-checkbox"]');
        if (!box.checked) return;
        box.checked = false;
        box.dispatchEvent(new Event('change'));
    });
    await page.waitForTimeout(1500);

    // Move away from the start, so "back to measure 1" is a claim that can fail.
    await page.evaluate(() =>
        document.querySelector('#item-panels > section:not([hidden])').focus());
    await press('ArrowRight');
    await press('ArrowRight');
    const beforeToggle = await press('b');
    console.log(`  before toggling -> ${beforeToggle.announcement}`);

    await page.evaluate(() => {
        const panel = document.querySelector('#item-panels > section:not([hidden])');
        const box = panel.querySelector('input[id^="audio-track-speak-checkbox"]');
        box.checked = true;
        box.dispatchEvent(new Event('change'));
    });
    await page.waitForTimeout(1500);
    await page.evaluate(() =>
        document.querySelector('#item-panels > section:not([hidden])').focus());
    const afterToggle = await press('b');
    console.log(`  after toggling  -> ${afterToggle.announcement}`);
    check('toggling carries on from where it was, as a track\'s does',
        /^Measure 3 of \d+/.test(afterToggle.announcement), afterToggle.announcement);

    // The names have to actually be in the audio now. Speech sources are the only ones started
    // with an explicit duration, the same tell the timing section uses.
    await page.evaluate(() => { window.__starts = []; });
    await page.keyboard.press(' ');
    await page.waitForTimeout(7000);
    await page.keyboard.press(' ');
    const spokenAfterToggle = await page.evaluate(() =>
        window.__starts.filter(s => s.hasDuration).length);
    console.log(`  spoken names scheduled after turning it on: ${spokenAfterToggle}`);
    check('turning it on puts the names into the audio', spokenAfterToggle > 0,
        `${spokenAfterToggle}`);
}

console.log('\n=== The dialog opens with every field back to its default ===');
await runMenuCommand(page, 'chord-practice');
await page.waitForTimeout(1200);
const readDialog = () => page.evaluate(() => ({
    level: document.getElementById('chord-practice-level-select').value,
    key: document.getElementById('chord-practice-key-select').value,
    firstKey: document.getElementById('chord-practice-key-select').options[0]?.value,
    borrowing: document.getElementById('chord-practice-borrowing-select').value,
    beats: document.getElementById('chord-practice-beats-input').value,
    beatUnit: document.getElementById('chord-practice-beat-unit-select').value,
    tempo: document.getElementById('chord-practice-tempo-input').value,
    count: document.getElementById('chord-practice-count-input').value,
    repeat: document.getElementById('chord-practice-repeat-input').value,
    loop: document.getElementById('chord-practice-loop-checkbox').checked,
    countIn: document.getElementById('chord-practice-count-in-each-pass-checkbox').checked,
    metronome: document.getElementById('chord-practice-metronome-checkbox').checked,
    speak: document.getElementById('chord-practice-speak-checkbox').checked
}));
const defaults = await readDialog();
console.log(`  on open: ${JSON.stringify(defaults)}`);

// Change everything.
await page.selectOption('#chord-practice-level-select', 'advanced');
await page.waitForTimeout(300);
await page.selectOption('#chord-practice-borrowing-select', 'frequent');
await page.selectOption('#chord-practice-key-select', 'F#|minor');
await page.fill('#chord-practice-beats-input', '3');
await page.selectOption('#chord-practice-beat-unit-select', '8');
await page.fill('#chord-practice-tempo-input', '150');
await page.fill('#chord-practice-count-input', '32');
await page.fill('#chord-practice-repeat-input', '4');
await page.setChecked('#chord-practice-loop-checkbox', false);
await page.setChecked('#chord-practice-count-in-each-pass-checkbox', true);
await page.setChecked('#chord-practice-metronome-checkbox', false);
await page.setChecked('#chord-practice-speak-checkbox', true).catch(() => {});
const changed = await readDialog();
check('the fields really were changed', changed.tempo === '150' && changed.level === 'advanced',
    JSON.stringify(changed));

await page.click('#chord-practice-cancel-button');
await page.waitForTimeout(500);
await runMenuCommand(page, 'chord-practice');
await page.waitForTimeout(1200);
const reopened = await readDialog();
console.log(`  reopened: ${JSON.stringify(reopened)}`);

check('the level is back to the first one offered', reopened.level === 'beginner', reopened.level);
check('the key is back to the first one the level allows',
    reopened.key === reopened.firstKey, `${reopened.key} against ${reopened.firstKey}`);
check('borrowing is back to occasional', reopened.borrowing === 'occasional', reopened.borrowing);
check('the time signature is back to 4/4',
    reopened.beats === '4' && reopened.beatUnit === '4', `${reopened.beats}/${reopened.beatUnit}`);
// 60, the default tempo since the metronome was added (it was 80).
check('the tempo is back to 60', reopened.tempo === '60', reopened.tempo);
check('the length is back to 8 measures', reopened.count === '8', reopened.count);
check('Times to play is back to 1', reopened.repeat === '1', reopened.repeat);
check('Loop is checked again', reopened.loop === true);
check('count in before every repeat is off again', reopened.countIn === false);
check('the metronome is on again', reopened.metronome === true);
// On by default since fdc09fc, as user-docs/features.md says.
check('speaking the names is on again', reopened.speak === true);
await page.evaluate(() => document.getElementById('chord-practice-dialog').close());

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`);
await close();
process.exit(failures === 0 ? 0 : 1);
