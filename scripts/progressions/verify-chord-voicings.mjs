// Verifies choosing a chord's voicing in the progression editor, against the real app: the Voicing
// lists, what the measures say, Chords Used, saving and opening again, and Level 3's small F.
//
// Runs on a scratch profile (UNSTRUNG_TEST_PROFILE). Asserts on structure, text, focus and file
// contents -- never on anything visual.
//
//   node scripts/progressions/verify-chord-voicings.mjs

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, runMenuCommand, closeCurrentItem, VISIBLE_PANEL } from '../lib/app-ui.mjs';

let failures = 0;
const check = (label, condition, detail = '') => {
    if (!condition) failures++;
    console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition ? '' : `  -- ${detail}`}`);
};

const { app, page, profile, close } = await launchApp();
page.setDefaultTimeout(10000);
const wait = ms => page.waitForTimeout(ms);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const filePath = path.join(profile, 'Documents', 'Unstrung', 'Progressions', 'Small F.atex');

const editor = () => page.evaluate(() => ({
    options: [...document.querySelectorAll('#progression-editor-measures [role="option"]')].map(o => o.textContent),
    voicings: [...document.querySelectorAll('#progression-editor-voicings select')].map(select => ({
        label: select.labels[0]?.textContent,
        chosen: select.selectedOptions[0]?.textContent,
        options: [...select.options].map(o => o.textContent)
    })),
    focusedId: document.activeElement?.id
}));
const typeChords = async text => {
    await page.fill('#progression-editor-chord-input', text);
    await page.focus('#progression-editor-chord-input');
    await page.keyboard.press('Enter');
    await wait(150);
    return editor();
};
const panel = () => page.evaluate(selector => {
    const section = document.querySelector(selector);
    return {
        measures: [...section.querySelectorAll('ul.progression-list li')].map(li => li.firstChild.textContent.trim()),
        used: [...section.querySelectorAll('ul.chords-used > li')].map(li => ({
            name: li.querySelector('summary').textContent, first: li.querySelector('details > ul > li').textContent, text: li.querySelector('ul').textContent,
            groups: [...li.querySelectorAll('details > ul > li')].filter(row => row.querySelector('ul')).map(row => row.firstChild.textContent)
        }))
    };
}, VISIBLE_PANEL);
const clickInPanel = label => page.evaluate(([selector, text]) => {
    [...document.querySelector(selector).querySelectorAll('button')].find(b => b.textContent === text).click();
}, [VISIBLE_PANEL, label]);

try {
    console.log('=== The Voicing list ===');
    await runMenuCommand(page, 'new-progression');
    await page.waitForSelector('#progression-editor-dialog[open]');
    let state = await editor();
    check('an empty measure has no Voicing list', state.voicings.length === 0);
    state = await typeChords('F');
    check('F has one, starting on the default', state.voicings.length === 1 && state.voicings[0].label === 'Voicing for F, measure 1'
        && state.voicings[0].chosen === 'Voicing option 1, the default: 1 3 3 2 1 1, E shape major barred at fret 1, standard shape',
        JSON.stringify(state.voicings));
    console.log(state.voicings[0].options.map(o => `        ${o}`).join('\n'));
    check('the measure says only F', state.options[0] === 'F', state.options[0]);

    // With the keyboard, as Joel does it: type f, tab to its voicing, arrow, enter. The measure is
    // replaced by an empty one first, so there is no Voicing list until the chord is taken.
    await page.click('#progression-editor-insert-button');
    await page.focus('#progression-editor-measure-1');
    await page.keyboard.press('ArrowUp');
    await page.click('#progression-editor-remove-button');
    state = await editor();
    check('an emptied measure has no Voicing list', state.options.length === 1 && state.voicings.length === 0, JSON.stringify(state));
    const typeAndTab = async text => {
        await page.focus('#progression-editor-chord-input');
        await page.keyboard.type(text);
        await page.keyboard.press('Tab');
        await wait(150);
        return editor();
    };
    const onVoicingFor = name => state.focusedId === 'progression-editor-voicing-0'
        && state.voicings[0]?.label === `Voicing for ${name}, measure 1`;
    state = await typeAndTab('f');
    check('typing f and tab lands on F\'s Voicing list', onVoicingFor('F'), JSON.stringify([state.focusedId, state.voicings]));
    state = await typeAndTab('c');
    check('and typing c over it lands on C\'s', onVoicingFor('C'), JSON.stringify([state.focusedId, state.voicings]));
    await page.keyboard.press('Shift+Tab');
    check('shift+tab goes back to the chord field', (await editor()).focusedId === 'progression-editor-chord-input');
    state = await typeAndTab('f');
    check('and f again lands on F\'s', onVoicingFor('F'), JSON.stringify([state.focusedId, state.voicings]));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await wait(100);
    state = await editor();
    check('arrowing to option 3 keeps focus on the list', state.focusedId === 'progression-editor-voicing-0'
        && state.voicings[0].chosen.startsWith('Voicing option 3: x x 3 2 1 1'), JSON.stringify([state.focusedId, state.voicings[0].chosen]));
    check('and the measure says so', state.options[0] === 'F, voicing 3', state.options[0]);
    await page.keyboard.press('Enter');
    await wait(100);
    state = await editor();
    check('enter goes back to the measure', state.focusedId === 'progression-editor-measure-0', state.focusedId);

    await page.click('#progression-editor-duplicate-button');
    state = await editor();
    check('a duplicated measure keeps the voicing', state.options[1] === 'F, voicing 3', state.options.join(' | '));
    state = await typeChords('F C@3');
    check('typing F C@3 over it keeps F\'s voicing', state.options[1] === 'F C@3, F voicing 3', state.options[1]);
    check('and each chord has a list naming its beat', state.voicings.map(v => v.label).join(' | ')
        === 'Voicing for F on beat 1, measure 2 | Voicing for C on beat 3, measure 2', JSON.stringify(state.voicings.map(v => v.label)));
    await page.click('#progression-editor-insert-button');
    state = await typeChords('F');
    check('an F typed in a new measure is the default', state.options[2] === 'F', state.options[2]);
    await page.click('#progression-editor-insert-button');
    await typeChords('C');

    console.log('\n=== The progression ===');
    await page.click('#progression-editor-apply-button');
    await wait(1000);
    let shown = await panel();
    check('the Progression list has names only', shown.measures.join('|') === 'F|F C@3|F|C', shown.measures.join('|'));
    const usedF = shown.used.filter(u => /^F(,|$)/.test(u.name));
    check('Chords Used has F once, with its two voicings by measure', usedF.length === 1
        && usedF[0].name === 'F, voicing 3 and default voicing'
        && usedF[0].groups.join('|') === 'Voicing 3, in measures 1 to 2:|Default voicing, in measure 3:', JSON.stringify(usedF));
    const usedC = shown.used.find(u => u.name === 'C');
    check('C is only C on its button, and says default voicing inside', usedC?.first === 'C - major, default voicing',
        JSON.stringify(shown.used.map(u => [u.name, u.first])));

    console.log('\n=== Saved and opened again ===');
    await app.evaluate(({ dialog }, target) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: target });
    }, filePath);
    await clickInPanel('Save Progression');
    await wait(800);
    const text = await readFile(filePath, 'utf8');
    check('the file has both shapes', text.includes('(3.4 2.3 1.2 1.1)') && text.includes('(1.6 3.5 3.4 2.3 1.2 1.1)'));
    await closeCurrentItem(page);
    await wait(400);
    await runMenuCommand(page, 'open-progression');
    await wait(1000);
    await page.keyboard.press('Enter');
    await wait(1200);
    shown = await panel();
    check('it reads the same', shown.measures.join('|') === 'F|F C@3|F|C', shown.measures.join('|'));
    await clickInPanel('Edit Progression');
    await page.waitForSelector('#progression-editor-dialog[open]');
    state = await editor();
    check('the editor has the voicings', state.options.join('|') === 'F, voicing 3|F C@3, F voicing 3|F|C', state.options.join('|'));

    // A voicing alone is a change, and going back to the default undoes it.
    await page.selectOption('#progression-editor-voicing-0', '0');
    state = await editor();
    check('choosing the default takes the voicing away', state.options[0] === 'F', state.options[0]);
    await page.click('#progression-editor-apply-button');
    await wait(800);
    const heading = await page.evaluate(selector => [...document.querySelector(selector).querySelectorAll('h3')]
        .map(h => h.textContent).find(t => t.startsWith('Progression (')), VISIBLE_PANEL);
    check('a voicing changed marks the progression unsaved', /unsaved changes/.test(heading ?? ''), heading);

    console.log('\n=== Level 3 ===');
    await runMenuCommand(page, 'practice-progressions');
    await wait(800);
    const opened = await page.evaluate(() => {
        const button = [...document.querySelectorAll('dialog[open] button')].find(b => /^Chords: C, .*\bF\b.*3 per section/.test(b.textContent));
        button?.click();
        return button?.textContent;
    });
    await wait(1500);
    shown = await panel();
    const bippF = shown.used.find(u => u.name === 'F, voicing 3');
    check('its F says voicing 3 on its button and inside', bippF?.first === 'F - major, voicing 3',
        JSON.stringify(shown.used.map(u => [u.name, u.first])));
    check('its F is described on four strings', !!bippF && bippF.groups.length === 0 && /not played|muted|do not play|Mute/i.test(bippF.text)
        && !/barred at fret 1/.test(bippF.text), `${opened}: ${bippF?.text}`);
    console.log(`        ${bippF?.text}`);
    console.log('\n=== A chord outside the key in one voicing only ===');
    {
        await runMenuCommand(page, 'new-progression');
        await page.waitForSelector('#progression-editor-dialog[open]');
        await page.selectOption('#progression-editor-key-select', 'C|major');
        state = await typeChords('B7sus4');
        check('B7sus4 is in C major in its default voicing, which has no F#', state.options[0] === 'B7sus4', state.options[0]);
        await page.selectOption('#progression-editor-voicing-0', '1');
        await wait(100);
        state = await editor();
        check('and outside it in the second, which has', state.options[0] === 'B7sus4, voicing 2, outside the key', state.options[0]);
        await page.click('#progression-editor-insert-button');
        await typeChords('B7sus4');
        await page.click('#progression-editor-apply-button');
        await wait(800);
        const inside = await page.evaluate(selector => {
            const section = document.querySelector(selector);
            return {
                rows: [...section.querySelectorAll('ul.chords-used > li > details > ul > li')].map(li => ({
                    text: li.firstChild.textContent, inside: [...li.querySelectorAll('li')].map(inner => inner.textContent)
                })),
                count: [...section.querySelectorAll('li')].map(li => li.textContent).find(t => t.startsWith('Chords from outside the key'))
            };
        }, VISIBLE_PANEL);
        const outside = 'From outside the key of C major';
        check('the metadata counts only that one', inside.count === 'Chords from outside the key - 1', inside.count);
        check('and Chords Used says it under that voicing only', !inside.rows.some(row => row.text === outside) &&
            inside.rows.filter(row => row.inside.includes(outside)).map(row => row.text).join() === 'Voicing 2, in measure 1:',
            JSON.stringify(inside.rows));
    }

    check('no errors on the page', errors.length === 0, errors.join('; '));
} catch (error) {
    failures++;
    console.log(`  FAIL  stopped: ${error.message}`);
} finally {
    await close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
