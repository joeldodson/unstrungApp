// Checks what the web version does when something goes wrong: a progression that cannot be written,
// storage that is full, a file too large to open again, downloads that are lost or late, an input that
// fails to open, a folder that cannot be read, and a menu with no room beside it. Findings 1 to 4 and 6
// to 13 of docs/unstrungApp-code-review-astra63.html.
//
// Runs the web build in Edge, each part in a browser context of its own, so nothing is cached from
// another. Judged from the DOM, ARIA attributes, focus and requests, never pixels.
//
//   npm run build:web
//   npm run serve:web
//   node scripts/web/verify-failures.mjs [http://localhost:8090/unstrung/app/]

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { APP_DIR, runMenuCommand, MENU, VISIBLE_PANEL } from '../lib/app-ui.mjs';

const url = process.argv[2] ?? 'http://localhost:8090/unstrung/app/';
const { chromium } = await import(pathToFileURL(path.join(APP_DIR, 'node_modules', 'playwright-core', 'index.mjs')).href);
const browser = await chromium.launch({ channel: 'msedge', args: ['--autoplay-policy=no-user-gesture-required'] });

let failures = 0;

/** Runs one part in a context of its own, returning its lines, so parts can run side by side. */
async function part(title, options, run) {
    const lines = [`\n${title}`];
    const check = (label, condition, detail = '') => {
        if (!condition) failures++;
        lines.push(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}${condition || !detail ? '' : `  -- ${detail}`}`);
    };
    const { init, ...contextOptions } = options;
    const context = await browser.newContext(contextOptions);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
        if (init) await page.addInitScript(init);
        await page.goto(url);
        await page.waitForSelector('#app-menu-button');
        await page.waitForTimeout(300);
        await run(page, check);
        check('no errors on the page', errors.length === 0, errors.join(' | '));
    } catch (error) {
        check('it ran to the end', false, `${error.message} ${errors.join(' | ')}`);
    } finally {
        await context.close();
    }
    return lines.join('\n');
}

const text = (page, selector) => page.evaluate(s => document.querySelector(s)?.textContent ?? '', selector);
const click = (page, selector) => page.evaluate(s => document.querySelector(s).click(), selector);
const itemCount = page => page.evaluate(() => document.querySelectorAll('#open-items-list li').length);

/** Types into the current measure's chord field and takes it. */
async function typeChords(page, chords) {
    await page.focus('#progression-editor-chord-input');
    await page.keyboard.type(chords);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
}

/** Makes a one-measure progression, strumming the pattern named, and shows it. */
async function makeProgression(page, chords, pattern = 'Down Only') {
    await runMenuCommand(page, MENU.newProgression);
    await page.waitForSelector('#progression-editor-dialog[open]');
    await typeChords(page, chords);
    await choosePattern(page, '#progression-editor-pattern-select', pattern);
    await click(page, '#progression-editor-apply-button');
    await page.waitForSelector(`${VISIBLE_PANEL} button[aria-pressed]`);
}

const choosePattern = (page, selector, name) => page.evaluate(({ selector: s, name: wanted }) => {
    const select = document.querySelector(s);
    const option = [...select.options].find(o => o.textContent.startsWith(`${wanted}:`));
    if (!option) throw new Error(`No pattern ${wanted} in ${s}.`);
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
}, { selector, name });

const PLAY = `${VISIBLE_PANEL} button[aria-pressed]`;
const TAB_PATTERN = `${VISIBLE_PANEL} select[id^="chord-practice-tab-pattern"]`;
const alert = page => text(page, `${VISIBLE_PANEL} [role="alert"]`);
const playing = page => page.waitForFunction(s => document.querySelector(s).getAttribute('aria-pressed') === 'true', PLAY);

/** The guitar samples asked for, in order. `mode` is what becomes of each: 'pass', 'fail' or 'hold'. */
async function watchSamples(page) {
    const samples = { asked: [], mode: 'pass', held: [], release() { for (const go of this.held.splice(0)) go(); } };
    await page.route('**/audio/samples/**', async route => {
        samples.asked.push(route.request().url());
        if (samples.mode === 'fail') return route.abort('internetdisconnected');
        if (samples.mode === 'hold') await new Promise(resolve => samples.held.push(resolve));
        return route.continue().catch(() => {});
    });
    return samples;
}

const parts = [
    () => part('A progression that cannot be written', {}, async (page, check) => {
        const open = () => page.evaluate(() => document.getElementById('progression-editor-dialog').open);
        const status = () => text(page, '#progression-editor-status');
        const focused = () => page.evaluate(() => document.activeElement?.id);
        const apply = async () => { await click(page, '#progression-editor-apply-button'); await page.waitForTimeout(100); };

        await runMenuCommand(page, MENU.newProgression);
        await page.waitForSelector('#progression-editor-dialog[open]');
        const offered = await page.evaluate(() => ['chord-practice', 'progression-editor', 'pattern'].map(id => {
            const select = document.getElementById(`${id}-beat-unit-select`);
            return `${select.labels[0].textContent}: ${[...select.options].map(o => o.textContent).join(' ')}, on ${select.value}`;
        }));
        check('all three dialogs offer only the note values a time signature can have',
            offered.length === 3 && offered.every(text => text === 'Note value that gets one beat: 1 2 4 8 16, on 4'), offered.join(' | '));

        await page.selectOption('#progression-editor-beat-unit-select', '16');
        await typeChords(page, 'C F@1.25');
        await apply();
        check('a chord too close to the one before keeps it open, on the measure, saying what would work',
            await open() && await focused() === 'progression-editor-measure-0' &&
            /^Measure 1 has F on beat 1\.25\. .* such as beat 1\.5\.$/.test(await status()), await status());

        await typeChords(page, 'C F@1.5');
        await apply();
        check('put right, it is created', !await open() && await itemCount(page) === 1, await status());

        await page.evaluate(s => [...document.querySelectorAll(`${s} button`)].find(b => b.textContent === 'Edit Progression').click(), VISIBLE_PANEL);
        await page.waitForSelector('#progression-editor-dialog[open]');
        await typeChords(page, 'C F@1.25');
        await apply();
        check('editing it into one that cannot be keeps the editor open too', await open(), await status());
        await click(page, '#progression-editor-cancel-button');
        await click(page, PLAY);
        await playing(page);
        check('and the progression behind it still plays', true);
    }),

    () => part('A section name used twice', {}, async (page, check) => {
        await runMenuCommand(page, MENU.newProgression);
        await page.waitForSelector('#progression-editor-dialog[open]');
        await page.evaluate(() => { document.getElementById('progression-editor-section-input').closest('details').open = true; });
        await typeChords(page, 'C');
        await page.fill('#progression-editor-section-input', 'Verse');
        await page.keyboard.press('Enter');
        await click(page, '#progression-editor-insert-button');
        await typeChords(page, 'G');
        await page.fill('#progression-editor-section-input', 'verse');
        await click(page, '#progression-editor-apply-button');
        await page.waitForTimeout(100);
        const state = await page.evaluate(() => ({
            open: document.getElementById('progression-editor-dialog').open, focused: document.activeElement.id,
            value: document.getElementById('progression-editor-section-input').value,
            status: document.getElementById('progression-editor-status').textContent
        }));
        check('keeps the editor open, on the field, with what was typed', state.open && state.value === 'verse' &&
            state.focused === 'progression-editor-section-input' && state.status === 'Verse is already used, at measure 1.', JSON.stringify(state));
        await page.fill('#progression-editor-section-input', 'Chorus');
        await click(page, '#progression-editor-apply-button');
        await page.waitForTimeout(200);
        check('put right, it is created', await itemCount(page) === 1);
    }),

    () => part('Storage that is full', {
        init: () => {
            const store = Storage.prototype.setItem;
            Storage.prototype.setItem = function (...args) {
                if (window.__full) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
                return store.apply(this, args);
            };
        }
    }, async (page, check) => {
        const stored = () => page.evaluate(() => (JSON.parse(localStorage.getItem('unstrung-settings') ?? '{}').strummingPatterns ?? []).map(p => p.name).join());
        const press = async label => {
            await page.evaluate(({ s, label: l }) => [...document.querySelectorAll(`${s} button`)].find(b => b.textContent === l).click(), { s: VISIBLE_PANEL, label });
            await page.waitForTimeout(150);
        };
        await runMenuCommand(page, 'strumming-patterns');
        await page.waitForSelector(`${VISIBLE_PANEL} button`);
        await press('New Pattern');
        await page.waitForSelector('#pattern-dialog[open]');
        await page.fill('#pattern-name-input', 'Test Pattern');
        await page.fill('#pattern-strokes-input', 'D - - -');
        await page.evaluate(() => { window.__full = true; });
        await click(page, '#pattern-save-button');
        await page.waitForTimeout(200);
        const status = await text(page, '#pattern-status');
        check('a pattern is not said to be saved, and the dialog stays open with it',
            /^Not saved: the browser has no room left for this site\./.test(status) && await stored() === '' &&
            await page.evaluate(() => document.getElementById('pattern-dialog').open && document.getElementById('pattern-strokes-input').value) === 'D - - -', status);
        await page.evaluate(() => { window.__full = false; });
        await click(page, '#pattern-save-button');
        await page.waitForTimeout(200);
        check('saved again once there is room, it is kept once', await stored() === 'Test Pattern' &&
            !await page.evaluate(() => document.getElementById('pattern-dialog').open), await stored());

        await page.evaluate(() => { window.__full = true; });
        await press('Delete');
        const said = await page.evaluate(s => [...document.querySelectorAll(`${s} [aria-live]`)].map(e => e.textContent).join(' '), VISIBLE_PANEL);
        check('one that could not be deleted is said to be still there', /Could not delete Test Pattern/.test(said) && await stored() === 'Test Pattern', said);

        const terse = await page.evaluate(async () => {
            await window.unstrung.saveScreenReaderSettings({ terseBeatDescriptions: true, autoCollapseOnTabChange: true });
            return (await window.unstrung.getSettings()).terseBeatDescriptions;
        });
        check('an ordinary setting lasts for the visit', terse === true);
    }),

    () => part('A progression too large to open again', {
        init: () => { delete window.showOpenFilePicker; delete window.showSaveFilePicker; delete window.showDirectoryPicker; }
    }, async (page, check) => {
        const make = async instructions => {
            await runMenuCommand(page, MENU.newProgression);
            await page.waitForSelector('#progression-editor-dialog[open]');
            await typeChords(page, 'C');
            await page.evaluate(value => { document.getElementById('progression-editor-instructions-input').value = value; }, instructions);
            await click(page, '#progression-editor-apply-button');
            await page.waitForFunction(() => !document.getElementById('progression-editor-dialog').open);
        };
        const downloads = [];
        page.on('download', download => downloads.push(download.suggestedFilename()));
        const save = async () => {
            await page.keyboard.press('Control+s');
            await page.waitForTimeout(600);
            return page.evaluate(s => [...document.querySelectorAll(`${s} [aria-live]`)].map(e => e.textContent).join(' '), VISIBLE_PANEL);
        };
        await make('é'.repeat(530000));
        const said = await save();
        check('is not saved, and it says why', downloads.length === 0 &&
            /Not saved: the file would be 1036 KB, and unstrung opens files of up to 1024 KB\. Shorten its notes or instructions/.test(said), said.slice(0, 200));
        await make('é'.repeat(1000));
        await save();
        check('one of an ordinary size is', downloads.length === 1, downloads.join());
    }),

    () => part('Another activity started while a new pattern loads', {}, async (page, check) => {
        const samples = await watchSamples(page);
        await runMenuCommand(page, 'metronome');
        await page.evaluate(s => { window.__metronome = document.querySelector(s); }, PLAY);
        await makeProgression(page, 'F', 'Reggae Offbeat');
        await click(page, PLAY);
        await playing(page);
        samples.mode = 'hold';
        await choosePattern(page, TAB_PATTERN, 'Down Only');
        await page.waitForTimeout(400);
        check('the new pattern waits for its samples', samples.held.length > 0, `${samples.held.length} asked for`);
        await page.evaluate(() => window.__metronome.click());
        samples.release();
        samples.mode = 'pass';
        await page.waitForTimeout(1200);
        const state = await page.evaluate(s => [window.__metronome, document.querySelector(s)].map(b => b.getAttribute('aria-pressed')).join(), PLAY);
        check('the metronome goes on, and the progression stays stopped', state === 'true,false', state);
    }),

    () => part('A pattern changed while playing, and changed again as it loads', {}, async (page, check) => {
        const samples = await watchSamples(page);
        await makeProgression(page, 'F', 'Reggae Offbeat');
        await click(page, PLAY);
        await playing(page);
        samples.mode = 'hold';
        await choosePattern(page, TAB_PATTERN, 'Down Only');
        await page.waitForTimeout(300);
        await choosePattern(page, TAB_PATTERN, 'All Down-Up');
        samples.mode = 'pass';
        samples.release();
        await playing(page);
        check('it carries on by itself', true);
    }),

    () => part('A pattern changed while paused', {}, async (page, check) => {
        const samples = await watchSamples(page);
        await makeProgression(page, 'F', 'Reggae Offbeat');
        await click(page, PLAY);
        await playing(page);
        await click(page, PLAY);
        // A note has several takes, twang_f3_mf_rr1 to rr4, and a repeated one loads them all.
        const notes = () => new Set(samples.asked.map(url => url.replace(/_rr\d+(?=\.)/, ''))).size;
        const before = notes();
        await choosePattern(page, TAB_PATTERN, 'Down Only');
        await click(page, PLAY);
        await playing(page);
        check('Play loads the two low notes the new pattern adds', notes() === before + 2,
            `${before} before, ${samples.asked.length} after`);
    }),

    () => part('Downloads lost', {}, async (page, check) => {
        const samples = await watchSamples(page);
        await makeProgression(page, 'C');
        samples.mode = 'fail';
        await click(page, PLAY);
        await page.waitForFunction(s => document.querySelector(s).textContent !== '', `${VISIBLE_PANEL} [role="alert"]`);
        const said = await alert(page);
        const lost = samples.asked.length;
        check('says the samples could not be loaded, not that the notes are out of range',
            said === `${lost} guitar samples could not be loaded, for measure 1. Check the connection, then press Play to try again.`, said);
        samples.mode = 'pass';
        await click(page, PLAY);
        await playing(page);
        check('Play tries just those again, and plays', samples.asked.length === lost * 2 && await alert(page) === '',
            `${lost} lost, ${samples.asked.length} in all; "${await alert(page)}"`);
    }),

    ...['keys', 'open', 'match'].map(which => () => part(`A browser cache that refuses "${which}"`, {
        init: `{
            const refuse = () => Promise.reject(new DOMException('Refused.', 'UnknownError'));
            if ('${which}' === 'match') Cache.prototype.match = refuse; else CacheStorage.prototype['${which}'] = refuse;
        }`
    }, async (page, check) => {
        await makeProgression(page, 'C');
        await click(page, PLAY);
        await playing(page);
        check('the progression still plays', await alert(page) === '', await alert(page));
    })),

    () => part('The tuner\'s input', {
        init: () => {
            window.__inputs = [];
            navigator.mediaDevices.getUserMedia = () => new Promise((resolve, reject) => {
                const input = {
                    grant() {
                        input.stream = new window.__AudioContext().createMediaStreamDestination().stream;
                        resolve(input.stream);
                    },
                    refuse: () => reject(new DOMException('No.', 'NotAllowedError')),
                    live: () => input.stream?.getTracks().some(track => track.readyState === 'live') ?? false
                };
                window.__inputs.push(input);
            });
            window.__AudioContext = window.AudioContext;
            window.AudioContext = new Proxy(window.__AudioContext, {
                construct(target, args) {
                    if (window.__broken === 'context') throw new Error('No audio context.');
                    const context = new target(...args);
                    if (window.__broken === 'graph') context.createAnalyser = () => { throw new Error('No analyser.'); };
                    window.__lastContext = context;
                    return context;
                }
            });
        }
    }, async (page, check) => {
        await runMenuCommand(page, 'tuner');
        await page.waitForSelector(PLAY);
        const press = () => click(page, PLAY);
        const on = () => page.evaluate(s => document.querySelector(s).getAttribute('aria-pressed') === 'true', PLAY);
        const inputs = run => page.evaluate(async source => {
            new Function('inputs', source)(window.__inputs);
            await new Promise(resolve => setTimeout(resolve, 200));
            return window.__inputs.map(input => input.live()).join();
        }, run);

        for (const broken of ['context', 'graph']) {
            await page.evaluate(b => { window.__inputs = []; window.__broken = b; }, broken);
            await press();
            const live = await inputs('inputs[0].grant()');
            check(`is let go of where the audio ${broken} cannot be made`, live === 'false' && !await on(), live);
            if (broken === 'graph') {
                check('and the context is closed', await page.evaluate(() => window.__lastContext.state) === 'closed');
            }
        }
        await page.evaluate(() => { window.__inputs = []; window.__broken = null; });
        await press();
        check('opens on the next Start', await inputs('inputs[0].grant()') === 'true' && await on());
        await press();
        check('is let go of on Stop', await inputs('') === 'false' && !await on());

        for (const [order, first, second] of [['in order', 0, 1], ['the later one first', 1, 0]]) {
            await page.evaluate(() => { window.__inputs = []; });
            await press(); await press(); await press();
            const live = await inputs(`inputs[${first}].grant(); setTimeout(() => inputs[${second}].grant(), 50)`);
            check(`Start, Stop, Start keeps only the second, granted ${order}`, live === 'false,true' && await on(), live);
            await press();
        }
        await page.evaluate(() => { window.__inputs = []; });
        await press(); await press(); await press();
        const live = await inputs('inputs[1].grant(); setTimeout(() => inputs[0].refuse(), 50)');
        check('and a late refusal of the first does not stop it', live === 'false,true' && await on(), live);
    }),

    () => part('The folder of saved progressions', {
        init: () => {
            // The browser's own private folder stands in for one the player chose: a real handle,
            // which can be kept and asked for permission.
            window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Songs', { create: true });
            for (const name of ['queryPermission', 'requestPermission']) {
                FileSystemHandle.prototype[name] = async () => (window.__denied ? 'denied' : 'granted');
            }
        }
    }, async (page, check) => {
        const open = async () => {
            await runMenuCommand(page, MENU.openProgression);
            await page.waitForSelector('#progression-open-dialog[open]');
            const state = await page.evaluate(() => {
                const dialog = document.getElementById('progression-open-dialog');
                const said = (dialog.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean)
                    .map(id => document.getElementById(id).textContent.replace(/\s+/g, ' ').trim()).join(' ');
                const result = { said, empty: !document.getElementById('progression-open-empty').hidden, focused: document.activeElement === dialog };
                dialog.close();
                return result;
            });
            return state;
        };
        const right = (state, pattern, empty) => pattern.test(state.said) && state.empty === empty && state.focused;

        const none = await open();
        check('empty, it says there are none yet', right(none, /^There are no saved progressions in this folder yet/, true), JSON.stringify(none));
        await page.evaluate(() => { window.__denied = true; });
        const denied = await open();
        check('with permission refused, it says so and what to do', right(denied, /^Permission to use the folder Songs was not given.*choose another folder in Settings\.$/, false), JSON.stringify(denied));
        await page.evaluate(async () => {
            window.__denied = false;
            const file = await (await window.showDirectoryPicker()).getFileHandle('Broken.atex', { create: true });
            const writable = await file.createWritable();
            await writable.write('this is not alphaTex {');
            await writable.close();
        });
        const broken = await open();
        check('with only files that cannot be read, it says that', right(broken, /One file could not be opened and is not listed:$/, false), JSON.stringify(broken));
        await page.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('Songs', { recursive: true }));
        const gone = await open();
        check('deleted, it says it was not found', right(gone, /^The folder Songs was not found\./, false), JSON.stringify(gone));
    }),

    ...[320, 400].map(width => () => part(`The menu ${width} pixels wide, in a contrast theme`,
        { viewport: { width, height: 700 }, forcedColors: 'active' }, async (page, check) => {
            await page.focus('#app-menu-button');
            await page.keyboard.press('ArrowDown');
            const wrong = [];
            let seen = 0;
            const look = async () => {
                const item = await page.evaluate(() => {
                    const box = document.activeElement.getBoundingClientRect();
                    const style = getComputedStyle(document.activeElement);
                    return {
                        name: document.activeElement.textContent.trim(), role: document.activeElement.getAttribute('role'),
                        inside: box.left >= 0 && box.right <= innerWidth, outline: style.outlineStyle,
                        submenu: document.activeElement.hasAttribute('aria-haspopup')
                    };
                });
                seen++;
                if (item.role !== 'menuitem' || !item.inside || item.outline !== 'solid') wrong.push(JSON.stringify(item));
                return item;
            };
            const count = await page.evaluate(() => document.querySelectorAll('#app-menu-list > li > [role="menuitem"]').length);
            for (let i = 0; i < count; i++) {
                const item = await look();
                if (item.submenu) {
                    await page.keyboard.press('ArrowRight');
                    const inner = await page.evaluate(() => document.activeElement.closest('[role="menu"]').querySelectorAll('[role="menuitem"]').length);
                    for (let j = 0; j < inner; j++) { await look(); await page.keyboard.press('ArrowDown'); }
                    await page.keyboard.press('ArrowLeft');
                    const back = await page.evaluate(() => document.activeElement.textContent.trim());
                    if (back !== item.name) wrong.push(`leftArrow from ${item.name} went to ${back}`);
                }
                await page.keyboard.press('ArrowDown');
            }
            check(`each of the ${seen} items is on the page and outlined when focused, and leftArrow goes back`,
                seen > count && wrong.length === 0, wrong.join('; '));
        }))
];

try {
    console.log(`Web build in Edge: ${url}`);
    // Three at a time: none of these measures timing, but each plays or loads something.
    const results = new Array(parts.length);
    let next = 0;
    await Promise.all(Array.from({ length: 3 }, async () => {
        while (next < parts.length) {
            const index = next++;
            results[index] = await parts[index]();
        }
    }));
    console.log(results.join('\n'));
} finally {
    await browser.close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
