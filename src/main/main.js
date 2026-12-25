const { app, BrowserWindow, Menu, dialog, shell, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

const OPEN_FILE_FILTERS = [
    // atex is alphaTex, which saved chord progressions are written in.
    { name: 'Music notation files', extensions: ['gp', 'gpx', 'gp5', 'gp4', 'gp3', 'musicxml', 'xml', 'atex'] },
    { name: 'All files', extensions: ['*'] }
];

// The Help documents, generated from user-docs/ by scripts/build-help.mjs and committed. Required
// here for the links they contain: the markdown is not read at runtime, so this list is the only
// record of which URLs those documents offer.
const helpContent = require('../assets/help/help-content.json');

/**
 * A URL reduced to one spelling, so the allowlist compares like with like.
 *
 * A link written as "https://claude.ai" is reported by the DOM as "https://claude.ai/": a bare
 * domain gains a trailing slash, while anything with a path does not. Comparing the raw strings
 * therefore rejected exactly the links written without a path, and rejected them silently -- the
 * dialog closed and nothing opened. Anything that is not http or https reduces to null and can
 * never match, so prose cannot become a launchable URL of another kind.
 */
function canonicalUrl(url) {
    try {
        const parsed = new URL(url);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
    } catch {
        return null;
    }
}

const ALLOWED_EXTERNAL_URLS = new Set([
    // Linked from the Guitar Samples dialog, in the app's own markup.
    'https://github.com/sfzinstruments/karoryfer.black-and-green-guitars',
    'https://github.com/sfzinstruments/karoryfer.black-and-blue-basses',
    // The banner at the top of the window links to the site it comes from.
    'https://eyesunstrung.vip/',
    // Whatever the Help documents link to, collected when they were generated. First-party content
    // either way.
    ...(Array.isArray(helpContent.urls) ? helpContent.urls : [])
].map(canonicalUrl).filter(Boolean));

// An address on the list opens at once. Any other http or https address, such as a link in a
// progression's notes, opens only after a question naming the full address is answered Open: the
// notes come from files anyone can share, and a link's text need not say where it goes. Cancel is
// the default, so Enter or Escape on the question opens nothing. Since 2026-11-30; see
// docs/progression-instructions.md.
ipcMain.on('shell:open-external', async (event, url) => {
    const canonical = canonicalUrl(url);
    if (!canonical) return;
    if (ALLOWED_EXTERNAL_URLS.has(canonical)) {
        shell.openExternal(canonical);
        return;
    }
    const owner = BrowserWindow.fromWebContents(event.sender);
    const options = {
        type: 'question',
        title: 'Open web link',
        message: 'Open this address in your web browser?',
        detail: canonical,
        buttons: ['Open', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        noLink: true
    };
    const { response } = owner ? await dialog.showMessageBox(owner, options) : await dialog.showMessageBox(options);
    if (response === 0) shell.openExternal(canonical);
});

// The verification scripts point this at a scratch folder, so saving a progression or changing a
// setting while testing never touches the real profile or the real Documents folder.
if (process.env.UNSTRUNG_TEST_PROFILE) {
    const profile = path.resolve(process.env.UNSTRUNG_TEST_PROFILE);
    app.setPath('userData', path.join(profile, 'userData'));
    app.setPath('documents', path.join(profile, 'Documents'));
}

// --- Persisted app state: recently opened files and settings ---
const APP_STATE_PATH = path.join(app.getPath('userData'), 'app-state.json');
const MAX_RECENT_FILES = 10;

// Screen reader options. Auto-collapse defaults on because leaving a tab with expanded regions
// behind can wedge a screen reader for seconds; terse beats default off because the fuller
// description is the more helpful one until a player knows the shapes.
const DEFAULT_SCREEN_READER_SETTINGS = { terseBeatDescriptions: false, autoCollapseOnTabChange: true };

// Which recorded voice speaks chord names, and how loud it sits against the guitar. Zira by
// default, and below full volume: the name is there to be heard under the playing, not over it.
const DEFAULT_CHORD_VOICE_SETTINGS = { chordVoice: 'zira', chordVoicePercent: 50 };

// Time between strings in a strum, in milliseconds, wherever a file states no brush speed. The
// range and default match clampStrumSpacingMs in src/shared/audioTrack.mjs.
const DEFAULT_PLAYBACK_SETTINGS = { strumSpacingMs: 20 };

function readStrumSpacingMs(value, fallback) {
    const number = Number(value);
    if (value === null || String(value).trim() === '' || !Number.isFinite(number)) return fallback;
    return Math.max(0, Math.min(50, Math.round(number)));
}

// Where saved chord progressions live. Empty means the default below, so the default can follow
// the platform's Documents folder rather than being frozen into the state file.
let appState = {
    recentFiles: [], defaultOpenDirectory: '', progressionsDirectory: '',
    ...DEFAULT_SCREEN_READER_SETTINGS, ...DEFAULT_CHORD_VOICE_SETTINGS, ...DEFAULT_PLAYBACK_SETTINGS,
    // The player's own strumming patterns: { name, timeSignature, text } each. See
    // src/shared/strummingPatterns.mjs, A player's own patterns.
    strummingPatterns: [],
    // What was last chosen in each exercise's dialog, by the exercise's name: { chordRecall: {...} }.
    exercises: {}
};

/** Keeps only well-formed patterns, so a hand-edited state file cannot break the lists. */
function readStrummingPatterns(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(p => p && typeof p.name === 'string' && typeof p.timeSignature === 'string' &&
        typeof p.text === 'string').map(p => ({ name: p.name, timeSignature: p.timeSignature, text: p.text }));
}

/**
 * Each exercise's last choices, a flat object of plain values by the exercise's name. What the values
 * may be is the exercise's own to check as it reads them, readRecallSettings for Chord Recall, so a
 * new exercise or setting needs nothing here.
 */
function readExercises(value) {
    const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (!isObject(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, choices]) => isObject(choices)).map(([name, choices]) =>
        [name, Object.fromEntries(Object.entries(choices).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)))]));
}

function readBoolean(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
}

async function loadAppState() {
    try {
        const parsed = JSON.parse(await fs.readFile(APP_STATE_PATH, 'utf8'));
        return {
            // Deduped on the way in as well, to repair a list written before paths were resolved.
            recentFiles: Array.isArray(parsed.recentFiles) ? dedupeRecentFiles(parsed.recentFiles) : [],
            defaultOpenDirectory: typeof parsed.defaultOpenDirectory === 'string' ? parsed.defaultOpenDirectory : '',
            progressionsDirectory: typeof parsed.progressionsDirectory === 'string' ? parsed.progressionsDirectory : '',
            // A state file written before these existed must still come back with the defaults,
            // which for auto-collapse means true rather than the falsy reading of `undefined`.
            terseBeatDescriptions: readBoolean(parsed.terseBeatDescriptions,
                DEFAULT_SCREEN_READER_SETTINGS.terseBeatDescriptions),
            autoCollapseOnTabChange: readBoolean(parsed.autoCollapseOnTabChange,
                DEFAULT_SCREEN_READER_SETTINGS.autoCollapseOnTabChange),
            // A state file written before these existed comes back with the defaults, the same
            // way the screen reader settings above do.
            chordVoice: typeof parsed.chordVoice === 'string'
                ? parsed.chordVoice : DEFAULT_CHORD_VOICE_SETTINGS.chordVoice,
            chordVoicePercent: Number.isFinite(parsed.chordVoicePercent)
                ? parsed.chordVoicePercent : DEFAULT_CHORD_VOICE_SETTINGS.chordVoicePercent,
            strumSpacingMs: readStrumSpacingMs(parsed.strumSpacingMs, DEFAULT_PLAYBACK_SETTINGS.strumSpacingMs),
            strummingPatterns: readStrummingPatterns(parsed.strummingPatterns),
            exercises: readExercises(parsed.exercises)
        };
    } catch {
        return {
            recentFiles: [], defaultOpenDirectory: '', progressionsDirectory: '',
            ...DEFAULT_SCREEN_READER_SETTINGS, ...DEFAULT_CHORD_VOICE_SETTINGS, ...DEFAULT_PLAYBACK_SETTINGS,
            strummingPatterns: [],
            exercises: {}
        };
    }
}

// Writes are queued, and go to a temporary file that replaces the real one only once complete.
//
// Two saves used to be able to overlap -- ticking both Screen Reader checkboxes in quick
// succession is enough -- and because each writeFile truncates and then writes at its own offset,
// the longer payload could leave bytes past the end of the shorter one. That produced a state file
// ending in a stray brace, which failed to parse and so silently discarded the recent files list
// and every setting. Queueing makes the last save win predictably; renaming means a half-written
// file is never the one on disk, even if the app is killed mid-write.
let appStateWriteQueue = Promise.resolve();

async function writeAppStateNow() {
    const temporaryPath = `${APP_STATE_PATH}.tmp`;
    await fs.writeFile(temporaryPath, JSON.stringify(appState, null, 2), 'utf8');
    await fs.rename(temporaryPath, APP_STATE_PATH);
}

function saveAppState() {
    const write = appStateWriteQueue.then(writeAppStateNow);
    // The queue must survive a failed write, or one error would wedge every later save. The
    // caller still sees the rejection.
    appStateWriteQueue = write.catch(() => {});
    return write;
}

/**
 * Identity of a file for the recent files list.
 *
 * One file can arrive spelled more than one way: the Open dialog gives backslashes, but a list
 * saved by an earlier version may hold a path typed on its command line, possibly with forward
 * slashes, and on Windows the case is not significant either. Comparing the raw strings let the same song appear twice, so paths are
 * resolved to one form and, on Windows, compared without regard to case.
 */
function recentFileKey(filePath) {
    const resolved = path.resolve(filePath);
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/** Drops repeats of the same file, keeping the first (most recent) spelling of each. */
function dedupeRecentFiles(filePaths) {
    const seen = new Set();
    return filePaths.filter(filePath => {
        const key = recentFileKey(filePath);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

async function addRecentFile(filePath) {
    // Stored resolved, so the list holds one spelling per file however it was opened.
    const resolved = path.resolve(filePath);
    appState.recentFiles = dedupeRecentFiles([resolved, ...appState.recentFiles])
        .slice(0, MAX_RECENT_FILES);
    await saveAppState();
}

async function isExistingDirectory(dirPath) {
    try {
        return (await fs.stat(dirPath)).isDirectory();
    } catch {
        return false;
    }
}

async function pathExists(candidatePath) {
    try {
        await fs.stat(candidatePath);
        return true;
    } catch {
        return false;
    }
}

ipcMain.handle('settings:get', () => ({
    defaultOpenDirectory: appState.defaultOpenDirectory,
    progressionsDirectory: progressionsDirectory(),
    defaultProgressionsDirectory: defaultProgressionsDirectory(),
    terseBeatDescriptions: appState.terseBeatDescriptions,
    autoCollapseOnTabChange: appState.autoCollapseOnTabChange,
    chordVoice: appState.chordVoice,
    chordVoicePercent: appState.chordVoicePercent,
    strumSpacingMs: appState.strumSpacingMs,
    strummingPatterns: appState.strummingPatterns,
    exercises: appState.exercises
}));

/** The playback settings. Clamped here, as the chord voice is, since this is what is stored. */
ipcMain.handle('settings:save-playback', async (_event, settings) => {
    appState.strumSpacingMs = readStrumSpacingMs(settings?.strumSpacingMs, appState.strumSpacingMs);
    await saveAppState();
    return { strumSpacingMs: appState.strumSpacingMs };
});

/**
 * Which recorded voice speaks chord names, and how loud it sits against the guitar.
 *
 * Clamped here rather than trusted from the renderer: this is what gets written to disk and read
 * back on every later launch, so a bad value would persist rather than being corrected next time.
 */
ipcMain.handle('settings:save-chord-voice', async (_event, settings) => {
    if (typeof settings?.chordVoice === 'string') appState.chordVoice = settings.chordVoice;
    const percent = Number(settings?.chordVoicePercent);
    if (Number.isFinite(percent)) {
        appState.chordVoicePercent = Math.max(0, Math.min(100, Math.round(percent)));
    }
    await saveAppState();
    return { chordVoice: appState.chordVoice, chordVoicePercent: appState.chordVoicePercent };
});

/** What was chosen in one exercise's dialog, to open it with next time. */
ipcMain.handle('settings:save-exercise', async (_event, { name, choices }) => {
    appState.exercises = readExercises({ ...appState.exercises, [String(name)]: choices });
    await saveAppState();
});

/** The player's whole list of strumming patterns, replacing what was kept. */
ipcMain.handle('settings:save-strumming-patterns', async (_event, patterns) => {
    const before = appState.strummingPatterns;
    const wanted = readStrummingPatterns(patterns);
    appState.strummingPatterns = wanted;
    try {
        await saveAppState();
    } catch (error) {
        // Not on disk, so not kept here either: the page says it was not saved.
        if (appState.strummingPatterns === wanted) appState.strummingPatterns = before;
        throw error;
    }
    return wanted;
});

// Exporting and importing strumming patterns: one plain text file, chosen in the system dialogs.
// Settings are out of reach in File Explorer, so this is how patterns are backed up and shared.
const PATTERN_FILE_FILTERS = [{ name: 'Text files', extensions: ['txt'] }, { name: 'All files', extensions: ['*'] }];
// Shared with the web version and the page, which checks before it saves. Loaded with import(): it is
// an ES module and this file is CommonJS.
const fileLimits = import('../shared/fileLimits.mjs');

ipcMain.handle('patterns:export', async (event, { text, suggestedName }) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showSaveDialog(window, {
        title: 'Export strumming patterns',
        defaultPath: path.join(app.getPath('documents'), `${safeFileName(suggestedName)}.txt`),
        filters: PATTERN_FILE_FILTERS,
        properties: ['createDirectory', 'showOverwriteConfirmation']
    });
    if (result.canceled || !result.filePath) return null;
    await writeFileAtomically(result.filePath, String(text));
    return { filePath: result.filePath, name: path.basename(result.filePath) };
});

ipcMain.handle('patterns:import', async event => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(window, {
        title: 'Import strumming patterns',
        defaultPath: app.getPath('documents'),
        filters: PATTERN_FILE_FILTERS,
        properties: ['openFile']
    });
    if (result.canceled || !result.filePaths?.[0]) return null;
    const filePath = result.filePaths[0];
    const { size } = await fs.stat(filePath);
    if (size > (await fileLimits).MAX_PATTERN_FILE_BYTES) throw new Error('it is too large to be a file of strumming patterns');
    return { name: path.basename(filePath), text: await fs.readFile(filePath, 'utf8') };
});

ipcMain.handle('settings:save-screen-reader', async (_event, settings) => {
    appState.terseBeatDescriptions = readBoolean(settings?.terseBeatDescriptions,
        appState.terseBeatDescriptions);
    appState.autoCollapseOnTabChange = readBoolean(settings?.autoCollapseOnTabChange,
        appState.autoCollapseOnTabChange);
    await saveAppState();
    return {
        terseBeatDescriptions: appState.terseBeatDescriptions,
        autoCollapseOnTabChange: appState.autoCollapseOnTabChange
    };
});

ipcMain.handle('settings:clear-recent-files', async event => {
    const removedCount = appState.recentFiles.length;
    appState.recentFiles = [];
    await saveAppState();
    sendRecentFiles(BrowserWindow.fromWebContents(event.sender));
    return { removedCount };
});

ipcMain.handle('settings:remove-stale-recent-files', async event => {
    const checks = await Promise.all(appState.recentFiles.map(async filePath => ({ filePath, exists: await pathExists(filePath) })));
    const removedCount = checks.filter(c => !c.exists).length;
    appState.recentFiles = checks.filter(c => c.exists).map(c => c.filePath);
    await saveAppState();
    sendRecentFiles(BrowserWindow.fromWebContents(event.sender));
    return { removedCount };
});

ipcMain.handle('settings:choose-directory', async event => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(window, {
        title: 'Choose default folder for Open File',
        properties: ['openDirectory']
    });
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
});

ipcMain.handle('settings:validate-and-save-directory', async (_event, dirPath) => {
    const trimmed = (dirPath ?? '').trim();
    if (trimmed !== '' && !(await isExistingDirectory(trimmed))) {
        return { valid: false };
    }
    appState.defaultOpenDirectory = trimmed;
    await saveAppState();
    return { valid: true };
});
// --- end persisted app state ---

// --- Saved chord progressions ---
//
// Saved as alphaTex files in an ordinary folder the user can reach from Explorer or Finder, rather
// than in the app's own data. That gives backup, sharing and sub-folders for free, and means no
// export or import feature is needed to get them out.
//
// The default is Documents/Unstrung/Progressions. Electron resolves the Documents folder on every
// platform, so this is not a Windows path; it is stored as empty rather than spelled out, so a
// machine whose Documents folder moves still finds it.

const PROGRESSION_EXTENSION = '.atex';
const MAX_PROGRESSION_FOLDER_DEPTH = 12;
// Files and folders looked at in one listing, at most. Far more than a folder of progressions
// holds; a folder that holds more is listed in part and the dialog says so.
const MAX_PROGRESSION_FOLDER_ENTRIES = 2000;

function defaultProgressionsDirectory() {
    return path.join(app.getPath('documents'), 'Unstrung', 'Progressions');
}

function progressionsDirectory() {
    return appState.progressionsDirectory || defaultProgressionsDirectory();
}

ipcMain.handle('settings:choose-progressions-directory', async event => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const options = {
        title: 'Choose folder for saved chord progressions',
        properties: ['openDirectory', 'createDirectory']
    };
    if (await isExistingDirectory(progressionsDirectory())) options.defaultPath = progressionsDirectory();
    const result = await dialog.showOpenDialog(window, options);
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
});

/**
 * Sets the progressions folder. Empty, or the default spelled out, both mean the default.
 *
 * Another folder has to exist already: creating one from a mistyped path would scatter saves
 * somewhere nobody meant. The default is the exception, and is created on first save.
 */
ipcMain.handle('settings:save-progressions-directory', async (_event, dirPath) => {
    const trimmed = (dirPath ?? '').trim();
    if (trimmed === '' || recentFileKey(trimmed) === recentFileKey(defaultProgressionsDirectory())) {
        appState.progressionsDirectory = '';
    } else if (await isExistingDirectory(trimmed)) {
        appState.progressionsDirectory = path.resolve(trimmed);
    } else {
        return { valid: false, directory: progressionsDirectory() };
    }
    await saveAppState();
    return { valid: true, directory: progressionsDirectory() };
});

// Files the renderer may write to without a Save dialog: ones it opened from the folder or saved
// through the dialog. Anything else has to go through the dialog, so a renderer bug cannot
// overwrite an arbitrary file.
const knownProgressionFiles = new Set();

function isInside(root, candidate) {
    const relative = path.relative(root, candidate);
    return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/**
 * The folder as a tree: sub-folders first, then files, each in name order.
 *
 * Every progression file's text comes back with it, so the renderer can check each one against
 * the chord library and say which it had to skip. They are small, and reading them now is what
 * lets the open dialog list only the ones that will actually open.
 *
 * Throws where the folder itself cannot be read. A sub-folder that cannot is listed with `error`:
 * until 2026-12-24 either one looked empty.
 */
async function scanProgressionFolder(root, relative, depth, budget) {
    const { MAX_PROGRESSION_FILE_BYTES } = await fileLimits;
    const entries = await fs.readdir(path.join(root, relative), { withFileTypes: true });
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    entries.sort((a, b) => collator.compare(a.name, b.name));

    const folders = [];
    const files = [];
    for (const entry of entries) {
        // Hidden entries are the system's, not the player's: .git, .DS_Store and the like.
        if (entry.name.startsWith('.')) continue;
        // A folder chosen for progressions should hold little else. One that holds far more, such
        // as Documents itself, is listed only in part rather than walked to the bottom while the
        // dialog waits. Finding 13 of the November review.
        if (budget.left <= 0) {
            budget.cut = true;
            break;
        }
        budget.left--;
        const entryRelative = relative ? path.join(relative, entry.name) : entry.name;

        if (entry.isDirectory()) {
            if (depth >= MAX_PROGRESSION_FOLDER_DEPTH) {
                budget.cut = true;
                continue;
            }
            const node = { type: 'folder', name: entry.name, path: entryRelative, children: [] };
            try {
                node.children = await scanProgressionFolder(root, entryRelative, depth + 1, budget);
            } catch (error) {
                node.error = `the folder could not be read: ${error.message}`;
            }
            folders.push(node);
        } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === PROGRESSION_EXTENSION) {
            const file = {
                type: 'file', name: path.basename(entry.name, path.extname(entry.name)), path: entryRelative
            };
            try {
                const fullPath = path.join(root, entryRelative);
                const { size } = await fs.stat(fullPath);
                if (size > MAX_PROGRESSION_FILE_BYTES) file.error = 'too large to be a saved progression';
                else file.text = await fs.readFile(fullPath, 'utf8');
            } catch (error) {
                file.error = `could not be read: ${error.message}`;
            }
            files.push(file);
        }
    }
    return [...folders, ...files];
}

ipcMain.handle('progressions:list', async () => {
    const directory = progressionsDirectory();
    const exists = await isExistingDirectory(directory);
    const budget = { left: MAX_PROGRESSION_FOLDER_ENTRIES, cut: false };
    // The default folder is made by the first save, so until then it is only empty. One that was
    // chosen and is no longer there is a problem to say.
    if (!exists) return { directory, exists, tree: [], ...(appState.progressionsDirectory ? { problem: 'was not found' } : {}) };
    try {
        const tree = await scanProgressionFolder(directory, '', 0, budget);
        return { directory, exists, tree, incomplete: budget.cut };
    } catch (error) {
        return { directory, exists, tree: [], problem: `could not be read: ${error.message}` };
    }
});

/** One file from the folder, read again at the moment it is opened so it is never stale. */
ipcMain.handle('progressions:read', async (_event, relativePath) => {
    const root = progressionsDirectory();
    const filePath = path.resolve(root, String(relativePath ?? ''));
    if (!isInside(root, filePath)) throw new Error('That file is not in the progressions folder.');
    // Checked again, since it may have changed after the folder was listed.
    const { size } = await fs.stat(filePath);
    if (size > (await fileLimits).MAX_PROGRESSION_FILE_BYTES) throw new Error('it is too large to be a saved progression');
    const text = await fs.readFile(filePath, 'utf8');
    knownProgressionFiles.add(recentFileKey(filePath));
    return { filePath, name: path.basename(filePath, path.extname(filePath)), text };
});

/** A file name from a suggested title, with the characters no platform allows taken out. */
function safeFileName(name) {
    const cleaned = String(name ?? '')
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/[. ]+$/, '')
        .slice(0, 100);
    return cleaned || 'Chord progression';
}

// Writes to one file go one after another, so the last one asked for is the one left, and each has a
// temporary file of its own, removed if it fails. Until 2026-12-24 every write to a file shared one
// temporary file, so two at once could mix. Finding 5 of docs/unstrungApp-code-review-astra63.html.
const fileWrites = new Map();
let temporaryFileNumber = 0;

async function replaceFile(filePath, text) {
    const temporaryPath = `${filePath}.${process.pid}-${++temporaryFileNumber}.tmp`;
    try {
        await fs.writeFile(temporaryPath, text, 'utf8');
        await fs.rename(temporaryPath, filePath);
    } catch (error) {
        await fs.rm(temporaryPath, { force: true }).catch(() => {});
        throw error;
    }
}

function writeFileAtomically(filePath, text) {
    const key = recentFileKey(filePath);
    const write = (fileWrites.get(key) ?? Promise.resolve()).then(() => replaceFile(filePath, text));
    // The next write waits for this one whether or not it fails.
    const settled = write.catch(() => {}).then(() => {
        if (fileWrites.get(key) === settled) fileWrites.delete(key);
    });
    fileWrites.set(key, settled);
    return write;
}

/** Asks before replacing a file the Save dialog did not ask about. */
async function confirmReplace(window, filePath) {
    const { response } = await dialog.showMessageBox(window, {
        type: 'warning',
        title: 'Save chord progression',
        message: `${path.basename(filePath)} already exists. Replace it?`,
        buttons: ['Replace', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        noLink: true
    });
    return response === 0;
}

/**
 * Saves a progression.
 *
 * With `filePath` -- a file this session opened or saved -- it is overwritten in place, which is
 * Save. Without one, the system's Save dialog opens in the progressions folder, which is Save As
 * and the first save. That dialog can also make new folders, which is how the tree of saved
 * progressions gets its structure.
 *
 * Returns null when the dialog was cancelled.
 */
ipcMain.handle('progressions:save', async (event, { text, filePath, suggestedName }) => {
    let target = filePath ? path.resolve(filePath) : null;
    if (target && !knownProgressionFiles.has(recentFileKey(target))) target = null;

    if (!target) {
        const directory = progressionsDirectory();
        // The default folder may not exist yet; a chosen one was checked when it was set.
        await fs.mkdir(directory, { recursive: true }).catch(() => {});
        const window = BrowserWindow.fromWebContents(event.sender);
        const result = await dialog.showSaveDialog(window, {
            title: 'Save chord progression',
            defaultPath: path.join(directory, `${safeFileName(suggestedName)}${PROGRESSION_EXTENSION}`),
            filters: [{ name: 'Chord progressions', extensions: [PROGRESSION_EXTENSION.slice(1)] }],
            properties: ['createDirectory', 'showOverwriteConfirmation']
        });
        if (result.canceled || !result.filePath) return null;
        target = result.filePath;
        if (path.extname(target).toLowerCase() !== PROGRESSION_EXTENSION) {
            // The dialog asked about the name as typed, not the one with the extension.
            target += PROGRESSION_EXTENSION;
            if (await pathExists(target) && !await confirmReplace(window, target)) return null;
        }
    }

    await writeFileAtomically(target, String(text));
    knownProgressionFiles.add(recentFileKey(target));
    return {
        filePath: target,
        name: path.basename(target, path.extname(target)),
        // Saved somewhere the open dialog will not look. Worth saying, or the progression seems
        // to vanish the next time it is wanted.
        insideFolder: isInside(progressionsDirectory(), target)
    };
});

ipcMain.handle('progressions:open-folder', async () => {
    const directory = progressionsDirectory();
    await fs.mkdir(directory, { recursive: true }).catch(() => {});
    const failure = await shell.openPath(directory);
    return { directory, error: failure || null };
});

// Whether any chord practice tab holds changes that are not saved. The renderer keeps this current,
// so closing the window only has to ask when there is something to lose, and never waits on the
// renderer when there is not.
let unsavedProgressions = false;
let quitConfirmed = false;

ipcMain.on('progressions:set-unsaved', (_event, value) => {
    unsavedProgressions = value === true;
});

ipcMain.on('app:quit-confirmed', event => {
    quitConfirmed = true;
    BrowserWindow.fromWebContents(event.sender)?.close();
});

// When the page was last asked about closing, and whether it said it had the question. A page that
// has stopped responding never says so, and the window would wait on it for good: until 2026-11-11
// only Task Manager could end it. Now a close that comes once the page has gone QUIT_ANSWER_MS
// without acknowledging the last one is let through. Finding 19 of the November review.
const QUIT_ANSWER_MS = 5000;
let quitAskedAt = null;
let quitAcknowledged = false;

ipcMain.on('app:confirm-quit-received', () => {
    quitAcknowledged = true;
});
// --- end saved chord progressions ---

// --- Opening song files ---
//
// The renderer's menu asks for these; there is no native menu. The file's bytes go to the renderer,
// which parses them, so the same parsing runs wherever the renderer does.

/** The recent files as the renderer's menu lists them: the full path, and the name to show. */
function recentFilesForRenderer() {
    return appState.recentFiles.map(filePath => ({ path: filePath, name: path.basename(filePath) }));
}

function sendRecentFiles(window) {
    window?.webContents.send('files:recent-changed', recentFilesForRenderer());
}

async function openFilePath(window, filePath) {
    const fileName = path.basename(filePath);

    try {
        const buffer = await fs.readFile(filePath);
        window.webContents.send('files:opened', { fileName, data: new Uint8Array(buffer) });
        await addRecentFile(filePath);
        sendRecentFiles(window);
    } catch (error) {
        window.webContents.send('files:open-error', { fileName, message: error.message });
    }
}

ipcMain.handle('files:get-recent', () => recentFilesForRenderer());

ipcMain.handle('files:open-dialog', event =>
    openFileFromDialog(BrowserWindow.fromWebContents(event.sender)));

// Only a path already on the recent list. The renderer names one of those rather than handing over
// a path of its own, so nothing in the page can have an arbitrary file read.
ipcMain.handle('files:open-recent', async (event, filePath) => {
    const wanted = recentFileKey(String(filePath ?? ''));
    const match = appState.recentFiles.find(recent => recentFileKey(recent) === wanted);
    if (!match) return;
    await openFilePath(BrowserWindow.fromWebContents(event.sender), match);
});

ipcMain.handle('app:get-version', () => app.getVersion());

async function openFileFromDialog(window) {
    const options = {
        title: 'Choose a song file',
        properties: ['openFile'],
        filters: OPEN_FILE_FILTERS
    };
    if (appState.defaultOpenDirectory && await isExistingDirectory(appState.defaultOpenDirectory)) {
        options.defaultPath = appState.defaultOpenDirectory;
    }

    const result = await dialog.showOpenDialog(window, options);

    if (result.canceled || result.filePaths.length === 0) {
        return;
    }

    await openFilePath(window, result.filePaths[0]);
}

// --- Instrument sample playback (Tools menu) ---
// Samples are bundled with the app under src/assets/samples, copied from two Karoryfer packs,
// each preserving that repo's own relative folder structure so its .sfz path resolution rules
// (sample= paths resolve relative to the Programs/ directory) keep working unmodified.
//
// Two packs, one pool. The guitar bottoms out at its own low E, MIDI 40, and everything below
// that had no sample at all: a bass part could not be played, nor a guitar in a drop tuning. The
// bass fills exactly that gap and stops where the guitar starts, so each pitch is still served by
// one recording and nothing has to choose between them. The seam is audible -- a bass line
// crossing E2 changes instrument -- and that is the accepted cost of not special-casing by track.
const SAMPLES_ROOT = path.join(__dirname, '..', 'assets', 'samples');

// --- Listening to the web audio ---
// `npm run start:web-audio` starts the app with --web-audio, and every sample and spoken chord name
// is then read from the Opus copies that scripts/build-web-audio.mjs makes for the web version,
// instead of from the WAVs. It exists to compare the two by ear, in the real app, on real songs.
// The copies are in dist-web/audio, under the same folder structure as src/assets.
const ASSETS_ROOT = path.join(__dirname, '..', 'assets');
const WEB_AUDIO_ROOT = path.join(__dirname, '..', '..', 'dist-web', 'audio');
const useWebAudio = process.argv.includes('--web-audio');

function webAudioPathFor(wavPath) {
    const relative = path.relative(ASSETS_ROOT, wavPath).replace(/\.wav$/i, '.opus');
    return path.join(WEB_AUDIO_ROOT, relative);
}
const GREEN_GRETSCH_PROGRAMS_DIR = path.join(SAMPLES_ROOT, 'green-gretsch', 'Programs');
const BLACK_BASS_PROGRAMS_DIR = path.join(SAMPLES_ROOT, 'black-and-blue-bass', 'Programs');

// Each map's keys are sounding pitch. That is how the guitar pack ships; the bass pack's own maps
// are an octave above sounding, being written for bass notation, and scripts/fetch-bass-samples.mjs
// corrects them when it writes the map read here.
const SAMPLE_SOURCES = [
    {
        name: 'green Gretsch guitar',
        programsDir: GREEN_GRETSCH_PROGRAMS_DIR,
        mapPath: path.join(GREEN_GRETSCH_PROGRAMS_DIR, 'modules', 'maps_green', 'ord.sfz')
    },
    {
        name: 'dark black bass',
        programsDir: BLACK_BASS_PROGRAMS_DIR,
        mapPath: path.join(BLACK_BASS_PROGRAMS_DIR, 'modules', 'maps_black', 'reg.sfz')
    }
];

const NOTE_LETTER_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function midiKeyToPitchName(midiKey) {
    const octave = Math.floor(midiKey / 12) - 1;
    return `${NOTE_LETTER_NAMES[midiKey % 12]}${octave}`;
}

function resolveSamplePath(resolveBase, sample) {
    return path.resolve(resolveBase, sample.replace(/\\/g, '/'));
}

/**
 * Returns a WAV containing only the first `maxSeconds` of audio.
 *
 * The samples on disk run 6 to 7 seconds each so a note can ring for as long as the music
 * asks. Most playback needs far less than that, and sending the whole file costs both IPC
 * bandwidth and decode time. This trims per request, so a caller that genuinely needs the
 * full sustain simply asks for it; nothing is lost from the stored samples.
 *
 * Returns the buffer untouched if it isn't a WAV we recognise, or if the requested length
 * already covers the whole recording, so a bad request degrades to current behaviour.
 */
function sliceWavToDuration(buffer, maxSeconds) {
    if (!Number.isFinite(maxSeconds) || maxSeconds <= 0) return buffer;
    if (buffer.length < 12) return buffer;
    if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') return buffer;

    let byteRate = 0;
    let blockAlign = 0;
    let factValueOffset = -1;
    let dataOffset = -1;
    let dataSize = 0;

    let offset = 12;
    while (offset + 8 <= buffer.length) {
        const chunkId = buffer.toString('ascii', offset, offset + 4);
        const chunkSize = buffer.readUInt32LE(offset + 4);

        if (chunkId === 'fmt ' && offset + 24 <= buffer.length) {
            byteRate = buffer.readUInt32LE(offset + 16);
            blockAlign = buffer.readUInt16LE(offset + 20);
        } else if (chunkId === 'fact') {
            factValueOffset = offset + 8;
        } else if (chunkId === 'data') {
            dataOffset = offset + 8;
            dataSize = Math.min(chunkSize, buffer.length - dataOffset);
            break; // Anything after the audio data is dropped along with the tail we trim.
        }
        offset += 8 + chunkSize + (chunkSize % 2);
    }

    if (dataOffset < 0 || byteRate <= 0 || blockAlign <= 0) return buffer;

    // Keep whole sample frames, otherwise the decoder sees a torn final frame.
    const wantedBytes = Math.ceil((maxSeconds * byteRate) / blockAlign) * blockAlign;
    if (wantedBytes >= dataSize) return buffer;

    const out = Buffer.alloc(dataOffset + wantedBytes);
    buffer.copy(out, 0, 0, dataOffset + wantedBytes);
    out.writeUInt32LE(out.length - 8, 4);          // RIFF chunk size
    out.writeUInt32LE(wantedBytes, dataOffset - 4); // data chunk size
    if (factValueOffset >= 0 && factValueOffset + 4 <= out.length) {
        out.writeUInt32LE(wantedBytes / blockAlign, factValueOffset); // frame count
    }
    return out;
}

let cachedOrdRegionsByKey = null;

// Where each note+velocity has reached in its round-robin cycle. Keyed "<midi>:<velocity>",
// so every note advances through its own takes independently.
const roundRobinCursors = new Map();

// The map itself, and how .sfz files are read, is in src/shared/sampleMap.mjs, which the web build
// uses too. Loaded with import(): it is an ES module and this file is CommonJS.
let sampleMapModule = null;
async function loadSampleMapModule() {
    sampleMapModule ??= await import('../shared/sampleMap.mjs');
    return sampleMapModule;
}

async function getOrdRegionsByKey() {
    if (!cachedOrdRegionsByKey) {
        const { parseSfzRegions, buildSampleMap } = await loadSampleMapModule();
        const sources = [];
        for (const source of SAMPLE_SOURCES) {
            sources.push({
                regions: parseSfzRegions(await fs.readFile(source.mapPath, 'utf8')),
                base: source.programsDir
            });
        }
        cachedOrdRegionsByKey = buildSampleMap(sources);
    }
    return cachedOrdRegionsByKey;
}

ipcMain.handle('guitar-samples:get-notes', async () => {
    const byKey = await getOrdRegionsByKey();
    return [...byKey.keys()].sort((a, b) => a - b).map(key => ({ key, label: midiKeyToPitchName(key) }));
});

// Advances this note+velocity to its next round-robin take, cycling in the order the sample
// pack's seq_position opcodes define. Sequential cycling is the point of round robins: it
// guarantees a repeated note varies, which random selection cannot, since random draws
// regularly return the same recording twice in a row.
// `maxSeconds` is optional: callers that only need a short note get a correspondingly
// smaller WAV instead of the full sustain.
ipcMain.handle('guitar-samples:get-audio', async (_event, { key, velocity, maxSeconds }) => {
    const { VELOCITY_LABELS } = await loadSampleMapModule();
    if (!VELOCITY_LABELS.includes(velocity)) throw new Error(`Unknown velocity "${velocity}"`);
    const byKey = await getOrdRegionsByKey();
    const candidates = byKey.get(key)?.[velocity];
    if (!candidates || candidates.length === 0) throw new Error(`No "${velocity}" sample for key ${key}`);

    const cursorKey = `${key}:${velocity}`;
    const next = ((roundRobinCursors.get(cursorKey) ?? -1) + 1) % candidates.length;
    roundRobinCursors.set(cursorKey, next);
    const region = candidates[next];
    const filePath = resolveSamplePath(region.base, region.sample);
    if (useWebAudio) {
        // The Opus copy, whole: it cannot be cut by bytes the way a WAV can, and the playback code
        // already stops a note when it wants it to stop.
        return new Uint8Array(await fs.readFile(webAudioPathFor(filePath)));
    }
    const buffer = await fs.readFile(filePath);
    return new Uint8Array(sliceWavToDuration(buffer, maxSeconds));
});
// --- end Green Gretsch guitar sample playback ---

// --- Spoken phrases, rendered ahead of time ---
//
// The chord names are committed under src/assets/speech, one directory per voice with a manifest
// mapping each phrase to its file. Nothing is synthesized here, at run time or at build time.
//
// That is the whole point of them. Speaking chord names used to shell out to PowerShell, which
// worked from source and silently did not work once installed, cannot work inside an app store
// sandbox, and had no equivalent on macOS or Linux. Reading a file has none of those problems.
const SPEECH_DIR = path.join(__dirname, '..', 'assets', 'speech');
let speechManifests = null;

async function loadSpeechManifests() {
    if (speechManifests) return speechManifests;
    speechManifests = {};
    for (const id of await fs.readdir(SPEECH_DIR)) {
        try {
            const raw = await fs.readFile(path.join(SPEECH_DIR, id, 'manifest.json'), 'utf8');
            speechManifests[id] = JSON.parse(raw);
        } catch { /* not a voice directory */ }
    }
    return speechManifests;
}

ipcMain.handle('speech:list-voices', async () => {
    const manifests = await loadSpeechManifests();
    const voices = Object.values(manifests)
        .map(manifest => ({ id: manifest.voice, label: manifest.label }))
        .sort((a, b) => a.label.localeCompare(b.label));
    return { supported: voices.length > 0, voices };
});

/** The audio for each phrase, skipping any the voice has no recording of. */
ipcMain.handle('speech:get-phrases', async (_event, { voice, phrases }) => {
    const manifest = (await loadSpeechManifests())[voice];
    if (!manifest) throw new Error(`No speech assets for voice "${voice}"`);

    const rendered = [];
    for (const text of phrases ?? []) {
        const fileName = manifest.phrases[text];
        if (!fileName) continue;
        const filePath = path.join(SPEECH_DIR, voice, fileName);
        rendered.push({
            text,
            bytes: new Uint8Array(await fs.readFile(useWebAudio ? webAudioPathFor(filePath) : filePath))
        });
    }
    return rendered;
});
// --- end spoken phrases ---

// --- Chord library (Tools menu) ---
// Generated by scripts/build-chord-library.mjs. Every voicing in it has already been
// verified against its chord's interval formula at build time, so nothing here re-checks
// the theory; this just serves the file.
const CHORD_LIBRARY_PATH = path.join(__dirname, '..', 'assets', 'chords', 'chord-library.json');

let cachedChordLibrary = null;

ipcMain.handle('chords:get-library', async () => {
    if (!cachedChordLibrary) {
        cachedChordLibrary = JSON.parse(await fs.readFile(CHORD_LIBRARY_PATH, 'utf8'));
    }
    return cachedChordLibrary;
});
// --- end chord library ---

async function createWindow() {
    const window = new BrowserWindow({
        width: 900,
        height: 700,
        title: 'unstrung',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    // A chord practice tab with unsaved changes gets a chance to say so before the window goes.
    // The renderer answers with app:quit-confirmed, which closes it for real.
    // A page that has not acknowledged the last ask after QUIT_ANSWER_MS has stopped, so a close
    // after that goes through; until then the same ask stands, so closing again does not restart
    // the wait. A page that did acknowledge, and kept the window open, is asked afresh each time.
    window.on('close', event => {
        if (!unsavedProgressions || quitConfirmed) return;
        if (quitAskedAt !== null && !quitAcknowledged) {
            if (Date.now() - quitAskedAt >= QUIT_ANSWER_MS) return;
        } else {
            quitAskedAt = Date.now();
            quitAcknowledged = false;
        }
        event.preventDefault();
        window.webContents.send('app:confirm-quit');
    });

    // The page never navigates. A link that would leave it is opened in the default browser by
    // the renderer instead, through shell:open-external, its allowlist and its question; this stops anything
    // that gets past that from replacing the app with a web page.
    window.webContents.on('will-navigate', event => event.preventDefault());
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

    await window.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

// There is no command line interface: arguments are not read as files to open, and there is no
// --help. Unstrung had one through 0.6.1; it was removed because a browser has no equivalent and
// the menu does the same job. The --web-audio switch above is for development only.
app.whenReady().then(async () => {
    // This app is built for screen reader users. Force full Chromium accessibility
    // support unconditionally instead of relying on Electron's own runtime detection
    // of whether a screen reader is active, since that detection has had real gaps
    // (e.g. https://github.com/electron/electron/issues/48039).
    app.setAccessibilitySupportEnabled(true);
    // No native menu. Every command is in the page's own menu, so the app works the same way
    // here as it would in a browser, where there is no menu bar. On Windows this also leaves
    // Alt to do nothing. On macOS, copy and paste depend on an Edit menu and would need one.
    Menu.setApplicationMenu(null);
    appState = await loadAppState();
    createWindow();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
