// Checks that section names written as beat text reach the measure headings.
//
// The long test song carries no section markers at all, as some real files do not: its Intro, End
// Intro and Outro are beat text on the Acoustic Lead. They must appear on the measure heading, carry their beat when they do not fall
// on the first one, show on every track rather than only the one that wrote them, and stop being
// repeated at the end of the beat they came from.

import { launchApp, openSongFile } from '../lib/app-ui.mjs';
import { LONG_SONG, readTestSong } from '../lib/test-songs.mjs';

// The measures the text is on: the start of the song, partway through a measure, and the end.
const [INTRO, END_INTRO, OUTRO] = LONG_SONG.sections.map(section => String(section.measure));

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

// The measure lists are built lazily on first open, so every track's disclosure is opened first.
const opened = await page.evaluate(() => {
    const panel = document.querySelector('.tab-panel:not([hidden])') ?? document.body;
    const names = [];
    for (const details of panel.querySelectorAll('details')) {
        const summary = details.querySelector('summary')?.textContent ?? '';
        if (!/^Measures/.test(summary.trim())) continue;
        details.open = true;
        details.dispatchEvent(new Event('toggle'));
        let heading = details.previousElementSibling;
        while (heading && heading.tagName !== 'H2') heading = heading.previousElementSibling;
        names.push(heading ? heading.textContent.trim() : '(unnamed)');
    }
    return names;
});
console.log(`=== Tracks with a Measures list: ${opened.length}`);
for (const name of opened) console.log(`  ${name}`);

const read = await page.evaluate(() => {
    const panel = document.querySelector('.tab-panel:not([hidden])') ?? document.body;
    const perTrack = [];
    for (const details of panel.querySelectorAll('details')) {
        const summary = details.querySelector('summary')?.textContent ?? '';
        if (!/^Measures/.test(summary.trim())) continue;
        let heading = details.previousElementSibling;
        while (heading && heading.tagName !== 'H2') heading = heading.previousElementSibling;
        const measures = {};
        // A track with sections has its measures at level 5, under a level 4 heading for each
        // section (docs/progression-sections.md); one without has them at level 4.
        for (const measureHeading of details.querySelectorAll('h4, h5')) {
            const match = measureHeading.textContent.match(/^Measure (\d+)/);
            if (!match) continue;
            // The Play and Add buttons come between the heading and its list.
            let list = measureHeading.nextElementSibling;
            if (list?.classList.contains('button-row')) list = list.nextElementSibling;
            measures[match[1]] = {
                heading: measureHeading.textContent,
                level: measureHeading.tagName,
                items: list ? [...list.querySelectorAll('li')].map(li => li.textContent) : []
            };
        }
        const sections = [...details.querySelectorAll('h4')]
            .filter(h => !/^Measure \d/.test(h.textContent)).map(h => h.textContent);
        perTrack.push({ name: heading ? heading.textContent.trim() : '(unnamed)', measures, sections });
    }
    return perTrack;
});

const lead = read.find(track => /Acoustic Lead/.test(track.name));
const other = read.find(track =>
    !/Acoustic Lead/.test(track.name) && Object.keys(track.measures).length > 0);

console.log('\n=== The track that wrote the text: Acoustic Lead ===');
for (const bar of [INTRO, END_INTRO, OUTRO]) console.log(`  ${lead.measures[bar].heading}`);
check('bar 1 heading names the Intro', /Measure 1 - Intro/.test(lead.measures[INTRO].heading),
    lead.measures[INTRO].heading);
check('each section is a level 4 heading, its measures level 5',
    lead.sections[0] === `Intro, measures 1 to ${END_INTRO - 1}` && lead.measures[INTRO].level === 'H5', lead.sections.join(' | '));
check(`bar ${END_INTRO} heading names End Intro with its beat`,
    lead.measures[END_INTRO].heading.startsWith(`Measure ${END_INTRO} - End Intro during beat 3`),
    lead.measures[END_INTRO].heading);
check(`bar ${OUTRO} heading names the Outro`, lead.measures[OUTRO].heading.startsWith(`Measure ${OUTRO} - Outro`),
    lead.measures[OUTRO].heading);

console.log('\n=== The beat no longer repeats it ===');
for (const bar of [INTRO, END_INTRO, OUTRO]) {
    const repeated = lead.measures[bar].items.filter(item => /text "/.test(item));
    check(`bar ${bar} has no beat text left`, repeated.length === 0, repeated.join(' | '));
}

console.log(`\n=== A track that wrote nothing: ${other.name} ===`);
for (const bar of [INTRO, END_INTRO, OUTRO]) console.log(`  ${other.measures[bar].heading}`);
check('the Intro reaches it too', /Intro/.test(other.measures[INTRO].heading),
    other.measures[INTRO].heading);
check('so does the Outro', /Outro/.test(other.measures[OUTRO].heading),
    other.measures[OUTRO].heading);

console.log('\n=== Nothing was promoted that should not be ===');
const stray = [];
for (const track of read) {
    for (const [bar, measure] of Object.entries(track.measures)) {
        if ([INTRO, END_INTRO, OUTRO].includes(bar)) continue;
        const rest = measure.heading.replace(/^Measure \d+ ?-? ?/, '').trim();
        // Repeats and printed chords legitimately head a measure; a bare section word would not.
        // A printed chord's wording starts "chord" or "continues".
        if (rest !== '' && !/repeat|ending|^(chord|continues) /i.test(rest)) {
            stray.push(`${track.name} bar ${bar}: ${rest}`);
        }
    }
}
check('no other measure gained a section', stray.length === 0, stray.slice(0, 5).join(' | '));

console.log(`\n${failures === 0 ? 'all checks passed' : `${failures} FAILED`}`);
await close();
process.exit(failures === 0 ? 0 : 1);
