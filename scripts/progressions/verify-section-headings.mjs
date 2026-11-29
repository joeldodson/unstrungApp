// Checks that section names written as beat text reach the measure headings.
//
// Ripple carries no section markers at all: its Intro, End Intro and Outro are beat text on the
// Acoustic Lead. They must appear on the measure heading, carry their beat when they do not fall
// on the first one, show on every track rather than only the one that wrote them, and stop being
// repeated at the end of the beat they came from.

const APP_DIR = `${import.meta.dirname}/../..`.split('\\').join('/');
const SONG = `${APP_DIR}/musicfiles/Grateful Dead-Ripple-12-20-2025.gp`;
import { launchApp } from '../lib/app-ui.mjs';
const { readFile } = await import('node:fs/promises');

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  -- ${detail}` : ''}`);
};

// On a scratch profile, so nothing here reaches the real settings or recent files.
const { app, page, close } = await launchApp();

const songBytes = [...new Uint8Array(await readFile(SONG))];
await app.evaluate(({ BrowserWindow }, { fileName, bytes }) => {
    BrowserWindow.getAllWindows()[0].webContents.send('files:opened', {
        fileName, data: new Uint8Array(bytes)
    });
}, { fileName: 'Grateful Dead-Ripple-12-20-2025.gp', bytes: songBytes });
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
for (const bar of ['1', '18', '86']) console.log(`  ${lead.measures[bar].heading}`);
check('bar 1 heading names the Intro', /Measure 1 - Intro/.test(lead.measures['1'].heading),
    lead.measures['1'].heading);
check('each section is a level 4 heading, its measures level 5',
    lead.sections[0] === 'Intro, measures 1 to 17' && lead.measures['1'].level === 'H5', lead.sections.join(' | '));
check('bar 18 heading names End Intro with its beat',
    /Measure 18 - End Intro during beat 3/.test(lead.measures['18'].heading),
    lead.measures['18'].heading);
check('bar 86 heading names the Outro', /Measure 86 - Outro/.test(lead.measures['86'].heading),
    lead.measures['86'].heading);

console.log('\n=== The beat no longer repeats it ===');
for (const bar of ['1', '18', '86']) {
    const repeated = lead.measures[bar].items.filter(item => /text "/.test(item));
    check(`bar ${bar} has no beat text left`, repeated.length === 0, repeated.join(' | '));
}

console.log(`\n=== A track that wrote nothing: ${other.name} ===`);
for (const bar of ['1', '18', '86']) console.log(`  ${other.measures[bar].heading}`);
check('the Intro reaches it too', /Intro/.test(other.measures['1'].heading),
    other.measures['1'].heading);
check('so does the Outro', /Outro/.test(other.measures['86'].heading),
    other.measures['86'].heading);

console.log('\n=== Nothing was promoted that should not be ===');
const stray = [];
for (const track of read) {
    for (const [bar, measure] of Object.entries(track.measures)) {
        if (['1', '18', '86'].includes(bar)) continue;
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
