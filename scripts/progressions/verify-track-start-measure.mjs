// Checks that the Track summary on the audio track page says where the part comes in.
//
// The long test song has both cases: its lead plays from the first measure, so the note count stands
// alone, and its capo part does not come in until measure 2, so the measure is named.

import { launchApp, openSongFile } from '../lib/app-ui.mjs';
import { LONG_SONG, readTestSong } from '../lib/test-songs.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};

// On a scratch profile, so nothing here reaches the real settings or recent files.
const { app, page, close } = await launchApp();

const song = await readTestSong();
await openSongFile(app, song.fileName, song.bytes);
await page.waitForTimeout(6000);

// Track 1 plays from the top; track 2 comes in late.
const cases = [
    { index: 0, name: LONG_SONG.lead, expect: /^Notes - \d+$/ },
    { index: 1, name: LONG_SONG.capo, expect: new RegExp(`^Notes - \\d+, starting at measure ${LONG_SONG.capoStarts}$`) }
];

for (const testCase of cases) {
    // Each track ends with a Measures and Playback region; expanding it builds that track's controls.
    const inTrack = (index, action) => page.evaluate(({ index, action }) => {
        const panel = document.querySelector('#item-panels > section:not([hidden])');
        const disclosure = panel.querySelectorAll('details.track-region')[index];
        if (action === 'open') disclosure.open = true;
        if (action === 'create') {
            [...disclosure.querySelectorAll('button')]
                .find(b => /^Create Track$/.test(b.textContent.trim()))?.click();
        }
        if (action === 'notes') {
            return [...disclosure.querySelectorAll('li')]
                .map(li => li.textContent.trim())
                .find(text => /^Notes - /.test(text)) ?? '(no Notes row)';
        }
        return null;
    }, { index, action });

    await inTrack(testCase.index, 'open');
    await page.waitForTimeout(3000);
    // The summary is filled once the track itself has been built.
    await inTrack(testCase.index, 'create');
    await page.waitForTimeout(9000);
    const notesRow = await inTrack(testCase.index, 'notes');

    console.log(`\n=== ${testCase.name}`);
    console.log(`  ${notesRow}`);
    check(`the row reads as expected`, testCase.expect.test(notesRow), notesRow);
}

console.log(`\n${failures === 0 ? 'all checks passed' : `${failures} FAILED`}`);
await close();
process.exit(failures === 0 ? 0 : 1);
