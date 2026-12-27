// Checks in the running app that a dead note damps its string: the strum before a chuck is
// scheduled to stop at the chuck rather than ring on to the next strum, and the chuck sounds its
// strings being let go. docs/one-player.md, decision 13, and rule 10 in src/shared/audioTrack.mjs;
// scripts/songs/check-dead-notes.mjs checks the rule itself. Also that a chuck in a progression and in a
// pattern preview is heard the same way, and that Chord Recall's muted strokes are silent.
//
// Drives the Electron app on a scratch profile. Every AudioBufferSourceNode the page starts and
// stops is recorded, and each note's ring is worked out from where its attack sounds (as
// scripts/audio/verify-note-timing.mjs finds it) to the stop the page first gave it. The song is
// alphaTex written here, so no song file is needed.
//
//   npm run build:renderer
//   node scripts/songs/verify-dead-notes.mjs

import { launchApp, openSongFile, runMenuCommand, MENU, VISIBLE_PANEL } from '../lib/app-ui.mjs';
import { nameRecordings } from '../lib/recording-names.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// At 60 beats a minute: a G on beat 1, a chuck on beat 2, a G on beat 3 that rings over the rest
// on beat 4 to the next measure's G. Before 2026-11-12 the G on beat 1 rang two seconds, to the G
// on beat 3; now the chuck stops it after one.
const G = '(3.6 2.5 0.4 0.3 0.2 3.1)';
const CHUCK = '(x.6 x.5 x.4 x.3 x.2 x.1)';
const SONG = ['\\title "Dead Notes"', '\\tempo 60',
    ...Array.from({ length: 4 }, () => `${G}.4 ${CHUCK}.4 ${G}.4 r.4 |`)].join('\n');

const { app, page, close } = await launchApp();
try {
    await pause(800);
    await nameRecordings(page, ['green-gretsch/']);
    await page.evaluate(() => {
        window.__notes = [];
        window.__releases = [];
        const start = AudioBufferSourceNode.prototype.start;
        const stop = AudioScheduledSourceNode.prototype.stop;
        AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...rest) {
            const buffer = this.buffer;
            // Clicks are 60 ms long; anything longer is a note recording.
            const name = window.__recordingOf(buffer)?.name ?? '';
            if (name.includes('/release/')) window.__releases.push({ name, at: when });
            else if (rest.length === 0 && buffer.duration > 0.07) {
                const data = buffer.getChannelData(0);
                const end = Math.min(data.length, Math.round(0.25 * buffer.sampleRate));
                let peak = 0;
                for (let i = 0; i < end; i++) peak = Math.max(peak, Math.abs(data[i]));
                let i = 0;
                while (i < end && Math.abs(data[i]) < peak / 2) i++;
                this.__note = { attackAt: when - offset + i / buffer.sampleRate, stopAt: null };
                window.__notes.push(this.__note);
            }
            return start.call(this, when, offset, ...rest);
        };
        AudioScheduledSourceNode.prototype.stop = function (when = 0) {
            // The first stop is the one scheduling gave it; a later one is pausing.
            if (this.__note && this.__note.stopAt === null) this.__note.stopAt = when;
            return stop.call(this, when);
        };
    });

    await openSongFile(app, 'Dead Notes.atex', Buffer.from(SONG, 'utf8'));
    await page.waitForFunction(selector => document.querySelector(selector)?.querySelector('details.track-region'),
        VISIBLE_PANEL, { timeout: 30000 });
    await page.evaluate(selector => { document.querySelector(selector).querySelector('details.track-region').open = true; }, VISIBLE_PANEL);
    const play = page.locator(`${VISIBLE_PANEL} details.track-region button[aria-pressed]`).first();
    await play.waitFor();
    await play.click();
    await page.waitForFunction(() => window.__notes.length >= 24, null, { timeout: 60000 });
    await pause(500);
    await play.click();

    const notes = await page.evaluate(() => window.__notes);
    const releases = await page.evaluate(() => window.__releases);
    const first = Math.min(...notes.map(n => n.attackAt));
    // Rings in seconds, less the 10 ms the page lets a source run past its fade.
    const rings = notes.map(n => ({ beat: Math.round(n.attackAt - first) % 4, ring: n.stopAt - n.attackAt - 0.01 }));
    const onBeat1 = rings.filter(r => r.beat === 0);
    const onBeat3 = rings.filter(r => r.beat === 2);
    const show = list => [...new Set(list.map(r => r.ring.toFixed(3)))].join(', ');

    console.log(`${notes.length} notes scheduled`);
    check('only the two strums of each measure are notes',
        rings.every(r => r.beat === 0 || r.beat === 2), show(rings));
    const chuck = releases.slice(0, 6);
    check('the chuck lets go the six strings of the G, just after beat 2', chuck.length === 6 &&
        chuck.map(r => r.name.split('/')[2]).join(' ') === '43 47 50 55 59 67' &&
        chuck.every(r => r.at - first > 0.9 && r.at - first < 1.2),
    chuck.map(r => `${r.name} ${(r.at - first).toFixed(2)}`).join(', '));
    check('a strum before the chuck stops at it, one second on', onBeat1.length >= 12 &&
        onBeat1.every(r => Math.abs(r.ring - 1) < 0.005), show(onBeat1));
    check('a strum with no chuck after it rings to the next strum, two seconds on', onBeat3.length >= 6 &&
        onBeat3.every(r => Math.abs(r.ring - 2) < 0.005), show(onBeat3));

    // Plays the item in the main area from its start, and returns how many notes and releases started.
    const playItem = async () => {
        const button = page.locator(`${VISIBLE_PANEL} button[aria-pressed]`).first();
        await button.waitFor();
        await page.evaluate(() => { window.__notes = []; window.__releases = []; });
        await button.click();
        await page.waitForFunction(() => window.__notes.length >= 24, null, { timeout: 60000 });
        await pause(1000);
        const counts = await page.evaluate(() => ({ notes: window.__notes.length, releases: window.__releases.map(r => r.name) }));
        await button.click();
        return counts;
    };
    const chucks = counts => counts.releases.length >= 6 && counts.releases.every(name => name.startsWith('green-gretsch/release/'));
    const said = counts => `${counts.notes} notes, ${counts.releases.length} releases`;

    await runMenuCommand(page, MENU.chordPractice);
    await page.waitForSelector('#chord-practice-generate-button');
    await page.selectOption('#chord-practice-pattern-select', { label: await page.evaluate(() =>
        [...document.getElementById('chord-practice-pattern-select').options].find(o => o.textContent.startsWith('Backbeat Chuck')).textContent) });
    await page.click('#chord-practice-generate-button');
    const progression = await playItem();
    check('a progression strummed with Backbeat Chuck sounds its chucks', chucks(progression), said(progression));

    await runMenuCommand(page, 'strumming-patterns');
    await page.locator(`${VISIBLE_PANEL} button`, { hasText: /^Play/ }).first().waitFor();
    await page.evaluate(selector => {
        const panel = document.querySelector(selector);
        const list = document.getElementById([...panel.querySelectorAll('label')].find(l => l.textContent === 'Pattern').htmlFor);
        list.value = [...list.options].find(o => o.textContent.startsWith('Backbeat Chuck')).value;
        list.dispatchEvent(new Event('change'));
    }, VISIBLE_PANEL);
    const preview = await playItem();
    check('and so does its preview', chucks(preview), said(preview));

    await runMenuCommand(page, MENU.chordRecall);
    await page.click('#chord-recall-create-button');
    const recall = await playItem();
    check('Chord Recall\'s muted strokes are silent', recall.releases.length === 0, said(recall));
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
