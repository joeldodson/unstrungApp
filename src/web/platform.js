/**
 * The browser implementation of window.unstrung, the one object through which the page reaches
 * the platform. src/main/preload.js is the Electron implementation; the page cannot tell them
 * apart except through `platform` and `capabilities`.
 *
 * Written for Chromium (Chrome and Edge). Files and folders use the File System Access API,
 * which Firefox and Safari do not have; there, `capabilities.fileAccess` is false and the page
 * disables every control that needs it.
 *
 * Where things live:
 *   - Settings: localStorage.
 *   - Recent files and the progressions folder: file and folder handles, in IndexedDB. Chrome may
 *     ask permission again on a later visit before one of them can be used.
 *   - Samples and spoken chord names: fetched from audio/ next to this page, as Opus, the first
 *     time each is needed, and kept in the Cache API so a later visit does not fetch them again.
 *
 * Every URL is relative, because the page is served from a folder (/unstrung/app/), not the root.
 */

// The version is put in at build time by scripts/build-web.mjs.
/* global __UNSTRUNG_VERSION__ */
import { MAX_PROGRESSION_FILE_BYTES, MAX_PATTERN_FILE_BYTES } from '../shared/fileLimits.mjs';

const VERSION = typeof __UNSTRUNG_VERSION__ === 'string' ? __UNSTRUNG_VERSION__ : 'unknown';

const MAX_RECENT_FILES = 10;
const MAX_PROGRESSION_FOLDER_DEPTH = 12;
// Files and folders looked at in one listing, at most, as in src/main/main.js.
const MAX_PROGRESSION_FOLDER_ENTRIES = 2000;
const VELOCITY_LABELS = ['p', 'mf', 'f'];
const NOTE_LETTER_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const SONG_FILE_TYPES = [{
    description: 'Music notation files',
    accept: { 'application/octet-stream': ['.gp', '.gpx', '.gp5', '.gp4', '.gp3', '.musicxml', '.xml', '.atex'] }
}];
// Progressions are saved as alphaTex, which also opens as a song.
const PROGRESSION_EXTENSION = '.atex';
const PROGRESSION_FILE_TYPES = [{
    description: 'Chord progressions',
    accept: { 'text/plain': [PROGRESSION_EXTENSION] }
}];

// --- Small helpers ------------------------------------------------------------------------

function listeners() {
    const callbacks = [];
    return {
        add: callback => callbacks.push(callback),
        emit: payload => { for (const callback of callbacks) callback(payload); }
    };
}

const fileOpened = listeners();
const fileOpenError = listeners();
const recentFilesChanged = listeners();

/** Whether a picker was dismissed, which is not an error worth reporting. */
const isCancel = error => error?.name === 'AbortError';

// --- Asking the browser for permission again --------------------------------------------------
//
// A file or folder chosen on an earlier visit cannot be used again until the browser is given
// permission again, unless the player chose "Allow on every visit". The browser asks with its own
// question, beside the address bar, outside the page. That is the flow every site using these files
// has, and the one people expect, so it is used as it is.
//
// Decided 2026-10-04, after trying both a dialog of Unstrung's own before the browser's question
// and avoiding the question altogether: each was more confusing, above all for a sighted user, than
// the ordinary flow. NVDA does not announce the browser's question and it is hard to reach; Joel
// covers finding it in notes for screen reader users, rather than the page working
// around it. The one addition is the line below in the status bar, which a screen reader reads as
// it appears, so that waiting on the question is never silent.

const PERMISSION_STATUS_PREFIX = 'The browser is asking for permission';

function setStatusLine(text) {
    const status = document.getElementById('status');
    if (status) status.textContent = text;
}

/**
 * Whether a file or folder handle may be used, asking the browser for permission if a previous
 * visit had it. `what` names it for the status line: "the file Ripple.gp5".
 */
async function ensurePermission(handle, mode, what) {
    if (await handle.queryPermission({ mode }) === 'granted') return true;
    setStatusLine(`${PERMISSION_STATUS_PREFIX} to use ${what}. Its question is beside the address bar.`);
    let granted = false;
    try {
        granted = await handle.requestPermission({ mode }) === 'granted';
    } catch {
        granted = false;
    }
    // Cleared once answered, unless something else has been said since.
    if (document.getElementById('status')?.textContent.startsWith(PERMISSION_STATUS_PREFIX)) setStatusLine('');
    return granted;
}

// --- IndexedDB: one store of keyed values ---------------------------------------------------

const DB_NAME = 'unstrung';
const STORE = 'kv';
let dbPromise = null;

function openDb() {
    dbPromise ??= new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    return dbPromise;
}

async function dbGet(key) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const request = db.transaction(STORE).objectStore(STORE).get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function dbSet(key, value) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE, 'readwrite');
        transaction.objectStore(STORE).put(value, key);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

// --- Settings -------------------------------------------------------------------------------

const SETTINGS_KEY = 'unstrung-settings';
const DEFAULT_SETTINGS = {
    terseBeatDescriptions: false, autoCollapseOnTabChange: true, chordVoice: 'zira', chordVoicePercent: 50,
    // Time between strings in a strum, in milliseconds; see clampStrumSpacingMs in audioTrack.mjs.
    strumSpacingMs: 20,
    // The player's own strumming patterns, { name, timeSignature, text } each.
    strummingPatterns: [],
    // What was last chosen in each exercise's dialog, by the exercise's name.
    exercises: {}
};

/** Hands the browser a file to save, wherever it keeps downloads. */
function downloadTextFile(fileName, text) {
    const url = URL.createObjectURL(new Blob([String(text)], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    // Some browsers start reading the file only after the click has returned.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Settings the browser would not store, kept for this visit.
let visitSettings = {};

function readSettings() {
    try {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}'), ...visitSettings };
    } catch {
        return { ...DEFAULT_SETTINGS, ...visitSettings };
    }
}

/**
 * Stores changes to the settings. Where the browser will not store them, an ordinary setting lasts for
 * this visit. With `mustLast`, for something the player made, it throws instead: until 2026-12-24 a
 * strumming pattern was said to be saved when it was not. Finding 2 of
 * docs/unstrungApp-code-review-astra63.html.
 */
function writeSettings(changes, { mustLast = false } = {}) {
    const settings = { ...readSettings(), ...changes };
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        visitSettings = {};
    } catch (error) {
        if (mustLast) {
            throw new Error(error?.name === 'QuotaExceededError'
                ? 'the browser has no room left for this site' : 'the browser would not store it');
        }
        visitSettings = { ...visitSettings, ...changes };
    }
    return settings;
}

// --- Recent files ---------------------------------------------------------------------------
// Each is { id, name, handle }. The id stands in for the desktop app's path: it is what the menu
// hands back to open one.

async function readRecent() {
    return (await dbGet('recent-files')) ?? [];
}

async function writeRecent(list) {
    await dbSet('recent-files', list);
    recentFilesChanged.emit(list.map(({ id, name }) => ({ path: id, name })));
}

async function addRecent(handle) {
    const list = await readRecent();
    const kept = [];
    for (const entry of list) {
        if (!await entry.handle.isSameEntry(handle)) kept.push(entry);
    }
    const id = `recent-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await writeRecent([{ id, name: handle.name, handle }, ...kept].slice(0, MAX_RECENT_FILES));
}

// --- Without the File System Access API ------------------------------------------------------
// Firefox, Safari and every browser on iOS have only the ordinary file upload field. It gives
// the page a file's name and contents and nothing that lasts, so there are no recent files, but a
// song or a saved progression can still be opened. Used only where the API is missing.

const hasFilePickers = typeof window.showOpenFilePicker === 'function' &&
    typeof window.showSaveFilePicker === 'function' &&
    typeof window.showDirectoryPicker === 'function';

let uploadField = null;

/**
 * Asks for one file through an upload field, resolving to the File or to null if cancelled.
 *
 * The field is clicked before anything is awaited: a browser shows its picker only while it is
 * still handling the key press or click that asked. It is in the document, out of sight and out of
 * the accessibility tree, since Safari on iOS has not always opened the picker for a detached or
 * undisplayed field.
 */
function pickFileWithUploadField(accept) {
    uploadField?.remove();
    const field = document.createElement('input');
    field.type = 'file';
    if (accept) field.accept = accept;
    field.tabIndex = -1;
    field.setAttribute('aria-hidden', 'true');
    field.style.cssText = 'position:fixed;left:-100vw;top:0;width:1px;height:1px;opacity:0;';
    document.body.append(field);
    uploadField = field;
    const picked = new Promise(resolve => {
        field.addEventListener('change', () => resolve(field.files?.[0] ?? null), { once: true });
        field.addEventListener('cancel', () => resolve(null), { once: true });
    });
    field.click();
    return picked.finally(() => {
        field.remove();
        if (uploadField === field) uploadField = null;
    });
}

async function openSongHandle(handle) {
    let file;
    try {
        file = await handle.getFile();
    } catch (error) {
        fileOpenError.emit({ fileName: handle.name, message: error.message });
        return;
    }
    fileOpened.emit({ fileName: file.name, data: new Uint8Array(await file.arrayBuffer()) });
    await addRecent(handle);
}

// --- Audio: samples and spoken chord names --------------------------------------------------

// One cache per release, so a re-encode in a later release is fetched again; older ones are
// removed the first time audio is needed.
const AUDIO_CACHE = `unstrung-audio-${VERSION}`;
let audioCachePromise = null;

function audioCache() {
    audioCachePromise ??= (async () => {
        if (!('caches' in window)) return null;
        for (const name of await caches.keys()) {
            if (name.startsWith('unstrung-audio-') && name !== AUDIO_CACHE) await caches.delete(name);
        }
        // Without this the browser may clear the cache when space runs short.
        navigator.storage?.persist?.().catch(() => {});
        // Awaited here, so a refusal is caught here.
        return await caches.open(AUDIO_CACHE);
    })().catch(() => null); // No cache this visit: everything is fetched. It only saves fetching again.
    return audioCachePromise;
}

async function fetchAudio(relativePath) {
    const url = new URL(`audio/${relativePath}`, document.baseURI).href;
    const cache = await audioCache();
    let response = await cache?.match(url).catch(() => undefined);
    if (!response) {
        response = await fetch(url);
        if (!response.ok) throw new Error(`Could not fetch ${relativePath}: ${response.status}`);
        // Keeping a copy is a saving for next time, not a condition of playing it now. A browser
        // that refuses, for want of space, still leaves the bytes in hand. Until 2026-11-11 the
        // refusal was thrown and the sample went unplayed. Finding 18 of the November review.
        try {
            await cache?.put(url, response.clone());
        } catch {
            // Fetched again next time instead.
        }
    }
    return new Uint8Array(await response.arrayBuffer());
}

/**
 * A JSON file fetched once and kept for the visit: the same promise is handed to every caller, so
 * it is fetched only once however many ask at the same moment.
 *
 * A failed fetch is not kept. Until 2026-11-11 the first promise was kept whatever became of it,
 * and an error status was read as JSON, so a phone that lost its connection as the chord library
 * was first asked for had no Chord Library, Frets to Chord or Chord Practice until the page was
 * reloaded. Now the next request tries again. Finding 11 of the November review.
 */
function fetchJsonOnce(url, notFound = () => `Could not fetch ${url}`) {
    let promise = null;
    return () => (promise ??= fetch(url)
        .then(response => {
            if (!response.ok) throw new Error(`${notFound()}: ${response.status}`);
            return response.json();
        })
        .catch(error => {
            promise = null;
            throw error;
        }));
}

const sampleMap = fetchJsonOnce('audio/sample-map.json');

// Where each note and velocity has reached in its round-robin cycle, as in the desktop app.
const roundRobinCursors = new Map();

const voices = fetchJsonOnce('audio/speech/voices.json');
const speechManifests = new Map();

function speechManifest(voice) {
    if (!speechManifests.has(voice)) {
        speechManifests.set(voice, fetchJsonOnce(`audio/speech/${voice}/manifest.json`,
            () => `No speech assets for voice "${voice}"`));
    }
    return speechManifests.get(voice)();
}

const chordLibrary = fetchJsonOnce('chord-library.json');

// --- Saved progressions ---------------------------------------------------------------------
// The folder is a directory handle the player chose, kept in IndexedDB. Files opened from it or
// saved this visit are kept in memory by an id, which stands in for the desktop app's file path:
// only those can be saved over without the Save dialog.

const knownProgressionFiles = new Map(); // id -> FileSystemFileHandle
let nextProgressionFileId = 1;

// The chosen folder, read from IndexedDB as the page loads and kept here, so saving can name it as
// the place to start without waiting on anything. See saveProgression.
let storedProgressionsFolder = null;
dbGet('progressions-folder').then(handle => { storedProgressionsFolder = handle ?? null; }).catch(() => {});

/**
 * The progressions folder, ready to use, or null. A stored folder whose permission is refused is
 * reported as `denied` rather than replaced: the player chose it, and asking for another would be
 * a surprise.
 */
async function progressionsFolder({ ask }) {
    let handle = await dbGet('progressions-folder');
    if (handle) {
        if (await ensurePermission(handle, 'readwrite', `your folder for saved progressions, ${handle.name}`)) return handle;
        const denied = new Error(`permission to use the folder ${handle.name} was not given`);
        denied.folderName = handle.name;
        throw denied;
    }
    if (!ask) return null;
    try {
        handle = await window.showDirectoryPicker({ id: 'unstrung-progressions', mode: 'readwrite', startIn: 'documents' });
    } catch (error) {
        if (isCancel(error)) return null;
        throw error;
    }
    await dbSet('progressions-folder', handle);
    storedProgressionsFolder = handle;
    return handle;
}

async function idForProgressionFile(handle) {
    for (const [id, known] of knownProgressionFiles) {
        if (await known.isSameEntry(handle)) return id;
    }
    const id = `progression-${nextProgressionFileId++}`;
    knownProgressionFiles.set(id, handle);
    return id;
}

const baseName = name => name.replace(/\.[^.]*$/, '');

async function scanProgressionFolder(folder, relative, depth, budget) {
    const entries = [];
    for await (const entry of folder.values()) entries.push(entry);
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    entries.sort((a, b) => collator.compare(a.name, b.name));

    const folders = [];
    const files = [];
    for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        // As in the desktop app: a folder that holds far more than progressions is listed in part.
        if (budget.left <= 0) {
            budget.cut = true;
            break;
        }
        budget.left--;
        const entryRelative = relative ? `${relative}/${entry.name}` : entry.name;
        if (entry.kind === 'directory') {
            if (depth >= MAX_PROGRESSION_FOLDER_DEPTH) {
                budget.cut = true;
                continue;
            }
            const node = { type: 'folder', name: entry.name, path: entryRelative, children: [] };
            try {
                node.children = await scanProgressionFolder(entry, entryRelative, depth + 1, budget);
            } catch (error) {
                node.error = `the folder could not be read: ${error.message}`;
            }
            folders.push(node);
        } else if (entry.name.toLowerCase().endsWith(PROGRESSION_EXTENSION)) {
            const file = { type: 'file', name: baseName(entry.name), path: entryRelative };
            try {
                const blob = await entry.getFile();
                if (blob.size > MAX_PROGRESSION_FILE_BYTES) file.error = 'too large to be a saved progression';
                else file.text = await blob.text();
            } catch (error) {
                file.error = `could not be read: ${error.message}`;
            }
            files.push(file);
        }
    }
    return [...folders, ...files];
}

async function handleAtPath(folder, relativePath) {
    const parts = String(relativePath ?? '').split('/').filter(Boolean);
    if (parts.length === 0 || parts.some(part => part === '..' || part === '.')) {
        throw new Error('That file is not in the progressions folder.');
    }
    let current = folder;
    for (const part of parts.slice(0, -1)) current = await current.getDirectoryHandle(part);
    return current.getFileHandle(parts[parts.length - 1]);
}

function safeFileName(name) {
    const cleaned = String(name ?? '')
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/[. ]+$/, '')
        .slice(0, 100);
    return cleaned || 'Chord progression';
}

// --- Leaving the page -----------------------------------------------------------------------
// A page cannot show its own Save, Don't Save, Cancel on the way out; it can only ask the browser
// for its generic "Leave site?" prompt. Asked for whenever anything is open, since leaving closes
// every open item, saved or not.

let unsavedProgressions = false;
window.addEventListener('beforeunload', event => {
    if (unsavedProgressions || document.querySelector('#open-items-list li')) {
        event.preventDefault();
        event.returnValue = '';
    }
});

// --- The object -----------------------------------------------------------------------------

window.unstrung = {
    platform: 'web',
    // What the browser cannot do that the desktop app can. The page hides or disables the controls
    // for them. fileAccess is whether this browser has the File System Access API at all: Chrome
    // and Edge on a computer do; Safari, Firefox, and every browser on iOS, which are all Safari
    // underneath, do not.
    capabilities: {
        fileAccess: hasFilePickers,
        typedFolderPaths: false, openFolderInFileManager: false, defaultOpenFolder: false
    },

    getAppVersion: async () => VERSION,
    openExternalLink: url => { window.open(url, '_blank', 'noopener,noreferrer'); },

    // Song files.
    openFileDialog: async () => {
        if (!hasFilePickers) {
            // No filter on the kinds of file: iOS greys out every file whose extension it does not
            // recognise, and .gp5 is not one it knows. A file that is not a song says so on opening.
            const file = await pickFileWithUploadField(null);
            if (!file) return;
            try {
                fileOpened.emit({ fileName: file.name, data: new Uint8Array(await file.arrayBuffer()) });
            } catch (error) {
                fileOpenError.emit({ fileName: file.name, message: error.message });
            }
            return;
        }
        let handle;
        try {
            [handle] = await window.showOpenFilePicker({ id: 'unstrung-songs', types: SONG_FILE_TYPES, excludeAcceptAllOption: false });
        } catch (error) {
            if (!isCancel(error)) fileOpenError.emit({ fileName: 'Open File', message: error.message });
            return;
        }
        await openSongHandle(handle);
    },
    openRecentFile: async id => {
        const entry = (await readRecent()).find(recent => recent.id === id);
        if (!entry) return;
        try {
            if (!await ensurePermission(entry.handle, 'read', `the file ${entry.name}`)) {
                fileOpenError.emit({ fileName: entry.name, message: 'permission to read it was not given.' });
                return;
            }
        } catch (error) {
            fileOpenError.emit({ fileName: entry.name, message: error.message });
            return;
        }
        await openSongHandle(entry.handle);
    },
    getRecentFiles: async () => (await readRecent()).map(({ id, name }) => ({ path: id, name })),
    onRecentFilesChanged: recentFilesChanged.add,
    onFileOpened: fileOpened.add,
    onFileOpenError: fileOpenError.add,

    // Samples.
    getGuitarSampleNotes: async () => Object.keys((await sampleMap()).notes).map(Number).sort((a, b) => a - b)
        .map(key => ({ key, label: `${NOTE_LETTER_NAMES[key % 12]}${Math.floor(key / 12) - 1}` })),
    // The whole recording, whatever `maxSeconds` asks: Opus cannot be cut by bytes the way a WAV
    // can, and the playback code already stops a note when it wants it to stop.
    getGuitarSampleAudio: async (key, velocity) => {
        if (!VELOCITY_LABELS.includes(velocity)) throw new Error(`Unknown velocity "${velocity}"`);
        const candidates = (await sampleMap()).notes[key]?.[velocity];
        if (!candidates || candidates.length === 0) throw new Error(`No "${velocity}" sample for key ${key}`);
        const cursorKey = `${key}:${velocity}`;
        const next = ((roundRobinCursors.get(cursorKey) ?? -1) + 1) % candidates.length;
        roundRobinCursors.set(cursorKey, next);
        return fetchAudio(candidates[next]);
    },

    // Spoken chord names.
    listSpokenVoices: async () => {
        const list = await voices().catch(() => []);
        return { supported: list.length > 0, voices: list };
    },
    getSpokenPhrases: async (voice, phrases) => {
        const manifest = await speechManifest(voice);
        const rendered = [];
        for (const text of phrases ?? []) {
            const file = manifest.phrases[text];
            if (!file) continue;
            rendered.push({ text, bytes: await fetchAudio(`speech/${voice}/${file}`) });
        }
        return rendered;
    },

    // Saved progressions.
    listProgressions: async () => {
        let folder;
        try {
            folder = await progressionsFolder({ ask: true });
        } catch (error) {
            if (!error.folderName) throw error;
            return { directory: error.folderName, exists: false, denied: true, tree: [] };
        }
        if (!folder) return { directory: null, exists: false, tree: [] };
        const budget = { left: MAX_PROGRESSION_FOLDER_ENTRIES, cut: false };
        let tree;
        try {
            tree = await scanProgressionFolder(folder, '', 0, budget);
        } catch (error) {
            // Moved, renamed or deleted since it was chosen, or refused.
            return {
                directory: folder.name, exists: false, tree: [],
                problem: error?.name === 'NotFoundError' ? 'was not found' : `could not be read: ${error.message}`
            };
        }
        return { directory: folder.name, exists: true, tree, incomplete: budget.cut };
    },
    readProgression: async relativePath => {
        const folder = await progressionsFolder({ ask: false });
        if (!folder) throw new Error('No folder for saved progressions has been chosen.');
        const handle = await handleAtPath(folder, relativePath);
        const file = await handle.getFile();
        // Checked again, since it may have changed after the folder was listed.
        if (file.size > MAX_PROGRESSION_FILE_BYTES) throw new Error('it is too large to be a saved progression');
        const text = await file.text();
        return { filePath: await idForProgressionFile(handle), name: baseName(handle.name), text };
    },
    // The Save dialog is asked for before anything else is awaited. A browser shows it only while
    // it is still handling the key press or click that asked, and anything in between can use that
    // up: above all a permission prompt for the progressions folder, which also appears where a
    // screen reader may not announce it. So the folder is only suggested as the place to start,
    // which needs no permission, and is never asked about here.
    //
    // Without the File System Access API there is no Save dialog and no file to write back to, so
    // Save and Save As both download the progression under the suggested name, as any page can.
    // Where it goes is the browser's choice: the Downloads folder, or Files on iOS.
    saveProgression: async ({ text, filePath, suggestedName }) => {
        if (!hasFilePickers) {
            const fileName = `${safeFileName(suggestedName)}${PROGRESSION_EXTENSION}`;
            downloadTextFile(fileName, text);
            return { filePath: null, name: baseName(fileName), insideFolder: false, downloaded: true };
        }
        let handle = filePath ? knownProgressionFiles.get(filePath) : null;
        if (!handle) {
            try {
                handle = await window.showSaveFilePicker({
                    id: 'unstrung-progressions',
                    suggestedName: `${safeFileName(suggestedName)}${PROGRESSION_EXTENSION}`,
                    startIn: storedProgressionsFolder ?? 'documents',
                    types: PROGRESSION_FILE_TYPES
                });
            } catch (error) {
                if (isCancel(error)) return null;
                throw error;
            }
        } else if (!await ensurePermission(handle, 'readwrite', `the file ${handle.name}`)) {
            throw new Error('permission to save it was not given');
        }
        const folder = storedProgressionsFolder;
        // Chrome writes to a temporary file and swaps it in when the stream closes, so a failed
        // save never leaves half a file.
        const writable = await handle.createWritable();
        await writable.write(String(text));
        await writable.close();
        return {
            filePath: await idForProgressionFile(handle),
            name: baseName(handle.name),
            insideFolder: folder ? (await folder.resolve(handle).catch(() => null)) !== null : false
        };
    },
    // One saved progression, chosen through an upload field. Only called without fileAccess, in
    // place of the folder tree; the desktop app never needs it. Null if cancelled.
    pickProgressionFile: async () => {
        // No filter: iOS greys out files whose extension it does not know, which .atex is, as it
        // does for song files.
        const file = await pickFileWithUploadField();
        if (!file) return null;
        if (file.size > MAX_PROGRESSION_FILE_BYTES) throw new Error('it is too large to be a saved progression');
        return { name: baseName(file.name), text: await file.text() };
    },
    openProgressionsFolder: async () => ({ directory: null, error: 'a web page cannot open a folder in your file manager' }),
    setUnsavedProgressions: value => { unsavedProgressions = value === true; },
    // Nothing to confirm: the browser's own prompt covers leaving.
    onConfirmQuit: () => {},
    confirmQuit: () => {},
    acknowledgeConfirmQuit: () => {},

    // Chord library.
    getChordLibrary: () => chordLibrary(),

    // Settings.
    getSettings: async () => {
        const settings = readSettings();
        const folder = await dbGet('progressions-folder').catch(() => null);
        return {
            ...settings,
            defaultOpenDirectory: '',
            progressionsDirectory: folder?.name ?? '',
            defaultProgressionsDirectory: ''
        };
    },
    chooseSettingsDirectory: async () => null,
    validateAndSaveSettingsDirectory: async () => ({ valid: true }),
    // Choosing is saving: the picker hands back a handle, and the name is all that can be shown.
    chooseProgressionsDirectory: async () => {
        try {
            const handle = await window.showDirectoryPicker({ id: 'unstrung-progressions', mode: 'readwrite', startIn: 'documents' });
            await dbSet('progressions-folder', handle);
            storedProgressionsFolder = handle;
            return handle.name;
        } catch (error) {
            if (isCancel(error)) return null;
            throw error;
        }
    },
    saveProgressionsDirectory: async () => {
        const folder = await dbGet('progressions-folder');
        return { valid: true, directory: folder?.name ?? '' };
    },
    clearRecentFiles: async () => {
        const removedCount = (await readRecent()).length;
        await writeRecent([]);
        return { removedCount };
    },
    // Only files already allowed this visit can be checked without asking; the rest are kept.
    removeStaleRecentFiles: async () => {
        const list = await readRecent();
        const kept = [];
        for (const entry of list) {
            let stale = false;
            if (await entry.handle.queryPermission({ mode: 'read' }) === 'granted') {
                try { await entry.handle.getFile(); } catch { stale = true; }
            }
            if (!stale) kept.push(entry);
        }
        await writeRecent(kept);
        return { removedCount: list.length - kept.length };
    },
    saveScreenReaderSettings: async settings => {
        const saved = writeSettings({
            terseBeatDescriptions: settings?.terseBeatDescriptions === true,
            autoCollapseOnTabChange: settings?.autoCollapseOnTabChange !== false
        });
        return { terseBeatDescriptions: saved.terseBeatDescriptions, autoCollapseOnTabChange: saved.autoCollapseOnTabChange };
    },
    saveChordVoiceSettings: async settings => {
        const changes = {};
        if (typeof settings?.chordVoice === 'string') changes.chordVoice = settings.chordVoice;
        const percent = Number(settings?.chordVoicePercent);
        if (Number.isFinite(percent)) changes.chordVoicePercent = Math.max(0, Math.min(100, Math.round(percent)));
        const saved = writeSettings(changes);
        return { chordVoice: saved.chordVoice, chordVoicePercent: saved.chordVoicePercent };
    },
    savePlaybackSettings: async settings => {
        const value = settings?.strumSpacingMs;
        const number = Number(value);
        const changes = value === null || String(value).trim() === '' || !Number.isFinite(number)
            ? {} : { strumSpacingMs: Math.max(0, Math.min(50, Math.round(number))) };
        return { strumSpacingMs: writeSettings(changes).strumSpacingMs };
    },

    saveExerciseChoices: async (name, choices) => {
        writeSettings({ exercises: { ...readSettings().exercises, [name]: choices } });
    },

    // The player's own strumming patterns, kept in local storage with the other settings, and
    // exported and imported as one text file. Export asks for nothing before the Save dialog, for
    // the same reason saveProgression does; without one it downloads the file.
    saveStrummingPatterns: async patterns => {
        const kept = (Array.isArray(patterns) ? patterns : [])
            .filter(p => p && typeof p.name === 'string' && typeof p.timeSignature === 'string' && typeof p.text === 'string')
            .map(p => ({ name: p.name, timeSignature: p.timeSignature, text: p.text }));
        return writeSettings({ strummingPatterns: kept }, { mustLast: true }).strummingPatterns;
    },
    exportStrummingPatterns: async ({ text, suggestedName }) => {
        const fileName = `${safeFileName(suggestedName)}.txt`;
        if (!hasFilePickers) {
            downloadTextFile(fileName, text);
            return { filePath: null, name: fileName, downloaded: true };
        }
        let handle;
        try {
            handle = await window.showSaveFilePicker({
                id: 'unstrung-patterns', suggestedName: fileName, startIn: 'documents',
                types: [{ description: 'Text files', accept: { 'text/plain': ['.txt'] } }]
            });
        } catch (error) {
            if (isCancel(error)) return null;
            throw error;
        }
        const writable = await handle.createWritable();
        await writable.write(String(text));
        await writable.close();
        return { filePath: null, name: handle.name };
    },
    importStrummingPatterns: async () => {
        const file = await pickFileWithUploadField('.txt,text/plain');
        if (!file) return null;
        if (file.size > MAX_PATTERN_FILE_BYTES) throw new Error('it is too large to be a file of strumming patterns');
        return { name: file.name, text: await file.text() };
    }
};
