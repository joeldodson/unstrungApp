// Checks in the running app that hammer-ons, pull-offs, staccato notes and dead notes are played as
// rules 8 to 10 in src/shared/audioTrack.mjs say: which recording each starts, how far into it, and how
// it is brought up and stopped. scripts/audio/check-techniques.mjs checks what the track asks for. Also
// the Guitar Samples dialog's choices, and that each plays the recordings it names.
//
// Drives the Electron app on a scratch profile, and names every sound it starts by its recording.
//
//   npm run build:renderer && npm run build:web-audio
//   node scripts/audio/verify-techniques.mjs

import { MENU, launchApp, openSongFile, runMenuCommand, VISIBLE_PANEL } from '../lib/app-ui.mjs';
import { nameRecordings } from '../lib/recording-names.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// At 60 beats a minute, one thing on each beat: a picked C4, a hammer-on to D4, a pull-off back, a rest;
// a staccato C4, a rest, a G2 and the dead note that stops it.
const SONG = ['\\title "Techniques"', '\\tempo 60', '5.3{h}.4 7.3{h}.4 5.3.4 r.4 | 5.3{st}.4 r.4 3.6.4 x.6.4 |'].join('\n');

const { app, page, close } = await launchApp();
try {
    await pause(800);
    const named = await nameRecordings(page, ['green-gretsch/', 'bass/normal/40/']);
    check('every recording can be told from the rest', named.known === named.files, `${named.known} of ${named.files}`);
    await page.evaluate(() => {
        window.__sounds = [];
        const start = AudioBufferSourceNode.prototype.start;
        const stop = AudioScheduledSourceNode.prototype.stop;
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (to, ...rest) {
            if (this instanceof AudioBufferSourceNode) this.__gain = to;
            return connect.call(this, to, ...rest);
        };
        // The levels each gain is given, in order.
        for (const method of ['setValueAtTime', 'linearRampToValueAtTime']) {
            const original = AudioParam.prototype[method];
            AudioParam.prototype[method] = function (value, at) {
                (this.__levels ??= []).push({ value, at });
                return original.call(this, value, at);
            };
        }
        AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...rest) {
            const recording = window.__recordingOf(this.buffer);
            if (recording) {
                const data = this.buffer.getChannelData(0);
                const end = Math.min(data.length, Math.round(0.25 * this.buffer.sampleRate));
                let peak = 0;
                for (let i = 0; i < end; i++) peak = Math.max(peak, Math.abs(data[i]));
                let i = 0;
                while (i < end && Math.abs(data[i]) < peak / 2) i++;
                this.__sound = { name: recording.name, when, offset, attack: i / this.buffer.sampleRate, gain: this.__gain, stopAt: null };
                window.__sounds.push(this.__sound);
            }
            return start.call(this, when, offset, ...rest);
        };
        AudioScheduledSourceNode.prototype.stop = function (when = 0) {
            if (this.__sound && this.__sound.stopAt === null) this.__sound.stopAt = when;
            return stop.call(this, when);
        };
    });
    const sounds = () => page.evaluate(() => window.__sounds.map(({ gain, ...sound }) => ({ ...sound, levels: gain.gain.__levels ?? [] })));

    console.log('A song');
    await openSongFile(app, 'Techniques.atex', Buffer.from(SONG, 'utf8'));
    await page.waitForFunction(selector => document.querySelector(selector)?.querySelector('details.track-region'),
        VISIBLE_PANEL, { timeout: 30000 });
    await page.evaluate(selector => { document.querySelector(selector).querySelector('details.track-region').open = true; }, VISIBLE_PANEL);
    const play = page.locator(`${VISIBLE_PANEL} details.track-region button[aria-pressed]`).first();
    await play.waitFor();
    await play.click();
    await page.waitForFunction(() => window.__sounds.length >= 6, null, { timeout: 30000 });
    await pause(300);
    const played = (await sounds()).sort((a, b) => a.when - b.when);
    check('starts these recordings, in this order', played.map(s => s.name).join(' ') ===
        'green-gretsch/normal/60/f green-gretsch/hammer-on/62/any green-gretsch/normal/60/f green-gretsch/staccato/60/any ' +
        'green-gretsch/normal/43/f green-gretsch/release/43/any', played.map(s => s.name).join(' '));
    const [picked, hammered, pulled, staccato, low, release] = played;
    // Where each is heard against the beat: its attack, less how far in it is entered.
    const beat = picked.when - picked.offset + picked.attack;
    const heard = (sound, skip = 0) => sound.when - sound.offset + sound.attack + skip - beat;
    const close3 = (value, wanted) => Math.abs(value - wanted) < 0.003;
    check('the hammer-on\'s attack is on its beat', close3(heard(hammered), 1), heard(hammered).toFixed(4));
    check('the pull-off begins on its beat, 30 ms past the attack', close3(pulled.when - beat, 2) && close3(pulled.offset - pulled.attack, 0.03),
        `${(pulled.when - beat).toFixed(4)}, ${(pulled.offset - pulled.attack).toFixed(4)} in`);
    check('hammer-on, pull-off and release are brought up from nothing', [hammered, pulled, release].every(s =>
        s.levels[0].value === 0 && s.levels[1].value > 0 && s.levels[1].at > s.levels[0].at),
    JSON.stringify([hammered, pulled, release].map(s => s.levels.slice(0, 2))));
    check('a picked note is not', picked.levels[0].value > 0 && low.levels[0].value > 0);
    check('the staccato recording is left to end itself', staccato.stopAt - staccato.when < 1.3 && staccato.levels[0].value > 0);
    check('the release sounds as the dead note stops the string', close3(heard(release), 7) && close3(low.stopAt - 0.01 - beat, 7),
        `${heard(release).toFixed(4)}, ${(low.stopAt - 0.01 - beat).toFixed(4)}`);
    check('and is quieter than the note', release.levels[1].value < low.levels[0].value / 2);
    await play.click();

    console.log('The Guitar Samples dialog');
    await runMenuCommand(page, MENU.guitarSamples);
    await page.waitForSelector('#guitar-samples-dialog[open]');
    const shown = () => page.evaluate(() => ['instrument', 'technique', 'velocity', 'roundrobin'].filter(name =>
        !document.getElementById(`guitar-samples-${name}-select`).closest('p').hidden).join(' '));
    check('for normal notes offers everything', await shown() === 'instrument technique velocity roundrobin', await shown());
    const plays = async choices => {
        for (const [name, value] of Object.entries(choices)) await page.selectOption(`#guitar-samples-${name}-select`, value);
        const labels = await shown();
        await page.fill('#guitar-samples-duration-input', '0.1');
        const from = (await sounds()).length;
        await page.click('#guitar-samples-play-button');
        await page.waitForFunction(count => window.__sounds.length > count + 3, from, { timeout: 30000 });
        await page.click('#guitar-samples-play-button');
        return { labels, names: (await sounds()).slice(from, from + 3).map(s => s.name).join(' ') };
    };
    const hammers = await plays({ technique: 'hammer-on' });
    check('hammer-ons have no loudness to choose', hammers.labels === 'instrument technique roundrobin', hammers.labels);
    check('and play from B1 up', hammers.names === [35, 36, 37].map(m => `green-gretsch/hammer-on/${m}/any`).join(' '), hammers.names);
    const twice = await plays({ technique: 'release', roundrobin: '2' });
    check('releases, two takes of each', twice.names === [35, 35, 36].map(m => `green-gretsch/release/${m}/any`).join(' '), twice.names);
    await page.selectOption('#guitar-samples-instrument-select', 'bass');
    check('the bass has only normal notes, so no technique is offered, and loudness is', await shown() === 'instrument velocity roundrobin', await shown());
    await page.selectOption('#guitar-samples-instrument-select', 'green-gretsch');
    const normal = await plays({ technique: 'normal', velocity: 'p', roundrobin: '1' });
    check('back to soft normal notes', normal.names === [35, 36, 37].map(m => `green-gretsch/normal/${m}/p`).join(' '), normal.names);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
