import * as alphaTab from '@coderline/alphatab';
import { extractScoreMetadata, pitchName } from '../shared/scoreMetadata.mjs';
import {
    FINGER_NAMES, PITCH_CLASSES, QUALITY_LABELS, STANDARD_TUNING_MIDI, STRING_NUMBERS, TUNINGS,
    fretToMidi, identifyChordFromNotes, midiToPitchClassName, midiToPitchName, describeVoicingOmissions
} from '../shared/musicTheory.mjs';
import {
    buildAudioTrack, countInClicks, resolveRingLengths, ringLengthsInRange, clampStrumSpacingMs, techniqueShape,
    DEFAULT_STRUM_SPACING_MS
} from '../shared/audioTrack.mjs';
import {
    assignTakes, recordingFor, recordingLevel, recordedPitch, recordedPitches, recordingName, takeOf, ANY_LOUDNESS, BASS,
    GREEN_GRETSCH, GUITARS, HAMMER_ON, RELEASE, STACCATO, STEEL_STRING, STEEL_STRINGS
} from '../shared/recordingChoice.mjs';
import { silentWav } from '../shared/silentWav.mjs';
import helpContent from '../assets/help/help-content.json';
import progressionModel from '../assets/progressions/progression-model.json';
import {
    generateProgression, chordDisplayName, usableKeys, KEY_ROOTS
} from '../shared/chordProgressions.mjs';
import {
    keyPitchClasses, areFretsInKey, degreeChords, MAX_MEASURES, MAX_BEATS
} from '../shared/keyChords.mjs';
import {
    songFromProgression, songToAlphaTex, readSongFromScore, progressionFromSong, alphaTexError, chordIndex,
    progressionQuarterTempo, cleanScoreText, upstrokeFrets, voicingFrets, sameFrets, defaultFrets, ownFrets,
    voicingChoices, fretsText, progressionProblem
} from '../shared/songScore.mjs';
import { tooLargeToSave, MAX_PROGRESSION_FILE_BYTES, MAX_PATTERN_FILE_BYTES } from '../shared/fileLimits.mjs';
import {
    everyBeatDown, patternsFor, namedPatternLike, parseStrummingPattern, BEAT_UNITS, BEAT_UNIT_ERROR, slotsCanBeWritten,
    checkOwnPattern, formatPatternFile, mergeImportedPatterns, describeStrummingPattern, BUILT_IN_PATTERNS,
    FEELS, feelNote, feelApplies, fitStrokes, formatPatternText, patternMeasures, patternKey
} from '../shared/strummingPatterns.mjs';
import { trimSilence, spokenChordName } from '../shared/spokenPhrases.mjs';
import {
    cleanSectionName, sectionSpans, sectionGroups, sectionGroupText, sectionsMetadataLine,
    removeMeasureSection, sectionOfMeasure, COMMON_SECTION_NAMES
} from '../shared/sections.mjs';
import {
    sameSectionName, sectionNames, effectivePlayOrder, keptPlayOrder, isDefaultPlayOrder, sectionsLeftOut,
    playOrderBars, firstPlayedOrder, renamedSectionsText, leftOutConfirmText, playOrderMetadataLine, namesText,
    playOrderEntry, playOrderText, playTimes
} from '../shared/playOrder.mjs';
import {
    patternFits, samePattern, ownPatternShown, sectionPatternShown, tidyPatternLayers, unfittingPatterns,
    setSectionPattern, patternName, layeredPatterns, layeredStrummingText, patternChanges,
    measurePatternWords, patternPartAt
} from '../shared/strummingLayers.mjs';
import {
    chordsInMeasure, parseMeasureChords, formatMeasureChords, formatBeat, chordsStruckLate, formatHarmony,
    spokenMeasureWords, spokenMeasureTimes, songSpokenChords, SPOKEN_REPEAT, SPOKEN_WORD_GAP_SECONDS,
    keepVoicings, measureNumbersText
} from '../shared/measureChords.mjs';
import { attackSeconds, attackAlignedStart } from '../shared/sampleAttack.mjs';
import { DEFAULT_TEMPO, MIN_TEMPO, MAX_TEMPO, scoreTempo } from '../shared/tempo.mjs';
import {
    METRONOME_MIN_TEMPO, METRONOME_MAX_TEMPO, METRONOME_DEFAULT_TEMPO, METRONOME_TEMPO_STEP,
    METRONOME_MIN_VOLUME, METRONOME_MAX_VOLUME, METRONOME_DEFAULT_VOLUME,
    clampMetronomeTempo, clampMetronomeVolume, metronomeVolumeGain,
    metronomeClicks, metronomeClickGain, metronomeSlotSeconds, metronomeSlotTime, retimeMetronome, regridMetronome,
    metronomeFeelDelay,
    metronomeSlotInMeasure, describeMetronomeClicks
} from '../shared/metronome.mjs';
import {
    detectPitch, frequencyToMidi, midiToFrequency, nearestNote, nearestString, describeReading,
    rmsToDecibels, createPitchSmoother, IN_TUNE_CENTS, LEAVE_TUNE_CENTS, TUNER_MIN_CLARITY
} from '../shared/pitchDetection.mjs';
import { createTunerSpeech, createPluckDetector } from '../shared/tunerSpeech.mjs';
import { markdownToHtml } from '../shared/markdown.mjs';
import {
    builtInPracticeProgressions, practiceProgression, practiceProgressionLabel, durationText, BIPP_TEMPO
} from '../shared/practiceProgressions.mjs';
import {
    makeRecallExercise, outsideChordCount, readRecallChordList, readRecallSettings, recallChordSuggestions,
    recallChordCount, recallLengthText, recallPlace, recallPool, recallProgression,
    recallSpeech, recallTurnStart, recallWhere, setRecallGaps, RECALL_LIMITS, RECALL_TIME_SIGNATURES
} from '../shared/chordRecall.mjs';
import { createMenuButton } from './menu.js';

const statusElement = document.getElementById('status');
const emptyStateElement = document.getElementById('empty-state');
const openItemsElement = document.getElementById('open-items');
const openItemsListElement = document.getElementById('open-items-list');
const itemPanelsElement = document.getElementById('item-panels');
const contentElement = document.getElementById('content');
const aboutDialog = document.getElementById('about-dialog');
const aboutVersionElement = document.getElementById('about-version');
const aboutYearElement = document.getElementById('about-year');
const aboutOkButton = document.getElementById('about-ok-button');
const aboutBodyElement = document.getElementById('about-body');

/**
 * Everything open: songs, chord practice progressions, the chord library, help documents. Newest
 * first, the order they are listed in on the left. One at a time is shown on the right; that one
 * is current.
 *
 * @type {{ id: number, label: string, buttonEl: HTMLButtonElement, closeButtonEl: HTMLButtonElement,
 *          listItemEl: HTMLLIElement, panelEl: HTMLElement, score: object|undefined }[]}
 */
const openItems = [];
let nextItemId = 1;
let currentItemId = null;

let nextControlId = 1;

/**
 * An id for a form control that no other control will have.
 *
 * A label is tied to its control by id, and `for` resolves to the first element in the document
 * carrying that id. So a page built with fixed ids works until a second copy of it is open, and
 * then the two sets collide: one page's controls collect both labels and read them out twice, and
 * the other page's controls have no name at all -- a checkbox that announces only "checkbox, not
 * checked". Ripple has four tracks, so a second audio track page is one click away.
 *
 * Anything built more than once per document has to take its ids from here.
 */
function uniqueControlId(prefix) {
    return `${prefix}-${nextControlId++}`;
}

/**
 * A row for two or more buttons, laid out side by side.
 *
 * Not a paragraph. Buttons are inline, so buttons sharing a paragraph share one line in a screen
 * reader's browse mode, and moving to it reads every label at once. Inside this row they are flex
 * items, which makes each one a block of its own: one line per button for the screen reader, still
 * one row on screen.
 */
function createButtonRow() {
    const row = document.createElement('div');
    row.className = 'button-row';
    return row;
}

const APP_TITLE = 'unstrung';

/**
 * Keeps the window title naming what is in front: a dialog if one is open, or else the current item.
 *
 * A screen reader can be asked for the title of the focused window at any moment -- NVDA reads it
 * on its own key -- and with several songs open, "Unstrung" alone does not answer the question
 * being asked, which is which of them is being shown. The title takes the item's own label rather
 * than its file name so that it matches what the list of open items says, including the note on a
 * file that could not be read. With nothing open it goes back to the plain application name.
 *
 * A dialog is named in the title as a dialog. Without that, the title went on naming the item
 * behind it, which is the wrong answer to "where am I" and hides that a dialog is open at all.
 */
function updateWindowTitle() {
    const dialog = document.querySelector('dialog[open]');
    if (dialog) {
        const name = document.getElementById(dialog.getAttribute('aria-labelledby'))?.textContent;
        document.title = `${APP_TITLE} - ${name} dialog`;
        return;
    }
    const item = openItems.find(i => i.id === currentItemId);
    document.title = item ? `${APP_TITLE} - ${item.label}` : APP_TITLE;
}

// Every dialog opening or closing updates the title. Watched on the open attribute rather than
// added to each dialog's own code, so no dialog can be missed.
const dialogTitleObserver = new MutationObserver(updateWindowTitle);
for (const dialog of document.querySelectorAll('dialog')) {
    dialogTitleObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] });
}

// Read at startup rather than fetched when needed: an item can be built before the settings dialog
// has ever been opened, and the beat descriptions have to be right the first time.
let screenReaderSettings = { terseBeatDescriptions: false, autoCollapseOnTabChange: true };

// Whether the status bar's message was given in this same moment, so announceStopped keeps it.
let statusIsFresh = false;

function setStatus(message) {
    statusElement.textContent = message;
    statusIsFresh = true;
    setTimeout(() => { statusIsFresh = false; }, 0);
}

function updateEmptyState() {
    const hasItems = openItems.length > 0;
    // The guidance is for an empty window. Hiding it once something is open keeps the path to the
    // content short.
    emptyStateElement.hidden = hasItems;
    openItemsElement.hidden = !hasItems;
}

function addSummaryRow(ul, label, value) {
    const li = document.createElement('li');
    li.textContent = `${label} - ${value}`;
    ul.append(li);
}

/**
 * A song's notes or instructions as the summary's last rows: a collapsed region named Notes or
 * Instructions, holding the text as Markdown. Left out when there is none, as most files have.
 * Collapsed because the text can run long, and the tracks come after it.
 *
 * Here they sit in a list under Song Summary's h2, so a `#####` heading in the text, an h5 in a
 * progression's item under its h4, is an h3, and `######` an h4. docs/progression-instructions.md.
 */
function appendSummaryText(ul, name, text) {
    if (!text) return;
    const li = document.createElement('li');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = name;
    const body = document.createElement('div');
    body.className = 'progression-notes';
    // markdownToHtml escapes everything first and links only http and https addresses, so a shared
    // file's text cannot add markup of its own.
    body.innerHTML = markdownToHtml(text, { headingOffset: -2, minLevel: 3 });
    details.append(summary, body);
    li.append(details);
    ul.append(li);
}

function buildSummaryPanel(meta, { trackRegionFor } = {}) {
    const container = document.createElement('div');

    const summaryHeading = document.createElement('h2');
    summaryHeading.textContent = 'Song Summary';
    container.append(summaryHeading);

    const ul = document.createElement('ul');
    ul.setAttribute('role', 'list');
    addSummaryRow(ul, 'Title', meta.title);
    if (meta.artist) addSummaryRow(ul, 'Artist', meta.artist);
    if (meta.album) addSummaryRow(ul, 'Album', meta.album);
    if (meta.tempo) {
        addSummaryRow(ul, 'Tempo',
            `${meta.tempo} BPM` + (meta.tempoVaries ? ' (changes later in the song)' : ''));
    }
    // Only when there is one: a straight song has nothing to say here, and the row would be a
    // line to skip on every song to report the ordinary case.
    if (meta.feel) addSummaryRow(ul, 'Feel', meta.feel);
    addSummaryRow(ul, 'Bars', String(meta.barCount));
    addSummaryRow(
        ul,
        'Time signature',
        meta.timeSignature
            ? meta.timeSignature + (meta.timeSignatureVaries ? ' (first bar; changes later in the song)' : '')
            : 'Unknown'
    );
    addSummaryRow(
        ul,
        'Key signature',
        meta.keySignature
            ? meta.keySignature + (meta.keySignatureVaries ? ' (first bar; changes later in the song)' : '')
            : 'Unknown'
    );
    // Only guitar and bass tracks are listed, those being the only samples unstrung has. Where the
    // file has others, the summary says how many were left out, so a missing part is explained.
    addSummaryRow(ul, 'Tracks', String(meta.tracks.length) + (meta.otherTrackCount
        ? ` guitar and bass; ${meta.otherTrackCount} other${meta.otherTrackCount === 1 ? ' is' : 's are'} not listed`
        : ''));
    appendSummaryText(ul, 'Notes', meta.notices);
    appendSummaryText(ul, 'Instructions', meta.instructions);
    container.append(ul);

    if (meta.tracks.length === 0) {
        const p = document.createElement('p');
        p.textContent = 'This file has no guitar or bass tracks.';
        container.append(p);
    }

    // Each track is an h2 beside Song Summary. The summary already has a row for the number of tracks,
    // so a Tracks heading would only repeat it, and would push everything inside a track a level down.
    meta.tracks.forEach((track, index) => {
        const trackHeading = document.createElement('h2');
        trackHeading.textContent = `Track ${index + 1} - ${track.name}`;
        container.append(trackHeading);

        const trackList = document.createElement('ul');
        trackList.setAttribute('role', 'list');
        addSummaryRow(trackList, 'Instrument', track.instrument);
        // The file's own tuning label is often empty even when the tuning is unusual, so the
        // pitches decide what is reported and the label is only extra detail when it exists.
        const tuningText = track.tuning
            ? (track.tuning.label && !track.tuning.isStandard
                ? `${track.tuning.label} - ${track.tuning.summary}`
                : track.tuning.summary)
            : 'Not applicable';
        addSummaryRow(trackList, 'Tuning', tuningText);
        addSummaryRow(trackList, 'Capo', track.capo ? `Fret ${track.capo}` : 'None');
        appendTrackChordSymbols(trackList, track);
        container.append(trackList);

        // The measures and the means of playing them, in one collapsed region. See
        // docs/measure-practice.md. Kept from one rebuild of the panel to the next, so a track
        // being played keeps playing when the beat descriptions change.
        if (trackRegionFor) container.append(trackRegionFor(track));
    });

    return container;
}

function buildErrorPanel(message) {
    const container = document.createElement('div');
    const p = document.createElement('p');
    p.setAttribute('role', 'alert');
    p.textContent = message;
    container.append(p);
    return container;
}

/**
 * Adds an item to the top of the list of open items, with its panel hidden until it is shown.
 *
 * In the list it is an h1 holding a button, then a Close button. The heading puts every open item
 * on the screen reader's heading navigation, and the button shows the item. They are h1 because
 * nothing else is: an item's own content starts at h2, below them, and has every level after it.
 * The application's name is left out of the headings altogether. It carries
 * aria-current rather than aria-expanded: pressing it never hides anything, it only says which
 * item is the one on the right, so there is no collapsed state to report.
 */
function createOpenItem(label, contentEl, {
    isError = false, score = undefined, kind = 'file', onClose = undefined, confirmClose = undefined
} = {}) {
    const id = nextItemId++;
    const buttonElementId = `item-button-${id}`;
    const panelElementId = `item-panel-${id}`;

    const listItem = document.createElement('li');
    const heading = document.createElement('h1');
    const button = document.createElement('button');
    button.type = 'button';
    button.id = buttonElementId;
    button.setAttribute('aria-controls', panelElementId);
    button.addEventListener('click', () => showItem(id, { focusContent: true }));
    heading.append(button);

    // Drawn as a cross to keep the column narrow. The cross itself is hidden from screen readers;
    // the button is named by aria-label, "Close" and the item's name, set with the label.
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'close-item';
    const cross = document.createElement('span');
    cross.setAttribute('aria-hidden', 'true');
    cross.textContent = '\u00D7';
    closeButton.append(cross);
    closeButton.addEventListener('click', () => requestCloseItem(id));
    listItem.append(heading, closeButton);

    // A region named by its button, so arriving in it says which item this is. Focusable only from
    // script: showing an item puts focus here, at the top of its content.
    const panel = document.createElement('section');
    panel.id = panelElementId;
    panel.setAttribute('aria-labelledby', buttonElementId);
    panel.tabIndex = -1;
    panel.hidden = true;
    panel.append(contentEl);

    const item = {
        id, label: '', name: '', wantedName: '', buttonEl: button, closeButtonEl: closeButton, listItemEl: listItem,
        panelEl: panel, score, kind, onClose, confirmClose
    };
    setItemLabel(item, isError ? `${label} (could not be read)` : label);

    openItemsListElement.prepend(listItem);
    itemPanelsElement.append(panel);
    openItems.unshift(item);

    updateEmptyState();
    return item;
}

/**
 * Names an item in the list, on its close button, and in the window title if it is current.
 *
 * No two open items have the same name, or they could be told apart only by going into them. Where
 * another has `wanted`, this one is "wanted - 1", or the first number not in use. It keeps that name
 * until it is given another, whatever is closed meanwhile. `marker` is what follows the name for now,
 * such as " (unsaved changes)", and does not count in comparing names. `item.name` is the name
 * without it, and `item.label` all of it.
 *
 * The title attributes show the whole name on hover, since the list cuts a long name off with an
 * ellipsis. Each matches its button's accessible name, so a screen reader has nothing extra to read.
 */
function setItemLabel(item, wanted, marker = '') {
    if (wanted !== item.wantedName) {
        const taken = new Set(openItems.filter(other => other !== item).map(other => other.name));
        let name = wanted;
        for (let number = 1; taken.has(name); number++) name = `${wanted} - ${number}`;
        item.wantedName = wanted;
        item.name = name;
    }
    const label = item.name + marker;
    item.label = label;
    item.buttonEl.textContent = label;
    item.buttonEl.title = label;
    item.closeButtonEl.setAttribute('aria-label', `Close ${label}`);
    item.closeButtonEl.title = `Close ${label}`;
    if (item.id === currentItemId) updateWindowTitle();
}

/**
 * Closes every expanded disclosure in a panel.
 *
 * Collapsed content is out of the accessibility tree, so this hands a screen reader back a small
 * panel. Coming back to an item that still has a track's measures expanded means taking in every
 * beat again, which can leave the reader unresponsive for seconds -- and it happens even when
 * returning to the very item just left, since re-showing the panel is what triggers the re-read.
 * Collapsing on the way out is what makes returning cheap.
 */
function collapseDisclosures(panelEl) {
    for (const details of panelEl.querySelectorAll('details[open]')) details.open = false;
}

/**
 * Shows one item on the right and hides the rest.
 *
 * `focusContent` puts focus on the panel itself, which is what a screen reader needs to drop into
 * its document-reading mode with the cursor at the top of the content: landing on a non-form
 * control inside a document does that across screen readers, with nothing vendor-specific. Without
 * it, focus goes to the item's button in the list. `focusHeading` is a heading in the panel to put
 * it on instead, for a link to part of a document.
 */
function showItem(id, { focusContent = false, focusHeading = null } = {}) {
    const item = openItems.find(i => i.id === id);
    if (!item) return;

    // First, while the measure a track is at can still be said.
    if (currentItemId !== id) stopOnLeaving(id);

    // Collapse before anything is shown or hidden, so the DOM settles in one pass rather than
    // mutating a panel that a screen reader is already being pointed at.
    if (screenReaderSettings.autoCollapseOnTabChange && currentItemId !== id) {
        for (const other of openItems) {
            if (other.id !== id) collapseDisclosures(other.panelEl);
        }
    }

    for (const other of openItems) {
        const isCurrent = other.id === id;
        if (isCurrent) other.buttonEl.setAttribute('aria-current', 'true');
        else other.buttonEl.removeAttribute('aria-current');
        other.panelEl.hidden = !isCurrent;
    }
    currentItemId = id;
    updateWindowTitle();
    if (focusHeading) {
        focusHeading.tabIndex = -1;
        focusHeading.focus();
    } else if (focusContent) item.panelEl.focus();
    else item.buttonEl.focus();
}

/**
 * Removes an item. Focus stays in the list of open items, on the item that took its place, so
 * closing several in a row is pressing Close, Shift+Tab, Close.
 */
function closeItem(id) {
    const index = openItems.findIndex(i => i.id === id);
    if (index === -1) return;

    const [closed] = openItems.splice(index, 1);
    closed.onClose?.();
    closed.listItemEl.remove();
    closed.panelEl.remove();
    updateEmptyState();

    if (openItems.length === 0) {
        currentItemId = null;
        updateWindowTitle();
        setStatus(`Closed "${closed.label}". Nothing is open.`);
        emptyStateElement.focus();
        return;
    }

    const neighbour = openItems[Math.min(index, openItems.length - 1)];
    setStatus(`Closed "${closed.label}".`);
    if (currentItemId === id) showItem(neighbour.id);
    else neighbour.buttonEl.focus();
}

/**
 * Closes an item, first giving it the chance to object.
 *
 * A chord practice progression with unsaved changes asks whether to save them; the others close at
 * once.
 */
async function requestCloseItem(id) {
    const item = openItems.find(i => i.id === id);
    if (!item) return;
    if (item.confirmClose && !await item.confirmClose()) return;
    closeItem(id);
}

/** `musicXml` is whether the file was MusicXML, which changes what a part with no instrument means. */
function buildSongMetadata(score, musicXml) {
    return extractScoreMetadata(score, { terseBeats: screenReaderSettings.terseBeatDescriptions, musicXml });
}

const isMusicXmlFileName = fileName => /\.(xml|musicxml|mxl)$/i.test(fileName);

/**
 * Rebuilds the summary of every open song. Called when the beat-description setting changes, so
 * the change is visible in files already open rather than only in the next one. Cheap enough to do
 * outright: extracting the metadata and building the panel measure in fractions of a millisecond,
 * and the measures themselves are still only built when a disclosure is opened. A track's
 * Measures and Playback region is carried across, with its measures redone, so a track being
 * played keeps playing.
 */
function rebuildOpenSongPanels() {
    for (const item of openItems) {
        if (!item.score) continue;
        const meta = buildSongMetadata(item.score, item.musicXml);
        const content = buildSummaryPanel(meta, { trackRegionFor: item.trackRegionFor });
        item.panelEl.replaceChildren(content);
    }
}

/**
 * An alphaTex file, such as a saved chord progression, read as a song.
 *
 * alphaTab's ScoreLoader would read it too, as the last of its importers, but a file it cannot read
 * is then reported by whichever importer failed first, in terms of bytes. Read directly, the error
 * says which line. A progression is saved without a title, its file name being its name, so that
 * stands in for one.
 */
function importAlphaTexSong(fileName, data) {
    let score;
    try {
        score = importAlphaTex(new TextDecoder().decode(data));
    } catch (error) {
        const { message, line, column } = alphaTexError(error);
        throw new Error(line === null ? message : `line ${line}, column ${column}: ${message}`);
    }
    if (!score.title) score.title = fileName.replace(/\.atex$/i, '');
    return score;
}

function handleFileOpened({ fileName, data }) {
    let contentEl;
    let isError = false;

    let score;
    // Resolved once the item exists. An audio track is keyed by the song it belongs to.
    let songItemId = null;
    // One region per track, made the first time the track is laid out and kept from then on, so
    // rebuilding the song's panel does not lose a track that is set up or playing. A rebuild
    // hands it the track's measures afresh. Keyed by the track's place in the file, which is how
    // the score reaches it.
    const trackRegions = new Map();
    const trackRegionFor = track => {
        let region = trackRegions.get(track.index);
        if (region) region.setTrack(track);
        else {
            region = buildTrackRegion(score, track, () => songItemId);
            trackRegions.set(track.index, region);
        }
        return region.details;
    };

    try {
        score = /\.atex$/i.test(fileName) ? importAlphaTexSong(fileName, data)
            : alphaTab.importer.ScoreLoader.loadScoreFromBytes(data);
        const meta = buildSongMetadata(score, isMusicXmlFileName(fileName));
        contentEl = buildSummaryPanel(meta, { trackRegionFor });
        setStatus(`Opened "${fileName}". Found ${meta.tracks.length} guitar and bass track${meta.tracks.length === 1 ? '' : 's'}.`);
    } catch (error) {
        isError = true;
        const message = `Could not read "${fileName}": ${error && error.message ? error.message : 'unrecognized file format.'}`;
        contentEl = buildErrorPanel(message);
        setStatus(message);
    }

    const item = createOpenItem(fileName, contentEl, {
        isError, score,
        onClose: () => closeAudioTracksOf(item.id)
    });
    item.trackRegionFor = trackRegionFor;
    item.musicXml = isMusicXmlFileName(fileName);
    songItemId = item.id;
    showItem(item.id, { focusContent: true });
}

function handleFileOpenError({ fileName, message }) {
    const fullMessage = `Could not open "${fileName}": ${message}`;
    const item = createOpenItem(fileName, buildErrorPanel(fullMessage), { isError: true });
    showItem(item.id, { focusContent: true });
    setStatus(fullMessage);
}

let aboutDialogOpener = null;

function openAboutDialog({ version }) {
    // Filled once: the content is fixed at build time and cannot change while the app is running.
    if (aboutBodyElement.childElementCount === 0) aboutBodyElement.innerHTML = helpContent.aboutHtml ?? '';
    aboutVersionElement.textContent = version;
    aboutYearElement.textContent = String(new Date().getFullYear());
    aboutDialogOpener = document.activeElement;
    aboutDialog.showModal();
    aboutDialog.focus();
}

aboutOkButton.addEventListener('click', () => aboutDialog.close());

aboutDialog.addEventListener('close', () => {
    if (aboutDialogOpener && typeof aboutDialogOpener.focus === 'function') {
        aboutDialogOpener.focus();
    }
    aboutDialogOpener = null;
});

aboutDialog.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    event.preventDefault();
    const href = link.href;
    aboutDialog.close();
    followHelpLink(link, href);
});

// --- Help documents (Help menu) ---
// The content is generated from the files in user-docs/ at build time by scripts/build-help.mjs and
// bundled here, so a copy of the app shows the documentation as it stood when that copy was built.
// The files in the repository move on independently; editing them changes nothing here until
// `npm run build:help` is run, which keeps a release and its documentation in step.
//
// Each document opens as an item in the list of open items, like a song, so it can be kept open
// and returned to while trying what it describes. Only one of each is open at a time: choosing it
// again from the menu goes back to the one already open.

const helpDocumentItemIds = new Map();

/**
 * The Help document a link points at, or null: "about" for /unstrung/docs/, the About document's
 * page, or a document's id for /unstrung/docs/<id>/ on eyesunstrung.vip. A link written relative
 * reaches here as a full address, made so by build-help.mjs.
 */
function helpDocumentForLink(href) {
    let url;
    try {
        url = new URL(href);
    } catch {
        return null;
    }
    if (!/^(www\.)?eyesunstrung\.vip$/.test(url.hostname)) return null;
    const match = /^\/unstrung\/docs\/(?:([^/]+)\/?)?$/.exec(url.pathname);
    if (!match) return null;
    if (!match[1]) return 'about';
    return helpContent.documents?.some(doc => doc.id === match[1]) ? match[1] : null;
}

/**
 * Follows a link in a Help document or the About dialog. A link to another Help document opens it
 * here, as the Help menu would, in both the desktop app and the web version, and at the heading the
 * link names if it names one. A link whose text says "(opens in new tab)" asked for the browser, and
 * goes there like every other link.
 */
function followHelpLink(link, href = link.href) {
    const target = /\(opens in (a )?new tab\)/i.test(link.textContent) ? null : helpDocumentForLink(href);
    if (target === 'about') {
        window.unstrung.getAppVersion().then(version => openAboutDialog({ version }));
    } else if (target) {
        openHelpDocument(target, { headingId: new URL(href).hash.slice(1) });
    } else {
        window.unstrung.openExternalLink(href);
    }
}

/**
 * Opens a Help document, or goes to it if it is open. `headingId` is a heading's id on
 * eyesunstrung.vip, to start there rather than at the start of the document; build-help.mjs marks the
 * headings with them.
 */
function openHelpDocument(id, { headingId = '' } = {}) {
    const headingIn = panel => (headingId
        ? [...panel.querySelectorAll('[data-heading-id]')].find(heading => heading.dataset.headingId === headingId)
        : null);

    const existing = openItems.find(item => item.id === helpDocumentItemIds.get(id));
    if (existing) {
        showItem(existing.id, { focusContent: true, focusHeading: headingIn(existing.panelEl) });
        return;
    }

    const doc = helpContent.documents?.find(d => d.id === id);
    if (!doc) {
        setStatus(`The help document "${id}" is missing from this build.`);
        return;
    }

    const content = document.createElement('div');
    content.innerHTML = doc.html;
    // The title again, as the h1 of the document itself, as on its page on eyesunstrung.vip. The
    // item's h1 in the list of open items leads here; this one starts the document, so moving by
    // heading in the main area finds it, and the document's own headings follow at level 2.
    const title = document.createElement('h1');
    title.textContent = doc.title;
    content.prepend(title);
    // A link to another Help document opens it here; any other goes to the default browser, through
    // the platform, rather than replacing the app.
    content.addEventListener('click', event => {
        const link = event.target.closest('a');
        if (!link) return;
        event.preventDefault();
        followHelpLink(link);
    });

    const item = createOpenItem(doc.title, content, {
        kind: 'help-document',
        onClose: () => helpDocumentItemIds.delete(id)
    });
    helpDocumentItemIds.set(id, item.id);
    showItem(item.id, { focusContent: true, focusHeading: headingIn(content) });
    setStatus(`Opened "${doc.title}".`);
}

// --- end Help documents ---

window.unstrung.onFileOpened(handleFileOpened);
window.unstrung.onFileOpenError(handleFileOpenError);

// --- The Guitar Samples dialog (Help menu) ---
const guitarSamplesDialog = document.getElementById('guitar-samples-dialog');
const guitarSamplesInstrumentSelect = document.getElementById('guitar-samples-instrument-select');
const guitarSamplesStringSelect = document.getElementById('guitar-samples-string-select');
const guitarSamplesTechniqueSelect = document.getElementById('guitar-samples-technique-select');
const guitarSamplesReleaseOption = guitarSamplesTechniqueSelect.querySelector(`[value="${RELEASE}"]`);
const guitarSamplesVelocitySelect = document.getElementById('guitar-samples-velocity-select');
const guitarSamplesRoundRobinSelect = document.getElementById('guitar-samples-roundrobin-select');
const guitarSamplesDurationInput = document.getElementById('guitar-samples-duration-input');
const guitarSamplesAnnounceCheckbox = document.getElementById('guitar-samples-announce-checkbox');
const guitarSamplesStatusElement = document.getElementById('guitar-samples-status');
const guitarSamplesPlayButton = document.getElementById('guitar-samples-play-button');
const guitarSamplesOkButton = document.getElementById('guitar-samples-ok-button');

const GUITAR_SAMPLES_PLAY_LABEL = 'Play Notes';
const GUITAR_SAMPLES_STOP_LABEL = 'Stop';

// What each instrument has recorded, by technique and loudness, with the most round robins there are of any
// note. The Gretsch's soft notes have only 2. The steel-string is recorded string by string.
const RECORDED_SETS = {
    [GREEN_GRETSCH]: {
        normal: { p: 2, mf: 4, f: 4 },
        [HAMMER_ON]: { [ANY_LOUDNESS]: 2 }, [STACCATO]: { [ANY_LOUDNESS]: 4 }, [RELEASE]: { [ANY_LOUDNESS]: 4 }
    },
    [STEEL_STRING]: { normal: { p: 1, mf: 1, f: 1 } },
    [BASS]: { normal: { p: 4, mf: 4, f: 4 } }
};

// The String choices that play every string: one string after another, or one fret after another.
const ALL_BY_STRING = 'all-by-string';
const ALL_BY_FRET = 'all-by-fret';

let recordings = null;
let guitarSamplesDialogOpener = null;
let guitarSamplesPlaybackToken = 0;

// How long a note stays audible, as a multiple of the gap between note onsets. A real
// string keeps ringing after the next note is struck, so notes overlap and decay instead
// of being cut off: at a 0.5s spacing each note rings for 1.5s and fades under its
// successor. Cutting a note dead mid-sustain is what produces an audible click.
const GUITAR_SAMPLES_RING_MULTIPLE = 3;
const GUITAR_SAMPLES_RELEASE_SECONDS = 0.25; // musical fade at the end of a note's ring
const GUITAR_SAMPLES_STOP_FADE_SECONDS = 0.04; // quick fade when the user presses Stop
const GUITAR_SAMPLES_GAIN = 0.7;
// Hammer-ons and releases begin in the middle of a sound, and would click without it.
const GUITAR_SAMPLES_FADE_IN_SECONDS = 0.01;

let guitarSamplesContext = null;
let guitarSamplesMasterGain = null;
let guitarSamplesSources = [];

function getGuitarSamplesContext() {
    if (!guitarSamplesContext) guitarSamplesContext = new AudioContext();
    resumeIfSuspended(guitarSamplesContext);
    return guitarSamplesContext;
}

/**
 * A browser starts an audio context suspended when it is made before the page has had a key press
 * or click, and a suspended context plays nothing. Electron does not do this. Everything that makes
 * sound here starts from a key or a click, so resuming whenever a context is asked for is enough.
 *
 * Safari also has an "interrupted" state, for when another app or a call has taken the phone's
 * audio. Resuming only from "suspended" left a progression silent after a podcast had played: the
 * page showed it playing and nothing was heard until the phone was locked and woken.
 */
function audioContextNeedsResume(context) {
    return context.state !== 'running' && context.state !== 'closed';
}

function resumeIfSuspended(context) {
    if (audioContextNeedsResume(context)) context.resume().catch(() => {});
}

function waitSeconds(seconds) {
    return new Promise(resolve => setTimeout(resolve, Math.max(0, seconds * 1000)));
}

/** The files of every recording's takes, by its name. See src/shared/recordingChoice.mjs. */
async function loadRecordingsOnce() {
    recordings ??= await window.unstrung.getGuitarRecordings();
    return recordings;
}

/**
 * What the dialog's choices come to: { instrument, string, technique, velocity }, as recordingName takes
 * them, but that `string` can be ALL_BY_STRING or ALL_BY_FRET. A technique the instrument has no recordings of comes to its
 * normal notes, which techniqueShape then makes it from.
 */
function guitarSamplesChoice() {
    const instrument = guitarSamplesInstrumentSelect.value;
    const technique = guitarSamplesTechniqueSelect.value;
    const sets = RECORDED_SETS[instrument];
    const string = instrument === STEEL_STRING ? guitarSamplesStringSelect.value : null;
    return Object.hasOwn(sets[technique] ?? {}, ANY_LOUDNESS)
        ? { instrument, string, technique, velocity: ANY_LOUDNESS }
        : { instrument, string, technique: 'normal', velocity: guitarSamplesVelocitySelect.value };
}

/** Shows only the choices the instrument and the technique leave, and how many round robins there are. */
function updateGuitarSamplesChoices() {
    // Nothing stands in for a release: without recordings of them, a muted note is silent. Taken out
    // while chosen, it leaves Normal notes, the first in the list.
    if (!RECORDED_SETS[guitarSamplesInstrumentSelect.value][RELEASE]) {
        guitarSamplesReleaseOption.remove();
        // Or it would be chosen again when it is put back.
        guitarSamplesReleaseOption.selected = false;
    } else if (!guitarSamplesReleaseOption.isConnected) guitarSamplesTechniqueSelect.append(guitarSamplesReleaseOption);

    const { instrument, string, technique, velocity } = guitarSamplesChoice();
    guitarSamplesStringSelect.closest('p').hidden = string === null;
    guitarSamplesVelocitySelect.closest('p').hidden = velocity === ANY_LOUDNESS;
    const max = RECORDED_SETS[instrument][technique][velocity];
    guitarSamplesRoundRobinSelect.closest('p').hidden = max === 1;
    const previousValue = Number(guitarSamplesRoundRobinSelect.value) || 1;
    guitarSamplesRoundRobinSelect.replaceChildren();
    for (let i = 1; i <= max; i++) {
        const option = document.createElement('option');
        option.value = String(i);
        option.textContent = String(i);
        guitarSamplesRoundRobinSelect.append(option);
    }
    guitarSamplesRoundRobinSelect.value = String(Math.min(previousValue, max));
}

function stopGuitarSamplePlayback() {
    guitarSamplesPlaybackToken++;

    // Fade the run out over a few milliseconds rather than stopping the sources dead:
    // silencing a sample mid-waveform steps the signal straight to zero, which clicks.
    if (guitarSamplesMasterGain && guitarSamplesContext) {
        const now = guitarSamplesContext.currentTime;
        const gain = guitarSamplesMasterGain.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(0, now + GUITAR_SAMPLES_STOP_FADE_SECONDS);
        for (const source of guitarSamplesSources) {
            try { source.stop(now + GUITAR_SAMPLES_STOP_FADE_SECONDS); } catch { /* already done */ }
        }
    }
    guitarSamplesMasterGain = null;
    guitarSamplesSources = [];

    guitarSamplesPlayButton.textContent = GUITAR_SAMPLES_PLAY_LABEL;
    guitarSamplesPlayButton.setAttribute('aria-pressed', 'false');
}

/** Never rejects: a failed note is reported so one bad sample can't abort the sequence. */
async function loadGuitarSampleBuffer(file) {
    try {
        const bytes = await window.unstrung.getGuitarSampleAudio(file);
        const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        return { buffer: await getGuitarSamplesContext().decodeAudioData(arrayBuffer) };
    } catch (error) {
        return { error };
    }
}

function scheduleGuitarSampleNote(buffer, at, ringSeconds, level, masterGain) {
    const context = getGuitarSamplesContext();
    const source = context.createBufferSource();
    source.buffer = buffer;

    const release = Math.min(GUITAR_SAMPLES_RELEASE_SECONDS, ringSeconds / 2);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(GUITAR_SAMPLES_GAIN * level, at + GUITAR_SAMPLES_FADE_IN_SECONDS);
    gain.gain.setValueAtTime(GUITAR_SAMPLES_GAIN * level, at + ringSeconds - release);
    gain.gain.linearRampToValueAtTime(0, at + ringSeconds);

    source.connect(gain).connect(masterGain);
    source.start(at);
    source.stop(at + ringSeconds + 0.01);
    guitarSamplesSources.push(source);
}

/** A note of a technique made from a normal recording, put together by the same code as a song's. */
function scheduleShapedSampleNote(buffer, at, ringSeconds, level, { maxRing, ...shape }, masterGain) {
    const scheduled = scheduleGuitarNote(getGuitarSamplesContext(), masterGain, buffer, {
        // Its attack this much later, so the recording can begin at `at`, as a normal note's does.
        when: at + noteAttackSeconds(buffer),
        ring: maxRing ?? ringSeconds,
        // A staccato note ends as briefly as a song's. The others die away as the dialog's normal notes do.
        ...(maxRing === undefined ? { fadeOut: Math.min(GUITAR_SAMPLES_RELEASE_SECONDS, ringSeconds / 2) } : {}),
        level: level * GUITAR_SAMPLES_GAIN / AUDIO_TRACK_NOTE_GAIN,
        ...shape
    });
    if (scheduled) guitarSamplesSources.push(scheduled.source);
}

/**
 * Every note there is a recording of by `choice`, from guitarSamplesChoice, in the order they play:
 * [{ label, recording }]. From low to high, but for two choices that play every string from its open note up:
 *
 * - ALL_BY_STRING plays string 6 to its last fret, then string 5, and so on, the first note of each labelled
 *   with its string.
 * - ALL_BY_FRET plays the open strings from 6 to 1, then fret 1 of each, and so on, the first note of each
 *   labelled with its fret.
 *
 * What a string has no recording of is passed over.
 */
function guitarSamplesNotes(all, choice) {
    const pitches = recordedPitches(Object.keys(all));
    const recorded = (string, from = 0) => pitches.filter(midi => midi >= from)
        .map(midi => ({ label: pitchName(midi), recording: recordingName({ ...choice, string, midi }) }))
        .filter(({ recording }) => Object.hasOwn(all, recording));
    const byString = choice.string === ALL_BY_STRING;
    if (!byString && choice.string !== ALL_BY_FRET) return recorded(choice.string);

    const notes = STEEL_STRINGS.flatMap(({ string, open }) => recorded(string, open)
        .map(note => ({ ...note, string, fret: recordedPitch(note.recording) - open })));
    // Sorted by fret outright, since string 6 has no fret 7 to say where that fret goes.
    notes.sort(byString ? (a, b) => b.string - a.string || a.fret - b.fret : (a, b) => a.fret - b.fret || b.string - a.string);
    const groupOf = ({ string, fret }) => (byString ? `String ${string}` : fret === 0 ? 'Open strings' : `Fret ${fret}`);
    return notes.map((note, i) => ({
        recording: note.recording,
        label: i === 0 || groupOf(note) !== groupOf(notes[i - 1]) ? `${groupOf(note)}, ${note.label}` : note.label
    }));
}

async function playGuitarSamples() {
    const myToken = guitarSamplesPlaybackToken;
    const choice = guitarSamplesChoice();
    const roundRobinCount = Number(guitarSamplesRoundRobinSelect.value) || 1;
    const announceNoteNames = guitarSamplesAnnounceCheckbox.checked;

    // The duration field sets how often a new note starts. Each note then rings longer
    // than that and fades out underneath the following note.
    const onsetSeconds = Math.max(0.05, Number(guitarSamplesDurationInput.value) || 1);
    const ringSeconds = onsetSeconds * GUITAR_SAMPLES_RING_MULTIPLE;

    // A technique made from normal notes, as a song makes it. The time between notes is taken as the
    // length each is written, which is what a staccato note is cut short of.
    const wanted = guitarSamplesTechniqueSelect.value;
    const shape = wanted === choice.technique ? null : techniqueShape(choice.technique, {
        slur: wanted === STACCATO ? null : wanted, staccato: wanted === STACCATO, notatedSeconds: onsetSeconds
    });

    const context = getGuitarSamplesContext();
    if (audioContextNeedsResume(context)) await context.resume();

    const masterGain = context.createGain();
    masterGain.gain.value = 1;
    masterGain.connect(context.destination);
    guitarSamplesMasterGain = masterGain;
    guitarSamplesSources = [];

    const all = await loadRecordingsOnce();
    if (myToken !== guitarSamplesPlaybackToken) return;
    const notes = guitarSamplesNotes(all, choice);

    // One entry for each note and take, in the order the pack steps through its takes.
    const sequence = notes.flatMap(note => Array.from({ length: roundRobinCount }, (_, take) =>
        ({ ...note, file: takeOf(all, { ...note, take }) })));

    let pending = loadGuitarSampleBuffer(sequence[0].file);
    let onset = context.currentTime + 0.1;

    for (let i = 0; i < sequence.length; i++) {
        const note = sequence[i];
        const { buffer, error } = await pending;
        if (myToken !== guitarSamplesPlaybackToken) return;

        // Start loading the next note now, so it is ready while this one is still ringing.
        if (i + 1 < sequence.length) {
            pending = loadGuitarSampleBuffer(sequence[i + 1].file);
        }

        if (error) {
            guitarSamplesStatusElement.textContent = `Error playing ${note.label}: ${error.message}`;
        } else {
            if (announceNoteNames) guitarSamplesStatusElement.textContent = note.label;
            // Keep onsets on a steady grid, but never schedule in the past if loading fell behind.
            onset = Math.max(onset, context.currentTime);
            const level = recordingLevel(note.recording);
            if (shape) scheduleShapedSampleNote(buffer, onset, ringSeconds, level, shape, masterGain);
            else scheduleGuitarSampleNote(buffer, onset, ringSeconds, level, masterGain);
        }

        const nextOnset = onset + onsetSeconds;
        await waitSeconds(nextOnset - context.currentTime);
        onset = nextOnset;
    }

    // Let the final note ring out before offering "Play" again.
    await waitSeconds(ringSeconds);
    if (myToken === guitarSamplesPlaybackToken) {
        guitarSamplesStatusElement.textContent = `Finished playing ${notes.length} notes.`;
        guitarSamplesPlayButton.textContent = GUITAR_SAMPLES_PLAY_LABEL;
        guitarSamplesPlayButton.setAttribute('aria-pressed', 'false');
    }
}

for (const select of [
    guitarSamplesInstrumentSelect, guitarSamplesStringSelect, guitarSamplesTechniqueSelect, guitarSamplesVelocitySelect
]) {
    select.addEventListener('change', updateGuitarSamplesChoices);
}

guitarSamplesPlayButton.addEventListener('click', () => {
    const wasPlaying = guitarSamplesPlayButton.getAttribute('aria-pressed') === 'true';
    stopGuitarSamplePlayback();

    if (wasPlaying) {
        guitarSamplesStatusElement.textContent = 'Stopped.';
        return;
    }

    stopOtherActivities(guitarSamplesPlayButton);
    guitarSamplesPlayButton.textContent = GUITAR_SAMPLES_STOP_LABEL;
    guitarSamplesPlayButton.setAttribute('aria-pressed', 'true');
    playGuitarSamples();
});

guitarSamplesOkButton.addEventListener('click', () => guitarSamplesDialog.close());

guitarSamplesDialog.addEventListener('close', () => {
    stopGuitarSamplePlayback();
    if (guitarSamplesDialogOpener && typeof guitarSamplesDialogOpener.focus === 'function') {
        guitarSamplesDialogOpener.focus();
    }
    guitarSamplesDialogOpener = null;
});

guitarSamplesDialog.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    event.preventDefault();
    const href = link.href;
    guitarSamplesDialog.close();
    window.unstrung.openExternalLink(href);
});

async function openGuitarSamplesDialog() {
    guitarSamplesDialogOpener = document.activeElement;
    updateGuitarSamplesChoices();
    guitarSamplesDialog.showModal();
    guitarSamplesDialog.focus();
    guitarSamplesStatusElement.textContent = '';
    await loadRecordingsOnce();
}

// --- end the Guitar Samples dialog ---

// --- Settings dialog (File menu) ---
const settingsDialog = document.getElementById('settings-dialog');
const settingsDirectoryInput = document.getElementById('settings-default-directory-input');
const settingsBrowseButton = document.getElementById('settings-browse-button');
const settingsClearRecentButton = document.getElementById('settings-clear-recent-button');
const settingsRemoveStaleButton = document.getElementById('settings-remove-stale-button');
const settingsFilesStatusElement = document.getElementById('settings-files-status');
const settingsOkButton = document.getElementById('settings-ok-button');
const settingsChordVoiceSelect = document.getElementById('settings-chord-voice-select');
const settingsChordVolumeInput = document.getElementById('settings-chord-volume-input');
const settingsTablistElement = document.getElementById('settings-tablist');

const directoryErrorDialog = document.getElementById('directory-error-dialog');
const directoryErrorMessageElement = document.getElementById('directory-error-message');
const directoryErrorOkButton = document.getElementById('directory-error-ok-button');

let settingsDialogOpener = null;

const settingsTerseBeatsCheckbox = document.getElementById('settings-terse-beats-checkbox');
const settingsAutoCollapseCheckbox = document.getElementById('settings-auto-collapse-checkbox');

const settingsTabs = [
    { id: 'general', buttonEl: document.getElementById('settings-tab-general'), panelEl: document.getElementById('settings-panel-general') },
    { id: 'files', buttonEl: document.getElementById('settings-tab-files'), panelEl: document.getElementById('settings-panel-files') },
    { id: 'screenreader', buttonEl: document.getElementById('settings-tab-screenreader'), panelEl: document.getElementById('settings-panel-screenreader') }
];

function activateSettingsTab(id) {
    for (const tab of settingsTabs) {
        const isActive = tab.id === id;
        tab.buttonEl.setAttribute('aria-selected', String(isActive));
        tab.buttonEl.tabIndex = isActive ? 0 : -1;
        tab.panelEl.hidden = !isActive;
    }
    settingsTabs.find(tab => tab.id === id).buttonEl.focus();
}

for (const tab of settingsTabs) {
    tab.buttonEl.addEventListener('click', () => activateSettingsTab(tab.id));
}

settingsTablistElement.addEventListener('keydown', event => {
    const currentIndex = settingsTabs.findIndex(tab => tab.buttonEl === document.activeElement);
    if (currentIndex === -1) return;

    if (event.key === 'ArrowRight') {
        event.preventDefault();
        activateSettingsTab(settingsTabs[(currentIndex + 1) % settingsTabs.length].id);
    } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        activateSettingsTab(settingsTabs[(currentIndex - 1 + settingsTabs.length) % settingsTabs.length].id);
    } else if (event.key === 'Home') {
        event.preventDefault();
        activateSettingsTab(settingsTabs[0].id);
    } else if (event.key === 'End') {
        event.preventDefault();
        activateSettingsTab(settingsTabs[settingsTabs.length - 1].id);
    }
});

// Two fields can report a missing folder, so the dialog returns focus to whichever one asked.
let directoryErrorReturnFocus = null;

function showDirectoryErrorDialog(directoryText, returnFocus = settingsDirectoryInput) {
    directoryErrorReturnFocus = returnFocus;
    directoryErrorMessageElement.textContent = `Directory "${directoryText}" does not exist.`;
    directoryErrorDialog.showModal();
    directoryErrorDialog.focus();
}

directoryErrorOkButton.addEventListener('click', () => directoryErrorDialog.close());

directoryErrorDialog.addEventListener('close', () => {
    (directoryErrorReturnFocus ?? settingsDirectoryInput).focus();
    directoryErrorReturnFocus = null;
});

async function validateAndSaveSettingsDirectory() {
    const { valid } = await window.unstrung.validateAndSaveSettingsDirectory(settingsDirectoryInput.value);
    if (!valid) {
        showDirectoryErrorDialog(settingsDirectoryInput.value);
    }
    return valid;
}

// On 'change', as the progressions folder field is, rather than on every blur. Until 2026-11-11 it
// was blur, so with a mistyped path every way of leaving the field brought the Invalid Directory
// dialog back: Tab, clicking OK, even switching to another window and back, since the field loses
// focus when the window does. Finding 15 of the November review.
settingsDirectoryInput.addEventListener('change', () => validateAndSaveSettingsDirectory());

settingsBrowseButton.addEventListener('click', async () => {
    const chosen = await window.unstrung.chooseSettingsDirectory();
    if (chosen) {
        settingsDirectoryInput.value = chosen;
        await validateAndSaveSettingsDirectory();
    }
});

// --- Progressions folder (General tab) ---
const settingsProgressionsInput = document.getElementById('settings-progressions-directory-input');
const settingsProgressionsBrowseButton = document.getElementById('settings-progressions-browse-button');
const settingsProgressionsDefaultButton = document.getElementById('settings-progressions-default-button');
const settingsProgressionsHint = document.getElementById('settings-progressions-directory-hint');
const settingsGeneralStatusElement = document.getElementById('settings-general-status');

/**
 * Saves the progressions folder field. An empty field means the default.
 *
 * On 'change' rather than on every blur: the field is read back from the main process afterwards,
 * so saving an unchanged value would still rewrite it, and a missing folder would be reported
 * again each time focus passed through.
 */
async function saveProgressionsDirectorySetting(value) {
    const { valid, directory } = await window.unstrung.saveProgressionsDirectory(value);
    if (!valid) {
        showDirectoryErrorDialog(value, settingsProgressionsInput);
        return false;
    }
    settingsProgressionsInput.value = directory;
    settingsGeneralStatusElement.textContent = `Progressions will be saved in ${directory}.`;
    return true;
}

settingsProgressionsInput.addEventListener('change',
    () => saveProgressionsDirectorySetting(settingsProgressionsInput.value));

settingsProgressionsBrowseButton.addEventListener('click', async () => {
    const chosen = await window.unstrung.chooseProgressionsDirectory();
    if (chosen) await saveProgressionsDirectorySetting(chosen);
});

settingsProgressionsDefaultButton.addEventListener('click', () => saveProgressionsDirectorySetting(''));

settingsClearRecentButton.addEventListener('click', async () => {
    const { removedCount } = await window.unstrung.clearRecentFiles();
    settingsFilesStatusElement.textContent = removedCount === 0
        ? 'There were no recent files to clear.'
        : `Cleared ${removedCount} recent file${removedCount === 1 ? '' : 's'}.`;
});

settingsRemoveStaleButton.addEventListener('click', async () => {
    const { removedCount } = await window.unstrung.removeStaleRecentFiles();
    settingsFilesStatusElement.textContent = removedCount === 0
        ? 'No stale files were found in the recent files list.'
        : `Removed ${removedCount} stale file${removedCount === 1 ? '' : 's'} from the recent files list.`;
});

async function saveScreenReaderSettings() {
    screenReaderSettings = await window.unstrung.saveScreenReaderSettings({
        terseBeatDescriptions: settingsTerseBeatsCheckbox.checked,
        autoCollapseOnTabChange: settingsAutoCollapseCheckbox.checked
    });
}

settingsTerseBeatsCheckbox.addEventListener('change', async () => {
    await saveScreenReaderSettings();
    // Rebuilt while the dialog is up, so no focus is disturbed: the panels being replaced are
    // behind the modal, and the user returns to them afterwards.
    rebuildOpenSongPanels();
});

// Nothing to rebuild: this one only changes what happens on the next tab switch.
settingsAutoCollapseCheckbox.addEventListener('change', saveScreenReaderSettings);

/**
 * Which voice speaks chord names, and how loud it sits against the guitar.
 *
 * Held here rather than in the chord practice dialog: it is a preference, set once and left alone,
 * where everything in that dialog describes the progression being made. A progression already
 * generated keeps whatever was in force when it was made, so changing this does not reach back
 * into a tab that is open.
 *
 * Read from the stored settings at startup, with the screen reader settings. Until 2026-11-11 it
 * was read only when Settings or Chord Practice was opened, so the Chord Library spoke in Zira at
 * 75 percent whatever had been saved. Finding 7 of the November review.
 */
// The same default as DEFAULT_CHORD_VOICE_SETTINGS in src/main/main.js and DEFAULT_SETTINGS in
// src/web/platform.js: 50 percent since 2026-08-14. The renderer's own copies had stayed at 75.
const DEFAULT_CHORD_VOICE = { chordVoice: 'zira', chordVoicePercent: 50 };
let chordVoiceSettings = { ...DEFAULT_CHORD_VOICE };

/** The voice and volume from `getSettings`, with the default for anything missing. */
function readChordVoiceSettings(settings) {
    return {
        chordVoice: settings.chordVoice ?? DEFAULT_CHORD_VOICE.chordVoice,
        chordVoicePercent: settings.chordVoicePercent ?? DEFAULT_CHORD_VOICE.chordVoicePercent
    };
}

async function saveChordVoiceSettings() {
    const voiceBefore = chordVoiceSettings.chordVoice;
    chordVoiceSettings = await window.unstrung.saveChordVoiceSettings({
        chordVoice: settingsChordVoiceSelect.value,
        chordVoicePercent: Number(settingsChordVolumeInput.value)
    });
    // Clamped by the main process, so read the stored value back rather than leaving whatever was
    // typed on screen.
    settingsChordVolumeInput.value = String(chordVoiceSettings.chordVoicePercent);
    if (chordVoiceSettings.chordVoice !== voiceBefore) applyChordVoice();
}

settingsChordVoiceSelect.addEventListener('change', saveChordVoiceSettings);
settingsChordVolumeInput.addEventListener('change', saveChordVoiceSettings);

/**
 * Time between strings in a strum, in milliseconds, for every strum unstrung plays where a file
 * states no brush speed: a song's track, chord practice, the pattern preview and the Chords item's
 * Play. One setting since 2026-11-12; before that the track used 20 and chord practice 22. See
 * docs/one-player.md, decision 14.
 *
 * Read at startup with the other settings. Changing it carries on from the same place in anything
 * playing, as a tempo change does; see applyPlaybackSettings.
 */
let strumSpacingMs = DEFAULT_STRUM_SPACING_MS;
const settingsStrumSpacingInput = document.getElementById('settings-strum-spacing-input');

/** The spacing in seconds, as the schedulers take it. */
const strumSpacingSeconds = () => strumSpacingMs / 1000;

async function saveStrumSpacingSetting() {
    // An emptied field is put back rather than saved as the default.
    if (settingsStrumSpacingInput.value.trim() === '') {
        settingsStrumSpacingInput.value = String(strumSpacingMs);
        return;
    }
    const saved = await window.unstrung.savePlaybackSettings({
        strumSpacingMs: clampStrumSpacingMs(settingsStrumSpacingInput.value)
    });
    // Clamped by the main process, so read the stored value back rather than leaving what was typed.
    settingsStrumSpacingInput.value = String(saved.strumSpacingMs);
    if (saved.strumSpacingMs === strumSpacingMs) return;
    strumSpacingMs = saved.strumSpacingMs;
    applyPlaybackSettings();
}

settingsStrumSpacingInput.addEventListener('change', saveStrumSpacingSetting);

/**
 * The guitar that plays guitar parts, one of GUITARS in recordingChoice.mjs: songs, progressions, the
 * pattern preview, exercises and the Chord Library's Play. Read and applied as the strum spacing is.
 */
let chosenGuitar = GUITARS[0];
const settingsGuitarSelect = document.getElementById('settings-guitar-select');

settingsGuitarSelect.addEventListener('change', async () => {
    const saved = await window.unstrung.savePlaybackSettings({ guitar: settingsGuitarSelect.value });
    settingsGuitarSelect.value = saved.guitar;
    changeGuitar(saved.guitar);
});

function changeGuitar(guitar) {
    if (guitar === chosenGuitar) return;
    chosenGuitar = guitar;
    applyPlaybackSettings();
}

/**
 * The g key: the next guitar in GUITARS, going round, for comparing them while something plays. It is the
 * setting that changes, so everything open plays the guitar said. A bass track plays the only bass there
 * is, so nothing changes there; a second bass would go round in the same way.
 */
function playNextGuitar(state) {
    if (state.audioTrack.kind === 'bass') {
        announceAudioTrack(state, 'This track plays the bass, and there is only one.');
        return;
    }
    changeGuitar(GUITARS[(GUITARS.indexOf(chosenGuitar) + 1) % GUITARS.length]);
    // Said by the name the setting gives it.
    announceAudioTrack(state, [...settingsGuitarSelect.options].find(option => option.value === chosenGuitar).textContent);
    window.unstrung.savePlaybackSettings({ guitar: chosenGuitar })
        .catch(error => console.error('The guitar could not be saved:', error));
}

settingsOkButton.addEventListener('click', () => settingsDialog.close());

settingsDialog.addEventListener('close', () => {
    if (settingsDialogOpener && typeof settingsDialogOpener.focus === 'function') {
        settingsDialogOpener.focus();
    }
    settingsDialogOpener = null;
});

async function openSettingsDialog() {
    settingsDialogOpener = document.activeElement;
    const settings = await window.unstrung.getSettings();
    settingsDirectoryInput.value = settings.defaultOpenDirectory ?? '';
    if (window.unstrung.capabilities.typedFolderPaths) {
        settingsProgressionsInput.value = settings.progressionsDirectory ?? '';
        settingsProgressionsHint.textContent = `Default: ${settings.defaultProgressionsDirectory}`;
    } else {
        settingsProgressionsInput.value = settings.progressionsDirectory || 'None chosen yet';
    }
    settingsGeneralStatusElement.textContent = '';
    settingsTerseBeatsCheckbox.checked = settings.terseBeatDescriptions === true;
    settingsAutoCollapseCheckbox.checked = settings.autoCollapseOnTabChange !== false;
    chordVoiceSettings = readChordVoiceSettings(settings);
    settingsChordVoiceSelect.value = chordVoiceSettings.chordVoice;
    settingsChordVolumeInput.value = String(chordVoiceSettings.chordVoicePercent);
    settingsStrumSpacingInput.value = String(strumSpacingMs);
    settingsGuitarSelect.value = chosenGuitar;
    settingsFilesStatusElement.textContent = '';
    activateSettingsTab('general');
    settingsDialog.showModal();
    settingsTabs[0].buttonEl.focus();
}


/**
 * Whether files can be remembered, listed and saved in place: always in the desktop app, and in a
 * browser only with the File System Access API, which Chrome and Edge on a computer have and
 * Safari, Firefox and every browser on iOS do not. Without it a song or a saved progression is
 * opened one file at a time through the browser's upload picker, and saving downloads a copy, so
 * Open File, Open Saved Progression and the Save buttons stay; Recent Files and the progressions
 * folder do not.
 */
const hasFileAccess = window.unstrung.capabilities.fileAccess === true;

/**
 * Disables a control that needs files, when there are none to be had. Left in place rather than
 * hidden, so the command can still be found and is read as unavailable. A menu item is marked
 * aria-disabled, which menu.js honours, submenu or not; anything else is disabled outright.
 */
function requireFileAccess(element) {
    if (hasFileAccess) return;
    if (element.getAttribute('role') === 'menuitem') element.setAttribute('aria-disabled', 'true');
    else element.disabled = true;
}

/**
 * Controls for what the platform cannot do, taken out of the page rather than left to fail.
 *
 * In a browser: there is no typed folder path, since a page only ever gets a folder the player
 * picks, and only its name; no default folder for Open File, though the browser remembers the last
 * one used; and no Open Folder, since a page cannot open the file manager.
 */
(function adaptToPlatform() {
    const { capabilities } = window.unstrung;
    if (!capabilities.typedFolderPaths) {
        settingsProgressionsInput.readOnly = true;
        settingsProgressionsBrowseButton.textContent = 'Choose Folder…';
        settingsProgressionsDefaultButton.hidden = true;
        settingsProgressionsHint.textContent = 'The browser shows only the folder\'s name.';
    }
    if (!capabilities.defaultOpenFolder) settingsDirectoryInput.closest('p').hidden = true;
    if (!capabilities.openFolderInFileManager) {
        document.getElementById('progression-open-folder-button').hidden = true;
    }
    for (const element of document.querySelectorAll('[data-needs-file-access]')) requireFileAccess(element);
})();

// Loaded once at startup so the first file opened is described according to the saved setting,
// and the Chord Library speaks in the saved voice, rather than needing the Settings dialog to have
// been visited first.
(async () => {
    const settings = await window.unstrung.getSettings();
    screenReaderSettings = {
        terseBeatDescriptions: settings.terseBeatDescriptions === true,
        autoCollapseOnTabChange: settings.autoCollapseOnTabChange !== false
    };
    chordVoiceSettings = readChordVoiceSettings(settings);
    strumSpacingMs = clampStrumSpacingMs(settings.strumSpacingMs ?? DEFAULT_STRUM_SPACING_MS);
    if (GUITARS.includes(settings.guitar)) chosenGuitar = settings.guitar;
})();
// --- end Settings dialog ---
// --- Chord library (Tools menu) ---
// Lives in a tab, not a dialog. The markup comes from a <template> and is cloned into the
// tab panel, so element references are resolved when the tab opens rather than at load time.

// A wider difficulty setting includes everything below it.
const CONFIDENCE_TIERS = { canonical: ['canonical'], common: ['canonical', 'common'], advanced: ['canonical', 'common', 'advanced'] };
const CONFIDENCE_LABELS = { canonical: 'standard shape', common: 'common alternative', advanced: 'advanced voicing' };

// Chord types a learner meets first, in teaching order; anything else sorts after these.
const TYPE_ORDER = ['major', 'minor', '7', 'm7', 'maj7', 'sus2', 'sus4', '5', '6', 'm6', 'add9',
    '9', 'm9', 'maj9', 'dim', 'dim7', 'aug', 'm7b5'];

let chordLibrary = null;
let chordsUi = null;
let chordsItemId = null;
let chordsMatches = [];

// Which chords, and which of their voicings, are queued for playback. Keyed by chord name so
// a queue survives re-filtering: ticking a box only ever means "play this", never "expand
// this", which is why it is right for it to persist while you move around.
const chordsSelection = new Map();

// One entry per rendered result row, so a single row can be updated without rebuilding the
// list. Rebuilding under the cursor destroys the focused element, which drops focus out of
// the panel entirely and makes a screen reader re-announce the whole container.
const chordRowsByName = new Map();

// Suggestion popup state for the search combobox.
let chordsSuggestions = [];
let chordsSuggestionIndex = -1;

function allowedConfidences() {
    return CONFIDENCE_TIERS[chordsUi.levelSelect.value] ?? CONFIDENCE_TIERS.common;
}

/** Voicings of a chord that pass the current difficulty setting. */
function visibleVoicings(chord) {
    const allowed = allowedConfidences();
    return chord.voicings.filter(v => allowed.includes(v.confidence));
}

/**
 * A chord the parser can name in a measure but that no fingering is known for. It is listed
 * so that looking it up answers the question rather than returning nothing, which is what
 * used to happen. The difficulty setting cannot hide it, because that setting filters
 * voicings and there are none to filter.
 */
function isUnfingered(chord) {
    return chord.voicings.length === 0;
}

function addOption(select, value, label) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.append(option);
}

/** Strips the ", with X in the bass" tail so slash chords group under their base quality. */
function baseQualityLabel(chord) {
    return chord.quality.replace(/,\s*with .* in the bass$/, '');
}

function populateFilterOptions() {
    const roots = [...new Set(chordLibrary.chords.map(c => c.root))];
    addOption(chordsUi.rootSelect, 'all', 'All roots');
    for (const root of roots) addOption(chordsUi.rootSelect, root, root);

    const typeLabels = new Map();
    for (const chord of chordLibrary.chords) {
        if (!typeLabels.has(chord.suffix)) typeLabels.set(chord.suffix, baseQualityLabel(chord));
    }
    const types = [...typeLabels.keys()].sort((a, b) => {
        const ia = TYPE_ORDER.indexOf(a), ib = TYPE_ORDER.indexOf(b);
        if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        return a.localeCompare(b);
    });
    addOption(chordsUi.typeSelect, 'all', 'All types');
    for (const suffix of types) {
        const label = typeLabels.get(suffix);
        addOption(chordsUi.typeSelect, suffix, label === suffix ? suffix : `${label} (${suffix})`);
    }

    const genres = [...new Set(chordLibrary.chords.flatMap(c => c.genres))].sort();
    addOption(chordsUi.genreSelect, 'all', 'All genres');
    for (const genre of genres) addOption(chordsUi.genreSelect, genre, genre);
}

/** Chords passing the filters and, if the search box has text, matching it as a prefix. */
function matchingChords() {
    if (!chordLibrary || !chordsUi) return [];

    const root = chordsUi.rootSelect.value;
    const type = chordsUi.typeSelect.value;
    const genre = chordsUi.genreSelect.value;
    const prefix = chordsUi.searchInput.value.trim().toLowerCase();

    const matches = chordLibrary.chords.filter(chord => {
        if (root !== 'all' && chord.root !== root) return false;
        if (type !== 'all' && chord.suffix !== type) return false;
        if (genre !== 'all' && !chord.genres.includes(genre)) return false;
        if (prefix && !chord.name.toLowerCase().startsWith(prefix)) return false;
        return isUnfingered(chord) || visibleVoicings(chord).length > 0;
    });

    // When searching, put what was actually typed at the top: looking for "Am" should not
    // begin with "Am/F". Without a search term the library's own root-grouped order is more
    // useful for browsing, so leave it alone.
    if (prefix) {
        matches.sort((a, b) => {
            const aExact = a.name.toLowerCase() === prefix;
            const bExact = b.name.toLowerCase() === prefix;
            return Number(bExact) - Number(aExact) || a.name.length - b.name.length
                || a.name.localeCompare(b.name);
        });
    }
    return matches;
}

function voicingLabel(voicing, index) {
    const where = voicing.lowestFret === 0 ? 'open position' : `from fret ${voicing.lowestFret}`;
    return `Voicing option ${index + 1}: ${voicing.shape ?? where}, ${CONFIDENCE_LABELS[voicing.confidence]}`;
}

function appendTextItems(list, rows) {
    for (const row of rows) {
        const li = document.createElement('li');
        li.textContent = row;
        list.append(li);
    }
}

/**
 * Says which note is in the bass when it is not the root, and what that makes the chord.
 *
 * A shape can contain every note of the chord and still not be the chord as written. The A shape
 * barre is the clearest case: barring all six strings puts the fifth below the root, so a B minor
 * fingered that way sounds Bm/F#. That is a real and common way to play it, not a mistake, but the
 * description has to say so or the name is quietly wrong. Muting the lowest string is the fix, and
 * is why the shape data treats that string as optional.
 *
 * One in five voicings in the library has a bass note other than the root, so this is not an edge
 * case worth leaving unsaid.
 */
function bassNoteRow(chord, voicing) {
    if (!Array.isArray(voicing.midi) || voicing.midi.length === 0) return null;
    const rootPitchClass = PITCH_CLASSES[chord.root];
    if (rootPitchClass === undefined) return null;

    const lowestMidi = Math.min(...voicing.midi);
    const lowestPitchClass = ((lowestMidi % 12) + 12) % 12;
    if (lowestPitchClass === rootPitchClass) return null;

    // Named from the chord's own spelling, so the bass agrees with the notes listed above it.
    const bass = voicing.notes.find(note => PITCH_CLASSES[note] === lowestPitchClass)
        ?? midiToPitchClassName(lowestMidi);
    const lowestString = voicing.strings
        .filter(entry => entry.play !== 'muted')
        .sort((a, b) => b.string - a.string)[0];

    return `Lowest note is ${bass}, not the root, so this sounds as ${chord.name}/${bass}` +
        (lowestString ? `. Mute string ${lowestString.string} to put ${chord.root} in the bass` : '');
}

function describeVoicingRows(chord, voicing) {
    const bass = bassNoteRow(chord, voicing);
    // Sits directly under the notes it qualifies. Without it, an open C7 reads as "Notes: C, E, Bb"
    // against a chord the player knows is C, E, G, Bb, with nothing to say whether the shape leaves
    // the fifth out or the app has the chord wrong.
    const missing = describeVoicingOmissions(chord.root, chord.suffix, voicing);
    return [
        `Notes: ${voicing.notes.join(', ')}`,
        ...(missing ? [missing] : []),
        voicing.shape
            ? `Shape: ${voicing.shape}`
            : `Position: ${voicing.lowestFret === 0 ? 'open' : 'from fret ' + voicing.lowestFret}`,
        ...(bass ? [bass] : []),
        `Genres: ${chord.genres.join(', ')}`,
        ...voicing.description
    ];
}

/** The string-by-string description, collapsed so it never clutters navigation. */
function buildVoicingDetails(chord, voicing) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Fingering and Notes';
    const list = document.createElement('ul');
    list.setAttribute('role', 'list');
    appendTextItems(list, [
        `${chord.name} - ${baseQualityLabel(chord)}, ${voicingWords(chord, voicing)}`,
        ...describeVoicingRows(chord, voicing)
    ]);
    details.append(summary, list);
    return details;
}

/**
 * The body of a result row for a chord with no known fingering.
 *
 * The missing fingering is stated on the chord's own line, so it is known before the row is
 * opened. Its notes are certain, since they come from the chord's interval formula rather than
 * from any dataset, so they and the rest of what is known sit in the disclosure below.
 */
function buildUnfingeredChordRow(chord) {
    const fragment = document.createDocumentFragment();

    const name = document.createElement('span');
    name.textContent = `${chord.name} - ${baseQualityLabel(chord)}, fingering unknown`;

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `Metadata for ${chord.name}`;
    const list = document.createElement('ul');
    list.setAttribute('role', 'list');
    appendTextItems(list, [
        `Notes: ${(chord.notes ?? []).join(', ')}`,
        `Genres: ${chord.genres.join(', ')}`,
        'Cannot play sample without voicing (fingering)'
    ]);
    details.append(summary, list);

    fragment.append(name, details);
    return fragment;
}

/**
 * Builds one complete result row: the chord's own checkbox, then every one of its voicings
 * inside a collapsed <details>.
 *
 * Everything is built up front and never rebuilt. Ticking a box only ever flips `checked`
 * properties, so the DOM shape never changes under the cursor and there is no focus to save
 * and restore. The voicings stay out of the way because a collapsed <details> keeps its
 * contents out of the accessibility tree: navigating by checkbox passes straight over them
 * until you expand the region yourself.
 */
function buildChordRow(chord, chordIndex) {
    const queued = chordsSelection.get(chord.name);
    const voicings = visibleVoicings(chord);

    const item = document.createElement('li');

    // Nothing to tick when there is no fingering: a checkbox here would offer a playback
    // that cannot happen. The row states what the chord is and says the fingering is not
    // known, which is the whole reason it is listed.
    if (isUnfingered(chord)) {
        item.append(buildUnfingeredChordRow(chord));
        return { item, box: null, voicingBoxes: [] };
    }

    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = `chords-result-${chordIndex}`;
    box.checked = queued !== undefined;

    const label = document.createElement('label');
    label.htmlFor = box.id;
    label.textContent = `${chord.name} - ${baseQualityLabel(chord)}`;

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `${voicings.length} Voicing Option${voicings.length === 1 ? '' : 's'}`;
    const list = document.createElement('ul');
    list.setAttribute('role', 'list');
    const voicingBoxes = [];

    for (const [voicingIndex, voicing] of voicings.entries()) {
        const voicingItem = document.createElement('li');

        const voicingBox = document.createElement('input');
        voicingBox.type = 'checkbox';
        voicingBox.id = `${box.id}-voicing-${voicingIndex}`;
        voicingBox.checked = queued?.has(voicingIndex) ?? false;

        const voicingLabelEl = document.createElement('label');
        voicingLabelEl.htmlFor = voicingBox.id;
        voicingLabelEl.textContent = voicingLabel(voicing, voicingIndex);

        voicingBox.addEventListener('change', () => {
            const set = chordsSelection.get(chord.name) ?? new Set();
            if (voicingBox.checked) set.add(voicingIndex);
            else set.delete(voicingIndex);

            if (set.size === 0) chordsSelection.delete(chord.name);
            else chordsSelection.set(chord.name, set);

            // Keep the chord's own box in step with its voicings.
            box.checked = set.size > 0;
            updateChordResultsHeading();
        });

        voicingItem.append(voicingBox, voicingLabelEl, buildVoicingDetails(chord, voicing));
        list.append(voicingItem);
        voicingBoxes.push(voicingBox);
    }
    details.append(summary, list);

    box.addEventListener('change', () => {
        // Queue the simplest voicing by default: the library lists standard shapes first,
        // then lowest on the neck, so the first one is it.
        if (box.checked) chordsSelection.set(chord.name, new Set([0]));
        else chordsSelection.delete(chord.name);

        const set = chordsSelection.get(chord.name);
        for (const [index, voicingBox] of voicingBoxes.entries()) {
            voicingBox.checked = set?.has(index) ?? false;
        }
        updateChordResultsHeading();
    });

    item.append(box, label, details);
    return { item, box, voicingBoxes };
}

/** Full rebuild. Only when the match set itself changes, never on ticking a box. */
function rebuildChordResults() {
    if (!chordLibrary || !chordsUi) return;

    chordsMatches = matchingChords();

    // A selection only means anything among the chords on screen. Searching "C", ticking a few,
    // then searching "F" used to leave those C chords selected but with nowhere to appear: the
    // heading still counted them, while the Playback list and the Play button -- which both work
    // from the current results -- did not. The count disagreed with what would actually play, and
    // because something was still selected, F major was never queued as the default.
    const visible = new Set(chordsMatches.map(chord => chord.name));
    for (const name of [...chordsSelection.keys()]) {
        if (!visible.has(name)) chordsSelection.delete(name);
    }

    chordRowsByName.clear();
    chordsUi.resultsList.replaceChildren();

    for (const [chordIndex, chord] of chordsMatches.entries()) {
        const row = buildChordRow(chord, chordIndex);
        chordsUi.resultsList.append(row.item);
        chordRowsByName.set(chord.name, row);
    }

    updateChordResultsHeading();
}

/**
 * The count lives in the heading rather than a live region: it is there to be read when you
 * navigate to the heading, not announced every time a value changes under the cursor.
 */
function updateChordResultsHeading() {
    if (!chordsUi) return;
    const chordCount = chordsMatches.length;
    const queuedCount = [...chordsSelection.values()].reduce((total, set) => total + set.size, 0);

    let text = chordCount === 0
        ? 'Search Results: no matching chords'
        : `Search Results: ${chordCount} chord${chordCount === 1 ? '' : 's'}`;
    if (queuedCount > 0) text += `, ${queuedCount} selected for playback`;
    chordsUi.resultsHeading.textContent = text;

    // Every path that changes the selection already comes through here, so the Playback list is
    // kept in step from one place rather than from each of them.
    refreshChordPlaybackList();
}

/**
 * Puts what the library is currently showing on the status line.
 *
 * The status line is written by whatever opened the library and then never revisited, so it went
 * stale the moment the search changed. This states the current search and count instead, so the
 * line agrees with the results rather than with how they were arrived at.
 */
function announceChordLibraryState() {
    if (!chordsUi) return;
    const search = chordsUi.searchInput.value.trim();
    const count = chordsMatches.length;

    if (count === 0) {
        setStatus(search
            ? `Chord Library: no chords match "${search}".`
            : 'Chord Library: no chords match the current filters.');
        return;
    }
    const chords = `${count} chord${count === 1 ? '' : 's'}`;
    setStatus(search
        ? `Chord Library: ${chords} matching "${search}".`
        : `Chord Library: ${chords}.`);
}

// --- Search combobox ----------------------------------------------------------------
function closeChordSuggestions() {
    if (!chordsUi) return;
    chordsSuggestions = [];
    chordsSuggestionIndex = -1;
    chordsUi.searchListbox.replaceChildren();
    chordsUi.searchListbox.hidden = true;
    chordsUi.searchInput.setAttribute('aria-expanded', 'false');
    chordsUi.searchInput.removeAttribute('aria-activedescendant');
}

function renderChordSuggestions() {
    const prefix = chordsUi.searchInput.value.trim().toLowerCase();
    if (prefix === '') return closeChordSuggestions();

    chordsSuggestions = matchingChords().slice(0, 20);
    if (chordsSuggestions.length === 0) return closeChordSuggestions();

    chordsSuggestionIndex = -1;
    chordsUi.searchListbox.replaceChildren();
    for (const [index, chord] of chordsSuggestions.entries()) {
        const option = document.createElement('li');
        option.id = `chords-suggestion-${index}`;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.textContent = `${chord.name} - ${baseQualityLabel(chord)}`;
        option.addEventListener('mousedown', event => {
            event.preventDefault(); // keep focus in the field so blur handling stays predictable
            commitChordSuggestion(index);
        });
        chordsUi.searchListbox.append(option);
    }
    chordsUi.searchListbox.hidden = false;
    chordsUi.searchInput.setAttribute('aria-expanded', 'true');
}

function highlightChordSuggestion(index) {
    const options = [...chordsUi.searchListbox.children];
    if (options.length === 0) return;
    chordsSuggestionIndex = (index + options.length) % options.length;
    for (const [i, option] of options.entries()) {
        option.setAttribute('aria-selected', String(i === chordsSuggestionIndex));
    }
    const active = options[chordsSuggestionIndex];
    chordsUi.searchInput.setAttribute('aria-activedescendant', active.id);
    active.scrollIntoView({ block: 'nearest' });
}

function commitChordSuggestion(index) {
    const chord = chordsSuggestions[index];
    if (!chord) return;
    chordsUi.searchInput.value = chord.name;
    closeChordSuggestions();
    rebuildChordResults();
    queueDefaultChordIfNoneQueued();
}

/**
 * Queues the most obvious match so the simple case needs nothing further: type "C", leave the
 * field, and C major with its simplest voicing is ready to play. Shortest matching name wins,
 * so "C" beats "C7" and "C#".
 *
 * Only flips `checked` properties, so this is safe to run at any time, including while focus
 * is moving.
 */
function queueDefaultChordIfNoneQueued() {
    if (!chordLibrary || !chordsUi) return;
    if (chordsMatches.length === 0) return;
    if ([...chordsSelection.values()].some(set => set.size > 0)) return;

    // Only chords that can actually be played are worth queueing.
    const playable = chordsMatches.filter(chord => !isUnfingered(chord));
    if (playable.length === 0) return;

    const shortest = playable.reduce((best, chord) =>
        chord.name.length < best.name.length ? chord : best, playable[0]);
    chordsSelection.set(shortest.name, new Set([0]));

    const row = chordRowsByName.get(shortest.name);
    if (row?.box) {
        row.box.checked = true;
        if (row.voicingBoxes[0]) row.voicingBoxes[0].checked = true;
    }
    updateChordResultsHeading();
}

// --- Chord playback -----------------------------------------------------------------
// Strums are built by scheduling the individual string samples a few milliseconds apart,
// the way a real pick sweeps across the strings rather than hitting them all at once.
//
// How long each note lasts is decided by the guitar, not by a fixed length: a string rings
// until that same string is struck again, or until it decays away on its own (resolveRingLengths
// in audioTrack.mjs, the track player's rule). The time between strings is the strum spacing
// setting, strumSpacingMs.
//
// The Chords item's Play is not a Score, because the spoken names stretch the time between its
// chords off any bar grid. But since 2026-11-13 it sounds as a progression does and is played by
// the track player's code: the same recordings and level (mf at AUDIO_TRACK_NOTE_GAIN, where it
// had its own louder ones), upstrokes on the four highest strings (upstrokeFrets, where it struck
// them all), and the player's sample loading (loadFullSample), note scheduling
// (scheduleGuitarNote) and stopping (a transport of its own, stopTransport).
const UPSTROKE_DELAY_MS = 900;
const CHORD_SEQUENCE_GAP_SECONDS = 2.2; // start of one chord to the next when comparing

let sharedAudioContext = null;
// The takes decoded, by their files, as the list of recordings names them, the ones used last at the
// end. See keepRecordings.
const sampleBufferCache = new Map();
// A long song takes 75 to 150 MB, decoded. Past this much, the takes used longest ago are let go, so that
// opening song after song does not fill a phone's memory.
const MAX_DECODED_BYTES = 300e6;

// The Chords item's transport, made at its first Play: the transports are declared further down.
let chordsTransport = null;
const chordTransport = () => (chordsTransport ??= createAudioTransport());

// Each note recording's attack, measured once per decoded buffer. See src/shared/sampleAttack.mjs.
const sampleAttacks = new WeakMap();

function noteAttackSeconds(buffer) {
    if (!sampleAttacks.has(buffer)) {
        sampleAttacks.set(buffer, attackSeconds(buffer.getChannelData(0), buffer.sampleRate));
    }
    return sampleAttacks.get(buffer);
}

/**
 * Starts a note recording so its attack, not its first sample, sounds at `at`: early, by the pick
 * noise before the attack, so the note lands with the metronome's click rather than behind it.
 * `into` enters a note that was already ringing, that far past its attack.
 *
 * Returns when the recording actually begins, for the note's gain envelope to start from.
 */
function startNoteOnAttack(source, at, into = 0) {
    const { begin, offset } = attackAlignedStart(
        noteAttackSeconds(source.buffer), at, into, source.context.currentTime);
    source.start(begin, offset);
    return begin;
}

function getSharedAudioContext() {
    if (sharedAudioContext && !anythingPlaying()) {
        checkSharedAudioClock();
        if (sharedAudioContextSuspect) replaceSharedAudioContext();
    }
    if (!sharedAudioContext) {
        // Tells iOS this page plays media, as a music app does, rather than incidental sound. It
        // is what lets playback carry on with the screen locked. Safari only, harmless elsewhere.
        if ('audioSession' in navigator) {
            try { navigator.audioSession.type = 'playback'; } catch { /* not settable */ }
        }
        const context = new AudioContext();
        context.addEventListener('statechange', () => {
            // A clock that stopped because the context did has not stopped by surprise.
            sharedAudioClockMark = null;
            handleAudioInterruption(context);
        });
        sharedAudioContext = context;
    }
    resumeIfSuspended(sharedAudioContext);
    return sharedAudioContext;
}

/** Whether the Chords item's Play is loading its samples, or has something still to sound. */
function chordPlaybackBusy() {
    const transport = chordsTransport;
    return Boolean(transport && (transport.loading ||
        transport.sources.some(entry => sharedAudioContext && entry.endsAt > sharedAudioContext.currentTime)));
}

/**
 * Stops the Chords item's Play, fading rather than cutting, as any player stops; a Play still
 * loading its samples does not start. `status` is said in the Chords item's status line, only when
 * something was loading or sounding.
 */
function stopChordPlayback(status = null) {
    const transport = chordTransport();
    const busy = chordPlaybackBusy();
    stopTransport(transport);
    transport.loading = false;
    if (status && busy) setChordStatus(status);
}

/**
 * The strings one stroke crosses, in the order the pick reaches them, each with its delay: a
 * downstroke from the lowest string the voicing plays to the highest, an upstroke the four highest
 * from the top down, as a progression's upstroke is written.
 */
function buildStrokePlan(voicing, direction) {
    const sounded = voicing.strings.filter(s => s.play !== 'muted');
    const ordered = direction === 'down'
        ? [...sounded].sort((a, b) => b.string - a.string)  // string 6 first, down to string 1
        : upstrokeFrets(sounded);                           // string 1 first, the four highest

    return ordered.map((entry, index) => {
        const note = {
            string: entry.string,
            fret: entry.fret,
            midi: STANDARD_TUNING_MIDI[entry.string] + entry.fret,
            velocity: 'mf'
        };
        const recording = recordingFor(note, { guitar: chosenGuitar });
        return { ...note, recording, level: recordingLevel(recording), delaySeconds: index * strumSpacingSeconds() };
    });
}

/**
 * Lays out one or more chords as a single timeline of notes.
 *
 * Ring length is never chosen: a note lasts until that same string is struck again anywhere
 * later in the sequence, and rings out naturally if it never is. That one rule covers the
 * upstroke cutting off the downstroke and, when comparing several chords, each chord cutting
 * off the one before it, because re-strumming really does stop the strings you re-strike.
 */
function buildStrumSequence(voicings, leadSeconds = []) {
    const strokes = [];
    const starts = [];
    let chordStart = 0;
    for (const [index, voicing] of voicings.entries()) {
        // Time before this chord for its name to be spoken, when names are being spoken. The name
        // runs to completion first: hearing half of "F sharp minor 7" is worse than not hearing it.
        chordStart += leadSeconds[index] ?? 0;
        starts.push(chordStart);
        strokes.push({ at: chordStart, voicing, direction: 'down' });
        strokes.push({ at: chordStart + UPSTROKE_DELAY_MS / 1000, voicing, direction: 'up' });
        chordStart += CHORD_SEQUENCE_GAP_SECONDS;
    }

    const notes = [];
    for (const stroke of strokes) {
        for (const note of buildStrokePlan(stroke.voicing, stroke.direction)) {
            notes.push({ ...note, startSeconds: stroke.at + note.delaySeconds });
        }
    }
    notes.sort((a, b) => a.startSeconds - b.startSeconds);
    assignTakes(notes);
    resolveRingLengths(notes);
    // `starts` is where each chord begins, which is what the spoken names are placed against.
    notes.chordStarts = starts;
    return notes;
}

/**
 * Plays the ticked voicings in turn, optionally saying each chord's name first.
 *
 * A name runs to completion before its chord is struck -- hearing half of "F sharp minor 7" is
 * worse than not hearing it -- so every chord after the first is pushed later by the length of its
 * own name. The next name then starts once the chord before it has mostly died away rather than
 * waiting for the recording to run out, which would leave a silence longer than the chord.
 */
async function playChordSelection(voicings, label, spokenNames = []) {
    stopChordPlayback();
    const transport = chordTransport();
    stopOtherActivities(transport);
    const myToken = transport.token;
    transport.loading = true;
    const context = getSharedAudioContext();
    if (audioContextNeedsResume(context)) await context.resume();

    // Fetched before anything is scheduled, so a name and its chord are placed against one clock.
    let phrases = null;
    if (spokenNames.length > 0) {
        try {
            phrases = await loadSpokenPhrases(chordVoiceSettings.chordVoice, spokenNames);
        } catch { phrases = null; }
        if (myToken !== transport.token) return;
    }

    const leadSeconds = phrases
        ? spokenNames.map(name => (phrases.get(name)?.buffer.duration ?? 0) + CHORD_NAME_GAP_SECONDS)
        : [];
    const plan = buildStrumSequence(voicings, leadSeconds);

    // Each take once, whole, as a track loads them: every note that plays it uses it.
    setChordStatus('Loading samples…');
    try {
        const all = await loadRecordingsOnce();
        const files = new Set(plan.map(note => takeOf(all, note)));
        await Promise.all([...files].map(loadFullSample));
        keepRecordings(files);
    } catch (error) {
        if (myToken === transport.token) transport.loading = false;
        setChordStatus(`Could not load samples: ${error.message}`);
        return;
    }
    if (myToken !== transport.token) return;

    transport.loading = false;
    const masterGain = context.createGain();
    masterGain.gain.value = 1;
    masterGain.connect(context.destination);
    transport.masterGain = masterGain;
    transport.sources = [];

    const start = context.currentTime + 0.05;
    for (const note of plan) {
        const buffer = noteBuffer(note);
        if (!buffer) continue;
        const scheduled = scheduleGuitarNote(context, masterGain, buffer,
            { when: start + note.startSeconds, ring: note.ringSeconds, level: note.level });
        if (scheduled) transport.sources.push(scheduled);
    }

    // Each name just before its chord, on the same clock as the strums.
    if (phrases) {
        for (const [index, name] of spokenNames.entries()) {
            const phrase = phrases.get(name);
            const chordAt = plan.chordStarts?.[index];
            if (!phrase || chordAt === undefined) continue;

            const source = context.createBufferSource();
            source.buffer = phrase.buffer;
            const gain = context.createGain();
            gain.gain.value = chordVoiceSettings.chordVoicePercent / 100;
            source.connect(gain).connect(masterGain);
            // Ends exactly where the chord begins, less the small gap built into the lead.
            const when = start + chordAt - phrase.buffer.duration - CHORD_NAME_GAP_SECONDS;
            source.start(when);
            transport.sources.push({ source, endsAt: when + phrase.buffer.duration });
        }
    }

    setChordStatus(`Playing ${label}.`);
}

// Between a name finishing and its chord being struck. Long enough to read as two events rather
// than one run-on, short enough not to be heard as a pause.
const CHORD_NAME_GAP_SECONDS = 0.12;

// Recordings of spoken names, decoded once and kept for the session, by voice and phrase.
const spokenPhraseCache = new Map();

/**
 * The recordings of some phrases in a voice, decoded, as a Map from each phrase to
 * { buffer, startSeconds, speechSeconds }: the recording, and where the speech in it starts and how
 * long it lasts, the silence either side left out. A phrase with no recording is not in the Map.
 *
 * The one loader of spoken names since 2026-11-13, for the Chords item, a song's tracks and
 * progressions. Until then there were two: the Chords item's kept what it decoded, and the
 * player's decoded a progression's names again for every tab and every edit.
 */
async function loadSpokenPhrases(voice, names) {
    const wanted = [...new Set(names)];
    const missing = wanted.filter(name => !spokenPhraseCache.has(`${voice}:${name}`));
    if (missing.length > 0) {
        for (const entry of await window.unstrung.getSpokenPhrases(voice, missing)) {
            const arrayBuffer = entry.bytes.buffer.slice(
                entry.bytes.byteOffset, entry.bytes.byteOffset + entry.bytes.byteLength);
            const buffer = await getSharedAudioContext().decodeAudioData(arrayBuffer);
            spokenPhraseCache.set(`${voice}:${entry.text}`,
                { buffer, ...trimSilence(buffer.getChannelData(0), buffer.sampleRate) });
        }
    }
    const found = new Map();
    for (const name of wanted) {
        const hit = spokenPhraseCache.get(`${voice}:${name}`);
        if (hit) found.set(name, hit);
    }
    return found;
}

// Said where the names cannot be spoken: beside Speak the next measure, in the Chord Practice dialog
// and in a track's or progression's Playback Settings.
const SPOKEN_NAMES_MISSING = 'The chord name recordings are missing from this build.';

// Whether there are recordings of chord names to play. Null until asked.
let spokenNamesSupported = null;

/**
 * Asks whether the names can be spoken. Asked again until the answer is yes: in a browser, "no
 * voices" can be a download that failed, which the next try may get. Asking again costs nothing
 * once the list has been fetched.
 */
async function ensureSpokenNamesSupported() {
    if (spokenNamesSupported !== true) {
        const result = await window.unstrung.listSpokenVoices().catch(() => null);
        spokenNamesSupported = Boolean(result?.supported && result.voices.length > 0);
    }
    return spokenNamesSupported;
}

/** Every ticked voicing, in the order they appear in the results. */
function chordPlaybackSelection() {
    const picked = [];
    for (const chord of chordsMatches) {
        const selected = chordsSelection.get(chord.name);
        if (!selected) continue;
        const voicings = visibleVoicings(chord);
        for (const index of [...selected].sort((a, b) => a - b)) {
            if (voicings[index]) picked.push({ chord, voicing: voicings[index], index });
        }
    }
    return picked;
}

function setChordStatus(text) {
    if (chordsUi) chordsUi.status.textContent = text;
}

/**
 * The chords queued for playback, in the order they will be heard.
 *
 * This used to be recited into the status line at the end of the document, which put a list of
 * unknown length into a live region and left it somewhere you had to travel to. As a plain list
 * ahead of the button it can be read at leisure, and it is exactly where you land after jumping
 * to the Playback heading. No bullets: the order is the information, and a marker before every
 * chord is one more thing announced on every line.
 */
function refreshChordPlaybackList() {
    if (!chordsUi) return;
    const picked = chordPlaybackSelection();
    const list = chordsUi.playbackList;
    list.replaceChildren();

    if (picked.length === 0) {
        const item = document.createElement('li');
        item.textContent = 'Nothing selected. Tick a chord in the search results.';
        list.append(item);
        return;
    }
    for (const [position, entry] of picked.entries()) {
        const item = document.createElement('li');
        item.textContent = `${position + 1}. ${entry.chord.name}, voicing option ${entry.index + 1}`;
        list.append(item);
    }
}

// --- Wiring -------------------------------------------------------------------------
function wireChordLibrary() {
    // A filter or search change alters the match set, so a full rebuild is correct here.
    // Focus is in the control being used, which the rebuild never touches.
    for (const select of [chordsUi.levelSelect, chordsUi.rootSelect, chordsUi.typeSelect, chordsUi.genreSelect]) {
        select.addEventListener('change', rebuildChordResults);
    }

    chordsUi.searchInput.addEventListener('input', () => {
        renderChordSuggestions();
        rebuildChordResults();
    });

    // Leaving the field closes the suggestions and settles on an obvious default, so that
    // typing a name and pressing Play needs nothing else.
    //
    // All of it has to be deferred. Changing the DOM while the browser is still deciding where
    // Tab should land makes it abandon sequential navigation entirely: focus leaves the field
    // and nothing receives it, dropping a screen reader out of the panel and onto the
    // document. Hiding the open suggestion list is enough on its own to trigger that, so the
    // whole handler waits for the focus move to finish.
    chordsUi.searchInput.addEventListener('blur', () => {
        setTimeout(() => {
            closeChordSuggestions();
            queueDefaultChordIfNoneQueued();
            // The status line otherwise keeps whatever put the library on screen. Arriving from
            // Frets to Chord left it saying "Showing Gsus2" for the rest of the session, however
            // many other chords were searched for afterwards. Updated on leaving the field rather
            // than on every keystroke, so it does not chatter while a name is being typed.
            announceChordLibraryState();
        }, 0);
    });

    chordsUi.searchInput.addEventListener('keydown', event => {
        const isOpen = !chordsUi.searchListbox.hidden;
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!isOpen) renderChordSuggestions();
            highlightChordSuggestion(chordsSuggestionIndex + 1);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (isOpen) highlightChordSuggestion(chordsSuggestionIndex - 1);
        } else if (event.key === 'Enter' && isOpen && chordsSuggestionIndex >= 0) {
            event.preventDefault();
            commitChordSuggestion(chordsSuggestionIndex);
        } else if (event.key === 'Escape' && isOpen) {
            event.preventDefault();
            closeChordSuggestions();
        } else if (event.key === 'Tab' && isOpen) {
            // Dismiss the popup here, while this is still just a keypress. An open listbox
            // sitting in the tab order between this field and the next control derails
            // Chromium's sequential navigation: focus leaves the field and nothing takes it.
            // Closing during keydown happens before the focus move starts, so Tab behaves.
            // No preventDefault: Tab should still move on, as it does in any combobox.
            closeChordSuggestions();
        }
    });

    chordsUi.playButton.addEventListener('click', () => {
        const picked = chordPlaybackSelection();
        if (picked.length === 0) {
            setChordStatus('Tick a chord in the search results first.');
            return;
        }
        // The names are in the Playback list above the button now, so the live region says only
        // that something is happening. Reciting them here read out a list of unknown length every
        // time Play was pressed.
        const label = picked.length === 1
            ? `${picked[0].chord.name}, voicing option ${picked[0].index + 1}`
            : `${picked.length} selections in turn`;
        // Named from root and suffix rather than the written name: "F#m7" does not survive being
        // read aloud, and the recordings are keyed by the spoken form.
        const names = chordsUi.speakNamesCheckbox.checked
            ? picked.map(p => spokenChordName(p.chord.root, p.chord.suffix))
            : [];
        playChordSelection(picked.map(p => p.voicing), label, names);
    });

    chordsUi.clearButton.addEventListener('click', () => {
        stopChordPlayback();
        chordsSelection.clear();
        rebuildChordResults(); // focus is on this button, which the rebuild leaves alone
        setChordStatus('Cleared the playback selection.');
    });
}

async function openChordLibraryTab() {
    // Only ever one chord library, which keeps the template's element ids unique.
    const existing = openItems.find(item => item.id === chordsItemId);
    if (existing) {
        showItem(existing.id);
        // A library that could not be loaded is tried again, which is what choosing Chord Library
        // once more is for when it says so. Asked of the item, not of the library: Frets to Chord
        // can load the library meanwhile, and the item would still be showing that it could not.
        if (!chordsUi?.filled) await fillChordLibrary();
        // Same landing as when it was first opened: the search field is the first thing you use
        // here, so returning to it puts you straight back on it.
        chordsUi?.searchInput.focus();
        return;
    }

    const content = document.getElementById('chord-library-template').content.cloneNode(true);
    const item = createOpenItem('Chord Library', content, {
        kind: 'chord-library',
        onClose: () => {
            stopChordPlayback();
            chordsUi = null;
            chordsItemId = null;
            chordRowsByName.clear();
        }
    });
    chordsItemId = item.id;

    chordsUi = {
        searchInput: document.getElementById('chords-search-input'),
        searchListbox: document.getElementById('chords-search-listbox'),
        levelSelect: document.getElementById('chords-level-select'),
        rootSelect: document.getElementById('chords-root-select'),
        typeSelect: document.getElementById('chords-type-select'),
        genreSelect: document.getElementById('chords-genre-select'),
        resultsHeading: document.getElementById('chords-results-heading'),
        resultsList: document.getElementById('chords-results-list'),
        status: document.getElementById('chords-status'),
        playbackList: document.getElementById('chords-playback-list'),
        speakNamesCheckbox: document.getElementById('chords-speak-names-checkbox'),
        playButton: document.getElementById('chords-play-button'),
        clearButton: document.getElementById('chords-clear-button')
    };
    wireChordLibrary();
    showItem(item.id);

    await fillChordLibrary();
    setStatus('Opened the Chord Library.');
    // Land on the search field: it is the first thing you do here every time.
    chordsUi?.searchInput.focus();
}

/**
 * Fills the open Chord Library, fetching the library first if it has not been. Where it cannot be
 * fetched, which in a browser means the connection, the results heading says so and how to try
 * again. Until 2026-11-11 it said "loading chord library…" for the rest of the visit.
 */
async function fillChordLibrary() {
    if (!chordsUi) return;
    if (!chordLibrary) {
        chordsUi.resultsHeading.textContent = 'Search Results: loading chord library…';
        try {
            chordLibrary = await window.unstrung.getChordLibrary();
        } catch {
            if (chordsUi) {
                chordsUi.resultsHeading.textContent = 'Search Results: the chord library could not be loaded. ' +
                    'Check the connection, then choose Chord Library from the menu again.';
            }
            return;
        }
    }
    // Closed while the library was on its way, or filled by another call waiting on the same fetch.
    if (!chordsUi || chordsUi.filled) return;
    chordsUi.filled = true;
    populateFilterOptions();
    rebuildChordResults();
}

/**
 * Opens the library focused on one chord by name. Widens the difficulty filter only if the
 * chord would otherwise be filtered out, so arriving here never silently hides the very chord
 * you asked to see, but also does not reset a setting that was already showing it.
 * `voicing`, one of the chord's own voicings, must show too, as Frets to Chord's shape must: the
 * filter is widened only as far as it needs to be, and that voicing alone is checked, in place of
 * the chord's first, so what plays is the shape that was entered.
 *
 * Focus lands in the results, on that voicing with its list opened, or on the Search Results
 * heading. Landing in the search field had the field's own announcement talk over the status
 * line, so the result was never heard.
 */
async function showChordInLibrary(chordName, { voicing = null } = {}) {
    await openChordLibraryTab();

    chordsUi.searchInput.value = chordName;
    rebuildChordResults();

    if (!chordsMatches.some(chord => chord.name === chordName)) {
        chordsUi.levelSelect.value = 'advanced';
        rebuildChordResults();
    }
    if (voicing && !allowedConfidences().includes(voicing.confidence)) {
        chordsUi.levelSelect.value = Object.keys(CONFIDENCE_TIERS)
            .find(level => CONFIDENCE_TIERS[level].includes(voicing.confidence));
        rebuildChordResults();
    }

    let checkedOption = false;
    const chord = chordsMatches.find(c => c.name === chordName);
    const voicingIndex = voicing && chord ? visibleVoicings(chord).indexOf(voicing) : -1;
    if (voicingIndex !== -1) {
        chordsSelection.clear();
        chordsSelection.set(chordName, new Set([voicingIndex]));
        const row = chordRowsByName.get(chordName);
        for (const other of chordRowsByName.values()) {
            if (other.box) other.box.checked = other === row;
            for (const [index, box] of other.voicingBoxes.entries()) box.checked = other === row && index === voicingIndex;
        }
        updateChordResultsHeading();
        checkedOption = true;
    }

    closeChordSuggestions();
    const shownRow = chordRowsByName.get(chordName);
    if (checkedOption && shownRow) {
        const details = shownRow.item.querySelector('details');
        if (details) details.open = true;
        shownRow.voicingBoxes[voicingIndex].focus();
    } else {
        // Leaving the search field is what normally queues the default; focus never enters it here.
        queueDefaultChordIfNoneQueued();
        chordsUi.resultsHeading.focus();
    }
    // What focus lands on says the result. The status line only states the search, as it does on
    // leaving the search field, which happens here too when the library opened with focus in it.
    announceChordLibraryState();
}

// --- end chord library ---

// --- Frets to Chord (Tools menu) -----------------------------------------------------
// The reverse of the chord library: you know the shape under your fingers but not its name.
const FRETS_MAX_FRET = 15; // the highest fret any voicing in the library uses

const fretsDialog = document.getElementById('frets-dialog');
const fretsResultHeading = document.getElementById('frets-result-heading');
const fretsResultList = document.getElementById('frets-result-list');
const fretsViewButton = document.getElementById('frets-view-button');
const fretsOkButton = document.getElementById('frets-ok-button');
const fretsSelects = new Map(STRING_NUMBERS.map(
    stringNumber => [stringNumber, document.getElementById(`frets-string-${stringNumber}`)]));
const fretsTuningSelect = document.getElementById('frets-tuning-select');

let fretsDialogOpener = null;
let fretsIdentifiedName = null;
// The library entry the shape is filed under when the notes agree with its name, such as C/G for
// 332010, which the notes name C. View in Chord Library opens that entry, with the voicing showing.
let fretsLibraryMatch = null;

function fretsTuning() {
    return TUNINGS.find(t => t.id === fretsTuningSelect.value) ?? TUNINGS[0];
}

/**
 * Names each string by the note it actually sounds open, so the labels follow the tuning
 * instead of asserting standard. Octaves are always given: in most tunings a note letter
 * appears on more than one string, and "String 6, D2" says which D without the reader having
 * to work it out.
 */
function updateFretStringLabels() {
    const tuning = fretsTuning();
    for (const stringNumber of STRING_NUMBERS) {
        const label = document.getElementById(`frets-string-${stringNumber}-label`);
        if (label) label.textContent = `String ${stringNumber}, ${midiToPitchName(tuning.midi[stringNumber])}`;
    }
}

function populateFretSelects() {
    if (fretsTuningSelect.options.length === 0) {
        for (const tuning of TUNINGS) addOption(fretsTuningSelect, tuning.id, tuning.name);
        fretsTuningSelect.value = TUNINGS[0].id;
    }
    for (const select of fretsSelects.values()) {
        if (select.options.length > 0) continue;
        addOption(select, '0', 'open');
        addOption(select, '-1', 'not played');
        for (let fret = 1; fret <= FRETS_MAX_FRET; fret++) addOption(select, String(fret), String(fret));
    }
    updateFretStringLabels();
}

/**
 * Every string back to open.
 *
 * The tool is opened to identify a shape, and the shape is a fresh question every time. Leaving
 * the last one in place means the first thing it says is the answer to something already asked and
 * finished with, and the frets have to be cleared one at a time before the real question can be
 * put. The tuning is left alone: that is a property of the instrument, not of the question.
 */
function resetFretSelection() {
    for (const select of fretsSelects.values()) select.value = '0';
}

/** What the selectors currently describe, as absolute frets keyed by string number. */
function currentFretSelection() {
    const selection = new Map();
    for (const [stringNumber, select] of fretsSelects) {
        selection.set(stringNumber, Number(select.value));
    }
    return selection;
}

function voicingMatchesFretSelection(voicing, selection) {
    for (const stringNumber of STRING_NUMBERS) {
        const entry = voicing.strings.find(s => s.string === stringNumber);
        const played = entry.play === 'muted' ? -1 : entry.fret;
        if (played !== selection.get(stringNumber)) return false;
    }
    return true;
}

/** Library voicings whose shape is exactly what the selectors describe. */
function findLibraryShapeMatches(selection) {
    const matches = [];
    if (!chordLibrary) return matches;
    for (const chord of chordLibrary.chords) {
        for (const [index, voicing] of chord.voicings.entries()) {
            if (voicingMatchesFretSelection(voicing, selection)) matches.push({ chord, voicing, index });
        }
    }
    return matches;
}

/**
 * The names the chord library could be filing a theory reading under.
 *
 * The two describe the same chord differently when the root is not the lowest note: theory
 * reports "Am" and separately that C is in the bass, where the library writes that as "Am/C".
 * Without treating the slash form as the same reading, the library's own correct entry would
 * look like a disagreement and its fingering would go uncredited.
 */
function libraryNamesFor(candidate) {
    const names = [candidate.name];
    if (!candidate.rootInBass && candidate.bass) {
        const shorthand = candidate.suffix === 'major' ? ''
            : candidate.suffix === 'minor' ? 'm'
            : candidate.suffix;
        names.push(`${candidate.root}${shorthand}/${candidate.bass}`);
    }
    return names;
}

function renderFretsResult() {
    const selection = currentFretSelection();
    const tuning = fretsTuning();
    const isStandard = tuning.id === 'standard';
    const sounded = STRING_NUMBERS
        .filter(stringNumber => selection.get(stringNumber) >= 0)
        .map(stringNumber => ({
            string: stringNumber,
            fret: selection.get(stringNumber),
            midi: fretToMidi(stringNumber, selection.get(stringNumber), tuning.midi)
        }));

    fretsResultList.replaceChildren();
    fretsIdentifiedName = null;
    fretsLibraryMatch = null;

    if (sounded.length === 0) {
        fretsResultHeading.textContent = 'Identified Chord: no strings are being played';
        fretsViewButton.disabled = true;
        return;
    }

    const noteNames = [...new Set(sounded.map(n => midiToPitchClassName(n.midi)))];
    const rows = [
        `Notes played: ${noteNames.join(', ')}`,
        `Strings sounding: ${sounded.length} of 6`
    ];
    if (!isStandard) rows.push(`Tuning: ${tuning.name}`);

    // The name always comes from the notes. The chord library is a record of which shapes are
    // conventional and how they are fingered, not an authority on what a set of notes is called:
    // its voicings are filed under every chord whose formula they do not contradict, so a shape
    // can sit under a name it only partly spells, and picking the first such entry means picking
    // by array order. Naming from pitch instead is both defensible and tuning-independent.
    const candidates = identifyChordFromNotes(sounded.map(n => n.midi));

    // Library shapes are frets in standard tuning, so in any other tuning the same positions
    // sound different notes and none of this applies.
    const shapeMatches = isStandard ? findLibraryShapeMatches(selection) : [];

    // A library entry counts as agreeing only if the notes really do spell the name it is filed
    // under. Where it agrees, everything it knows is worth having.
    const aligned = shapeMatches.find(m =>
        candidates.some(c => libraryNamesFor(c).includes(m.chord.name))) ?? null;

    // Fingering is the exception: it describes the physical shape, which is the same whatever
    // name the shape is filed under, so it stays useful even when the name does not agree.
    const fingering = aligned ?? shapeMatches[0] ?? null;

    if (candidates.length === 0) {
        fretsResultHeading.textContent = 'Identified Chord: no chord matches these notes';
        rows.push('These notes do not spell a chord unstrung recognises.');
        if (fingering) {
            rows.push(`The chord library files this shape under ${fingering.chord.name}, ` +
                'but these notes do not spell that chord completely.');
        }
    } else {
        const best = candidates[0];
        fretsIdentifiedName = best.name;
        fretsResultHeading.textContent = `Identified Chord: ${best.name}`;
        // The bass note is already stated in the name, so the quality gives only the quality.
        const quality = aligned ? baseQualityLabel(aligned.chord)
            : (QUALITY_LABELS[best.suffix] ?? best.suffix);
        rows.unshift(`${best.name}${best.rootInBass ? '' : `, with ${best.bass} in the bass`}` +
            ` - ${quality}`);

        if (aligned) {
            fretsLibraryMatch = { name: aligned.chord.name, voicing: aligned.voicing };
            rows.push(`This shape is in the chord library: ${aligned.chord.name}, voicing option ${aligned.index + 1}.`);
            if (aligned.voicing.shape) rows.push(`Shape: ${aligned.voicing.shape}`);
            rows.push(`Difficulty: ${CONFIDENCE_LABELS[aligned.voicing.confidence]}`);
            rows.push(`Genres: ${aligned.chord.genres.join(', ')}`);
        } else if (fingering) {
            // Which name the library uses is reported below, with the other filings.
            rows.push('This shape is in the chord library, but not under a name these notes ' +
                'spell, so it is named from the notes here.');
        } else if (isStandard) {
            rows.push('This shape is not in the chord library, but these notes spell it.');
        } else {
            rows.push('The chord library lists fingerings for standard tuning only, so its ' +
                'shapes do not apply here.');
        }

        if (candidates.length > 1) {
            rows.push(`Could also be read as: ${candidates.slice(1, 4).map(c => c.name).join(', ')}`);
        }

        // Names the library files this shape under that naming from pitch cannot produce. The
        // useful case is a triad over a bass note outside it: identification always finds some
        // complete formula, so it reports F G C E as Fmaj7sus2 and can never say C/F, which is
        // how the shape is more often written. Worth having, but attributed rather than merged.
        const otherFilings = [...new Set(shapeMatches.map(m => m.chord.name)
            .filter(name => !candidates.some(c => libraryNamesFor(c).includes(name))))];
        if (otherFilings.length > 0) {
            rows.push(`The chord library also files this shape as: ${otherFilings.join(', ')}`);
        }
    }

    if (aligned) {
        rows.push(...aligned.voicing.description);
    } else {
        if (fingering) rows.push('Suggested fingering for this shape:');
        for (const stringNumber of STRING_NUMBERS) {
            const fret = selection.get(stringNumber);
            const suggested = fingering
                ? fingering.voicing.strings.find(s => s.string === stringNumber)
                : null;
            const finger = suggested && suggested.play === 'fretted' && suggested.finger
                ? `, ${FINGER_NAMES[suggested.finger]}`
                : '';
            rows.push(`String ${stringNumber}: ` +
                (fret === -1 ? 'not played' : fret === 0 ? 'open' : `fret ${fret}${finger}`));
        }
    }

    appendTextItems(fretsResultList, rows);
    fretsViewButton.disabled = fretsIdentifiedName === null;
}

for (const select of fretsSelects.values()) {
    select.addEventListener('change', renderFretsResult);
}

fretsTuningSelect.addEventListener('change', () => {
    updateFretStringLabels();
    renderFretsResult();
});

fretsOkButton.addEventListener('click', () => fretsDialog.close());

fretsDialog.addEventListener('close', () => {
    if (fretsDialogOpener && typeof fretsDialogOpener.focus === 'function') {
        fretsDialogOpener.focus();
    }
    fretsDialogOpener = null;
});

fretsViewButton.addEventListener('click', async () => {
    if (!fretsIdentifiedName) return;
    const name = fretsLibraryMatch?.name ?? fretsIdentifiedName;
    const voicing = fretsLibraryMatch?.voicing ?? null;
    // Closing first means focus is not restored to the dialog's opener afterwards, which would
    // fight with the library tab taking focus.
    fretsDialogOpener = null;
    fretsDialog.close();
    await showChordInLibrary(name, { voicing });
});

async function openFretsToChordDialog() {
    fretsDialogOpener = document.activeElement;
    populateFretSelects();
    resetFretSelection();
    fretsDialog.showModal();
    fretsDialog.focus();

    if (!chordLibrary) {
        fretsResultHeading.textContent = 'Identified Chord: loading chord library…';
        chordLibrary = await window.unstrung.getChordLibrary();
    }
    renderFretsResult();
}

// --- end Frets to Chord ---

// --- Audio track playback (Create Audio Track) ---------------------------------------
// Renders a track from the parsed score into audible guitar samples. Timing, pitch, string
// and fret all come from the data model, never from the displayed text.
const AUDIO_TRACK_NOTE_GAIN = 0.4; // headroom: up to six strings can sound at once
const AUDIO_TRACK_RESTRIKE_FADE_SECONDS = 0.025; // fade as a string is struck again
const AUDIO_TRACK_DECAY_FADE_SECONDS = 0.15; // fade at the tail of a note left to ring out

// What one player has in the audio graph: its master gain, what it has scheduled, its timers, and
// the token that tells its scheduler whether the run it belongs to is still the live one.
//
// One per player since 2026-11-12 (docs/one-player.md, stage 3). They were single variables while
// only songs played on the track player, so starting any track stopped whatever track was playing.
// Progressions and the pattern preview moving onto it each keep their own. Only one plays at a time:
// see stopOtherActivities. Until 2026-12-24 that held within a group, and the pattern preview, in a
// group of its own, played beside a song or progression.
const audioTransports = new Set();

function createAudioTransport() {
    const transport = {
        token: 0, masterGain: null, sources: [], endTimer: null, passTimer: null, state: null, closed: false
    };
    audioTransports.add(transport);
    return transport;
}

/**
 * Forgets a player that is closing, after stopping it.
 *
 * `closed` stays set for good, and startAudioTrackPlayback refuses a closed player. Something may
 * still be loading for it: its samples after a first Play, or a new pattern's. Without this the
 * load finished and started a player whose item, button and keys were gone, so nothing could stop
 * it, and a progression loops by default.
 */
function dropAudioTransport(transport) {
    stopTransport(transport);
    clearTransportTimers(transport);
    transport.closed = true;
    if (transport.state) transport.state.pendingStart = null;
    audioTransports.delete(transport);
}

function stopTransport(transport) {
    transport.token++;
    if (transport.masterGain && sharedAudioContext) {
        const now = sharedAudioContext.currentTime;
        const gain = transport.masterGain.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(0, now + AUDIO_TRACK_RESTRIKE_FADE_SECONDS);
        // Entries carry their scheduled end so a repeating loop can prune finished ones.
        for (const entry of transport.sources) {
            try { entry.source.stop(now + AUDIO_TRACK_RESTRIKE_FADE_SECONDS); } catch { /* already done */ }
        }
    }
    transport.masterGain = null;
    transport.sources = [];
}

function clearTransportTimers(transport) {
    clearTimeout(transport.endTimer);
    clearTimeout(transport.passTimer);
    transport.endTimer = null;
    transport.passTimer = null;
}

function stopAudioTrackPlayback(state) {
    stopTransport(state.transport);
}

/** The decoded recording that plays a note, or undefined where there is none or it is not here yet. */
const noteBuffer = note => (recordings ? sampleBufferCache.get(takeOf(recordings, note)) : undefined);

/**
 * Fetches a whole take, by its file, once. A single AudioBuffer is reused by every note it plays, so a
 * track of hundreds of notes still only transfers a handful of samples, and the per-note gain envelope
 * decides how long each one actually sounds.
 */
async function loadFullSample(file) {
    if (sampleBufferCache.has(file)) return sampleBufferCache.get(file);
    // Asked for again while still on its way, it is the same one. A failure is not kept.
    if (!sampleLoads.has(file)) {
        sampleLoads.set(file, (async () => {
            const bytes = await window.unstrung.getGuitarSampleAudio(file);
            const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
            const buffer = await getSharedAudioContext().decodeAudioData(arrayBuffer);
            sampleBufferCache.set(file, buffer);
            return buffer;
        })().finally(() => sampleLoads.delete(file)));
    }
    return sampleLoads.get(file);
}

const sampleLoads = new Map();

/**
 * Lets go of the takes used longest ago, past MAX_DECODED_BYTES, but none of `files`, the ones about to
 * play. What is let go is loaded again when it is next asked for: every Play sees to that.
 */
function keepRecordings(files) {
    for (const file of files) {
        const buffer = sampleBufferCache.get(file);
        if (!buffer) continue;
        sampleBufferCache.delete(file);
        sampleBufferCache.set(file, buffer);
    }
    const sizeOf = buffer => buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
    let bytes = 0;
    for (const buffer of sampleBufferCache.values()) bytes += sizeOf(buffer);
    for (const [file, buffer] of sampleBufferCache) {
        if (bytes <= MAX_DECODED_BYTES || files.has(file)) return;
        sampleBufferCache.delete(file);
        bytes -= sizeOf(buffer);
    }
}
// Practice tempo bounds, the same for the Metronome item: tempo.mjs.
const AUDIO_TRACK_MIN_BPM = MIN_TEMPO;
const AUDIO_TRACK_MAX_BPM = MAX_TEMPO;

// One panel per track, so returning to a track finds the settings left as they were.
// Keyed by song tab and track index, the same way the chord library is a single tab.
const audioTrackPanels = new Map();

// How many of a player's timelines are kept, the ones last used, so stepping a tempo up and down is
// instant. They are kept on the player, and go with it when its item closes: until 2026-12-24 a song's
// were kept in a map of their own that nothing emptied. Finding 16 of
// docs/unstrungApp-code-review-astra63.html. The parsed score is held on its tab from the moment the
// file opens, so neither opening a song nor rebuilding a track at a new tempo re-reads the file.
const KEPT_TIMELINES = 12;

function deriveAudioTrack(state) {
    const cache = state.trackCache;
    const cacheKey = `${state.targetTempo}:${strumSpacingMs}:${chosenGuitar}`;
    let audioTrack = cache.get(cacheKey);
    if (!audioTrack) {
        audioTrack = buildAudioTrack(state.score, state.trackIndex,
            {
                targetTempo: state.targetTempo * state.quarterScale, strumSpacingSeconds: strumSpacingSeconds(),
                // Chord Recall's muted strokes are silences. Rule 10 in audioTrack.mjs.
                releases: !state.recall, guitar: chosenGuitar
            });
        if (!audioTrack) return audioTrack;
        if (state.recall) setRecallGaps(audioTrack, state.recall);
        resolveRingLengths(audioTrack.notes, audioTrack.stops);
    }
    // Put back last, so the first in the map is the one longest unused.
    cache.delete(cacheKey);
    cache.set(cacheKey, audioTrack);
    if (cache.size > KEPT_TIMELINES) cache.delete(cache.keys().next().value);
    return audioTrack;
}

function formatMinutesSeconds(totalSeconds) {
    const rounded = Math.round(totalSeconds);
    const minutes = Math.floor(rounded / 60);
    const seconds = String(rounded % 60).padStart(2, '0');
    return `${minutes}:${seconds} (${rounded} seconds)`;
}

/**
 * The measure this part first sounds on, counting from 1, or null if it never does.
 *
 * A track's note count says how much there is to play but not when it starts, and plenty of parts
 * do not come in until well into the song -- the bass on Wish You Were Here is silent for the
 * first stretch of it. Told only the count, there is no way to know whether the opening is
 * supposed to be quiet or the track was built wrong.
 *
 * Notes are sorted by time, so the earliest one decides it. A note landing exactly on a barline
 * belongs to the bar it starts, which is what comparing against the bar's end gives; the epsilon
 * keeps a note a rounding error short of the line out of the bar before.
 */
function firstSoundingBar(audioTrack) {
    const first = audioTrack.notes[0];
    if (!first) return null;
    const bar = audioTrack.bars.find(candidate => first.startSeconds + 1e-6 < candidate.endSeconds);
    return bar ? bar.index + 1 : null;
}

function describeAudioTrack(state) {
    const { audioTrack } = state;
    const startsAt = firstSoundingBar(audioTrack);
    const rows = [
        // Saying "starting at measure 1" of a part that opens the song would be noise, so the
        // measure is only named where the part comes in later than the song does.
        `Notes - ${audioTrack.notes.length}` +
            (startsAt > 1 ? `, starting at measure ${startsAt}` : ''),
        `Bars - ${audioTrack.barCount}`,
        `Length - ${formatMinutesSeconds(audioTrack.totalSeconds)}`,
        `Tempo - ${audioTrack.tempo} BPM` +
            (audioTrack.tempo === audioTrack.scoreTempo
                ? ' (the tempo written in the file)'
                : ` (the file is written at ${audioTrack.scoreTempo} BPM)`)
    ];
    if (state.metronome) {
        const firstBar = audioTrack.bars[0];
        const beats = firstBar ? firstBar.beatsPerBar : 4;
        rows.push(`Metronome - on, ${beats} clicks per measure`);
    }
    if (audioTrack.skipped.tiedContinuations > 0) {
        rows.push(`Tied notes held over - ${audioTrack.skipped.tiedContinuations}` +
            ' (not struck again, left ringing)');
    }
    return rows;
}

function refreshAudioTrackSummary(state) {
    // A progression has no About the Audio Track section, but its Metadata says how long it plays.
    if (state.progression) refreshProgressionLength(state);
    if (state.recall) refreshRecallMetadata(state);
    if (!state.ui.summary) return;
    state.ui.summary.replaceChildren();
    appendTextItems(state.ui.summary, describeAudioTrack(state));
}
// --- Transport -----------------------------------------------------------------------
// Playback is scheduled ahead of time on the audio thread, so there is no running clock to
// query. Position is tracked by remembering where a scheduling run began and how much context
// time has passed since, wrapping around the selected measures when they repeat. Pausing
// captures that position and stops the sources; resuming schedules a fresh run from it.
//
// Audio is scheduled through a rolling window rather than all at once (see the scheduler
// further down): a cursor walks music time, wrapping from the end of the selection back to its
// start while repeats remain, and a timer tops the schedule up to a fixed lookahead. Windows
// are anchored to exact context times carried forward, so repeats join sample-accurately.

function clearAudioTrackTimers(state) {
    clearTransportTimers(state.transport);
}

function setAudioTrackPlayingState(state, playing) {
    state.playing = playing;
    state.ui.playButton.textContent = playing ? 'Pause' : 'Play';
    state.ui.playButton.setAttribute('aria-pressed', String(playing));
    showMeasurePlaying(state);
    if (state.media) playbackChanged(state);
}

/**
 * While a measure plays on its own, its Play button is its Stop button, so a measure repeating
 * until stopped can be stopped from where it is being read, without focus mode. Only the name
 * changes: aria-pressed on every measure's button would add "toggle button, not pressed" to each
 * one read on the way through the song.
 */
function showMeasurePlaying(state) {
    const previous = state.ui.stopMeasureButton;
    const button = state.playing && state.measureAlone && state.ui.measures
        ? state.ui.measures.querySelector(`button[data-measure-action="play"][data-measure="${state.measureAlone}"]`)
        : null;
    if (previous === button) return;
    if (previous) previous.textContent = `Play measure ${previous.dataset.measure}`;
    if (button) button.textContent = `Stop measure ${button.dataset.measure}`;
    state.ui.stopMeasureButton = button;
}

// --- Metronome ------------------------------------------------------------------------
// The clicks are synthesized rather than recorded, so switching the metronome on costs nothing:
// no samples to fetch, and the note timeline is untouched. A short sine burst with a fast decay
// reads as a click, pitched higher and louder on the first beat of the bar so the downbeat is
// obvious. Gains sit below the note gain, loud enough to follow but not to play over.
const METRONOME_ACCENT_GAIN = 0.18;
const METRONOME_BEAT_GAIN = 0.096;
const METRONOME_CLICK_SECONDS = 0.06;

const metronomeClickBuffers = new Map();

// The pitch and decay of each kind of click. Accent and beat are the clicks that play along with
// chord practice and audio tracks. Down, up and mute are the Metronome item's, one for each stroke
// of a strumming pattern: down a lower, rounder click; up a much higher, shorter tick, which the
// item also plays quieter; mute a burst of noise, like the chuck of a muted strum. Each decays to
// near silence inside the buffer, so its end needs no fade.
//
// The first stroke of the measure is raised in pitch, half as high again as its stroke's own
// click: a down to 1200 Hz, an up to 3200 Hz. An accent, a strong click, is louder, and a strong
// down is hit hard as well, a few milliseconds of noise on its attack like a stick on a block. So
// beat 1 stands out by pitch even in a pattern whose accents are as loud as it is.
const METRONOME_CLICK_TONES = {
    accent: { frequency: 1600, decay: 55 },
    beat: { frequency: 1000, decay: 75 },
    down: { frequency: 800, decay: 70 },
    downStrong: { frequency: 800, decay: 70, hardAttack: true },
    downFirst: { frequency: 1200, decay: 70, hardAttack: true },
    up: { frequency: 2400, decay: 140 },
    upFirst: { frequency: 3200, decay: 140 },
    mute: { noise: true, decay: 110 }
};
// The hard attack: noise this loud at its start, gone within about three milliseconds.
const METRONOME_HARD_ATTACK_LEVEL = 0.7;
const METRONOME_HARD_ATTACK_DECAY = 1200;

/**
 * The tone a metronome click plays: its stroke's, raised for the first stroke of the measure, hit
 * hard for a strong down. A mute has one sound, and a strong up differs only in loudness.
 */
function metronomeClickTone(click) {
    if (click.sound === 'mute') return 'mute';
    if (click.first) return `${click.sound}First`;
    return click.strong && click.sound === 'down' ? 'downStrong' : click.sound;
}

function metronomeClickBuffer(accent) {
    return metronomeToneBuffer(accent ? 'accent' : 'beat');
}

function metronomeToneBuffer(kind) {
    if (metronomeClickBuffers.has(kind)) return metronomeClickBuffers.get(kind);

    const context = getSharedAudioContext();
    const frameCount = Math.ceil(METRONOME_CLICK_SECONDS * context.sampleRate);
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const data = buffer.getChannelData(0);

    const { frequency, decay, noise, hardAttack } = METRONOME_CLICK_TONES[kind];
    // Noise from a fixed seed, so the mute click and the hard attack sound the same every time.
    let seed = 12345;
    const random = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 1073741824 - 1;
    };
    for (let i = 0; i < frameCount; i++) {
        const t = i / context.sampleRate;
        // Starting at zero phase keeps the attack clean; the decay brings it to near silence well
        // inside the buffer, so the end needs no separate fade.
        const wave = noise ? random() : Math.sin(2 * Math.PI * frequency * t);
        const attack = hardAttack
            ? random() * METRONOME_HARD_ATTACK_LEVEL * Math.exp(-t * METRONOME_HARD_ATTACK_DECAY) : 0;
        // Held within full scale: the attack and the tone can add up past it for a moment.
        data[i] = Math.max(-1, Math.min(1, wave * Math.exp(-t * decay) + attack));
    }

    metronomeClickBuffers.set(kind, buffer);
    return buffer;
}

/**
 * One measure of clicks before the music, the way a band counts itself in.
 *
 * For the first time through if Count In is checked, and for later repeats if Count In Before Every
 * Repeat is. Resuming from a pause or landing on a measure mid-song always plays straight away.
 *
 * Separate from the metronome since 2026-10-27: a count-in with no clicks during the music is
 * worth having when learning a passage. Before that the metronome decided it outright.
 *
 * `beats` shortens it to the last few clicks; see `countInClicks` in audioTrack.mjs, which also
 * says how a pickup is counted in.
 */
function audioTrackCountInClicks(state, fromSeconds, countIn, beats = null) {
    if (!countIn) return null;
    const bar = state.audioTrack.bars[measureIndexAt(state, fromSeconds)];
    return bar ? countInClicks(bar, beats) : null;
}

function audioTrackLeadInSeconds(state, fromSeconds, countIn, beats = null) {
    return audioTrackCountInClicks(state, fromSeconds, countIn, beats)?.seconds ?? 0;
}

/**
 * Schedules the clicks of one count-in, shaped like the measure about to be played, and returns
 * how long it lasts.
 *
 * Returns 0 without scheduling anything when there should be no count-in, so a caller can add the
 * result to its cursor either way.
 */
function scheduleAudioTrackCountIn(state, destination, atContextTime, forSeconds, wanted, beats = null) {
    const countIn = audioTrackCountInClicks(state, forSeconds, wanted, beats);
    if (!countIn || countIn.seconds <= 0) return 0;

    const context = getSharedAudioContext();
    for (const { offset, accent } of countIn.clicks) {
        state.transport.sources.push({
            source: scheduleMetronomeClick(context, destination, atContextTime + offset, accent),
            endsAt: atContextTime + offset + METRONOME_CLICK_SECONDS
        });
    }
    return countIn.seconds;
}

function scheduleMetronomeClick(context, destination, when, accent) {
    const source = context.createBufferSource();
    source.buffer = metronomeClickBuffer(accent);
    const gain = context.createGain();
    gain.gain.value = accent ? METRONOME_ACCENT_GAIN : METRONOME_BEAT_GAIN;
    source.connect(gain).connect(destination);
    source.start(when);
    return source;
}

/**
 * Says something only when the player asked to be told.
 *
 * Moving around the track stays silent: a screen reader talking over the music defeats the point
 * of listening to it. Position and tempo are reported only on the keys that exist to ask for
 * them, so speech happens when it is wanted and not otherwise.
 */
/**
 * Puts a message in a live region, including when it is the same message as last time.
 *
 * Clearing the region and refilling it in the same task does not work, which is easy to believe it
 * does: the browser coalesces both writes into one mutation, so an unchanged string looks like no
 * change and is never spoken. It shows up as a key that answers a question working while the music
 * plays -- where the answer keeps changing -- and going silent the moment playback is paused and
 * the same answer is asked for twice.
 *
 * Clearing now and filling on the next task gives two separate mutations, which is what the region
 * needs to see.
 */
function announceLiveRegion(element, message) {
    if (!element) return;
    element.textContent = '';
    setTimeout(() => { element.textContent = message; }, 0);
}

function announceAudioTrack(state, message) {
    announceLiveRegion(state.ui.announce, message);
}

/**
 * The measures that play, counting from 1: a measure played on its own from its Play button, if
 * there is one, otherwise the selection. See playMeasureAlone.
 */
function playingMeasures(state) {
    return state.measureAlone
        ? { first: state.measureAlone, last: state.measureAlone }
        : { first: state.firstMeasure, last: state.lastMeasure };
}

/** The measures that play as zero-based bar indices and their second boundaries. */
function audioTrackRange(state) {
    const bars = state.audioTrack.bars;
    const { first, last } = playingMeasures(state);
    const firstIndex = Math.min(bars.length - 1, Math.max(0, first - 1));
    const lastIndex = Math.min(bars.length - 1, Math.max(firstIndex, last - 1));
    return {
        firstIndex,
        lastIndex,
        startSeconds: bars[firstIndex].startSeconds,
        endSeconds: bars[lastIndex].endSeconds
    };
}

/** Passes still to come after the given one; Infinity while Loop is on. */
function remainingPassesAfter(state, passNumber) {
    if (state.loop) return Infinity;
    return Math.max(0, state.timesToPlay - passNumber);
}

/**
 * Where in the track we are, in seconds, whether playing or paused.
 *
 * When the selection repeats, elapsed time past the end of the selection wraps back to its
 * start, so the reported position always lies inside the selected measures.
 */
/**
 * Where playback has reached, and which play-through of the selection it is on, starting at 1.
 *
 * Both come from one walk over the timeline, because they are the same question asked twice and
 * working them out separately invites the two answers disagreeing.
 *
 * A count-in occupies context time without advancing music time, so once repeats can be counted in,
 * the cycle a wrap consumes is the selection plus that count-in. Leaving that out would push the
 * reported position further ahead of what is actually sounding with every repeat. Where there is no
 * count-in the lead is zero and this reduces to plain elapsed time, as it was before.
 */
function audioTrackTimeline(state) {
    if (!state.playing || state.anchorContextTime === null || !sharedAudioContext) {
        return { position: state.anchorSeconds, pass: state.anchorPass };
    }

    const range = audioTrackRange(state);
    const passDuration = range.endSeconds - range.startSeconds;
    const elapsed = sharedAudioContext.currentTime - state.anchorContextTime;
    // Still inside the count-in: the music has not started.
    if (elapsed <= 0) return { position: state.anchorSeconds, pass: state.anchorPass };
    if (passDuration <= 0) {
        return { position: state.anchorSeconds + elapsed, pass: state.anchorPass };
    }

    // Not capped below the pass playback started in: Loop turned off after Times to play was
    // passed finishes the time through under way, whose number is above it.
    const cap = pass => (state.loop ? pass : Math.min(pass, Math.max(state.timesToPlay, state.anchorPass)));

    // The first leg is short when playback began part way into the selection.
    const firstLeg = range.endSeconds - state.anchorSeconds;
    if (elapsed < firstLeg) {
        return { position: state.anchorSeconds + elapsed, pass: state.anchorPass };
    }

    const lead = audioTrackLeadInSeconds(state, range.startSeconds, state.countInEachPass,
        state.countInBeats);
    const cycle = passDuration + lead;
    const since = elapsed - firstLeg;
    const wraps = 1 + Math.floor(since / cycle);
    const pass = cap(state.anchorPass + wraps);

    if (wraps > remainingPassesAfter(state, state.anchorPass)) {
        // Past the final pass; the finish timer lands shortly.
        return { position: range.endSeconds, pass };
    }

    const within = since - (wraps - 1) * cycle;
    // Inside a repeat's count-in, waiting at the top of the selection.
    if (within < lead) return { position: range.startSeconds, pass };
    return { position: range.startSeconds + (within - lead), pass };
}

function audioTrackPosition(state) {
    return audioTrackTimeline(state).position;
}

function currentPassAt(state) {
    return audioTrackTimeline(state).pass;
}

/** Zero-based index of the measure containing a position. */
function measureIndexAt(state, positionSeconds) {
    const starts = state.audioTrack.barStartSeconds;
    let index = 0;
    for (let i = 0; i < starts.length; i++) {
        if (starts[i] <= positionSeconds + 1e-6) index = i;
        else break;
    }
    return index;
}

/**
 * The selection's notes with ring lengths worked out for looping.
 *
 * The rule is the usual one: a note rings until its own string is struck again, or damped by a
 * dead note (rule 4 in audioTrack.mjs). Inside a repeating selection the next of those may be in
 * the next pass, so the ring wraps: the time left to the end of the selection plus the time from
 * the selection's start to that string's first strike or stop. On the final pass there is none,
 * so `ringFinal` is used and the last notes decay naturally, unless the selection damps them.
 */
function rangeNotesFor(state) {
    const range = audioTrackRange(state);
    const cacheKey = `${state.targetTempo}:${range.firstIndex}:${range.lastIndex}`;
    if (state.rangeCache && state.rangeCache.key === cacheKey) return state.rangeCache.notes;

    const notes = ringLengthsInRange(state.audioTrack, range);

    state.rangeCache = { key: cacheKey, notes };
    return notes;
}
// The scheduler keeps only a short horizon of audio in the graph. Scheduling a whole track up
// front puts one source and one gain node per note in the graph at once, and the audio thread
// visits every scheduled node each render quantum: a dense track's several thousand nodes blow
// its budget and the missed deadlines are audible as crackling. A rolling window keeps the node
// count bounded no matter how long or dense the track is.
const AUDIO_TRACK_LOOKAHEAD_SECONDS = 12;
const AUDIO_TRACK_TOPUP_INTERVAL_MS = 3000;

/**
 * Puts one guitar note into the audio graph: the recording `buffer`, its attack sounding at `when`,
 * through a gain of its own into `destination`. The one place a note is scheduled, for the track
 * player and, since 2026-11-13, the Chords item's Play, which had a copy of it.
 *
 * `ring` is how long the note sounds from its attack, in seconds, or null to let the recording run
 * out; it fades as it ends either way, briefly where the string is struck again and longer at the
 * tail of a note left to ring. `into` enters a note that was already sounding, that far past its
 * attack. `level` multiplies AUDIO_TRACK_NOTE_GAIN, for an accent. `skip` leaves out that much of the
 * recording after its attack and `fadeIn` brings it up over that long, for a note that is not picked:
 * rules 8 and 10 in audioTrack.mjs. `fadeOut` is how long it takes to end, where not as above.
 *
 * Returns { source, endsAt } for the transport to keep, or null when nothing of the note is left.
 */
function scheduleGuitarNote(context, destination, buffer, {
    when, ring, into = 0, level = 1, skip = 0, fadeIn = 0,
    fadeOut = ring === null ? AUDIO_TRACK_DECAY_FADE_SECONDS : AUDIO_TRACK_RESTRIKE_FADE_SECONDS
}) {
    // The recording starts early by its attack, so that much less of it is left after the beat.
    const recordingLeft = buffer.duration - noteAttackSeconds(buffer) - skip;
    const remaining = Math.min(ring ?? recordingLeft, recordingLeft) - into;
    if (remaining <= 0) return null;

    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    const ends = when + remaining;
    source.connect(gain).connect(destination);
    const begin = startNoteOnAttack(source, when, into + skip);
    const gainLevel = AUDIO_TRACK_NOTE_GAIN * level;
    // Not where it was already sounding, which is entered past its beginning.
    const rise = into > 0 ? 0 : Math.min(fadeIn, remaining / 2);
    gain.gain.setValueAtTime(rise > 0 ? 0 : gainLevel, begin);
    if (rise > 0) gain.gain.linearRampToValueAtTime(gainLevel, begin + rise);
    gain.gain.setValueAtTime(gainLevel, Math.max(when + rise, ends - fadeOut));
    gain.gain.linearRampToValueAtTime(0, ends);
    source.stop(ends + 0.01);
    return { source, endsAt: ends + 0.01 };
}

/**
 * Schedules the notes and metronome clicks that begin in [fromSeconds, toSeconds) of the
 * current pass, anchored so that `fromSeconds` sounds at `baseContext`.
 *
 * `includeRinging` also picks up notes that started before the window but are still sounding at
 * its start, entered partway into their recording. That is wanted only for the first window
 * after a start or seek: for later windows those notes were scheduled when their own start fell
 * inside an earlier window.
 */
function scheduleAudioTrackChunk(state, { fromSeconds, toSeconds, baseContext, hasNextPass, includeRinging }) {
    const context = getSharedAudioContext();
    const { transport } = state;

    if (state.metronome) {
        for (const bar of state.audioTrack.bars) {
            for (const [beatInBar, beatSeconds] of bar.beats.entries()) {
                if (beatSeconds < fromSeconds - 1e-6 || beatSeconds >= toSeconds - 1e-6) continue;
                const when = baseContext + (beatSeconds - fromSeconds);
                transport.sources.push({
                    // A pickup's first beat is not the downbeat; see buildBarMap.
                    source: scheduleMetronomeClick(context, transport.masterGain, when, bar.firstBeat + beatInBar === 0),
                    endsAt: when + METRONOME_CLICK_SECONDS
                });
            }
        }
    }

    for (const note of rangeNotesFor(state)) {
        const startsInWindow = note.startSeconds >= fromSeconds - 1e-9 && note.startSeconds < toSeconds - 1e-9;
        if (!startsInWindow && !(includeRinging && note.startSeconds < fromSeconds)) continue;

        const buffer = noteBuffer(note);
        if (!buffer) continue;

        const scheduled = scheduleGuitarNote(context, transport.masterGain, buffer, {
            when: baseContext + Math.max(0, note.startSeconds - fromSeconds),
            ring: hasNextPass ? note.ringLoop : note.ringFinal,
            // A note already sounding at the window's start is entered that far in.
            into: Math.max(0, fromSeconds - note.startSeconds),
            // An accent raises the note's level: rule 7 in audioTrack.mjs.
            level: note.level ?? 1,
            skip: note.skip,
            fadeIn: note.fadeIn
        });
        if (scheduled) transport.sources.push(scheduled);
    }

    if (state.speak && state.speech) scheduleAudioTrackSpeech(state, { fromSeconds, toSeconds, baseContext });
}

/**
 * Fills the schedule up to the lookahead horizon and arms the next top-up.
 *
 * The scheduler cursor walks music time, wrapping from the end of the selection to its start
 * while passes remain, so repeats join sample-accurately: each window is anchored to an exact
 * context time carried forward from the previous one, never re-derived from a timer. When the
 * final pass has been fully scheduled, the end timer takes over.
 */
/**
 * The rolling-window scheduler. It has one caller, audioTrackTopUp, since progressions moved to the
 * track player on 2026-11-12 (docs/one-player.md).
 *
 * WHY IT ROLLS. Scheduling a whole piece up front puts one source and one gain node per note
 * into the graph at once, and the audio thread visits every scheduled node each render quantum: a
 * long or dense piece blows its budget and the missed deadlines are audible as crackling. Worse,
 * every re-anchor -- pausing, seeking, changing tempo, toggling the metronome -- rebuilds all of
 * it while the clock keeps running. A short horizon topped up on a timer keeps the work per step
 * bounded no matter how long the piece is.
 *
 * The audio track learned that when a thirty measure file became a hundred measure one. Chord
 * practice's own player then learned it again, separately and later, because the same walk had been
 * written twice. That player is gone, and this is the walk, once.
 *
 * The cursor moves through music time while carrying the exact context time each chunk begins at,
 * so repeats join sample-accurately: nothing is ever re-derived from a timer.
 *
 * WHAT IT DOES NOT DO. It never announces anything, touches a button, or decides what a key press
 * means. It only decides when sound is handed to the graph. Everything the player says lives
 * outside this.
 *
 * Callers supply:
 *   isCurrent()        whether this run is still the live one; a stale token stops the walk
 *   range()            { startSeconds, endSeconds } of the music, re-read each step so a
 *                      selection changed mid-play is picked up
 *   hasNextPass(pass)  whether a repeat follows this one
 *   scheduleChunk(...) put this slice of music into the graph
 *   onWrap(context)    starting a repeat; returns seconds consumed before it, such as a count-in
 *   onEnd(endsAt)      the last pass is fully scheduled and will finish at `endsAt`
 *   prune(now)         drop sources that have already finished
 *   armTopUp(step)     hold the timer for the next step wherever the caller keeps its timers
 */
function runRollingScheduler({
    scheduler, isCurrent, range, hasNextPass, scheduleChunk, onWrap, onEnd, prune, armTopUp,
    lookaheadSeconds, topUpIntervalMs, endTailSeconds
}) {
    const step = () => {
        if (!isCurrent()) return;
        const context = getSharedAudioContext();
        const horizon = context.currentTime + lookaheadSeconds;

        while (true) {
            // A meaningful minimum chunk, not just > 0: a sliver below float resolution would
            // advance the cursor by nothing and spin this loop forever, freezing the renderer.
            const available = horizon - scheduler.cursorContext;
            if (available < 0.05) break;

            const { startSeconds, endSeconds } = range();
            const more = hasNextPass(scheduler.pass);
            const chunkEnd = Math.min(endSeconds, scheduler.cursorSeconds + available);

            if (chunkEnd > scheduler.cursorSeconds + 1e-6) {
                scheduleChunk({
                    fromSeconds: scheduler.cursorSeconds,
                    toSeconds: chunkEnd,
                    baseContext: scheduler.cursorContext,
                    hasNextPass: more,
                    firstChunk: scheduler.firstChunk
                });
                scheduler.firstChunk = false;
                scheduler.cursorContext += chunkEnd - scheduler.cursorSeconds;
                scheduler.cursorSeconds = chunkEnd;
            }

            if (scheduler.cursorSeconds < endSeconds - 1e-9) continue;
            if (!more) {
                onEnd(scheduler.cursorContext + endTailSeconds);
                return;
            }
            scheduler.pass += 1;
            scheduler.cursorSeconds = startSeconds;
            scheduler.cursorContext += onWrap(scheduler.cursorContext) || 0;
        }

        prune(getSharedAudioContext().currentTime);
        armTopUp(step, topUpIntervalMs);
    };

    step();
}

function audioTrackTopUp(state, myToken) {
    runRollingScheduler({
        scheduler: state.scheduler,
        lookaheadSeconds: AUDIO_TRACK_LOOKAHEAD_SECONDS,
        topUpIntervalMs: AUDIO_TRACK_TOPUP_INTERVAL_MS,
        endTailSeconds: 2,
        isCurrent: () => myToken === state.transport.token,
        range: () => audioTrackRange(state),
        hasNextPass: pass => remainingPassesAfter(state, pass) > 0,
        scheduleChunk: ({ fromSeconds, toSeconds, baseContext, hasNextPass, firstChunk }) =>
            scheduleAudioTrackChunk(state, {
                fromSeconds, toSeconds, baseContext, hasNextPass, includeRinging: firstChunk
            }),
        // A repeat is counted in only when asked for, and only with the metronome running. Read
        // now rather than when playback started, so ticking the box mid-loop takes effect from the
        // next repeat instead of needing the track rebuilt.
        onWrap: cursorContext => scheduleAudioTrackCountIn(
            state, state.transport.masterGain, cursorContext, audioTrackRange(state).startSeconds,
            state.countInEachPass, state.countInBeats),
        onEnd: endsAt => {
            const remainingMs = (endsAt - getSharedAudioContext().currentTime) * 1000;
            // How many times through, said when more than one, as when Loop is turned off after
            // Times to play was passed and playback stops having gone round more often than asked.
            const played = state.scheduler.pass;
            state.transport.endTimer = setTimeout(() => {
                if (myToken !== state.transport.token) return;
                state.anchorSeconds = audioTrackRange(state).startSeconds;
                state.anchorContextTime = null;
                state.anchorPass = 1;
                // A finished run starts over from the top next time: a first play again.
                state.countInArmed = true;
                setAudioTrackPlayingState(state, false);
                const ended = state.measureAlone ? `End of measure ${state.measureAlone}` : playerWords(state).ended;
                announceAudioTrack(state, played > 1 ? `${ended}, played ${played} times.` : `${ended}.`);
            }, remainingMs);
        },
        prune: now => { state.transport.sources = state.transport.sources.filter(entry => entry.endsAt > now); },
        armTopUp: (step, intervalMs) => { state.transport.passTimer = setTimeout(step, intervalMs); }
    });
}

/**
 * Starts playing from `fromSeconds`. `fresh` is a start that counts in when Count in is checked:
 * a first play, a restart, a new selection, a run that finished. With Count in unchecked and the
 * next measure's chords being spoken, a fresh start waits a silent measure instead, so the first
 * measure's chords are said before it, as chord practice's player always did: Joel's choice at the
 * end of stage 3 of docs/one-player.md, for songs and progressions alike.
 *
 * A start made while the count-in, or that silent measure, is still running is fresh too: a change
 * of tempo, metronome, pattern, feel or voice during the count-in, or a move to another measure,
 * starts it again from its first click instead of dropping the rest of it (decided 2026-11-13).
 * Callers that pause first pass what pauseAudioTrackPlayback returned.
 */
function startAudioTrackPlayback(state, fromSeconds, { fresh = false } = {}) {
    if (!state.ready || state.transport.closed) return;
    fresh ||= audioTrackInLeadIn(state);
    const countIn = fresh && state.countIn;
    const silentLead = fresh && !state.countIn && state.speak && Boolean(state.speech);
    stopOtherActivities(state === patternPreview.state ? patternPreview : state.transport);
    stopAudioTrackPlayback(state);
    clearAudioTrackTimers(state);

    const range = audioTrackRange(state);
    let from = Math.max(range.startSeconds, Math.min(range.endSeconds, fromSeconds));
    if (from >= range.endSeconds - 1e-3) from = range.startSeconds;

    const myToken = state.transport.token;
    const context = getSharedAudioContext();

    const masterGain = context.createGain();
    masterGain.gain.value = 1;
    masterGain.connect(context.destination);
    state.transport.masterGain = masterGain;
    state.transport.sources = [];

    const contextStart = context.currentTime + 0.12;
    const leadIn = silentLead
        ? audioTrackLeadInSeconds(state, from, true)
        : scheduleAudioTrackCountIn(state, masterGain, contextStart, from, countIn);

    state.scheduler = {
        pass: state.anchorPass,
        cursorSeconds: from,
        cursorContext: contextStart + leadIn,
        firstChunk: true
    };

    state.anchorSeconds = from;
    state.anchorContextTime = contextStart + leadIn;
    state.hasLeadIn = leadIn > 0;
    state.countInArmed = false; // used up by this run
    setAudioTrackPlayingState(state, true);

    audioTrackTopUp(state, myToken);
}

// --- One activity at a time -------------------------------------------------------------------
// Everything that makes sound, or listens for it, is done on its own: playing a song's track or a
// progression, trying a strumming pattern, playing chords in the Chord Library, listening to the
// guitar samples, the metronome and the tuner. Starting one stops whichever was going, and the status
// bar says what stopped. Joel's rule of 2026-12-24; see docs/one-activity-at-a-time.md.
//
// A new feature that makes sound joins by being listed in `activitiesGoing` and by calling
// `stopOtherActivities` when it is started.

/**
 * What is going now, normally one thing at most. `owner` is what the activity's own start passes to
 * stopOtherActivities, `itemId` the open item it belongs to, `stopped` what the status bar says, and
 * `stop` stops it. A track or progression keeps its place.
 */
function activitiesGoing() {
    const going = [];
    if (metronome.playing) {
        going.push({ owner: metronome, itemId: metronome.itemId, stopped: 'The metronome stopped.', stop: stopMetronome });
    }
    if (tuner.running || tuner.starting) {
        going.push({
            owner: tuner, itemId: tuner.itemId, stopped: 'The tuner stopped.', stop: () => stopTuner({ quiet: true })
        });
    }
    if (patternPreview.button) {
        going.push({
            owner: patternPreview, itemId: strummingPatternsItemId, stopped: 'The strumming pattern stopped.',
            stop: stopPatternPreview
        });
    }
    if (chordPlaybackBusy()) {
        going.push({
            owner: chordsTransport, itemId: chordsItemId, stopped: 'The chords stopped.',
            stop: () => stopChordPlayback('Stopped.')
        });
    }
    if (guitarSamplesPlayButton.getAttribute('aria-pressed') === 'true') {
        going.push({
            owner: guitarSamplesPlayButton, itemId: null, stopped: 'The guitar samples stopped.',
            stop: stopGuitarSamplePlayback
        });
    }
    for (const { state } of audioTransports) {
        if (!state?.playing || state === patternPreview.state) continue;
        const what = state.progression ? 'The progression' : 'The track';
        const at = state.measureAlone
            ?? ownMeasureNumber(state, measureIndexAt(state, audioTrackPosition(state)));
        going.push({
            owner: state.transport, itemId: state.songItemId ?? state.item?.id ?? null,
            stopped: state.recall ? `Chord Recall stopped at chord ${recallChordNumber(state)}.`
                : `${what} stopped at measure ${at}.`,
            stop: () => pauseAudioTrackPlayback(state)
        });
    }
    return going;
}

/**
 * The rule: called as an activity starts, with its owner, and stops everything else. A track or
 * progression still loading no longer starts by itself, nor does one waiting for a call to end.
 */
function stopOtherActivities(owner) {
    for (const { state } of audioTransports) {
        if (state && state.transport !== owner) state.pendingStart = null;
    }
    interruptedPlayback = interruptedPlayback.filter(state => state.transport === owner);
    for (const activity of activitiesGoing()) {
        if (activity.owner !== owner) stopActivity(activity);
    }
}

/**
 * Showing another open item, `id`, stops what the others were doing. The metronome is the exception:
 * it goes on, so a song's measures can be read and played to its clicks. With the setting to pause
 * playback on switching turned off, everything goes on but the tuner, which has nothing to offer an
 * item that is not shown.
 */
function stopOnLeaving(id) {
    if (screenReaderSettings.autoCollapseOnTabChange) {
        // Still loading its samples: it would start behind the item being shown.
        for (const { state } of audioTransports) {
            if (state && (state.songItemId ?? state.item?.id) !== id) state.pendingStart = null;
        }
    }
    for (const activity of activitiesGoing()) {
        if (activity.owner === metronome || activity.itemId === id) continue;
        if (activity.owner === tuner || screenReaderSettings.autoCollapseOnTabChange) stopActivity(activity);
    }
}

function stopActivity({ stop, stopped }) {
    stop();
    announceStopped(stopped);
}

let stoppedMessages = [];

/**
 * Says in the status bar what stopped: the activity's own live region is hidden while another item
 * is shown. A message the status bar is given in the same moment, such as that a progression was
 * created, is kept, after it.
 */
function announceStopped(message) {
    stoppedMessages.push(message);
    if (stoppedMessages.length > 1) return;
    // Opening an item gives its message just before showing it, or just after.
    const before = statusIsFresh ? statusElement.textContent : '';
    statusElement.textContent = '';
    setTimeout(() => {
        statusElement.textContent = [...stoppedMessages, statusElement.textContent || before].filter(Boolean).join(' ');
        stoppedMessages = [];
    }, 0);
}

/**
 * Whether playback is still in the count-in, or the silent measure, before its first note.
 *
 * Every run is scheduled a moment ahead, so its first note being still to come is not enough: until
 * 2026-12-28 a second key within that moment, as when an arrow key is held down, was taken for one
 * pressed during a count-in, and counted in mid-song.
 */
function audioTrackInLeadIn(state) {
    return Boolean(state.playing && state.hasLeadIn && state.anchorContextTime !== null &&
        sharedAudioContext && sharedAudioContext.currentTime < state.anchorContextTime);
}

/**
 * Pauses, keeping the place. Returns whether the count-in was still running, for a caller that
 * starts again at once to pass as `fresh`.
 */
function pauseAudioTrackPlayback(state) {
    const position = audioTrackPosition(state);
    const pass = currentPassAt(state);
    // Pausing during the count-in never reached the music, so the count-in is owed again.
    const inLeadIn = audioTrackInLeadIn(state);

    stopAudioTrackPlayback(state);
    clearAudioTrackTimers(state);
    state.anchorSeconds = position;
    state.anchorContextTime = null;
    state.anchorPass = pass;
    if (inLeadIn) state.countInArmed = true;
    setAudioTrackPlayingState(state, false);
    return inLeadIn;
}

function toggleAudioTrackPlayback(state) {
    if (state.playing) {
        // The one time a key acts on a measure played on its own, so it is said: the next press
        // starts the track, not the measure.
        const alone = state.measureAlone;
        pauseAudioTrackPlayback(state);
        // Where it stopped, for a song and a progression alike, from a key, the Play button, the
        // headphones or an interruption such as a call: Joel's choice at the end of stage 3 of
        // docs/one-player.md, bringing back what chord practice's player said.
        announceAudioTrack(state, state.recall ? `Paused at chord ${recallChordNumber(state)}.`
            : alone ? `Stopped measure ${alone}.`
            : `Paused at measure ${ownMeasureNumber(state, measureIndexAt(state, state.anchorSeconds))}.`);
        return;
    }
    // Play is the track's, so after a measure played on its own it goes back to where the track was.
    if (returnToTrack(state)) sayBackToTrack(state);
    // An exercise takes up again at the start of the chord it was on: the middle of a turn is no
    // use to a player whose hands have been elsewhere.
    if (state.recall) state.anchorSeconds = recallChordSeconds(state, recallChordNumber(state));
    // Only a start that was armed by a first play, finishing a run, restarting, or changing the
    // selection counts in; resuming after a pause carries straight on.
    playAudioTrackWhenReady(state, () =>
        startAudioTrackPlayback(state, state.anchorSeconds, { fresh: state.countInArmed }));
}

/**
 * Runs `start` once the track's samples are loaded, loading them first if this is the first play.
 *
 * There is no Create Track button any more: the first Play, from the button, a measure, a key or the
 * headphones, loads the samples and says so while it does. The audio context is asked for here, in
 * the press itself, since a phone only lets sound start from a press and the loading runs past it.
 * A second press while loading does not start a second load.
 *
 * Later plays load too where the measures that play need a recording that is not here: a pattern
 * changed while paused can strike other strings, and a download can have failed. Until 2026-12-24
 * the first play settled it, so those notes were left out, or the track refused to play until its
 * item was opened again. Findings 7 and 8 of docs/unstrungApp-code-review-astra63.html.
 *
 * `quiet` leaves the loading unsaid, for a change made while playing, where it is over in a moment.
 */
function playAudioTrackWhenReady(state, start, { quiet = false } = {}) {
    // At the press, so nothing plays on while the samples load.
    stopOtherActivities(state.transport);
    getSharedAudioContext();
    if (state.ready && unloadedSelectionNotes(state).length === 0) {
        if (selectionIsPlayable(state)) start();
        return;
    }
    state.pendingStart = start;
    if (state.preparing) return;
    state.preparing = prepareAudioTrack(state, { quiet }).then(() => {
        state.preparing = null;
        const pending = state.pendingStart;
        state.pendingStart = null;
        if (state.ready && pending && selectionIsPlayable(state, { loaded: true })) pending();
    });
}

/** Moves the play position within the selection, continuing to play if playing. Says nothing. */
function seekAudioTrack(state, toSeconds) {
    const range = audioTrackRange(state);
    const target = Math.max(range.startSeconds, Math.min(range.endSeconds, toSeconds));
    if (state.playing) {
        state.anchorPass = currentPassAt(state); // seeking moves within the same play-through
        startAudioTrackPlayback(state, target);
    } else {
        state.anchorSeconds = target;
        state.anchorContextTime = null;
    }
}

// The moves are the track's. From a measure played on its own they go back to the track first, say
// so, and carry on playing there if the measure was playing.

function seekAudioTrackByMeasure(state, delta) {
    if (state.recall) {
        seekRecallChord(state, recallChordNumber(state) + delta);
        return;
    }
    const left = returnToTrack(state);
    const range = audioTrackRange(state);
    const current = measureIndexAt(state, audioTrackPosition(state));
    const target = Math.max(range.firstIndex, Math.min(range.lastIndex, current + delta));
    seekAudioTrack(state, state.audioTrack.barStartSeconds[target]);
    if (left?.wasPlaying) startAudioTrackPlayback(state, state.anchorSeconds);
    if (left) sayBackToTrack(state);
}

function seekToStartOfCurrentMeasure(state) {
    if (state.recall) {
        seekRecallChord(state, recallChordNumber(state));
        return;
    }
    const left = returnToTrack(state);
    const starts = state.audioTrack.barStartSeconds;
    seekAudioTrack(state, starts[measureIndexAt(state, audioTrackPosition(state))]);
    if (left?.wasPlaying) startAudioTrackPlayback(state, state.anchorSeconds);
    if (left) sayBackToTrack(state);
}

/**
 * Back to the start of the selection, counting in again, without losing our place in the
 * repeats: restarting during the third of five plays replays the third, then the remaining two.
 */
function restartAudioTrackSelection(state) {
    const left = returnToTrack(state);
    const resume = left?.wasPlaying || state.playing;
    const pass = state.playing ? currentPassAt(state) : state.anchorPass;
    state.rangeCache = null;
    state.anchorPass = pass;
    const range = audioTrackRange(state);

    if (resume) {
        startAudioTrackPlayback(state, range.startSeconds, { fresh: true });
    } else {
        state.anchorSeconds = range.startSeconds;
        state.anchorContextTime = null;
        state.countInArmed = true;
    }
    if (left) sayBackToTrack(state);
}

/** Steps the tempo, keeping the music playing from the measure we are in. */
function defaultAudioTrackTempo(state) {
    applyAudioTrackTempo(state, state.defaultTempo, { silent: true });
    announceAudioTrack(state, `Default tempo, ${state.targetTempo} BPM`);
}

function stepAudioTrackTempo(state, deltaBpm) {
    applyAudioTrackTempo(state, state.targetTempo + deltaBpm, { silent: true });
    announceAudioTrack(state, `${state.targetTempo} BPM`);
}

/**
 * Where Am I, for songs and progressions alike (docs/one-player.md, decision 8): the measure,
 * against the selection; its chords as the editor writes them, from those the file prints, carried
 * forward, and left out where there are none; the beat, by the measure's own time signature; and
 * which time through. "Measure 9 of measures 7 through 21, G C@3, beat 2, play 2 of 3".
 */
function announceCurrentMeasure(state) {
    const position = audioTrackPosition(state);
    const index = measureIndexAt(state, position);
    if (state.recall) {
        announceAudioTrack(state, recallWhere(state.recall, index));
        return;
    }
    const measure = index + 1;
    // In play order, the measure's own number, its section and which entry of the play order:
    // "Measure 11, Chorus 1, 5 of 8 in play order" (docs/progression-sections.md, Play order), and
    // for an entry played more than once, which time: ", time 3 of 20" (Times to play).
    const placed = state.playOrderBars?.[index];
    let text;
    if (state.measureAlone) {
        text = `Measure ${measure} on its own`;
    } else if (placed) {
        const entries = effectivePlayOrder(state.progression.chords, state.progression.playOrder).length;
        text = placed.entry === null
            ? `Measure ${placed.index + 1}, before the first section`
            : `Measure ${placed.index + 1}, ${placed.name}, ${placed.entry + 1} of ${entries} in play order` +
                (placed.times > 1 ? `, time ${placed.time + 1} of ${placed.times}` : '');
    } else {
        const range = audioTrackRange(state);
        const first = range.firstIndex + 1;
        const last = range.lastIndex + 1;
        // Against the selection rather than the whole song, when they differ. Saying "measure 17
        // of 102" while only 7 to 21 are being played gives a number with nothing to measure it
        // against: how far through the passage that is, which is the thing being asked, cannot be
        // worked out from it. When the whole song is selected the two readings are the same.
        const whole = first === 1 && last === state.audioTrack.barCount;
        text = whole
            ? `Measure ${measure} of ${state.audioTrack.barCount}`
            : first === last
                ? `Measure ${measure}`
                : `Measure ${measure} of measures ${first} through ${last}`;
    }
    const harmony = state.harmonies[index] ?? [];
    if (harmony.length > 0) text += `, ${formatHarmony(harmony)}`;
    // A progression's measure with a strumming pattern of its own says it, as its list item does.
    const progression = playedProgression(state);
    const own = placed ? placed.index : index;
    if (progression?.chords?.[own]) {
        text += measureStrummingWords(progression.chords, own, progressionPattern(progression),
            progression.beatsPerBar, progression.beatUnit);
    }
    const bar = state.audioTrack.bars[index];
    if (bar) {
        // A pickup's first beat is not beat 1, and one of a beat and a half starts on the and of
        // the beat before its first: see buildBarMap.
        const into = bar.beats.filter(at => at <= position + 1e-6).length;
        text += `, beat ${into > 0 ? bar.firstBeat + into : Math.max(1, bar.firstBeat)}`;
    }
    // When it repeats, which play-through we are on matters just as much: "play 2 of 3", or "play 5"
    // while Loop is on, and nothing when it plays once. docs/one-player.md, decision 8.
    if (state.loop) text += `, play ${currentPassAt(state)}`;
    else if (state.timesToPlay > 1) text += `, play ${currentPassAt(state)} of ${state.timesToPlay}`;
    announceAudioTrack(state, text);
}

/**
 * Turns the metronome on or off, in place.
 *
 * Nothing has to be rebuilt: the clicks are synthesized and the note timeline does not change, so
 * a track that is playing simply carries on from where it is with clicks added or removed.
 *
 * Says nothing either way. Whether the clicks are running is audible, and the checkbox reports its
 * own state when that is how it was changed, so an announcement would only talk over the music.
 */
function setAudioTrackMetronome(state, enabled) {
    state.metronome = enabled;
    state.ui.metronomeCheckbox.checked = enabled;
    replayFromHere(state);
    refreshAudioTrackSummary(state);
}

/**
 * Schedules again from where playback has reached, for a setting that changes what is scheduled
 * ahead: the metronome, repeating, counting in each repeat. Does nothing while paused.
 */
function replayFromHere(state) {
    if (!state.playing) return;
    const position = audioTrackPosition(state);
    const fresh = pauseAudioTrackPlayback(state);
    startAudioTrackPlayback(state, position, { fresh });
}

/**
 * Number of Beats to Count In is there only while Count In Before Every Repeat is checked, being
 * about it. Count In Before Every Repeat itself is always there since 2026-11-12, when Repeat
 * became Times to play and Loop (docs/one-player.md, decision 1); it does nothing when only one
 * time through is due.
 */
function showAudioTrackRepeatCountIn(state) {
    state.ui.countInBeatsParagraph.hidden = !state.countInEachPass;
}

/**
 * The beats in the first measure of the selection, which a repeat is counted in on: its time
 * signature's, even for a pickup, whose count-in starts with a whole measure.
 */
function audioTrackSelectionBeats(state) {
    return state.audioTrack.bars[audioTrackRange(state).firstIndex]?.beatsPerBar ?? 4;
}

/**
 * Number of Beats to Count In runs from 1 to the beats of the measure a repeat starts on, and
 * shows the whole measure until another number is chosen. Kept up as the selection moves, since a
 * new selection can start in another time signature.
 */
function showAudioTrackCountInBeats(state) {
    const most = audioTrackSelectionBeats(state);
    state.ui.countInBeatsInput.max = String(most);
    state.ui.countInBeatsInput.value = String(Math.min(most, state.countInBeats ?? most));
}

/**
 * A number typed or stepped to, held between 1 and the measure's beats. The whole measure is kept
 * as null rather than its number, so a selection moved to a measure with more beats is still
 * counted in whole.
 */
function setAudioTrackCountInBeats(state, wanted) {
    const most = audioTrackSelectionBeats(state);
    const beats = Number.isFinite(wanted) ? Math.max(1, Math.min(most, Math.round(wanted))) : most;
    state.countInBeats = beats >= most ? null : beats;
    showAudioTrackCountInBeats(state);
    replayFromHere(state);
}

// How many times to play, and whether to loop, are two settings since 2026-11-12, the same for songs
// and progressions (docs/one-player.md, decision 1). Until then a track had a Repeat checkbox, once
// or until stopped, and chord practice a count from 0 to 50 with 0 for until stopped.
const AUDIO_TRACK_MIN_TIMES = 1;
const AUDIO_TRACK_MAX_TIMES = 50;

/**
 * Loop on or off. While on, playback goes on until stopped, whatever Times to play says; each keeps
 * its value when the other changes.
 *
 * Turned on while playing, the count of times through goes on. Turned off while playing, playback
 * goes on until Times to play is reached, or, if it has been reached or passed, finishes the time
 * through under way and stops, saying how many times it played. Either way what is scheduled ahead
 * is laid out again from where playback is, as the metronome does.
 *
 * `announce` is for the key: the checkbox reports its own state when it is what changed it, and
 * whether a selection is going to repeat cannot be heard until it does.
 */
function setAudioTrackLoop(state, loop, { announce = false } = {}) {
    // Paused first, so the time through under way is counted as Loop was: once Loop is off, the
    // count is held to Times to play, and play 3 of a selection played twice would read as play 2.
    const wasPlaying = state.playing;
    const fresh = wasPlaying && pauseAudioTrackPlayback(state);
    state.loop = loop;
    state.ui.loopCheckbox.checked = loop;
    if (wasPlaying) startAudioTrackPlayback(state, state.anchorSeconds, { fresh });
    if (announce) announceAudioTrack(state, loop ? 'Loop on' : 'Loop off');
}

// --- Speaking the next measure -------------------------------------------------------------
// A song's player says each measure's chords before it, as chord practice does, from the chords
// the file prints and never from its notes: docs/one-player.md, decision 5. Which chords each
// measure carries, what is said for each, and when, are worked out in src/shared (the measure's
// `harmony`, songSpokenChords, spokenMeasureTimes); this loads the recordings and schedules them.

// The chord library's names, for turning printed names into the phrases recorded for them.
let songChordNames = null;

async function ensureSongChordNames() {
    if (songChordNames) return songChordNames;
    chordLibrary ??= await window.unstrung.getChordLibrary();
    const index = chordIndex(chordLibrary);
    songChordNames = { chordByName: name => index.byName.get(name) ?? null, names: [...index.byName.keys()] };
    return songChordNames;
}

/** The checkbox unavailable, unchecked, and described by the reason. */
function showAudioTrackSpeakUnavailable(state, reason) {
    state.speak = false;
    const { speakCheckbox, speakNote } = state.ui;
    speakCheckbox.checked = false;
    speakCheckbox.disabled = true;
    speakNote.textContent = reason;
    speakNote.hidden = false;
    speakCheckbox.setAttribute('aria-describedby', speakNote.id);
}

/** Each measure's chords as spokenMeasureTimes takes them, worked out once per track. */
function audioTrackSpokenChords(state) {
    state.spokenChords ??= state.harmonies.map(harmony => songSpokenChords(harmony, songChordNames));
    return state.spokenChords;
}

/**
 * Whether each bar's chords are named even where they are the bar before's, rather than said as
 * "repeat": a bar starting a section, in a song or a progression, each time through included, and
 * in a progression a bar whose strumming pattern changes. Worked out once per Score, as the spoken
 * chords are (Joel, 2026-11-30; docs/progression-sections.md, Spoken chords at a section start).
 */
function audioTrackNamedMeasures(state) {
    if (state.namedMeasures) return state.namedMeasures;
    const masterBars = state.score?.masterBars ?? [];
    const progression = playedProgression(state);
    const changes = progression
        ? patternChanges(progression.chords, progressionPattern(progression), progression.beatsPerBar,
            state.playOrderBars?.map(bar => bar.index))
        : [];
    state.namedMeasures = state.audioTrack.bars.map((_, index) => !!masterBars[index]?.section || !!changes[index]);
    return state.namedMeasures;
}

/**
 * Speak the next measure on or off.
 *
 * Turned on, the recordings for every chord the track prints are loaded, in the voice set in
 * Settings, and playback carries on from where it is, as the metronome does: the names are
 * scheduled as it goes, so nothing needs to start again. Turned off, it carries on without. A song's
 * track and a progression alike.
 */
async function setAudioTrackSpeak(state, enabled) {
    state.speak = enabled;
    state.ui.speakCheckbox.checked = enabled;
    if (enabled && !state.speech) {
        // Kept while loading, so a first Play waits for the names rather than starting without
        // them: a progression opens with them on (prepareAudioTrack).
        state.speechLoading ??= loadAudioTrackSpeech(state);
        const loaded = await state.speechLoading;
        state.speechLoading = null;
        if (!loaded) return;
    }
    replayFromHere(state);
}

/** Every phrase the track's spoken names use, "repeat" among them. */
async function audioTrackSpokenPhrases(state) {
    if (state.recall) return [...new Set(recallSpeech(state.recall).map(({ phrase }) => phrase))];
    await ensureSongChordNames();
    const words = new Set([SPOKEN_REPEAT]);
    for (const chords of audioTrackSpokenChords(state)) {
        for (const word of spokenMeasureWords(chords)) if (word) words.add(word);
    }
    return [...words];
}

/** Loads the recordings of the track's chord names, returning whether they could be. */
async function loadAudioTrackSpeech(state) {
    if (!await ensureSpokenNamesSupported()) {
        showAudioTrackSpeakUnavailable(state, SPOKEN_NAMES_MISSING);
        return false;
    }
    const speech = await loadSpokenPhrases(chordVoiceSettings.chordVoice, await audioTrackSpokenPhrases(state));
    // Turned off again while the recordings loaded.
    if (!state.speak) return false;
    state.speech = speech;
    state.speechPlan = null;
    return true;
}

/**
 * Takes up the voice just chosen in Settings, in every track and progression that has its names
 * loaded: decided 2026-11-13, so the voice follows Settings in an open item as the volume does.
 *
 * The new voice's recordings are loaded while anything playing carries on in the old one. Then the
 * names are planned again, a voice taking its own time over each, and playback carries on from
 * where it is, as it does for the metronome. A player whose names were never loaded takes the new
 * voice when they are.
 */
async function applyChordVoice() {
    const voice = chordVoiceSettings.chordVoice;
    await Promise.all([...audioTransports].map(async ({ state }) => {
        if (!state) return;
        // Names still loading are in the old voice: wait for them, then replace them.
        if (state.speechLoading) await state.speechLoading;
        if (!state.speech) return;
        const speech = await loadSpokenPhrases(voice, await audioTrackSpokenPhrases(state)).catch(() => null);
        // Closed, or the voice changed again, while these loaded.
        if (!speech || state.transport.closed || voice !== chordVoiceSettings.chordVoice) return;
        state.speech = speech;
        state.speechPlan = null;
        if (state.speak) replayFromHere(state);
    }));
}

/**
 * When to say each measure's chords for the measures that play, as offsets from each measure's
 * start, kept until the tempo or the measures change. The first measure of the selection is
 * planned as having none before it, so it is always named, on every time through.
 */
function audioTrackSpeechPlan(state) {
    const range = audioTrackRange(state);
    const key = `${state.targetTempo}:${range.firstIndex}:${range.lastIndex}`;
    if (state.speechPlan?.key === key) return state.speechPlan;
    const bars = state.audioTrack.bars;
    if (state.recall) {
        // An exercise's words fall on beats of their own rather than before a measure.
        state.speechPlan = {
            key,
            entries: recallSpeech(state.recall).filter(({ phrase }) => state.speech.has(phrase))
                .map(({ measure, beat, phrase }) => ({ startSeconds: bars[measure].beats[beat], offsetSeconds: 0, words: [phrase] }))
        };
        return state.speechPlan;
    }
    const chords = audioTrackSpokenChords(state);
    const named = audioTrackNamedMeasures(state);
    const measures = [];
    for (let index = range.firstIndex; index <= range.lastIndex; index++) {
        const bar = bars[index];
        measures.push({
            chords: chords[index] ?? [], seconds: bar.endSeconds - bar.startSeconds, beatSeconds: bar.beatSeconds,
            named: named[index]
        });
    }
    const times = spokenMeasureTimes(measures, { speechSeconds: word => state.speech.get(word)?.speechSeconds });
    state.speechPlan = {
        key,
        entries: times.map((spoken, i) => spoken && { startSeconds: bars[range.firstIndex + i].startSeconds, ...spoken })
            .filter(Boolean)
    };
    return state.speechPlan;
}

/**
 * Schedules the names of each measure starting in [fromSeconds, toSeconds), with the measure they
 * belong to, as chord practice does. They fall before it, up to a measure ahead, which for the first
 * measure of the selection is the count-in, or the end of the time through before; words that a
 * start or a move has already put in the past are left out.
 */
function scheduleAudioTrackSpeech(state, { fromSeconds, toSeconds, baseContext }) {
    const context = getSharedAudioContext();
    const volume = Math.min(1, Math.max(0, chordVoiceSettings.chordVoicePercent / 100));
    for (const entry of audioTrackSpeechPlan(state).entries) {
        if (entry.startSeconds < fromSeconds - 1e-6 || entry.startSeconds >= toSeconds - 1e-6) continue;
        let when = baseContext + (entry.startSeconds + entry.offsetSeconds - fromSeconds);
        if (when < context.currentTime) continue;
        for (const word of entry.words) {
            const phrase = state.speech.get(word);
            const source = context.createBufferSource();
            source.buffer = phrase.buffer;
            const gain = context.createGain();
            gain.gain.value = volume;
            source.connect(gain).connect(state.transport.masterGain);
            source.start(when, phrase.startSeconds, phrase.speechSeconds);
            state.transport.sources.push({ source, endsAt: when + phrase.speechSeconds });
            when += phrase.speechSeconds + SPOKEN_WORD_GAP_SECONDS;
        }
    }
}

/**
 * Times to play, 1 to 50. Changing it starts again from the beginning of what is playing, as
 * Restart Selection does but with the count back at 1, where Restart keeps it: someone changing it
 * has usually stopped already and wants to play anew. Paused, the next Play starts there.
 */
function setAudioTrackTimesToPlay(state, wanted) {
    if (!Number.isFinite(wanted) || String(state.ui.timesInput.value).trim() === '') {
        state.ui.timesInput.value = String(state.timesToPlay);
        return;
    }
    state.timesToPlay = Math.max(AUDIO_TRACK_MIN_TIMES, Math.min(AUDIO_TRACK_MAX_TIMES, Math.round(wanted)));
    state.ui.timesInput.value = String(state.timesToPlay);
    const wasPlaying = state.playing;
    haltAudioTrack(state);
    armAudioTrackFromStart(state);
    if (wasPlaying) startAudioTrackPlayback(state, state.anchorSeconds, { fresh: true });
}

/**
 * The audio track the playback keys act on, or null.
 *
 * Only expanded tracks of the song being shown count. A collapsed one is stopped, and the keys
 * starting it again would be the same as playing something hidden. Of those, the one holding focus
 * wins; otherwise the one last used.
 */
function activeAudioTrackState() {
    // A progression in front plays on the track player too, and its controls are never collapsed.
    const practice = activeChordPracticeState() ?? activeRecallState();
    if (practice) return practice;
    let latest = null;
    for (const entry of audioTrackPanels.values()) {
        if (entry.itemId !== currentItemId || !entry.details.open) continue;
        if (entry.details.contains(document.activeElement)) return entry.state;
        if (!latest || entry.lastUsed > latest.lastUsed) latest = entry;
    }
    return latest ? latest.state : null;
}

// --- Practising measure by measure ----------------------------------------------------------
// See docs/measure-practice.md. Listen to a measure on its own as often as needed, then add it to
// the selection, and so on through the song. Each of these is a fresh start: playback stops, the
// measures that play start from their first, the repeats start over, and it counts in if Count In
// is checked.

/** Stops playback without keeping a position, ahead of changing what plays. */
function haltAudioTrack(state) {
    if (!state.playing) return;
    stopAudioTrackPlayback(state);
    clearAudioTrackTimers(state);
    setAudioTrackPlayingState(state, false);
}

/** Puts the position at the start of the measures that play, as a first play. */
function armAudioTrackFromStart(state) {
    state.rangeCache = null;
    state.anchorSeconds = audioTrackRange(state).startSeconds;
    state.anchorContextTime = null;
    state.anchorPass = 1;
    state.countInArmed = true;
}

function playAudioTrackFromStart(state) {
    armAudioTrackFromStart(state);
    playAudioTrackWhenReady(state, () =>
        startAudioTrackPlayback(state, audioTrackRange(state).startSeconds, { fresh: true }));
}

/** "5", or "5 to 12". */
function measureSpanText(first, last) {
    return first === last ? `${first}` : `${first} to ${last}`;
}

/**
 * Sets which measures are selected, lets go of any measure played on its own, and moves to the
 * start of them. Does not start playing: that is left to Play.
 */
function setAudioTrackSelection(state, first, last) {
    haltAudioTrack(state);
    state.measureAlone = null;
    state.trackPlace = null;
    state.firstMeasure = first;
    state.lastMeasure = last;
    armAudioTrackFromStart(state);
    showAudioTrackSelection(state);
}

/**
 * Play measure 5: that measure on its own, as many times as Times to play says or until stopped
 * while Loop is on, independent of the
 * track. The selection is left as it is, and where the track had got to is kept, so Play, the moves
 * and Restart Selection go back to it. Pressed again, or for another measure, it starts that
 * measure from the top, and the track's place is still the one from before the first.
 *
 * The place is kept by measure and how far into it, not by seconds, so a tempo changed while
 * listening to the measure still finds it.
 */
function playMeasureAlone(state, measure) {
    if (!state.measureAlone) {
        if (state.playing) pauseAudioTrackPlayback(state);
        const index = measureIndexAt(state, state.anchorSeconds);
        const bar = state.audioTrack.bars[index];
        state.trackPlace = {
            index,
            fraction: (state.anchorSeconds - bar.startSeconds) / (bar.endSeconds - bar.startSeconds),
            pass: state.anchorPass,
            countInArmed: state.countInArmed
        };
    }
    haltAudioTrack(state);
    state.measureAlone = measure;
    playAudioTrackFromStart(state);
}

/**
 * Lets go of a measure played on its own and puts the track back where it was, paused. Returns
 * null if there was none, otherwise { wasPlaying }, for the moves, which carry on playing in the
 * track.
 */
function returnToTrack(state) {
    if (!state.measureAlone) return null;
    const wasPlaying = state.playing;
    haltAudioTrack(state);
    const place = state.trackPlace;
    state.measureAlone = null;
    state.trackPlace = null;
    state.rangeCache = null;
    const bar = state.audioTrack.bars[place.index];
    state.anchorSeconds = bar.startSeconds + place.fraction * (bar.endSeconds - bar.startSeconds);
    state.anchorContextTime = null;
    state.anchorPass = place.pass;
    state.countInArmed = place.countInArmed;
    return { wasPlaying };
}

/**
 * Said when a key, Play or a move goes from a measure played on its own back to the track, where
 * the track may be anywhere. Nothing else about playing and pausing is said: starting and stopping
 * the track, or a measure from its own button, is heard well enough.
 */
function sayBackToTrack(state) {
    announceAudioTrack(state, `Back to the track at measure ${ownMeasureNumber(state, measureIndexAt(state, state.anchorSeconds))}.`);
}

/**
 * Add measure 5 to selection. A measure outside the selection stretches it to take the measure in;
 * it is always one run of measures, so adding 5 to 1 to 2 gives 1 to 5. A measure already inside
 * it becomes the whole selection, which is how practising starts over from one measure, the whole
 * song included. Not asked first: the announcement says what happened, and adding the old ends
 * back undoes it.
 *
 * It says what the track now is and does not play it: a measure is added once it is learned, and
 * the track played when the player is ready. Anything playing stops, the selection having changed.
 */
function addMeasureToSelection(state, measure) {
    // The selection is of measures as made, so adding to it stops playing in play order.
    const leftPlayOrder = state.playInOrder;
    if (leftPlayOrder) setProgressionPlayInOrder(state, false);
    const inside = measure >= state.firstMeasure && measure <= state.lastMeasure;
    const first = inside ? measure : Math.min(state.firstMeasure, measure);
    const last = inside ? measure : Math.max(state.lastMeasure, measure);
    // Said first, since "Add" does not suggest that a selection can get smaller.
    const startedOver = inside && state.firstMeasure !== state.lastMeasure;
    setAudioTrackSelection(state, first, last);
    const what = playerWords(state).selection;
    announceAudioTrack(state, (leftPlayOrder ? 'Play using play order is off. ' : '') +
        (startedOver ? 'Selection started over. ' : '') + (first === last
        ? `${what} is now measure ${first}.`
        : `${what} is now measures ${first} through ${last}.`));
}

// How much one press of the tempo keys moves the tempo.
const AUDIO_TRACK_TEMPO_STEP_BPM = 5;

// Playback shortcuts. These only reach the app while the screen reader is passing keys straight
// through, which is focus mode in NVDA. No modifier variants are offered: which combinations a
// screen reader lets through is not consistent between them, so a Ctrl alternative would work in
// some and not others. Each has a button as well, for a phone, where there are no keys at all, but
// for g, which is Guitar in Settings.
// Playing a measure and adding it to the selection are done with the buttons under each measure,
// which is where you are when you decide to.
//
// The first Play loads the track's samples, so none of these waits for that; the moves only shift
// the position until then.
const AUDIO_TRACK_SHORTCUTS = {
    ' ': state => toggleAudioTrackPlayback(state),
    ArrowLeft: state => seekAudioTrackByMeasure(state, -1),
    ArrowRight: state => seekAudioTrackByMeasure(state, 1),
    ArrowDown: state => seekToStartOfCurrentMeasure(state),
    // Back to the top of the selection, counting in again, keeping the repeat count.
    ArrowUp: state => restartAudioTrackSelection(state),
    l: state => setAudioTrackLoop(state, !state.loop, { announce: true }),
    b: state => announceCurrentMeasure(state),
    m: state => setAudioTrackMetronome(state, !state.metronome),
    s: state => stepAudioTrackTempo(state, -AUDIO_TRACK_TEMPO_STEP_BPM),
    f: state => stepAudioTrackTempo(state, AUDIO_TRACK_TEMPO_STEP_BPM),
    d: state => defaultAudioTrackTempo(state),
    g: state => playNextGuitar(state),
    // Typed with shift, so it is let through with shift where the others are not.
    '?': state => openPlaybackKeysDialog(state)
};

// Where what the player says differs between a song's track and a progression, the words are here
// and nowhere else: one table since 2026-11-13, in place of a test of state.progression wherever a
// sentence was built. `defaultTempo` is what the d key's line calls the tempo it goes back to.
const PLAYER_WORDS = {
    track: {
        ended: 'End of track',
        selection: 'Audio track',
        entire: 'Entire Song',
        loading: 'Loading the guitar samples for this track…',
        keysIntro: 'These keys play the track whose Measures and Playback region is open.',
        defaultTempo: 'the song\'s own'
    },
    progression: {
        ended: 'End of progression',
        selection: 'Selection',
        entire: 'Entire Progression',
        loading: 'Loading the guitar samples for this progression…',
        keysIntro: 'These keys play the progression.',
        defaultTempo: 'the progression\'s own'
    },
    recall: {
        ended: 'End of Chord Recall',
        loading: 'Loading the guitar samples for this exercise…',
        keysIntro: 'These keys play the exercise.',
        defaultTempo: 'the one the exercise was created with'
    }
};

const playerWords = state => PLAYER_WORDS[state.recall ? 'recall' : state.progression ? 'progression' : 'track'];

// What the playback keys do, as the Playback Keys dialog lists them, the same keys for a track and
// a progression. user-docs/features.md says the same; change both together.
const playbackKeyDescriptions = words => [
    'spaceBar: play and pause.',
    'leftArrow: back one measure.',
    'rightArrow: forward one measure.',
    'downArrow: back to the start of the current measure.',
    'upArrow: back to the start of the selection, counting in again.',
    'l: loop on or off.',
    'b: say which measure is playing, its chords, the beat, and which time through.',
    'm: metronome on or off.',
    `s: slower by ${AUDIO_TRACK_TEMPO_STEP_BPM} beats per minute.`,
    `f: faster by ${AUDIO_TRACK_TEMPO_STEP_BPM} beats per minute.`,
    `d: back to the default tempo: ${words.defaultTempo}, or the one last typed into the Tempo field.`,
    'g: change guitar, which changes Guitar in Settings.',
    '?: this list of keys.'
];

// The same keys in an exercise, where a chord with its silence and its answer is what the arrows move
// by. There is no loop.
const recallKeyDescriptions = words => [
    'spaceBar: play and pause. Playing again starts at the beginning of the current chord.',
    'leftArrow: back one chord.',
    'rightArrow: forward one chord.',
    'downArrow: back to the start of the current chord, to try it again.',
    'upArrow: back to the first chord, counting in again.',
    'b: say which chord is playing, and whether it is your turn.',
    'm: metronome on or off.',
    `s: slower by ${AUDIO_TRACK_TEMPO_STEP_BPM} beats per minute.`,
    `f: faster by ${AUDIO_TRACK_TEMPO_STEP_BPM} beats per minute.`,
    `d: back to the default tempo: ${words.defaultTempo}, or the one last typed into the Tempo field.`,
    'g: change guitar, which changes Guitar in Settings.',
    '?: this list of keys.'
];

// Only a field you type into should swallow these keys. A checkbox is an input too, but nothing is
// being typed there, so the shortcuts must still reach playback: focus sitting on the metronome
// checkbox should not disable the transport. Space is the exception, since it is how a checkbox is
// toggled.
const TEXT_ENTRY_INPUT_TYPES = new Set([
    'text', 'number', 'search', 'email', 'url', 'tel', 'password',
    'date', 'time', 'datetime-local', 'month', 'week', 'range', 'color', 'file'
]);

// What a spinner genuinely uses. Arrows step it and the rest edit the value; a letter does
// nothing there, so a letter belongs to playback even while a spinner has focus. Without this a
// tempo or measure field quietly ate M, B, S and F for as long as focus sat in it, which reads as
// the shortcuts having stopped working.
const NUMBER_FIELD_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Backspace', 'Delete', 'Home', 'End', 'Tab', 'Enter', '.', ',', '-', '+'
]);

function eventTargetSwallowsKey(target, key) {
    const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    if (tag === 'select' || tag === 'textarea') return true;
    if (tag !== 'input') return false;

    const type = (target.type || 'text').toLowerCase();
    // A number field takes digits and the keys above, and nothing else.
    if (type === 'number') return /^\d$/.test(key) || NUMBER_FIELD_KEYS.has(key);
    if (TEXT_ENTRY_INPUT_TYPES.has(type)) return true;
    // Checkbox or radio: let space toggle it, but pass everything else through.
    return key === ' ';
}

/**
 * Whether a key pressed with focus on `target` may go to the playback keys of the item in front:
 * focus is inside that item's panel, or on nothing in particular, the page or the main area itself.
 *
 * The Menu button and the list of open items are outside every panel, so their keys are their own.
 * Until 2026-11-11 the track and progression keys were taken anywhere outside a dialog, so spaceBar
 * on the Menu button played the track instead of opening the menu, spaceBar on a Close button
 * played instead of closing, and downArrow on the Menu button both opened the menu and jumped back
 * to the start of the measure. Finding 6 of the November review. The metronome has always kept to
 * its own panel.
 */
function keyIsForCurrentItem(target) {
    if (target === document.body || target === document.documentElement || target === contentElement) return true;
    const item = openItems.find(i => i.id === currentItemId);
    return Boolean(item && item.panelEl.contains(target));
}

document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.shiftKey && event.key !== '?') return;
    const shortcut = AUDIO_TRACK_SHORTCUTS[event.key];
    if (!shortcut) return;
    if (document.querySelector('dialog[open]')) return;
    if (!keyIsForCurrentItem(event.target)) return;

    // Typing in a field always wins; everywhere else in the item these keys belong to playback.
    // That includes space while a button has focus: pausing has to be dependable, and Enter still
    // presses the button.
    if (eventTargetSwallowsKey(event.target, event.key)) return;

    const state = activeAudioTrackState();
    if (!state) return;
    // An exercise has no loop.
    if (state.recall && event.key === 'l') return;

    event.preventDefault();
    shortcut(state);
});

// --- Playback Keys dialog -----------------------------------------------------------------------
// The keys are listed here rather than in every track and progression, where the list had to be
// passed every time. Opened by ?, which a line under Playback Controls mentions. A song's tracks
// and a progression share it. The keys are the same; the wording differs in the line above the list
// and in what d goes back to (PLAYER_WORDS).

const playbackKeysDialog = document.getElementById('playback-keys-dialog');
const playbackKeysIntro = document.getElementById('playback-keys-intro');
const playbackKeysList = document.getElementById('playback-keys-list');
let playbackKeysDialogOpener = null;

/** Opens the dialog for the player the keys act on: a song's track or a progression. */
function openPlaybackKeysDialog(state) {
    const words = playerWords(state);
    playbackKeysIntro.textContent = words.keysIntro;
    playbackKeysList.replaceChildren();
    appendTextItems(playbackKeysList, state.recall ? recallKeyDescriptions(words) : playbackKeyDescriptions(words));
    playbackKeysDialogOpener = document.activeElement;
    playbackKeysDialog.showModal();
    playbackKeysDialog.focus();
}

document.getElementById('playback-keys-close-button').addEventListener('click', () => playbackKeysDialog.close());

playbackKeysDialog.addEventListener('close', () => {
    if (playbackKeysDialogOpener && typeof playbackKeysDialogOpener.focus === 'function') {
        playbackKeysDialogOpener.focus();
    }
    playbackKeysDialogOpener = null;
});

// The link to Features closes the dialog first, so the document opens in the main area with nothing
// in front of it.
playbackKeysDialog.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    event.preventDefault();
    playbackKeysDialogOpener = null;
    playbackKeysDialog.close();
    followHelpLink(link);
});

/** Measure numbers as compact ranges: "2 to 4, 6, 9 to 12", capped so it never runs long. */
function summarizeMeasureNumbers(measureNumbers) {
    const groups = [];
    let start = null, previous = null;
    for (const measure of measureNumbers) {
        if (start === null) { start = previous = measure; continue; }
        if (measure === previous + 1) { previous = measure; continue; }
        groups.push(start === previous ? `${start}` : `${start} to ${previous}`);
        start = previous = measure;
    }
    if (start !== null) groups.push(start === previous ? `${start}` : `${start} to ${previous}`);
    return groups.length > 6 ? groups.slice(0, 6).join(', ') + ', and more' : groups.join(', ');
}

/** Whether there is no recording for a note. Not known until the list of them is loaded. */
const unrecorded = note => recordings !== null && takeOf(recordings, note) === undefined;

/** Notes in the measures that play that no bundled recording covers. A dead note is not one that is missed. */
const unplayableSelectionNotes = state => rangeNotesFor(state).filter(note => !note.release && unrecorded(note));

/** Whether a note's recording exists but is not here: not asked for yet, or it failed to load. */
const sampleUnloaded = note => !unrecorded(note) && !noteBuffer(note);

const unloadedSelectionNotes = state => rangeNotesFor(state).filter(sampleUnloaded);

/** The measures some notes are in, as "measure 5" or "measures 2 to 4, 6", in the numbers the item shows. */
function measuresOfNotes(state, notes) {
    if (state.recall) {
        const chords = [...new Set(notes.map(n => recallPlace(state.recall, n.bar).turn + 1))].sort((a, b) => a - b);
        return `${chords.length === 1 ? 'chord' : 'chords'} ${summarizeMeasureNumbers(chords)}`;
    }
    const measures = [...new Set(notes.map(n => ownMeasureNumber(state, n.bar)))].sort((a, b) => a - b);
    return `${measures.length === 1 ? 'measure' : 'measures'} ${summarizeMeasureNumbers(measures)}`;
}

/**
 * Whether the measures about to play can be, saying why not in the error line if they cannot.
 *
 * Playing them anyway would silently skip the notes with no sample. Before the samples are loaded
 * nothing is known to be missing, so that counts as playable. `loaded` is for just after loading
 * them, when any still missing failed.
 */
function selectionIsPlayable(state, { loaded = false } = {}) {
    const problem = selectionProblem(state, { loaded });
    state.ui.error.textContent = problem ?? '';
    return problem === null;
}

/** Why the measures about to play cannot be, or null. */
function selectionProblem(state, { loaded = false } = {}) {
    const unplayable = unplayableSelectionNotes(state);
    if (unplayable.length > 0) {
        return `Cannot play these measures: ${unplayable.length} of their notes have no guitar sample, because` +
            ' this track goes outside the range the bundled samples cover. They are in' +
            ` ${measuresOfNotes(state, unplayable)}. Choose other measures.`;
    }
    const unloaded = loaded ? unloadedSelectionNotes(state) : [];
    if (unloaded.length === 0) return null;
    const count = new Set(unloaded.map(n => (recordings ? takeOf(recordings, n) : n.recording))).size;
    return `${count} guitar ${count === 1 ? 'sample' : 'samples'} could not be loaded, for ` +
        `${measuresOfNotes(state, unloaded)}. ` + (window.unstrung.platform === 'web'
        ? 'Check the connection, then press Play to try again.' : 'Press Play to try again.');
}

/**
 * Loads every sample the track needs, which is the slow part of getting ready to play.
 *
 * The whole track's samples are attempted so that later selection changes stay instant, but
 * only the measures being played decide whether they can play: a track whose low notes have no
 * guitar sample can still be played in the measures that avoid them.
 */
async function prepareAudioTrack(state, { quiet = false } = {}) {
    const { ui } = state;
    if (!quiet) ui.status.textContent = playerWords(state).loading;
    // Again where the track was rebuilt meanwhile, as by another pattern: it may need others.
    let track;
    do {
        track = state.audioTrack;
        await Promise.all([loadAudioTrackSamples(state), state.speechLoading]);
    } while (state.audioTrack !== track && !state.transport.closed);

    // Any the measures that play are missing are said in the error line, by selectionIsPlayable.
    if (unloadedSelectionNotes(state).length > 0) {
        ui.status.textContent = '';
        return;
    }
    // Short, since the music is about to start under it.
    let readyText = quiet ? '' : 'Samples loaded.';
    const uncovered = state.audioTrack.notes.filter(unrecorded);
    if (uncovered.length > 0) {
        readyText += ` Notes in ${measuresOfNotes(state, uncovered)} have no guitar sample, so those` +
            ' measures cannot be played.';
    }
    const unloaded = state.audioTrack.notes.filter(sampleUnloaded);
    if (unloaded.length > 0) {
        readyText += ` Some samples for ${measuresOfNotes(state, unloaded)} could not be loaded, and will be` +
            ' tried again on Play.';
    }
    if (readyText) ui.status.textContent = readyText.trim();
}

/**
 * Loads every take the track plays and does not have yet, and the list of them first. Whatever fails,
 * as when the connection is lost, is left to be tried again.
 */
async function loadAudioTrackSamples(state) {
    const all = await loadRecordingsOnce().catch(() => null);
    if (all) {
        const sounds = [...state.audioTrack.notes, ...state.audioTrack.stops.filter(stop => stop.release)];
        const files = new Set(sounds.map(note => takeOf(all, note)).filter(Boolean));
        await Promise.allSettled([...files].map(loadFullSample));
        keepRecordings(files);
    }
    state.ready = true;
}

/**
 * Rebuilds the timeline at a new tempo, holding our place in the music.
 *
 * The same measure falls at a different second once the tempo changes, so the position is carried
 * across by measure rather than by seconds. If the track was playing it keeps playing from there,
 * which is what makes nudging the tempo while playing along useful. `silent` suppresses the
 * written status, for the tempo keys and buttons that report through the announcement line
 * instead.
 */
function applyAudioTrackTempo(state, requestedTempo, { silent = false } = {}) {
    // An empty field converts to 0, which would otherwise clamp to the minimum tempo rather than
    // leaving the setting alone, so anything not a positive number puts the field back.
    if (!Number.isFinite(requestedTempo) || requestedTempo <= 0) {
        state.ui.tempoInput.value = String(state.targetTempo);
        return;
    }
    const clamped = Math.min(AUDIO_TRACK_MAX_BPM,
        Math.max(AUDIO_TRACK_MIN_BPM, Math.round(requestedTempo)));

    const wasPlaying = state.playing;
    let measure = measureIndexAt(state, audioTrackPosition(state));
    const fresh = wasPlaying && pauseAudioTrackPlayback(state);

    state.targetTempo = clamped;
    state.audioTrack = deriveAudioTrack(state);
    state.rangeCache = null;

    const range = audioTrackRange(state);
    measure = Math.max(range.firstIndex, Math.min(range.lastIndex, measure));
    state.anchorSeconds = state.audioTrack.barStartSeconds[measure] ?? range.startSeconds;
    state.anchorContextTime = null;
    state.ui.tempoInput.value = String(clamped);
    refreshAudioTrackSummary(state);

    // The samples needed depend on pitch, not tempo, so a prepared track stays playable.
    if (wasPlaying && state.ready) startAudioTrackPlayback(state, state.anchorSeconds, { fresh });

    if (silent) return;
    state.ui.status.textContent = `Tempo is now ${clamped} BPM, at ` + (state.recall
        ? `chord ${recallPlace(state.recall, measure).turn + 1}.` : `measure ${ownMeasureNumber(state, measure)}.`);
}

// --- Measure selection ------------------------------------------------------------------

/**
 * The sections the file marks, each running from its marker to the next one, or to the end
 * (sectionSpans). Measures before the first marker belong to none. A name used twice, as a chorus
 * is, is told apart by its measures in the dropdown.
 */
function trackSections(track) {
    return sectionSpans(track.measures);
}

/**
 * The selection of measures as made, { first, last, count }: First and Last measure, and how many
 * measures there are. While a progression plays in play order, the selection it goes back to, since
 * the measures playing are then the whole song as played (setProgressionPlayInOrder).
 */
function madeSelection(state) {
    if (state.playInOrder) return { ...state.selectionAsMade, count: state.progression.chords.length };
    return { first: state.firstMeasure, last: state.lastMeasure, count: state.audioTrack.barCount };
}

/** The section the selection is exactly, or null. */
function selectedSection(state) {
    const { first, last } = madeSelection(state);
    return state.sections.find(section => section.first === first && section.last === last) ?? null;
}

/** "Entire Song", "Entire Progression", "In play order", "5 to 12, Verse" or "7". */
function audioTrackSelectionText(state) {
    if (state.playInOrder) return 'In play order';
    if (state.firstMeasure === 1 && state.lastMeasure === state.audioTrack.barCount) {
        return playerWords(state).entire;
    }
    const section = selectedSection(state);
    const span = measureSpanText(state.firstMeasure, state.lastMeasure);
    return section ? `${span}, ${section.name}` : span;
}

/**
 * Puts the selection into everything that shows it: the two fields, the Section dropdown and the
 * summary of the Measures to Play region.
 *
 * The dropdown always shows something true. Where the selection is the whole song or a section,
 * that entry; otherwise an entry for the measures themselves, added at the end and taken away again
 * once it is not needed.
 */
function showAudioTrackSelection(state) {
    const { firstInput, lastInput, measuresSummary, sectionSelect, playInOrderCheckbox } = state.ui;
    if (!firstInput) {
        showAudioTrackCountInBeats(state);
        return;
    }
    // While a progression plays in play order, the fields show the selection it goes back to, and
    // cannot be changed (docs/progression-sections.md, Play order).
    const { first, last, count } = madeSelection(state);
    firstInput.value = String(first);
    lastInput.value = String(last);
    for (const control of [firstInput, lastInput, sectionSelect]) if (control) control.disabled = !!state.playInOrder;
    if (playInOrderCheckbox) playInOrderCheckbox.checked = !!state.playInOrder;
    measuresSummary.textContent = `Measures to Play - ${audioTrackSelectionText(state)}`;
    showAudioTrackCountInBeats(state);

    if (!sectionSelect) return;
    const whole = first === 1 && last === count;
    const section = selectedSection(state);
    let own = sectionSelect.querySelector('option[value="own"]');
    if (whole || section) {
        own?.remove();
        sectionSelect.value = whole ? 'all' : `section-${state.sections.indexOf(section)}`;
        return;
    }
    if (!own) {
        own = document.createElement('option');
        own.value = 'own';
        sectionSelect.append(own);
    }
    own.textContent = `Measures ${measureSpanText(first, last)}`;
    sectionSelect.value = 'own';
}

/**
 * Applies the first and last measure fields.
 *
 * Values are clamped rather than rejected: the last measure cannot come before the first.
 * Changing the selection is a fresh start, so playback stops, the position moves to the start of
 * the new selection, the repeats start over, and the next play counts in again.
 */
function applyAudioTrackMeasureFields(state) {
    const { firstInput, lastInput } = state.ui;
    const barCount = state.audioTrack.barCount;
    const firstRaw = Number(firstInput.value);
    const lastRaw = Number(lastInput.value);

    const first = Number.isFinite(firstRaw) && firstRaw >= 1
        ? Math.min(barCount, Math.round(firstRaw))
        : state.firstMeasure;
    const last = Number.isFinite(lastRaw) && lastRaw >= 1
        ? Math.max(first, Math.min(barCount, Math.round(lastRaw)))
        : Math.max(first, state.lastMeasure);
    setAudioTrackSelection(state, first, last);
    reportAudioTrackSelection(state);
}

function applyAudioTrackSection(state) {
    const value = state.ui.sectionSelect.value;
    if (value === 'own') return;
    const section = value === 'all' ? null : state.sections[Number(value.replace('section-', ''))];
    setAudioTrackSelection(state,
        section ? section.first : 1, section ? section.last : state.audioTrack.barCount);
    reportAudioTrackSelection(state);
}

function reportAudioTrackSelection(state) {
    if (!selectionIsPlayable(state)) return;
    state.ui.status.textContent = `Measures ${audioTrackSelectionText(state)}. Press Play.`;
}

// --- Building the region ----------------------------------------------------------------

/** A checkbox and its label in a paragraph of their own. */
function buildCheckboxParagraph(idPrefix, labelText, checked) {
    const paragraph = document.createElement('p');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = uniqueControlId(idPrefix);
    checkbox.checked = checked;
    const label = document.createElement('label');
    label.htmlFor = checkbox.id;
    label.textContent = labelText;
    paragraph.append(checkbox, label);
    return { paragraph, checkbox };
}

/** A number field and its label in a paragraph of their own. */
function buildNumberParagraph(idPrefix, labelText, { min, max, value }) {
    const paragraph = document.createElement('p');
    const label = document.createElement('label');
    label.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.id = uniqueControlId(idPrefix);
    label.htmlFor = input.id;
    input.min = String(min);
    input.max = String(max);
    input.step = '1';
    input.value = String(value);
    paragraph.append(label, input);
    return { paragraph, input };
}

/** A row of buttons, each running its action on the track. */
function buildActionRow(state, actions) {
    const row = createButtonRow();
    for (const [label, action] of actions) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', () => action(state));
        row.append(button);
    }
    return row;
}

// The labels of the playback settings, for a track's or progression's Playback Settings and for the
// Chord Practice dialog, which has seven of the same settings to set before the tab opens. Written
// once since 2026-11-13: the dialog's were in index.html and had drifted from these.
const PLAYBACK_SETTING_LABELS = {
    tempo: `Tempo in beats per minute, ${AUDIO_TRACK_MIN_BPM} to ${AUDIO_TRACK_MAX_BPM}`,
    speak: 'Speak the next measure',
    metronome: 'Metronome',
    countIn: 'Count in, one measure of clicks before playing starts',
    times: `Times to play, ${AUDIO_TRACK_MIN_TIMES} to ${AUDIO_TRACK_MAX_TIMES}`,
    loop: 'Loop',
    countInEachPass: 'Count in before every repeat',
    countInBeats: 'Number of beats to count in'
};

// Joel's words, 2026-12-24: Might fix 2 in docs/eyesunstrung-review-astra63-assessment.md.
const PLAYBACK_SETTINGS_NOT_SAVED =
    'These changes do not affect the saved progression. To persist changes, use Edit Progression.';
let playbackSettingsNotSavedSaid = false;

/**
 * Says the line above in the status bar at the first change to a progression's Playback Settings,
 * since moving through the settings by control passes the line by. Once until unstrung closes,
 * whichever progression it is: more would be tiresome.
 */
function sayPlaybackSettingsNotSaved() {
    if (playbackSettingsNotSavedSaid) return;
    playbackSettingsNotSavedSaid = true;
    announceLiveRegion(statusElement, PLAYBACK_SETTINGS_NOT_SAVED);
}

/**
 * The top of a track's Measures and Playback region: Playback Settings, then Playback Controls.
 *
 * Both are h3, under the track's h2, as is the Measures heading after them, and each measure is an
 * h4, or an h5 under its section's h4 where the track has sections. So shift+3 from any measure
 * reaches the Measures heading, then Playback Controls, then Playback Settings, while 4 still steps
 * through the measures, or the sections.
 */
function buildAudioTrackPanel(state, { afterTempo = [], measures = true, about = true } = {}) {
    const container = document.createElement('div');
    container.className = 'audio-track';

    const settingsHeading = document.createElement('h3');
    settingsHeading.textContent = 'Playback Settings';
    container.append(settingsHeading);
    // A song is never saved, so only a progression's says what saving leaves out.
    if (state.progression) {
        const note = document.createElement('p');
        note.textContent = PLAYBACK_SETTINGS_NOT_SAVED;
        container.append(note);
        // Only a person's own change to a field fires this. The playback keys and the buttons under
        // Playback Controls set the fields from code, which does not.
        container.addEventListener('change', sayPlaybackSettingsNotSaved);
    }

    const tempo = buildNumberParagraph('audio-track-tempo-input', PLAYBACK_SETTING_LABELS.tempo,
        { min: AUDIO_TRACK_MIN_BPM, max: AUDIO_TRACK_MAX_BPM, value: state.targetTempo });
    // A progression's strumming pattern and feel come straight after the tempo.
    container.append(tempo.paragraph, ...afterTempo);

    // Where chord practice has it, before the metronome. Unavailable, with a note saying why, for a
    // track over which the file prints no chords, or a build without the recordings.
    const speak = buildCheckboxParagraph('audio-track-speak-checkbox', PLAYBACK_SETTING_LABELS.speak, state.speak);
    const speakNote = document.createElement('p');
    speakNote.id = uniqueControlId('audio-track-speak-note');
    speakNote.hidden = true;
    container.append(speak.paragraph, speakNote);

    const metronome = buildCheckboxParagraph('audio-track-metronome-checkbox',
        PLAYBACK_SETTING_LABELS.metronome, state.metronome);
    const countIn = buildCheckboxParagraph('audio-track-count-in-checkbox',
        PLAYBACK_SETTING_LABELS.countIn, state.countIn);
    const times = buildNumberParagraph('audio-track-times-input', PLAYBACK_SETTING_LABELS.times,
        { min: AUDIO_TRACK_MIN_TIMES, max: AUDIO_TRACK_MAX_TIMES, value: state.timesToPlay });
    const loop = buildCheckboxParagraph('audio-track-loop-checkbox', PLAYBACK_SETTING_LABELS.loop, state.loop);
    const countInEachPass = buildCheckboxParagraph('audio-track-count-in-each-pass-checkbox',
        PLAYBACK_SETTING_LABELS.countInEachPass, state.countInEachPass);
    // Its range and value are filled in with the selection, by showAudioTrackCountInBeats.
    const countInBeats = buildNumberParagraph('audio-track-count-in-beats-input',
        PLAYBACK_SETTING_LABELS.countInBeats, { min: 1, max: 4, value: 4 });
    container.append(metronome.paragraph, countIn.paragraph, times.paragraph, loop.paragraph,
        countInEachPass.paragraph, countInBeats.paragraph);

    // Which measures play, collapsed behind a summary that reads out the selection.
    const measuresDetails = document.createElement('details');
    const measuresSummary = document.createElement('summary');
    measuresDetails.append(measuresSummary);

    // A progression with sections can play the whole song in its play order: first in Measures to
    // Play, since while it is checked the rest of the region does not apply
    // (docs/progression-sections.md, Play order).
    let playInOrderCheckbox = null;
    if (measures && state.progression && state.sections.length > 0) {
        const playInOrder = buildCheckboxParagraph('audio-track-play-in-order-checkbox', 'Play using play order', !!state.playInOrder);
        playInOrderCheckbox = playInOrder.checkbox;
        measuresDetails.append(playInOrder.paragraph);
    }

    // Only where the file or progression marks sections; with none it would offer nothing but
    // Entire Song.
    let sectionSelect = null;
    if (measures && state.sections.length > 0) {
        const sectionParagraph = document.createElement('p');
        const sectionLabel = document.createElement('label');
        sectionLabel.textContent = 'Section';
        sectionSelect = document.createElement('select');
        sectionSelect.id = uniqueControlId('audio-track-section-select');
        sectionLabel.htmlFor = sectionSelect.id;
        const all = document.createElement('option');
        all.value = 'all';
        all.textContent = playerWords(state).entire;
        sectionSelect.append(all);
        state.sections.forEach((section, index) => {
            const option = document.createElement('option');
            option.value = `section-${index}`;
            // "Chorus, measures 9 to 16", as the section's heading says it.
            option.textContent = sectionGroupText(section);
            sectionSelect.append(option);
        });
        sectionParagraph.append(sectionLabel, sectionSelect);
        measuresDetails.append(sectionParagraph);
    }

    const shown = madeSelection(state);
    const first = buildNumberParagraph('audio-track-first-measure-input', 'First measure to play',
        { min: 1, max: shown.count, value: shown.first });
    const last = buildNumberParagraph('audio-track-last-measure-input', 'Last measure to play',
        { min: 1, max: shown.count, value: shown.last });
    measuresDetails.append(first.paragraph, last.paragraph);
    if (measures) container.append(measuresDetails);

    const controlsHeading = document.createElement('h3');
    controlsHeading.textContent = 'Playback Controls';
    container.append(controlsHeading);

    // The keys are listed in a dialog rather than here; this only says how to reach it.
    const keysNote = document.createElement('p');
    keysNote.textContent = 'Type ? for keyboard commands.';
    container.append(keysNote);

    // Play first, being what is pressed most, with Where Am I beside it.
    const playRow = buildActionRow(state, [
        ['Where Am I', state2 => announceCurrentMeasure(state2)]
    ]);
    const playButton = document.createElement('button');
    playButton.type = 'button';
    playButton.textContent = 'Play';
    playButton.setAttribute('aria-pressed', 'false');
    playButton.addEventListener('click', () => toggleAudioTrackPlayback(state));
    playRow.prepend(playButton);
    container.append(playRow);

    // When a selection cannot be played, the reason lands straight after Play.
    const error = document.createElement('p');
    error.setAttribute('role', 'alert');
    container.append(error);

    // The tempo and the moves as buttons, for a phone, where there are no keys. Trying and adding
    // the next measure are left to the buttons under each measure.
    container.append(buildActionRow(state, [
        ['Slower', state2 => stepAudioTrackTempo(state2, -AUDIO_TRACK_TEMPO_STEP_BPM)],
        ['Faster', state2 => stepAudioTrackTempo(state2, AUDIO_TRACK_TEMPO_STEP_BPM)],
        ['Default Tempo', state2 => defaultAudioTrackTempo(state2)]
    ]));
    container.append(buildActionRow(state, [
        ['Restart Selection', state2 => restartAudioTrackSelection(state2)],
        ['Previous Measure', state2 => seekAudioTrackByMeasure(state2, -1)],
        ['Next Measure', state2 => seekAudioTrackByMeasure(state2, 1)],
        ['Start of Measure', state2 => seekToStartOfCurrentMeasure(state2)]
    ]));

    // Moving around stays silent so the music is not talked over. This is where the keys and
    // buttons that exist to say something put it. Deliberately not role="status", which maps to a
    // status bar on Windows and reads oddly mid-panel.
    const announce = document.createElement('p');
    announce.setAttribute('aria-live', 'polite');
    announce.setAttribute('aria-atomic', 'true');
    container.append(announce);

    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    container.append(status);

    // Facts about the track, collapsed: worth looking up, not worth passing every time.
    const aboutDetails = document.createElement('details');
    const aboutSummary = document.createElement('summary');
    aboutSummary.textContent = 'About the Audio Track';
    const summary = document.createElement('ul');
    summary.setAttribute('role', 'list');
    aboutDetails.append(aboutSummary, summary);
    if (about) container.append(aboutDetails);

    state.ui = {
        ...state.ui,
        tempoInput: tempo.input, metronomeCheckbox: metronome.checkbox, countInCheckbox: countIn.checkbox,
        speakCheckbox: speak.checkbox, speakNote,
        timesInput: times.input, loopCheckbox: loop.checkbox, countInEachPassCheckbox: countInEachPass.checkbox,
        countInBeatsParagraph: countInBeats.paragraph, countInBeatsInput: countInBeats.input, sectionSelect,
        playInOrderCheckbox,
        firstInput: measures ? first.input : null, lastInput: measures ? last.input : null,
        measuresSummary: measures ? measuresSummary : null,
        playButton, error, status, announce, summary: about ? summary : null
    };
    showAudioTrackRepeatCountIn(state);
    refreshAudioTrackSummary(state);
    showAudioTrackSelection(state);

    metronome.checkbox.addEventListener('change', () =>
        setAudioTrackMetronome(state, metronome.checkbox.checked));
    countIn.checkbox.addEventListener('change', () => { state.countIn = countIn.checkbox.checked; });
    loop.checkbox.addEventListener('change', () => setAudioTrackLoop(state, loop.checkbox.checked));
    speak.checkbox.addEventListener('change', () => setAudioTrackSpeak(state, speak.checkbox.checked));
    if (!state.harmonies.some(harmony => harmony.length > 0)) {
        showAudioTrackSpeakUnavailable(state, 'The file prints no chord names over this part, so there is nothing to speak.');
    }
    // On change, as the tempo is, so typing 12 does not restart at 1 on the way.
    times.input.addEventListener('change', () => setAudioTrackTimesToPlay(state, Number(times.input.value)));
    // Re-anchors while playing, the same way the metronome does. Repeats are already scheduled
    // ahead, and the reported position is worked out from how long a repeat takes, so leaving the
    // old schedule running under the new setting would put the two out of step.
    countInEachPass.checkbox.addEventListener('change', () => {
        state.countInEachPass = countInEachPass.checkbox.checked;
        showAudioTrackRepeatCountIn(state);
        replayFromHere(state);
    });
    countInBeats.input.addEventListener('change',
        () => setAudioTrackCountInBeats(state, Number(countInBeats.input.value)));

    // Committing on change rather than on every keystroke: a number field fires input for each
    // digit typed, and rebuilding the timeline mid-number would be wasted work.
    // A tempo typed here is the one D goes back to.
    tempo.input.addEventListener('change', () => {
        const requested = Number(tempo.input.value);
        applyAudioTrackTempo(state, requested);
        if (Number.isFinite(requested) && requested > 0) state.defaultTempo = state.targetTempo;
    });

    for (const input of [first.input, last.input]) {
        input.addEventListener('change', () => applyAudioTrackMeasureFields(state));
    }
    sectionSelect?.addEventListener('change', () => applyAudioTrackSection(state));
    playInOrderCheckbox?.addEventListener('change', () => setProgressionPlayInOrder(state, playInOrderCheckbox.checked));

    return { container, settingsHeading, controlsHeading };
}

/** "Measure 5 - Verse - chord G": what governs the measure rather than any one note in it. */
function measureHeadingText(measure, measureIndex) {
    return [
        `Measure ${measureIndex + 1}`,
        // Navigating by heading is how a long track gets read, so these ride here: it puts the
        // song's structure and its chord changes on the path already being taken. The section
        // comes first, being the larger unit and only present where one begins.
        measure.section,
        // What the barlines say about the playing order. The measures are listed straight
        // through, which is not how a song with repeats is played, so a repeat mark is as much a
        // part of finding your way as the section is.
        measure.repeat,
        // The chords the file prints: "chord C", "continues C, chord G at beat 3".
        // See docs/chord-forms-in-scores.md.
        measure.chords
    ].filter(Boolean).join(' - ');
}

/**
 * The measures of a track, under an h3, each an h4 followed by its Play and Add buttons and then
 * its lyrics and beats. `state` is null for a track with nothing to play, which gets no buttons.
 *
 * A track with sections has an h4 for each, "Chorus, measures 9 to 16", and its measures are h5,
 * so h4 moves from section to section and h5 from measure to measure. Measures before the first
 * section get an h4 of their own, "Before the first section, measures 1 to 2", so the levels stay
 * in order. The first measure of a section still names it. docs/progression-sections.md.
 *
 * The buttons come after the heading rather than inside it, where they would be read at every
 * heading stop. Each names its measure, because tab in focus mode reads the button and not the
 * heading above it.
 */
function fillTrackMeasures(container, track, state) {
    container.replaceChildren();
    const heading = document.createElement('h3');
    heading.textContent = `Measures - ${track.measures.length}`;
    container.append(heading);

    const groups = sectionGroups(track.measures);
    const groupStarts = new Map(groups.map(group => [group.first, group]));
    track.measures.forEach((measure, measureIndex) => {
        const group = groupStarts.get(measureIndex + 1);
        if (group) {
            const sectionHeading = document.createElement('h4');
            sectionHeading.textContent = sectionGroupText(group);
            container.append(sectionHeading);
        }
        const measureHeading = document.createElement(groups.length > 0 ? 'h5' : 'h4');
        measureHeading.textContent = measureHeadingText(measure, measureIndex);
        container.append(measureHeading);

        if (state) {
            const number = measureIndex + 1;
            const row = createButtonRow();
            for (const [label, action] of [
                [`Play measure ${number}`, 'play'],
                [`Add measure ${number} to selection`, 'add']
            ]) {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = label;
                button.dataset.measure = String(number);
                button.dataset.measureAction = action;
                row.append(button);
            }
            container.append(row);
        }

        const measureList = document.createElement('ul');
        measureList.setAttribute('role', 'list');
        // The words sung over this measure lead the list, one line per singing part. They are the
        // clearest landmark a measure has, and they are shown on every track, since the part being
        // read is rarely the one carrying them. Kept as separate items rather than run together: a
        // duet's two lines are two thoughts, and one long line is harder to follow than two short
        // ones. A second voice, where the file has one, comes next as a line of its own, then the
        // first voice beat by beat.
        appendTextItems(measureList, [...(measure.lyrics ?? []), ...(measure.voices ?? []), ...measure.beats]);
        container.append(measureList);
    });
}

/**
 * A track's Measures and Playback region, as { details, setTrack }.
 *
 * Collapsed, it is one line. The measures are almost all of a song's content, hundreds of short
 * text lines per track, and they are only built when the region is first opened, for more than
 * tidiness. A screen reader's browse buffer pays a per-text-line cost walking newly exposed
 * content, so a panel that exposes every beat of every measure took seconds to enter each time it
 * was visited. Collapsed content stays out of the accessibility tree entirely, so entering the
 * document is immediate and the cost is only paid if and when the region is opened. Deriving the
 * audio timeline waits for the same moment.
 *
 * Kept after that, so closing and reopening it keeps the tempo, the selection and the samples
 * already loaded. `setTrack` hands it the track's measures again when the song's panel is rebuilt,
 * as it is when the beat descriptions setting changes.
 */
function buildTrackRegion(score, track, getSongItemId) {
    const details = document.createElement('details');
    details.className = 'track-region';
    const summary = document.createElement('summary');
    details.append(summary);

    const label = t => `Measures and Playback - ${t.measures.length} measure${t.measures.length === 1 ? '' : 's'}`;
    summary.textContent = label(track);

    let current = track;
    let state = null;
    let measures = null;

    details.addEventListener('toggle', () => {
        // Collapsing is stopping. The position is kept, so Play carries on from there after it is
        // expanded again; nothing starts by itself on expanding. This includes the collapse done on
        // showing another open item.
        if (!details.open) {
            if (state?.playing) pauseAudioTrackPlayback(state);
            return;
        }
        if (measures) return;

        const playback = buildAudioTrackContent(score, current, getSongItemId(), details);
        state = playback.state;
        measures = document.createElement('div');
        fillTrackMeasures(measures, current, state);
        if (state) state.ui.measures = measures;
        measures.addEventListener('click', event => {
            const button = event.target.closest('button[data-measure]');
            if (!button || !state) return;
            const measure = Number(button.dataset.measure);
            if (button.dataset.measureAction === 'add') addMeasureToSelection(state, measure);
            // Stop measure 5. Its place is kept as the measure, so spaceBar after it goes back to
            // the track, as it would after the measure ended.
            else if (state.playing && state.measureAlone === measure) haltAudioTrack(state);
            else playMeasureAlone(state, measure);
        });
        details.append(playback.element, measures);
    });

    return {
        details,
        setTrack(next) {
            current = next;
            summary.textContent = label(next);
            if (!measures) return;
            fillTrackMeasures(measures, next, state);
            if (state) {
                state.ui.stopMeasureButton = null;
                showMeasurePlaying(state);
            }
        }
    };
}

/**
 * The playback half of a track's region, as { element, state }. `state` is null for a track with
 * no playable notes, which gets a line saying so in place of the controls.
 */
function buildAudioTrackContent(score, track, songItemId, details) {
    const state = newTrackPlayerState({
        score,
        trackIndex: track.index,
        songItemId,
        trackLabel: track.name,
        targetTempo: scoreTempo(score),
        // What D goes back to: the song's own tempo, until another is typed into the Tempo field.
        defaultTempo: scoreTempo(score),
        sections: trackSections(track),
        // Speaking the next measure's chords, from the chords the file prints: each measure's
        // harmony, carried forward (extractScoreMetadata). Off by default for songs.
        harmonies: track.measures.map(measure => measure.harmony ?? []),
        media: true
    });
    state.audioTrack = deriveAudioTrack(state);

    if (!state.audioTrack || state.audioTrack.notes.length === 0) {
        audioTransports.delete(state.transport);
        const message = document.createElement('p');
        message.textContent = 'This track has no playable notes.';
        return { element: message, state: null };
    }
    state.lastMeasure = state.audioTrack.barCount;

    const element = buildAudioTrackPanel(state).container;
    const entry = { itemId: songItemId, state, details, lastUsed: performance.now() };
    audioTrackPanels.set(`${songItemId}:${track.index}`, entry);
    // Using a track is what makes it the one the playback keys act on, whether or not focus is
    // still inside it when the key is pressed.
    details.addEventListener('focusin', () => { entry.lastUsed = performance.now(); });
    return { element, state };
}

/**
 * Everything a player on the audio track player keeps, with the defaults a song's track starts
 * with, overridden by `fields`. Songs, progressions and the pattern preview each make one.
 *
 * `quarterScale` turns the tempo the player shows into alphaTab's quarters a minute: 1 for a song,
 * whose tempo is alphaTab's, and 4 / beatUnit for a progression, whose tempo counts the time
 * signature's lower number (progressionQuarterTempo). `trackCache` keeps the timelines of the tempos
 * last used (deriveAudioTrack), and is emptied when the Score is rebuilt. `media` is whether the media keys and an interruption act on it as a track; the pattern preview's is false.
 */
function newTrackPlayerState(fields) {
    const state = {
        score: null,
        trackIndex: 0,
        targetTempo: DEFAULT_TEMPO,
        defaultTempo: DEFAULT_TEMPO,
        quarterScale: 1,
        trackCache: new Map(),
        media: false,
        audioTrack: null,
        // Loading the samples has been tried. Whether the measures that play have theirs is asked at
        // each Play; see playAudioTrackWhenReady.
        ready: false,
        preparing: null,
        pendingStart: null,
        ui: null,
        // Transport: where we are in the track, and the context time that position was anchored at.
        playing: false,
        anchorSeconds: 0,
        anchorContextTime: null,
        // Whether the run under way began with a count-in, or a silent measure in its place.
        hasLeadIn: false,
        metronome: false,
        // On by default: playing along from a standing start is what a count-in is for.
        countIn: true,
        countInArmed: true,
        // Off by default: a count-in before every repeat is occasionally wanted, but it interrupts
        // a loop being used to drill a phrase, which is the usual reason for looping at all.
        countInEachPass: false,
        // How many of the measure's last beats a repeat is counted in with; null for all of them,
        // which is the default. Fewer is for a slow tempo, where a whole measure is a long wait.
        countInBeats: null,
        // Which measures play, how many times (Times to play, 1 to 50, or until stopped while Loop
        // is on), and which play-through we are on. A measure played on its own plays in place of
        // the selection, and trackPlace holds where the track was meanwhile.
        firstMeasure: 1,
        lastMeasure: 1,
        measureAlone: null,
        trackPlace: null,
        timesToPlay: 1,
        loop: false,
        anchorPass: 1,
        sections: [],
        rangeCache: null,
        // Each measure's chords as [{ name, beat }], printed and carried forward. `speech` holds
        // the recordings once loaded, in the voice of the moment, and `speechPlan` when to say them.
        harmonies: [],
        speak: false,
        speech: null,
        speechPlan: null,
        ...fields,
        transport: createAudioTransport()
    };
    state.transport.state = state;
    return state;
}

/** Stops and forgets every audio track belonging to a song that is closing. */
function closeAudioTracksOf(songItemId) {
    for (const [key, entry] of audioTrackPanels) {
        if (entry.itemId !== songItemId) continue;
        clearMediaSession(entry.state);
        dropAudioTransport(entry.state.transport);
        audioTrackPanels.delete(key);
    }
}
// --- end audio track playback ---

// --- Chord practice (Tools menu) --------------------------------------------------------
//
// Generates a progression to play along with, in one tab. The generator lives in
// shared/chordProgressions.mjs and knows nothing about the DOM; this asks it for a progression,
// lists the result, and hands it to the audio track player.
//
// Nothing here plays. Since 2026-11-12 a progression is written as a Score, exactly as saving
// writes it (progressionScore), and the track player plays that: the same Playback Settings,
// Playback Controls, Measures to Play, keys and announcements as a song's track, built by
// buildAudioTrackPanel on a newTrackPlayerState. docs/one-player.md has the decisions.
//
// A measure holds one chord or several, strummed with the progression's pattern. With Speak the
// next measure on, the next measure's chords are said just before it, one beat ahead or earlier if
// the list needs longer: early enough to move a hand, late enough not to be forgotten. A measure
// the same as the one before is announced as "repeat". The names are recordings, so they are
// scheduled on the same clock as the strums; where they are missing the option says so.

const chordPracticeDialog = document.getElementById('chord-practice-dialog');
const chordPracticeLevelSelect = document.getElementById('chord-practice-level-select');
const chordPracticeKeySelect = document.getElementById('chord-practice-key-select');
const chordPracticeBorrowingSelect = document.getElementById('chord-practice-borrowing-select');
const chordPracticeBeatsInput = document.getElementById('chord-practice-beats-input');
const chordPracticeBeatUnitSelect = document.getElementById('chord-practice-beat-unit-select');
const chordPracticePatternSelect = document.getElementById('chord-practice-pattern-select');
const chordPracticeTempoInput = document.getElementById('chord-practice-tempo-input');
const chordPracticeCountInput = document.getElementById('chord-practice-count-input');
const chordPracticeNoHeldCheckbox = document.getElementById('chord-practice-no-held-checkbox');
const chordPracticeRepeatInput = document.getElementById('chord-practice-repeat-input');
const chordPracticeLoopCheckbox = document.getElementById('chord-practice-loop-checkbox');
const chordPracticeMetronomeCheckbox = document.getElementById('chord-practice-metronome-checkbox');
const chordPracticeCountInEachPassCheckbox =
    document.getElementById('chord-practice-count-in-each-pass-checkbox');
const chordPracticeCountInBeatsInput = document.getElementById('chord-practice-count-in-beats-input');
// Only about counting in every repeat, so it is there only while that is checked, as in a tab.
const showChordPracticeCountInBeats = () => {
    document.getElementById('chord-practice-count-in-beats-paragraph').hidden =
        !chordPracticeCountInEachPassCheckbox.checked;
};
chordPracticeCountInEachPassCheckbox.addEventListener('change', showChordPracticeCountInBeats);
const chordPracticeSpeakCheckbox = document.getElementById('chord-practice-speak-checkbox');
const chordPracticeSpeechNote = document.getElementById('chord-practice-speech-note');
const chordPracticeStatus = document.getElementById('chord-practice-status');
const chordPracticeGenerateButton = document.getElementById('chord-practice-generate-button');
const chordPracticeCancelButton = document.getElementById('chord-practice-cancel-button');

let chordPracticeDialogOpener = null;
// The player's own strumming patterns, from settings: { name, timeSignature, text } each. Read
// with the chord library before any pattern list is filled; see ensureChordPracticeReady.
let ownStrummingPatterns = [];

/** Every key the chosen level can offer, spelled the way it is spoken: "C major". */
function chordPracticeKeyOptions(levelId) {
    const options = [];
    for (const mode of ['major', 'minor']) {
        for (const entry of usableKeys(progressionModel, mode, levelId, chordLibrary)) {
            if (entry.usable) options.push({ value: `${entry.key}|${mode}`, label: `${entry.key} ${mode}` });
        }
    }
    // Ordered by letter rather than grouped by mode, so C major and C minor sit together.
    return options.sort((a, b) =>
        KEY_ROOTS.indexOf(a.value.split('|')[0]) - KEY_ROOTS.indexOf(b.value.split('|')[0]) ||
        a.label.localeCompare(b.label));
}

function chordPracticeRefreshKeys() {
    const previous = chordPracticeKeySelect.value;
    chordPracticeKeySelect.replaceChildren();
    for (const option of chordPracticeKeyOptions(chordPracticeLevelSelect.value)) {
        const element = document.createElement('option');
        element.value = option.value;
        element.textContent = option.label;
        chordPracticeKeySelect.append(element);
    }
    if ([...chordPracticeKeySelect.options].some(o => o.value === previous)) {
        chordPracticeKeySelect.value = previous;
    }
}

/** The library entry for a generated chord, or null when the library does not carry it. */
function chordLibraryEntry(chord) {
    return (chordLibrary?.chords ?? []).find(entry =>
        entry.root === chord.root && entry.suffix === chord.suffix) ?? null;
}

/** Whether a progression's chord is in the key, by the notes of the fingering it is played with. */
function isChordInKey(chord, keyClasses) {
    return areFretsInKey(chord.frets ?? defaultFrets(chordLibrary, chord), keyClasses);
}

/** The voicing to sound, preferring the shape a teacher shows first. */
function chordPracticeVoicing(entry) {
    if (!entry) return null;
    const voicings = entry.voicings ?? [];
    return voicings.find(v => v.confidence === 'canonical')
        ?? voicings.find(v => v.confidence === 'common')
        ?? voicings[0] ?? null;
}

/**
 * One chord as a collapsed region: the name as the summary, everything else inside.
 *
 * The summary is the chord name, and its voicing only where that is not the default: "F, voicing
 * 3". Working through a progression means reading the chords in order, and anything else on that
 * line is read every time -- so whether a fingering is known is a fact inside, not a qualifier on
 * the name. Inside, the voicing is always said, the default included.
 *
 * `uses` is how a progression plays the chord, [{ frets, numbers, outsideKey }]: the frets of each
 * voicing, null for the library's default, the measures using it, and the key its notes are outside,
 * or null. With more than one, each has its own fingering inside, named by its voicing and its
 * measures.
 */
function buildChordPracticeRow(chord, uses = [{ frets: null, numbers: [], outsideKey: chord.outsideKey }]) {
    const item = document.createElement('li');
    const details = document.createElement('details');
    const summary = document.createElement('summary');

    const list = document.createElement('ul');
    list.setAttribute('role', 'list');
    const entry = chordLibraryEntry(chord);
    const rows = [];
    const outsideKeyRow = use => (use.outsideKey ? [`From outside the key of ${use.outsideKey}`] : []);
    // One voicing can be in the key and another outside it, and then each says so for itself.
    const outsideKeyVaries = uses.some(use => use.outsideKey !== uses[0].outsideKey);
    const words = uses.map(use => playedVoicingWords(entry, use.frets));
    summary.textContent = chordDisplayName(chord) + voicingSummaryWords(words);

    if (entry) {
        rows.push(`${entry.name} - ${baseQualityLabel(entry)}` +
            (uses.length === 1 && words[0] ? `, ${words[0]}` : ''));
    }
    if (chord.borrowed) {
        // Said here rather than on the summary, which stays the chord name and nothing else. Why a
        // chord is outside the key is worth knowing when you stop to look at it, not on every pass.
        rows.push(`From outside the key: ${chord.borrowed}, ${chord.borrowedWhy}`);
        if (chord.resolvesTo) rows.push(`Points at the ${chord.resolvesTo} chord that follows it`);
    } else if (!outsideKeyVaries) {
        // A chord chosen by hand, or kept from a file, carries no reason the way a generated
        // borrowing does; that it is outside the key is all that can honestly be said.
        rows.push(...outsideKeyRow(uses[0]));
    }

    const several = uses.length > 1;
    const [{ frets }] = uses;
    if (!several && (frets || chordPracticeVoicing(entry))) {
        rows.push(...playedVoicingRows(entry, frets));
    } else if (!several) {
        // Stated inside, as one fact among the others. The notes are certain either way, since
        // they come from the chord's interval formula, and they are what a player needs to work
        // a shape out for themselves.
        rows.push('There is no fingering configured in the unstrung database for this chord.');
        if (entry?.notes?.length) rows.push(`Notes: ${entry.notes.join(', ')}`);
    }

    appendTextItems(list, rows);
    if (several) {
        for (const [index, use] of uses.entries()) {
            const voicingItem = document.createElement('li');
            const voicingList = document.createElement('ul');
            voicingList.setAttribute('role', 'list');
            appendTextItems(voicingList, [...(outsideKeyVaries ? outsideKeyRow(use) : []),
                ...playedVoicingRows(entry, use.frets)]);
            const which = words[index] ?? 'no known voicing';
            voicingItem.append(`${which[0].toUpperCase()}${which.slice(1)}, in ${measureNumbersText(use.numbers)}:`,
                voicingList);
            list.append(voicingItem);
        }
    }
    details.append(summary, list);
    item.append(details);
    return item;
}

const DEFAULT_VOICING = 'default voicing';

/** Which of a chord's voicings one is: "default voicing", or "voicing 3" by its Chord Library number. */
function voicingWords(entry, voicing) {
    return voicing === chordPracticeVoicing(entry) ? DEFAULT_VOICING
        : `voicing ${entry.voicings.indexOf(voicing) + 1}`;
}

/** The library voicing with exactly these frets, or null. */
function libraryVoicingByFrets(entry, frets) {
    return (entry?.voicings ?? []).find(v => sameFrets(voicingFrets(v), frets)) ?? null;
}

/**
 * The same for `frets` as a progression keeps them, null being the default. Frets the library does
 * not have are given as they are: "voicing x 3 2 0 x x". Null where the library has no voicing at all.
 */
function playedVoicingWords(entry, frets) {
    const voicing = frets ? libraryVoicingByFrets(entry, frets) : chordPracticeVoicing(entry);
    if (voicing) return voicingWords(entry, voicing);
    return frets ? `voicing ${fretsText(frets)}` : null;
}

/**
 * What a chord's collapsed button adds to its name, given the words for each voicing it is played
 * in: ", voicing 3", or ", default voicing and voicing 3". '' where only the default is used, or
 * where any of them is not known.
 */
function voicingSummaryWords(words) {
    if (words.some(w => !w) || words.every(w => w === DEFAULT_VOICING)) return '';
    const listed = words.length === 1 ? words[0]
        : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
    return `, ${listed}`;
}

/** A chord's fingering as rows: the library's for `frets`, null being its default, or the frets alone. */
function playedVoicingRows(entry, frets) {
    const voicing = frets
        ? libraryVoicingByFrets(entry, frets)
        : chordPracticeVoicing(entry);
    if (voicing) return describeVoicingRows(entry, voicing);
    return [
        ...(entry?.notes?.length ? [`Notes: ${entry.notes.join(', ')}`] : []),
        frets ? `Fingering in this progression: ${describePlayedFrets(frets)}`
            : 'There is no fingering configured in the unstrung database for this chord.'
    ];
}

/**
 * The chord library keyed by the name it displays, so a chord symbol printed in a file can be
 * looked up without parsing it.
 *
 * The parser gives a root and suffix for any chord it worked out from notes, but a symbol the file
 * printed is only ever a string. Rather than teach this a chord-name grammar -- "Dm", "G7",
 * "F#m7b5", each with its own spellings -- the library's own names are matched, so exactly the
 * chords Unstrung knows how to describe are the ones that resolve, and anything else is honestly
 * unknown rather than mis-parsed.
 */
let chordsByDisplayName = null;

function libraryChordByName(name) {
    if (!chordLibrary) return null;
    if (!chordsByDisplayName) {
        chordsByDisplayName = new Map();
        for (const entry of chordLibrary.chords ?? []) {
            const display = chordDisplayName(entry);
            if (!chordsByDisplayName.has(display)) chordsByDisplayName.set(display, entry);
        }
    }
    return chordsByDisplayName.get(name) ?? null;
}

/**
 * One chord symbol of a track, as the same collapsed region chord practice uses.
 *
 * Reusing buildChordPracticeRow is the point: a chord should read the same everywhere in the app,
 * so what a player learns to listen for in the practice tool is what they get here. It needs a
 * root and suffix, which come from matching the printed name against the library, or the name
 * without its bass where the library has no slash chord: D/F# is found as D.
 *
 * Where the file gives a diagram for the chord, its fingering takes the place of the library's. Its
 * voicing is named where the library has those frets for that very chord. `standardTuning` false
 * says the track's strings are tuned otherwise, so the library's frets would be other notes.
 */
function buildTrackChordRow(chord, standardTuning) {
    const resolved = libraryChordByName(chord.name) ?? libraryChordByName(chord.name.split('/')[0]);
    const printed = `Printed ${chord.printed} time${chord.printed === 1 ? '' : 's'} in this track`;
    const exact = standardTuning ? libraryChordByName(chord.name) : null;
    const words = (chord.fingerings ?? []).map(frets => {
        const voicing = libraryVoicingByFrets(exact, frets);
        return voicing ? voicingWords(exact, voicing) : null;
    });
    // One diagram's voicing is said with the chord's name; with several, each says its own.
    const fingerings = (chord.fingerings ?? []).map((frets, i, all) => {
        const which = all.length > 1 ? ` ${i + 1}${words[i] ? `, ${words[i]}` : ''}` : '';
        return `Fingering in the file${which}: ${describePlayedFrets(frets)}`;
    });

    if (resolved && fingerings.length === 0) {
        const item = buildChordPracticeRow(resolved);
        // The summary is the file's spelling, which the library's own name may not be.
        const summary = item.querySelector('summary');
        if (summary) summary.textContent = chord.name;
        item.querySelector('ul')?.append(Object.assign(document.createElement('li'), { textContent: printed }));
        return item;
    }

    // The file's own fingering, or a symbol the library does not carry. Named anyway: the score
    // says the harmony here is this, and that is worth knowing even where we cannot show a
    // fingering.
    const item = document.createElement('li');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = chord.name + voicingSummaryWords(words);
    const list = document.createElement('ul');
    list.setAttribute('role', 'list');
    const entry = resolved ? chordLibraryEntry(resolved) : null;
    appendTextItems(list, [
        entry ? `${entry.name} - ${baseQualityLabel(entry)}${words.length === 1 && words[0] ? `, ${words[0]}` : ''}`
            : `Printed in the file as ${chord.name}`,
        ...fingerings,
        ...(entry?.notes?.length ? [`Notes: ${entry.notes.join(', ')}`] : []),
        ...(fingerings.length || entry ? [] : ['There is no chord in the unstrung database matching that name, so no notes or fingering']),
        printed
    ]);
    details.append(summary, list);
    item.append(details);
    return item;
}

/** Frets from the lowest string: "string 6, fret 3; string 5, fret 2; ...". */
function describePlayedFrets(frets) {
    return frets.map(({ string, fret }) => `string ${string}, ${fret === 0 ? 'open' : `fret ${fret}`}`).join('; ');
}

/**
 * The chord symbols a track prints, as the last row of the track's details: a collapsed region,
 * "Chord Symbols - 5", with the chords listed inside it, each collapsed too. See
 * docs/measure-practice.md.
 *
 * The chords are matched against the chord library, which may not be loaded yet. The panel is built
 * the moment a file is parsed and waiting on the library then would delay every file, so the row
 * goes in at once and its chords follow when the library arrives.
 */
function appendTrackChordSymbols(trackList, track) {
    const chords = track.chords ?? [];
    const item = document.createElement('li');
    trackList.append(item);
    if (chords.length === 0) {
        item.textContent = 'Chord Symbols - none; the file prints no chord symbols over this part';
        return;
    }

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `Chord Symbols - ${chords.length}`;
    const list = document.createElement('ul');
    list.setAttribute('role', 'list');
    details.append(summary, list);
    item.append(details);
    const fill = () => {
        for (const chord of chords) list.append(buildTrackChordRow(chord, track.tuning?.isStandard ?? true));
    };
    if (chordLibrary) {
        fill();
        return;
    }
    window.unstrung.getChordLibrary().then(library => {
        chordLibrary ??= library;
        fill();
    }, () => {
        // In a browser, a dropped connection. Opening the song again tries again, since a failed
        // fetch is not kept (finding 11 of the November review).
        const note = document.createElement('li');
        note.textContent = 'The chord library could not be loaded, so these chords cannot be listed. ' +
            'Check the connection, then open the song again.';
        list.append(note);
    });
}

// Every open progression, as { itemId, state }; each state is a player on the audio track player.
let chordPracticeStates = [];

/**
 * Strums the progression with another pattern, in place.
 *
 * Like everything in Playback Settings, it is something a player tries out: it is not an unsaved
 * change, closing does not ask about it, and saving writes the progression's own pattern, not this
 * one (state.playback). The chords and the samples stay; only the strums are laid out again, from
 * where playback is.
 */
function setChordPracticePattern(state, pattern) {
    state.playback.pattern = pattern;
    refreshChordPracticeStrumming(state);
    rebuildProgressionScore(state);
}

/**
 * Plays the progression with another feel, or straight, in place: one of FEELS' ids, or null.
 *
 * Like the pattern, it is something a player tries out: not an unsaved change, and not saved. The
 * note under the list says when the pattern or time signature leaves it nothing to do.
 */
function setChordPracticeFeel(state, feel) {
    state.playback.feel = feel || null;
    state.ui.feelSelect.value = state.playback.feel ?? '';
    refreshChordPracticeStrumming(state);
    rebuildProgressionScore(state);
}

/**
 * Plays everything again with the strum spacing or the guitar just changed.
 *
 * Every player on the audio track player, a song's track, a progression or the pattern preview, is
 * rebuilt, since the spacing is in its note times and the guitar in its recordings, and carries on from
 * the same place if playing, once it has the recordings. Bar times depend on neither, so the position in
 * seconds still holds. None counts in, unless it was still counting in, and the count of times through
 * is kept. The Chords item takes the change from its next Play.
 */
function applyPlaybackSettings() {
    // Songs, progressions and the pattern preview all play on the track player.
    for (const { state } of audioTransports) {
        if (!state?.audioTrack) continue;
        const wasPlaying = state.playing;
        const fresh = wasPlaying && pauseAudioTrackPlayback(state);
        state.audioTrack = deriveAudioTrack(state);
        state.rangeCache = null;
        if (!wasPlaying) continue;
        // Through the loading a Play does, since another guitar's samples may not be here yet.
        if (state === patternPreview.state) playPatternPreview(state, { from: state.anchorSeconds, fresh });
        else {
            playAudioTrackWhenReady(state, () => startAudioTrackPlayback(state, state.anchorSeconds, { fresh }), { quiet: true });
        }
    }
}

/** "32 seconds", "1 minute", "2 minutes 8 seconds": a length in words, to the nearest second. */
function durationInWords(totalSeconds) {
    const rounded = Math.round(totalSeconds);
    const minutes = Math.floor(rounded / 60);
    const seconds = rounded % 60;
    const unit = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    if (minutes === 0) return unit(seconds, 'second');
    return seconds === 0 ? unit(minutes, 'minute') : `${unit(minutes, 'minute')} ${unit(seconds, 'second')}`;
}

/**
 * The Length line of the Metadata list: the measures, and how long one time through takes at the
 * tempo of the moment, kept up as the tempo changes. Asked for by Joel at the end of stage 3, in
 * place of a track's About section. "Length - 8 measures, 32 seconds at 60 beats per minute".
 */
function refreshProgressionLength(state) {
    if (!state.ui.lengthItem || !state.audioTrack) return;
    const { progression, audioTrack } = state;
    // Every measure of a progression is as long as every other, whichever score is playing.
    const measureSeconds = audioTrack.totalSeconds / audioTrack.barCount;
    const made = progression.chords.length;
    let text = `Length - ${made} measures, ${durationInWords(measureSeconds * made)} at ${state.targetTempo} beats per minute`;
    // With a play order of its own, how long the whole song plays too.
    if (!isDefaultPlayOrder(progression.chords, progression.playOrder)) {
        const played = playOrderBars(progression.chords, progression.playOrder).length;
        text += `; ${played} measures in play order, ${durationInWords(measureSeconds * played)}`;
    }
    state.ui.lengthItem.textContent = text;
}

/**
 * The Time signature and Strumming lines of the Metadata list, and the note saying whether the feel
 * has any effect, all as the progression plays: "Time signature - 4/4, playing in 3/4".
 */
function refreshChordPracticeStrumming(state) {
    const { progression } = state;
    const played = playedProgression(state);
    if (state.ui.timeSignatureItem) {
        state.ui.timeSignatureItem.textContent = `Time signature - ${progression.beatsPerBar}/${progression.beatUnit}` +
            (state.playback.beatsPerBar ? `, playing in ${played.beatsPerBar}/${played.beatUnit}` : '');
    }
    state.ui.strummingItem.textContent = `Strumming - ${progressionStrummingText(played)}`;
    showFeelNote(state.ui.feelNote, played.feel, played.beatsPerBar, played.beatUnit,
        progressionPattern(played).slotsPerBeat);
}

// The Feel list, in place of the Swing checkbox since 2026-11-12 (docs/one-player.md, decision 18):
// Straight, then the six feels alphaTab knows, triplet eighths being what Swing was. The same list
// wherever a strumming pattern is chosen: the Chord Practice dialog, a progression's Playback
// Settings, the progression editor and the Strumming Patterns item. The Metronome builds its own.

/** Fills a select with Straight and the six feels; Straight's value is ''. */
function fillFeelSelect(select) {
    select.replaceChildren(...[['', 'Straight'], ...FEELS.map(f => [f.id, f.label])].map(([value, label]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        if (value === '') option.defaultSelected = true;
        return option;
    }));
}

/**
 * A Feel list in a paragraph, labelled Feel, with a note after it in the same paragraph that is
 * the list's description. The note is filled by showFeelNote, and is empty and hidden unless the
 * feel has nothing to move.
 */
function buildFeelParagraph(idPrefix, feel) {
    const paragraph = document.createElement('p');
    const select = document.createElement('select');
    select.id = uniqueControlId(idPrefix);
    fillFeelSelect(select);
    select.value = feel ?? '';
    const label = document.createElement('label');
    label.htmlFor = select.id;
    label.textContent = 'Feel';
    const note = document.createElement('span');
    note.id = uniqueControlId(`${idPrefix}-note`);
    note.hidden = true;
    select.setAttribute('aria-describedby', note.id);
    paragraph.append(label, select, ' ', note);
    return { paragraph, select, note };
}

/** Fills a "Note value that gets one beat" list with the values a time signature can have, on 4. */
function fillBeatUnitSelect(select) {
    for (const unit of BEAT_UNITS) addOption(select, String(unit), String(unit));
    // Marked as the default as well, since the Chord Practice dialog goes back to that on opening.
    [...select.options].find(option => option.value === '4').defaultSelected = true;
    select.value = '4';
}
for (const id of ['chord-practice', 'progression-editor', 'pattern']) {
    fillBeatUnitSelect(document.getElementById(`${id}-beat-unit-select`));
}

/** A time signature number from its field, held between 1 and MAX_BEATS, 4 where nothing usable is typed. */
const signatureNumber = input => Math.max(1, Math.min(MAX_BEATS, Number(input.value) || 4));

/**
 * Ties a Strumming pattern list and a Feel list to the time signature fields beside them, for a
 * dialog that has all four: the Chord Practice dialog and the progression editor. The pattern list
 * is refilled when the time signature changes, and the Feel list's note says when the time
 * signature or the pattern leaves the feel nothing to move.
 *
 * Written once since 2026-11-13; the two dialogs each had their own copy. Returns the two
 * functions, for a dialog to call as it opens or before it reads the lists.
 */
function wirePatternAndFeel({ beatsInput, beatUnitSelect, patternSelect, feelSelect, feelNote }) {
    fillFeelSelect(feelSelect);
    const showFeel = () => {
        const pattern = selectedPattern(patternSelect);
        if (!pattern) return;
        showFeelNote(feelNote, feelSelect.value,
            signatureNumber(beatsInput), signatureNumber(beatUnitSelect), pattern.slotsPerBeat);
    };
    const refreshPatterns = () => {
        fillPatternSelect(patternSelect, signatureNumber(beatsInput), signatureNumber(beatUnitSelect));
        showFeel();
    };
    patternSelect.addEventListener('change', showFeel);
    feelSelect.addEventListener('change', showFeel);
    beatsInput.addEventListener('change', refreshPatterns);
    beatUnitSelect.addEventListener('change', refreshPatterns);
    return { refreshPatterns, showFeel };
}

/** Says in a Feel list's note when the time signature or the pattern leaves the feel no effect. */
function showFeelNote(note, feel, beatsPerBar, beatUnit, slotsPerBeat) {
    const text = feelNote(feel || null, beatsPerBar, beatUnit, slotsPerBeat);
    note.textContent = text;
    note.hidden = text === '';
}

/** The practice state of the tab currently on screen, or null when another kind of tab is. */
function activeChordPracticeState() {
    const entry = chordPracticeStates.find(item => item.itemId === currentItemId);
    return entry ? entry.state : null;
}

// --- Time signature for playback ---------------------------------------------------------------
//
// A progression of one chord per measure can be played in another time signature from Playback
// Settings, without editing it: each measure keeps its chord and takes the new number of beats, so
// 3/4 means more chord changes in less time. Nothing is rewritten, the tab has no unsaved changes,
// and saving writes the time signature the progression is written in (Joel, 2026-12-08;
// docs/playback-time-signature.md). Nothing else in Playback Settings is saved either: see
// playedProgression.

/** The time signatures a progression can be played in, the same list whatever it is written in. */
const PLAYBACK_TIME_SIGNATURES = [[2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [3, 8], [6, 8], [9, 8], [12, 8]];

/**
 * Whether a progression can be played in another time signature: only where every measure has one
 * chord, so no chord can fall past the end of a shorter measure or need moving.
 */
function playbackSignatureAllowed(progression) {
    return progression.chords.every(chord => !chord.laterChords?.length);
}

/**
 * The progression as it plays: as written, with whatever Playback Settings chose in its place, the
 * time signature, pattern and feel kept in `state.playback`. `state.progression` itself is changed
 * only by the editor, so saving writes the progression as written and the editor opens on it; the
 * tempo saved is `state.writtenTempo`, not the one playing (Joel, 2026-12-08: only saving an
 * edited progression changes the file). Undefined for a song's track.
 */
function playedProgression(state) {
    const { progression, playback } = state;
    if (!progression || !playback) return progression;
    return { ...progression, ...playback };
}

/**
 * The Time signature list for Playback Settings, the written one first, or a sentence in its place
 * for a progression with a measure of more than one chord. `select` is null with the sentence.
 */
function buildPlaybackSignatureParagraph(progression) {
    const written = `${progression.beatsPerBar}/${progression.beatUnit}`;
    const paragraph = document.createElement('p');
    if (!playbackSignatureAllowed(progression)) {
        paragraph.textContent = `Time signature - ${written}. ` +
            'It can be changed for playback only when every measure has one chord.';
        return { paragraph, select: null };
    }
    const select = document.createElement('select');
    select.id = uniqueControlId('chord-practice-tab-time-signature');
    const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text });
    select.append(option('', `${written}, as written`), ...PLAYBACK_TIME_SIGNATURES
        .map(([beats, unit]) => `${beats}/${unit}`)
        .filter(signature => signature !== written)
        .map(signature => option(signature, signature)));
    const label = document.createElement('label');
    label.htmlFor = select.id;
    label.textContent = 'Time signature';
    paragraph.append(label, select);
    return { paragraph, select };
}

/**
 * Plays the progression in the time signature chosen, '' for as written, carrying on from the same
 * measure as a pattern change does (rebuildProgressionScore).
 *
 * The strumming pattern playing is kept where it fits the new measure, one of the same name for
 * the new time signature next, as All Down-Up in 4/4 becomes All Down-Up in 3/4, and Down Only
 * otherwise. Back to as written, the progression's own pattern plays again.
 */
function setProgressionPlaybackSignature(state, value) {
    const { progression } = state;
    const [beatsPerBar, beatUnit] = value
        ? value.split('/').map(Number)
        : [progression.beatsPerBar, progression.beatUnit];
    const asWritten = beatsPerBar === progression.beatsPerBar && beatUnit === progression.beatUnit;
    const playing = progressionPattern(playedProgression(state));
    fillPatternSelect(state.ui.patternSelect, beatsPerBar, beatUnit,
        asWritten ? progressionPattern(progression) : (patternFits(playing, beatsPerBar) ? playing : null));
    // The feel chosen stays; the time signature and the pattern for it are replaced, or dropped
    // back to the progression's own.
    const feel = 'feel' in state.playback ? { feel: state.playback.feel } : {};
    state.playback = asWritten
        ? feel
        : { ...feel, beatsPerBar, beatUnit, pattern: selectedPattern(state.ui.patternSelect) };
    // The tempo counts the lower number, as it does for the progression as written.
    state.quarterScale = progressionQuarterTempo(1, beatUnit);
    // A count-in of more beats than the new measure has counts it in whole.
    if (state.countInBeats !== null && state.countInBeats >= beatsPerBar) state.countInBeats = null;
    rebuildProgressionScore(state);
    showAudioTrackCountInBeats(state);
    refreshChordPracticeStrumming(state);
    refreshProgressionLength(state);
}

/** How the progression's Score is written: its pattern and feel as Playback Settings has them. */
function progressionScoreOptions(state) {
    const progression = playedProgression(state);
    return {
        tempo: state.targetTempo, pattern: progressionPattern(progression), feel: progression.feel ?? null,
        inPlayOrder: !!state.playInOrder
    };
}

/**
 * The Score the player plays, the progression as made or, while Play using play order is checked, in
 * its play order, and what is read from it: the timeline, the chords spoken, and which measure and
 * entry of the play order each bar is. In the time signature Playback Settings chose, where it chose one.
 */
function buildProgressionPlayed(state) {
    state.score = progressionScore(playedProgression(state), progressionScoreOptions(state));
    state.trackCache.clear();
    state.audioTrack = deriveAudioTrack(state);
    state.harmonies = progressionHarmonies(state.score);
    // The names are worked out again from the new Score's measures: kept, they were those of the
    // progression as made, whatever was playing (found by Joel on 2026-11-30).
    state.spokenChords = null;
    state.namedMeasures = null;
    state.playOrderBars = state.playInOrder ? playOrderBars(state.progression.chords, state.progression.playOrder) : null;
    state.rangeCache = null;
    state.speechPlan = null;
}

/**
 * Play using play order, in Measures to Play: checked, the play key plays the whole song in play order,
 * and First measure, Last measure and the Section list are disabled; unchecked, it goes back to the
 * selection. Times to play, Loop, the tempo and the count-in work as they do on a selection. As a
 * change of selection, playback stops and starts again from the top (docs/progression-sections.md,
 * Play order).
 */
function setProgressionPlayInOrder(state, on) {
    const wanted = !!on && state.sections.length > 0;
    if (!!state.playInOrder === wanted) {
        showAudioTrackSelection(state);
        return;
    }
    haltAudioTrack(state);
    state.measureAlone = null;
    state.trackPlace = null;
    if (wanted) state.selectionAsMade = { first: state.firstMeasure, last: state.lastMeasure };
    state.playInOrder = wanted;
    buildProgressionPlayed(state);
    if (wanted) {
        state.firstMeasure = 1;
        state.lastMeasure = state.audioTrack.barCount;
    } else {
        state.firstMeasure = state.selectionAsMade.first;
        state.lastMeasure = state.selectionAsMade.last;
        state.selectionAsMade = null;
    }
    armAudioTrackFromStart(state);
    showAudioTrackSelection(state);
    refreshAudioTrackSummary(state);
}

/**
 * The number of the measure bar `index` of the playing Score is, counted from 1, as the tab shows
 * it: in play order a section played again is still its own measures.
 */
function ownMeasureNumber(state, index) {
    return (state.playOrderBars?.[index]?.index ?? index) + 1;
}

/**
 * Writes the progression's Score again, for a pattern or feel changed in place, and carries on
 * from the same place: the same measure and how far into it, with no count-in and the count of
 * times through kept (docs/one-player.md, decision 6). Changed during the count-in, the count-in
 * starts again. The chords are unchanged, so the samples
 * and spoken names already loaded still serve.
 */
function rebuildProgressionScore(state) {
    const wasPlaying = state.playing;
    const fresh = wasPlaying && pauseAudioTrackPlayback(state);
    const index = measureIndexAt(state, state.anchorSeconds);
    const bar = state.audioTrack.bars[index];
    const fraction = (state.anchorSeconds - bar.startSeconds) / (bar.endSeconds - bar.startSeconds);

    const started = performance.now();
    buildProgressionPlayed(state);
    state.lastRebuildMs = performance.now() - started;

    const after = state.audioTrack.bars[index];
    state.anchorSeconds = after.startSeconds + fraction * (after.endSeconds - after.startSeconds);
    state.anchorContextTime = null;
    if (!wasPlaying) return;
    // A pattern can strike strings the last one did not, whose samples may not be loaded yet. Started
    // as a Play is, so another activity begun while they load is not stopped by this one: until
    // 2026-12-24 it was. Finding 6 of docs/unstrungApp-code-review-astra63.html.
    playAudioTrackWhenReady(state, () => startAudioTrackPlayback(state, state.anchorSeconds, { fresh }), { quiet: true });
}

/**
 * Each measure's chords as [{ name, beat }], printed and carried forward, read from the Score as a
 * song's are: the progression's spoken names come from what its saved file prints, exactly as they
 * would if the file were opened as a song.
 */
function progressionHarmonies(score) {
    return extractScoreMetadata(score).tracks[0]?.measures.map(measure => measure.harmony ?? []) ?? [];
}

/**
 * Builds the tab. Its Playback Settings and Playback Controls are a song track's, from
 * buildAudioTrackPanel, since progressions moved to the track player on 2026-11-12
 * (docs/one-player.md, stage 3): the same controls, keys and announcements, with the strumming
 * pattern and Feel after the tempo.
 *
 * The progression itself comes straight after the metadata, because it is what the tab is for.
 * The controls sit below it: they are set once and then left alone, while the chords are read
 * over and over.
 */
function buildChordPracticeTab(progression, options, file = {}) {
    const container = document.createElement('div');

    const heading = document.createElement('h2');
    container.append(heading);

    const summaryHeading = document.createElement('h3');
    summaryHeading.textContent = 'Metadata';
    container.append(summaryHeading);

    // Only what shaped this progression. Whether the names are spoken used to be listed here too,
    // but it is now a checkbox under Playback that can be changed while the tab is open, and a
    // static line saying otherwise is worse than no line at all.
    const summaryList = document.createElement('ul');
    summaryList.setAttribute('role', 'list');
    appendTextItems(summaryList, chordPracticeMetadataRows(progression));
    // Kept as its own item so saving can update it in place, without rebuilding the tab under
    // the reader.
    const savedAsItem = document.createElement('li');
    summaryList.append(savedAsItem);
    container.append(summaryList);
    // Likewise the strumming line, which the pattern list under Playback changes.
    const strummingItem = [...summaryList.children].find(item => item.textContent.startsWith('Strumming - '));

    // The progression's notes and instructions, where it has either, each under an h4: read before
    // the chords, since they say how to play them. Written as Markdown, with its headings kept at
    // level 5 or deeper, under the h4 (docs/progression-instructions.md).
    if (progression.notices || progression.instructions) {
        const notesHeading = document.createElement('h3');
        notesHeading.textContent = 'Notes and Instructions';
        container.append(notesHeading);
        for (const [name, text] of [['Notes', progression.notices], ['Instructions', progression.instructions]]) {
            if (!text) continue;
            const partHeading = document.createElement('h4');
            partHeading.textContent = name;
            const body = document.createElement('div');
            body.className = 'progression-notes';
            // markdownToHtml escapes everything first and links only http and https addresses, so
            // a shared file's text cannot add markup of its own.
            body.innerHTML = markdownToHtml(text, { headingOffset: 0, minLevel: 5 });
            container.append(partHeading, body);
        }
    }

    // Each distinct chord once, with everything known about it. This is what you study before
    // playing: the progression below repeats chords, and repeating their fingerings with them
    // would mean reading the same shape four times to get through eight measures.
    //
    // A chord played in more than one voicing is still one entry, with each voicing inside it.
    const used = new Map();
    for (const [index, measure] of progression.chords.entries()) {
        for (const chord of chordsInMeasure(measure)) {
            const name = chordDisplayName(chord);
            if (!used.has(name)) used.set(name, { chord, uses: [] });
            const { uses } = used.get(name);
            const frets = chord.frets ?? null;
            let use = uses.find(u => (frets ? sameFrets(u.frets, frets) : !u.frets));
            if (!use) uses.push(use = { frets, numbers: [], outsideKey: chord.outsideKey ?? null });
            use.numbers.push(index + 1);
        }
    }
    const distinct = [...used.values()];

    const usedHeading = document.createElement('h3');
    usedHeading.textContent = `Chords Used (${distinct.length})`;
    container.append(usedHeading);

    const usedList = document.createElement('ul');
    usedList.setAttribute('role', 'list');
    usedList.className = 'chord-progression chords-used';
    for (const { chord, uses } of distinct) usedList.append(buildChordPracticeRow(chord, uses));
    container.append(usedList);

    // The progression itself is names only. Anything more is read on every pass through it, and
    // the fingerings are already above.
    const progressionHeading = document.createElement('h3');
    progressionHeading.textContent = `Progression (${progression.chords.length} measures)`;
    container.append(progressionHeading);

    // Each measure has one button after its chords, Add measure N to selection, as a song's
    // measures have (docs/one-player.md, decision 4). No Play measure and no heading per measure:
    // this is the simpler view, and the file opened as a song has both.
    //
    // With sections, a list for each under an h4, "Chorus, measures 9 to 16", so h moves from
    // section to section as it does through a song's. Measures before the first section are under
    // "Before the first section, measures 1 to 2". Without sections, one list, as before
    // (docs/progression-sections.md).
    const lists = [];
    const measureList = (first, last) => {
        const ul = document.createElement('ul');
        ul.setAttribute('role', 'list');
        ul.className = 'chord-progression progression-list';
        for (let number = first; number <= last; number++) {
            const item = document.createElement('li');
            item.append(progressionMeasureText(progression, number - 1), ' ');
            const add = document.createElement('button');
            add.type = 'button';
            add.textContent = `Add measure ${number} to selection`;
            add.dataset.measure = String(number);
            item.append(add);
            ul.append(item);
        }
        lists.push(ul);
        return ul;
    };
    const groups = sectionGroups(progression.chords);
    if (groups.length === 0) container.append(measureList(1, progression.chords.length));
    for (const group of groups) {
        const sectionHeading = document.createElement('h4');
        sectionHeading.textContent = progressionSectionHeadingText(progression, group);
        container.append(sectionHeading, measureList(group.first, group.last));
    }

    // Straight after the list they act on. Save and Save As name their shortcuts, which work from
    // anywhere in the tab and in either screen reader mode.
    const fileActions = createButtonRow();
    const makeButton = (label, shortcut) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        if (shortcut) button.setAttribute('aria-keyshortcuts', shortcut);
        fileActions.append(button);
        return button;
    };
    const editButton = makeButton('Edit Progression');
    const saveButton = makeButton('Save Progression', 'Control+S');
    const saveAsButton = makeButton('Save Progression As', 'Control+Shift+S');
    container.append(fileActions);

    const state = newTrackPlayerState({
        progression,
        targetTempo: options.tempo,
        // What D goes back to: the tempo it opened with, until another is typed into the Tempo field.
        defaultTempo: options.defaultTempo ?? options.tempo,
        // A progression's tempo counts the time signature's lower number.
        quarterScale: progressionQuarterTempo(1, progression.beatUnit),
        // The file this progression was opened from or last saved to, and whether it has changed
        // since. A generated progression starts with neither, and is not "unsaved": it was never
        // anything but a draft, and asking about it on every close would train the answer. Without
        // file access nothing is ever unsaved: saving downloads a copy, which is not kept in step
        // with the tab, so there is nothing for "unsaved changes" to measure against.
        filePath: file.filePath ?? null,
        fileName: file.fileName ?? null,
        // A name for a progression with no file yet, such as a built-in practice progression's:
        // the tab is called by it and the Save dialog offers it, until it is saved.
        draftName: file.draftName ?? null,
        dirty: file.dirty === true && hasFileAccess,
        metronome: options.metronome,
        countIn: options.countIn,
        countInEachPass: options.countInEachPass,
        // Null for the whole measure, as a track keeps it.
        countInBeats: options.countInBeats && options.countInBeats < progression.beatsPerBar ? options.countInBeats : null,
        timesToPlay: options.timesToPlay,
        loop: options.loop,
        // For the Section dropdown in Measures to Play, as a song's track has it.
        sections: sectionSpans(progression.chords),
        // Whether the whole song plays in play order, and then the selection it goes back to and
        // each bar's own measure and entry of the play order (setProgressionPlayInOrder).
        playInOrder: options.playInOrder === true && sectionSpans(progression.chords).length > 0,
        selectionAsMade: null,
        playOrderBars: null,
        // What Playback Settings plays in place of the progression's own: any of beatsPerBar and
        // beatUnit, pattern, and feel. None of it is saved, and an edit opens the tab again as
        // written (playedProgression).
        playback: {},
        // The tempo saving writes: the one the progression opened or was made with. The Tempo field
        // changes only targetTempo.
        writtenTempo: options.writtenTempo ?? options.tempo,
        media: true
    });
    if (state.playInOrder) state.selectionAsMade = { first: 1, last: progression.chords.length };
    buildProgressionPlayed(state);
    state.lastMeasure = state.audioTrack.barCount;
    state.announce = text => announceAudioTrack(state, text);

    // Before the pattern, whose list follows it. Not an edit either: see setProgressionPlaybackSignature.
    const signature = buildPlaybackSignatureParagraph(progression);

    // The same list as the Chord Practice dialog's, to try patterns on the progression as it
    // plays. Not an edit: see setChordPracticePattern.
    const patternParagraph = document.createElement('p');
    const patternSelect = document.createElement('select');
    patternSelect.id = uniqueControlId('chord-practice-tab-pattern');
    fillPatternSelect(patternSelect, progression.beatsPerBar, progression.beatUnit, progressionPattern(progression));
    const patternLabel = document.createElement('label');
    patternLabel.htmlFor = patternSelect.id;
    patternLabel.textContent = 'Strumming pattern';
    patternParagraph.append(patternLabel, patternSelect);

    // Straight after the pattern, since it is about how the pattern is played. The note is the
    // list's description, and is there only when the feel has nothing to move.
    const feel = buildFeelParagraph('chord-practice-tab-feel', progression.feel);

    state.ui = {
        heading, savedAsItem, strummingItem, editButton, saveButton, progressionHeading,
        patternSelect, feelSelect: feel.select, feelNote: feel.note, timeSignatureSelect: signature.select,
        timeSignatureItem: [...summaryList.children].find(item => item.textContent.startsWith('Time signature - ')),
        lengthItem: [...summaryList.children].find(item => item.textContent.startsWith('Length - '))
    };
    // Measures to Play with First and Last measure, and the Section dropdown where the progression
    // has sections (docs/one-player.md, decision 3; docs/progression-sections.md).
    const panel = buildAudioTrackPanel(state, {
        afterTempo: [signature.paragraph, patternParagraph, feel.paragraph], about: false
    });
    container.append(panel.container);
    for (const list of lists) {
        list.addEventListener('click', event => {
            const button = event.target.closest('button[data-measure]');
            if (button) addMeasureToSelection(state, Number(button.dataset.measure));
        });
    }

    refreshChordPracticeNames(state);
    refreshChordPracticeStrumming(state);
    // On by default for a progression, where a song's is off (docs/one-player.md, decision 5).
    if (options.speak) {
        if (spokenNamesSupported) setAudioTrackSpeak(state, true);
        else showAudioTrackSpeakUnavailable(state, SPOKEN_NAMES_MISSING);
    }

    feel.select.addEventListener('change', () => setChordPracticeFeel(state, feel.select.value));
    editButton.addEventListener('click', () => openProgressionEditor({ state }));
    saveButton.addEventListener('click', () => saveChordPractice(state));
    saveAsButton.addEventListener('click', () => saveChordPractice(state, { saveAs: true }));
    patternSelect.addEventListener('change',
        () => setChordPracticePattern(state, selectedPattern(patternSelect)));
    signature.select?.addEventListener('change',
        () => setProgressionPlaybackSignature(state, signature.select.value));

    return { container, state };
}

/**
 * How to practise a progression, as opposed to what it is: tempo, repeats, metronome, speech.
 *
 * From the chord practice dialog when it was the way in, so a tempo set there applies to a saved
 * progression opened from it too. From the dialog's declared defaults otherwise, which is what a
 * progression opened from the Tools menu gets.
 */
function chordPracticePlaybackOptions({ fromDialog = true } = {}) {
    const value = input => (fromDialog ? input.value : input.defaultValue);
    const checked = input => (fromDialog ? input.checked : input.defaultChecked);
    const timesWanted = Number(value(chordPracticeRepeatInput));
    return {
        tempo: Math.max(AUDIO_TRACK_MIN_BPM,
            Math.min(AUDIO_TRACK_MAX_BPM, Number(value(chordPracticeTempoInput)) || DEFAULT_TEMPO)),
        // The voice and volume are not here: the player reads them from Settings, and both follow
        // Settings in an open tab (scheduleAudioTrackSpeech, applyChordVoice).
        speak: checked(chordPracticeSpeakCheckbox) && spokenNamesSupported === true,
        metronome: checked(chordPracticeMetronomeCheckbox),
        // Not in the dialog. On to begin with, as a track's is: playing along from a standing
        // start is what it is for.
        countIn: true,
        countInEachPass: checked(chordPracticeCountInEachPassCheckbox),
        // Null for the whole measure, which is what the tab takes it as: then a saved progression
        // opened from the dialog in another time signature is counted in whole too.
        countInBeats: fromDialog && Number(chordPracticeCountInBeatsInput.value) < Number(chordPracticeCountInBeatsInput.max)
            ? Number(chordPracticeCountInBeatsInput.value) : null,
        // Times to play and Loop, as a track has them (docs/one-player.md, decision 1).
        timesToPlay: Number.isFinite(timesWanted)
            ? Math.max(AUDIO_TRACK_MIN_TIMES, Math.min(AUDIO_TRACK_MAX_TIMES, Math.round(timesWanted))) : 1,
        loop: checked(chordPracticeLoopCheckbox)
    };
}

/**
 * The chord library, whether speech is available, and the voice settings.
 *
 * Everything a chord practice tab needs before it can be built. The dialog used to be the only way
 * to a tab, so it fetched these as it opened; a saved progression can now be opened straight from
 * the menu, so this is shared.
 */
async function ensureChordPracticeReady() {
    chordLibrary ??= await window.unstrung.getChordLibrary();
    await ensureSpokenNamesSupported();
    const settings = await window.unstrung.getSettings();
    chordVoiceSettings = readChordVoiceSettings(settings);
    ownStrummingPatterns = Array.isArray(settings.strummingPatterns) ? settings.strummingPatterns : [];
}

/**
 * A progression in the one shape every chord practice tab is built from.
 *
 * `fresh` marks one straight from the generator, which alone knows its cadence and why each
 * borrowed chord was borrowed. Anything else -- opened from a file, edited, made by hand -- has
 * only its chords, so which of them lie outside the key is worked out from their notes.
 */
function prepareProgression({
    key, mode, beatsPerBar, beatUnit, chords, origin, fresh = false,
    level = null, cadence = null, borrowing = null, borrowedCount = 0, pattern = null, feel = null, swing = false,
    notices = '', instructions = '', playOrder = null
}) {
    const prepared = {
        key, mode, beatsPerBar, beatUnit, origin, fresh, level, cadence, borrowing, borrowedCount,
        // One of FEELS' ids, or null for straight. `swing`, from anything still giving one, is
        // triplet eighths.
        feel: feel || (swing === true ? 'triplet8th' : null),
        // Markdown: notes, shown as Notes, and how to play it, '' for none
        // (docs/progression-instructions.md).
        notices: cleanScoreText(notices),
        instructions: cleanScoreText(instructions)
    };
    // The strumming pattern, kept only where it fits the time signature.
    prepared.pattern = progressionPattern({ beatsPerBar, pattern });
    if (fresh) {
        prepared.chords = chords;
        return prepared;
    }
    // How the whole song is played, as section names, where it is not every section once in order
    // (docs/progression-sections.md, Play order).
    const order = keptPlayOrder(chords, playOrder);
    if (order) prepared.playOrder = order;
    const keyClasses = keyPitchClasses(progressionModel, mode, key);
    const outsideKey = chord => (isChordInKey(chord, keyClasses) ? null : `${key} ${mode}`);
    prepared.chords = chords.map(chord => ({
        root: chord.root,
        suffix: chord.suffix,
        // Its voicing's frets, only where that is not the chord library's default
        // (docs/chord-voicings-in-progressions.md).
        ...(chord.frets ? { frets: chord.frets } : {}),
        outsideKey: outsideKey(chord),
        // The name of the section starting at this measure (docs/progression-sections.md).
        ...(chord.section ? { section: chord.section } : {}),
        // Its section's strumming pattern, on the measure starting it, and the measure's own, where
        // they fit (docs/strumming-patterns-and-metronome.md, Step 1).
        ...(chord.section && patternFits(chord.sectionPattern, beatsPerBar) ? { sectionPattern: chord.sectionPattern } : {}),
        ...(patternFits(chord.pattern, beatsPerBar) ? { pattern: chord.pattern } : {}),
        ...(chord.laterChords?.length ? {
            laterChords: chord.laterChords.map(later => ({
                root: later.root, suffix: later.suffix, beat: later.beat, outsideKey: outsideKey(later),
                ...(later.frets ? { frets: later.frets } : {})
            }))
        } : {})
    }));
    return prepared;
}

function progressionLevelName(levelId) {
    return progressionModel.levels.find(level => level.id === levelId)?.name ?? null;
}

/**
 * The Metadata list, minus the Saved as line, which the tab keeps up to date itself.
 *
 * A fresh progression reports what the generator decided. Anything else reports how many of its
 * chords are outside the key, since the cadence and the borrowing setting stop being true the
 * moment a chord is changed. How it was made is kept in the file but not listed: it is one more
 * line to read on every visit, and says nothing about how to play it.
 */
function chordPracticeMetadataRows(progression) {
    const rows = [`Key - ${progression.key} ${progression.mode}`];
    const levelName = progression.level ?? progressionLevelName(progression.origin?.levelId);
    const made = progression.origin?.made ?? 'hand';

    if (progression.fresh) {
        rows.push(
            `Level - ${levelName}`,
            `Time signature - ${progression.beatsPerBar}/${progression.beatUnit}`,
            `Strumming - ${progressionStrummingText(progression)}`,
            `Length - ${progression.chords.length} measures`,
            ...[sectionsMetadataLine(progression.chords)].filter(Boolean),
            `Ends with - ${progression.cadence ?? 'no cadence available in this key'}`,
            `Chords from outside the key - ${progression.borrowing ?? 'stay in the key'}` +
                (progression.borrowedCount > 0 ? `, ${progression.borrowedCount} used` : ''));
        return rows;
    }

    if (made !== 'hand' && levelName) rows.push(`Level - ${levelName}`);
    const outside = progression.chords.flatMap(chordsInMeasure)
        .filter(chord => chord.outsideKey || chord.borrowed).length;
    rows.push(
        `Time signature - ${progression.beatsPerBar}/${progression.beatUnit}`,
        `Strumming - ${progressionStrummingText(progression)}`,
        `Length - ${progression.chords.length} measures`,
        // Only where there are sections: "Sections - Intro, Verse 1, Chorus". Then the play order,
        // only where it is not every section once, in order.
        ...[sectionsMetadataLine(progression.chords),
            playOrderMetadataLine(progression.chords, progression.playOrder)].filter(Boolean),
        `Chords from outside the key - ${outside === 0 ? 'none' : outside}`);
    return rows;
}

/**
 * Tells the main process whether closing the window would lose anything: a tab with unsaved
 * changes, or the progression editor being open. The editor counts whenever it is open, rather than
 * once something is typed, so this need not follow every keystroke; whether it holds changes is
 * worked out when the window is closing, by `editorHasChanges`.
 */
function syncUnsavedProgressions() {
    window.unstrung.setUnsavedProgressions(chordPracticeStates.some(entry => entry.state.dirty) || editorDialog.open);
}

/**
 * Puts the tab's name everywhere it is shown: heading, list of open items, window title, Saved as
 * line, and the unsaved marker on the Progression heading too, which is where the chords are read
 * and so where a change is most likely to have been noticed.
 *
 * A saved progression is named by its file, which is the name chosen for it; an unsaved one by its
 * key, as before. Unsaved changes are said in the name itself, so they are heard on arriving at
 * the tab rather than only on trying to leave it.
 */
function refreshChordPracticeNames(state) {
    const title = state.fileName ?? state.draftName ?? `${state.progression.key} ${state.progression.mode}`;
    const marker = state.dirty ? ' (unsaved changes)' : '';
    state.ui.progressionHeading.textContent =
        `Progression (${state.progression.chords.length} measures${state.dirty ? ', unsaved changes' : ''})`;
    state.ui.savedAsItem.textContent = state.fileName ? `Saved as - ${state.fileName}` : 'Not saved';
    state.ui.savedAsItem.hidden = !hasFileAccess;
    if (state.item) setItemLabel(state.item, `Practice - ${title}`, marker);
    // After the item, whose name has a number where another open item is called the same.
    state.ui.heading.textContent = `Chord ${state.item?.label ?? `Practice - ${title}${marker}`}`;
    syncUnsavedProgressions();
}

/** Opens a progression in a new tab and moves there. */
function openChordPracticeTab(progression, options, file = {}) {
    const { container, state } = buildChordPracticeTab(progression, options, file);
    const entry = { itemId: null, state };
    const item = createOpenItem('', container, {
        kind: 'chord-practice',
        onClose: () => {
            dropAudioTransport(entry.state.transport);
            clearMediaSession(entry.state);
            chordPracticeStates = chordPracticeStates.filter(item => item !== entry);
            syncUnsavedProgressions();
        },
        // Looked up through the entry, since editing replaces the state the tab started with.
        confirmClose: () => confirmDiscardChordPractice(entry.state, 'closing')
    });
    entry.itemId = item.id;
    entry.state.item = item;
    chordPracticeStates.push(entry);
    refreshChordPracticeNames(state);
    showItem(item.id, { focusContent: true });
    return entry;
}

/**
 * Puts an edited progression into the tab it came from.
 *
 * The tab is rebuilt rather than patched: the chord list, the Chords Used regions and the audio all
 * derive from the chords, and building them again is the only way to be sure none is left over.
 * How it was being played carries across -- tempo, repeats, metronome, speech -- and so does the
 * file it belongs to. Playback stops, since the audio it was playing no longer exists.
 *
 * `writtenTempo`, from the editor, is the tempo saved with it. Where it differs from the tempo
 * saved before, the tab plays at it and D goes back to it; otherwise the tempo playing is kept.
 */
function replaceChordPracticeProgression(entry, progression, { dirty, writtenTempo = entry.state.writtenTempo }) {
    const old = entry.state;
    const changed = writtenTempo !== old.writtenTempo;
    const options = {
        tempo: changed ? writtenTempo : old.targetTempo, defaultTempo: changed ? writtenTempo : old.defaultTempo,
        writtenTempo, speak: old.speak,
        metronome: old.metronome, countIn: old.countIn, countInEachPass: old.countInEachPass,
        countInBeats: old.countInBeats, timesToPlay: old.timesToPlay, loop: old.loop,
        playInOrder: old.playInOrder
    };
    const { container, state } = buildChordPracticeTab(progression, options,
        { filePath: old.filePath, fileName: old.fileName, draftName: old.draftName, dirty });
    // Only now that the new one is built, so a failure leaves the old one playable.
    dropAudioTransport(old.transport);
    clearMediaSession(old);
    state.item = old.item;
    entry.state = state;
    old.item.panelEl.replaceChildren(container);
    refreshChordPracticeNames(state);
    return state;
}

// --- Progressions as songs -------------------------------------------------------------------
// A progression is saved as a song: alphaTex, the plain-text score notation alphaTab reads and
// writes, with the tempo and the strumming pattern in it. The player never sees the format; see
// docs/strumming-patterns-and-metronome.md.

const PROGRESSION_FILE_EXTENSION = 'atex';

/** The progression's strumming pattern, or a downstroke on every beat where it has none that fits. */
function progressionPattern(progression) {
    const pattern = progression.pattern;
    // One measure long or several, filling whole measures.
    if (patternFits(pattern, progression.beatsPerBar)) return pattern;
    return everyBeatDown(progression.beatsPerBar);
}

/**
 * The pattern as the Metadata list and the pattern lists say it: its name where it is a built-in
 * one or one of the player's own, then the strokes, which are what a player needs to play along.
 * "Old Faithful: D - D U - U D U".
 */
function strummingPatternLabel(pattern, beatsPerBar, beatUnit) {
    const text = formatPatternText(pattern);
    const builtIn = namedPatternLike(pattern, beatsPerBar, beatUnit, ownStrummingPatterns);
    return builtIn ? `${builtIn.name}: ${builtIn.text}` : text;
}

/** "Old Faithful: D - D U - U D U", followed by the feel where it has one that moves anything. */
function progressionPatternLabel(progression) {
    const label = strummingPatternLabel(progressionPattern(progression), progression.beatsPerBar, progression.beatUnit);
    const feel = FEELS.find(f => f.id === progressionFeel(progression));
    return feel ? `${label}, ${feel.label.charAt(0).toLowerCase()}${feel.label.slice(1)}` : label;
}

/**
 * The Metadata list's Strumming line, after "Strumming - ": the progression's pattern and feel, then
 * each section with a pattern of its own and the measures with theirs, where there are any.
 * "Old Faithful: D - D U - U D U; Chorus, Eighth-Note Downs: D D D D D D D D; other patterns in
 * measures 9 to 12" (docs/strumming-patterns-and-metronome.md, Step 1).
 */
function progressionStrummingText(progression) {
    return progressionPatternLabel(progression) + layeredStrummingText(progression.chords,
        progressionPattern(progression), progression.beatsPerBar, progression.beatUnit, ownStrummingPatterns);
}

/**
 * ", strumming Boom-Chicka" for a measure, counted from 0, with a pattern of its own that differs
 * from its section's or the progression's; '' for any other. A pattern without a name gives its
 * strokes. In the tab's Progression list, Where Am I and the editor's Measures list alike.
 */
function measureStrummingWords(chords, index, base, beatsPerBar, beatUnit) {
    const own = ownPatternShown(chords, index, base, beatsPerBar);
    if (!own) return '';
    // A pattern of several measures names the one this measure plays: "Folk Eight part 2".
    const part = patternMeasures(own) > 1 ? patternPartAt(chords, index, base, beatsPerBar) : 0;
    return `, strumming ${measurePatternWords(own, part, beatsPerBar, beatUnit, ownStrummingPatterns)}`;
}

/** A measure in the tab's Progression list: "C", or "C, strumming Boom-Chicka" with its own pattern. */
function progressionMeasureText(progression, index) {
    return formatMeasureChords(chordsInMeasure(progression.chords[index])) + measureStrummingWords(progression.chords,
        index, progressionPattern(progression), progression.beatsPerBar, progression.beatUnit);
}

/** A section's heading in the tab: "Chorus, measures 9 to 16", then ", strumming Eighth-Note Downs" where it has its own. */
function progressionSectionHeadingText(progression, group) {
    const text = sectionGroupText(group);
    if (!group.name) return text;
    const own = sectionPatternShown(progression.chords, group.first - 1, progressionPattern(progression), progression.beatsPerBar);
    return own ? `${text}, strumming ${patternName(own, progression.beatsPerBar, progression.beatUnit, ownStrummingPatterns)}` : text;
}

/** The feel the progression is played with: its own, where its pattern has pairs for it to move. */
function progressionFeel(progression) {
    const feel = progression.feel ?? null;
    return feelApplies(feel, progression.beatUnit, progressionPattern(progression).slotsPerBeat) ? feel : null;
}

/**
 * Fills a strumming pattern list with the patterns for a time signature, keeping the one chosen
 * where the new time signature has it too, by name, and the first, Down Only, otherwise.
 *
 * `current` is a pattern to offer as well when it is not a built-in one: a progression opened
 * from a file may strum something of its own. Each option's value is its place in `patterns`,
 * which the list keeps for reading back.
 */
function fillPatternSelect(select, beatsPerBar, beatUnit, current = null) {
    const previous = select.patterns?.[Number(select.value)]?.name;
    // Without any too fast to write in the time signature, as four strokes a beat are in 4/16.
    const patterns = patternsFor(beatsPerBar, beatUnit, ownStrummingPatterns)
        .filter(p => !BEAT_UNITS.includes(beatUnit) || slotsCanBeWritten(p.slotsPerBeat, beatUnit));
    let chosen = previous ? patterns.findIndex(p => p.name === previous) : 0;
    if (patternFits(current, beatsPerBar)) {
        const builtIn = namedPatternLike(current, beatsPerBar, beatUnit, ownStrummingPatterns);
        if (builtIn) chosen = patterns.findIndex(p => p.name === builtIn.name);
        else {
            patterns.push({ name: null, slotsPerBeat: current.slotsPerBeat, slots: current.slots, measures: current.measures });
            chosen = patterns.length - 1;
        }
    }
    select.patterns = patterns;
    select.replaceChildren(...patterns.map((pattern, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = pattern.name ? `${pattern.name}: ${pattern.text}` : `From this progression: ${formatPatternText(pattern)}`;
        return option;
    }));
    select.value = String(Math.max(0, chosen));
}

/** The pattern chosen in a list filled by fillPatternSelect. */
function selectedPattern(select) {
    const pattern = select.patterns?.[Number(select.value)];
    if (!pattern) return null;
    // `measures` only for a pattern of several, as a pattern of one has always been written.
    return { slotsPerBeat: pattern.slotsPerBeat, slots: pattern.slots,
        ...(patternMeasures(pattern) > 1 ? { measures: patternMeasures(pattern) } : {}) };
}

/**
 * The alphaTex a saved file holds: the sections written out in play order, each time with its
 * \section, and an entry played more than once inside repeat signs with its count, so the file is
 * plain alphaTex any program plays as meant. Throws only on a program error.
 */
function progressionFileText(progression, tempo) {
    return progressionTex(progression, {
        tempo, pattern: progressionPattern(progression), feel: progression.feel ?? null, inPlayOrder: true, repeatSigns: true
    });
}

/**
 * A progression written as alphaTex with the pattern and feel given, its measures as made or, with
 * `inPlayOrder`, in play order: every time written out, for the player, which does not follow
 * repeats, or with `repeatSigns`, as saved. Throws only on a program error.
 */
function progressionTex(progression, { tempo, pattern, swing = false, feel = null, inPlayOrder = false, repeatSigns = false }) {
    const song = songFromProgression(progression, { library: chordLibrary, tempo, pattern, swing, feel, inPlayOrder, repeatSigns });
    const written = songToAlphaTex(song);
    if (written.error) throw new Error(`measure ${written.measure}: ${written.error}`);
    return written.text;
}

/**
 * A progression as the Score the audio track player plays: written as saving writes it, then read
 * by alphaTab, so it plays exactly as the saved file does when opened as a song.
 */
function progressionScore(progression, options) {
    return importAlphaTex(progressionTex(progression, options));
}

function importAlphaTex(text) {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(text, new alphaTab.Settings());
    return importer.readScore();
}

/**
 * Reads a saved progression's text into the shape chord practice is built from.
 *
 * alphaTex is read by alphaTab and then into measures, and must come out as one chord a measure
 * with one pattern throughout, which is all chord practice can show yet. Returns { progression } or
 * { error }, the error worded to follow "Could not open name:".
 */
function readProgressionFile(text) {
    let score;
    try {
        score = importAlphaTex(text);
    } catch (error) {
        const { message, line, column } = alphaTexError(error);
        return { error: line === null ? `it could not be read: ${message}`
            : `it could not be read at line ${line}, column ${column}: ${message}` };
    }
    // The player's own patterns too, so a run matching one of several measures reads as it.
    return progressionFromSong(readSongFromScore(score, { library: chordLibrary }),
        { library: chordLibrary, maxMeasures: MAX_MEASURES, own: ownStrummingPatterns });
}

/**
 * The name the Save dialog offers: key, measures, level, borrowing. "Am-60-intermediate-occasional".
 *
 * The key is written as its tonic chord, so A minor is "Am" and C major is "C". A progression made
 * by hand has no level or borrowing setting, so it ends in "hand" instead: "Am-8-hand".
 */
function suggestedProgressionName(progression) {
    const key = chordDisplayName({
        root: progression.key, suffix: progression.mode === 'minor' ? 'minor' : 'major'
    });
    const parts = [key, progression.chords.length];
    const { levelId, borrowingId } = progression.origin ?? {};
    if (levelId) parts.push(levelId, borrowingId ?? 'none');
    else parts.push('hand');
    return parts.join('-');
}

/**
 * Saves the tab's progression, returning whether it was saved.
 *
 * Save writes over the file the tab came from without asking where; Save As, and the first save of
 * anything, open the system's Save dialog in the progressions folder. In a browser without the File
 * System Access API both download a copy instead.
 */
async function saveChordPractice(state, { saveAs = false } = {}) {
    // Pressed again while the first save is under way.
    if (state.saving) return false;
    let result;
    state.saving = true;
    try {
        // As written: nothing chosen in Playback Settings is saved (playedProgression).
        const text = progressionFileText(state.progression, state.writtenTempo);
        const tooLarge = tooLargeToSave(text, MAX_PROGRESSION_FILE_BYTES);
        if (tooLarge) {
            state.announce(`Not saved: ${tooLarge}. Shorten its notes or instructions, then save again.`);
            return false;
        }
        result = await window.unstrung.saveProgression({
            text,
            filePath: saveAs ? null : state.filePath,
            suggestedName: state.fileName ?? state.draftName ?? suggestedProgressionName(state.progression)
        });
    } catch (error) {
        // A browser opens its Save dialog only straight from a key press or click. If it refused,
        // Control+S is the way in: it always reaches the page as a real key press.
        state.announce(error?.name === 'SecurityError'
            ? 'The browser would not open its Save dialog. Press ctrl+s to save instead.'
            : `Could not save: ${error.message}`);
        return false;
    } finally {
        state.saving = false;
    }
    if (!result) {
        state.announce('Not saved.');
        return false;
    }
    // Edited while it was being saved: the file is the progression's, and the edit is not in it.
    const edited = chordPracticeStates.find(entry => entry.itemId === state.item?.id)?.state;
    if (edited && edited !== state) {
        edited.filePath = result.filePath;
        edited.fileName = result.name;
        refreshChordPracticeNames(edited);
        edited.announce(`Saved as ${result.name}, without the changes made since.`);
        return false;
    }
    state.filePath = result.filePath;
    state.fileName = result.name;
    state.dirty = false;
    refreshChordPracticeNames(state);
    // The file holds the sections in the order they are first played, without any the play order
    // leaves out, and opens so; the tab is put the same way, so it never looks different after
    // reopening than before closing (docs/progression-sections.md, Play order).
    const reordered = reorderAsSaved(state);
    const after = reordered?.state ?? state;
    const note = reordered?.note ?? '';
    if (result.downloaded) {
        // A browser without the File System Access API: a copy, wherever the browser keeps downloads.
        after.announce(`Downloaded ${result.name}.${PROGRESSION_FILE_EXTENSION}. ` +
            `Open Saved Progression can open it from your downloads.${note}`);
    } else {
        after.announce(`Saved as ${result.name}.` + (result.insideFolder ? '' :
            ' That is outside the progressions folder, so Open Saved Progression will not list it.') + note);
    }
    return true;
}

/**
 * After saving, puts the tab's sections in the order the saved file opens with: those before the
 * first section, then each section in the order the play order first plays it, without the ones it
 * leaves out. Returns null where that is the order already, otherwise { state, note }: the tab's new
 * state, rebuilt as an edit rebuilds it, and what to add to the Saved message. Focus, where it was in
 * the tab, goes to the new Save Progression button.
 */
function reorderAsSaved(state) {
    const { progression } = state;
    const order = firstPlayedOrder(progression.chords, progression.playOrder);
    if (order.length === progression.chords.length && order.every((index, i) => index === i)) return null;
    const entry = chordPracticeStates.find(item => item.state === state);
    if (!entry) return null;
    const left = sectionsLeftOut(progression.chords, progression.playOrder);
    const moved = order.some((index, i) => i > 0 && index < order[i - 1]);
    const hadFocus = state.item?.panelEl.contains(document.activeElement);
    const next = replaceChordPracticeProgression(entry, prepareProgression({
        ...progression, chords: order.map(index => progression.chords[index])
    }), { dirty: false });
    if (hadFocus) next.ui.saveButton.focus();
    const parts = [];
    if (left.length > 0) {
        parts.push(`${namesText(left)}, left out of the play order, ${left.length === 1 ? 'is' : 'are'} no longer in the progression.`);
    }
    if (moved) parts.push('The sections are now in the order they are first played.');
    return { state: next, note: parts.map(part => ` ${part}`).join('') };
}

// Control+S and Control+Shift+S save the chord practice tab in front. With a modifier they reach
// the page in either screen reader mode, unlike the bare transport keys.
document.addEventListener('keydown', event => {
    if (!event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== 's') return;
    if (document.querySelector('dialog[open]')) return;
    const state = activeChordPracticeState();
    if (!state) return;
    event.preventDefault();
    saveChordPractice(state, { saveAs: event.shiftKey });
});

async function generateChordPractice() {
    const [key, mode] = chordPracticeKeySelect.value.split('|');
    // The lower number is how the signature is written, not how it plays: the tempo is already
    // counted in beats, so 6/8 at 90 is ninety eighth notes a minute.
    const beatsPerBar = signatureNumber(chordPracticeBeatsInput);
    const beatUnit = signatureNumber(chordPracticeBeatUnitSelect);
    const levelId = chordPracticeLevelSelect.value;
    const borrowingId = chordPracticeBorrowingSelect.value;

    const generated = generateProgression(progressionModel, {
        key,
        mode,
        levelId,
        borrowingId,
        chordCount: Math.max(2, Math.min(256, Number(chordPracticeCountInput.value) || 8)),
        noHeldChords: chordPracticeNoHeldCheckbox.checked,
        library: chordLibrary
    });

    if (generated.warning || generated.chords.length === 0) {
        chordPracticeStatus.textContent = generated.warning ?? 'Nothing could be generated.';
        return;
    }

    const options = chordPracticePlaybackOptions({ fromDialog: true });
    // The list is refilled when the time signature fields change, but those can be typed in and
    // Generate pressed without leaving them, so it is refilled here before being read.
    chordPracticeStrumming.refreshPatterns();
    const progression = prepareProgression({
        ...generated, beatsPerBar, beatUnit, fresh: true,
        origin: { made: 'generated', levelId, borrowingId },
        pattern: selectedPattern(chordPracticePatternSelect),
        feel: chordPracticeFeelSelect.value || null
    });

    // Focus goes to the new tab, not back to whatever opened the dialog.
    chordPracticeDialogOpener = null;
    chordPracticeDialog.close();
    openChordPracticeTab(progression, options);
    setStatus(`Generated ${progression.chords.length} measures in ` +
        `${progression.key} ${progression.mode}.`);
}

chordPracticeLevelSelect.addEventListener('change', chordPracticeRefreshKeys);
chordPracticeGenerateButton.addEventListener('click', generateChordPractice);
chordPracticeCancelButton.addEventListener('click', () => chordPracticeDialog.close());

chordPracticeDialog.addEventListener('close', () => {
    if (chordPracticeDialogOpener && typeof chordPracticeDialogOpener.focus === 'function') {
        chordPracticeDialogOpener.focus();
    }
    chordPracticeDialogOpener = null;
});

/**
 * Puts every field back to the value the markup declares.
 *
 * A dialog that remembers is a trap when one of the things it remembers is invisible in its
 * effect. Nothing here is a preference -- these describe one progression -- so the dialog opens
 * ready to describe the next one.
 *
 * Read from the markup rather than listed here, so a default changed in the HTML cannot drift
 * from what this restores.
 */
function resetChordPracticeDialog() {
    const dialog = chordPracticeDialog;
    for (const input of dialog.querySelectorAll('input')) {
        if (input.type === 'checkbox' || input.type === 'radio') input.checked = input.defaultChecked;
        else input.value = input.defaultValue;
    }
    for (const select of dialog.querySelectorAll('select')) {
        // Key and level are filled in from data, so the markup declares no default for them;
        // falling back to the first option is what an untouched select would have shown.
        const declared = [...select.options].find(option => option.defaultSelected);
        select.value = (declared ?? select.options[0])?.value ?? '';
    }
    // The key list depends on the level, which has just been put back.
    chordPracticeRefreshKeys();
    // And the patterns on the time signature. Forgetting the last choice puts Down Only first.
    chordPracticePatternSelect.patterns = null;
    chordPracticeStrumming.refreshPatterns();
    chordPracticeRefreshCountInBeats();
    showChordPracticeCountInBeats();
}

// The dialog's Strumming pattern and Feel lists, kept in step with its time signature.
const chordPracticeFeelSelect = document.getElementById('chord-practice-feel-select');
const chordPracticeStrumming = wirePatternAndFeel({
    beatsInput: chordPracticeBeatsInput, beatUnitSelect: chordPracticeBeatUnitSelect,
    patternSelect: chordPracticePatternSelect, feelSelect: chordPracticeFeelSelect,
    feelNote: document.getElementById('chord-practice-feel-note')
});

/**
 * Number of Beats to Count In runs from 1 to the beats in a measure. A new time signature counts
 * in the whole measure again.
 */
function chordPracticeRefreshCountInBeats() {
    const beatsPerBar = signatureNumber(chordPracticeBeatsInput);
    chordPracticeCountInBeatsInput.max = String(beatsPerBar);
    chordPracticeCountInBeatsInput.value = String(beatsPerBar);
}
chordPracticeBeatsInput.addEventListener('change', chordPracticeRefreshCountInBeats);

// Held between 1 and the beats in a measure, as the tab's is.
chordPracticeCountInBeatsInput.addEventListener('change', () => {
    const most = Number(chordPracticeCountInBeatsInput.max);
    const wanted = Number(chordPracticeCountInBeatsInput.value);
    chordPracticeCountInBeatsInput.value = String(
        Number.isFinite(wanted) && wanted >= 1 ? Math.min(most, Math.round(wanted)) : most);
});

// The dialog's playback settings are labelled and ranged as the tab's are, from one table; index.html
// leaves these labels empty and the two ranges out.
(function labelChordPracticePlaybackSettings() {
    const label = (input, text) => { chordPracticeDialog.querySelector(`label[for="${input.id}"]`).textContent = text; };
    label(chordPracticeTempoInput, PLAYBACK_SETTING_LABELS.tempo);
    label(chordPracticeRepeatInput, PLAYBACK_SETTING_LABELS.times);
    label(chordPracticeLoopCheckbox, PLAYBACK_SETTING_LABELS.loop);
    label(chordPracticeCountInEachPassCheckbox, PLAYBACK_SETTING_LABELS.countInEachPass);
    label(chordPracticeCountInBeatsInput, PLAYBACK_SETTING_LABELS.countInBeats);
    label(chordPracticeMetronomeCheckbox, PLAYBACK_SETTING_LABELS.metronome);
    label(chordPracticeSpeakCheckbox, PLAYBACK_SETTING_LABELS.speak);
    chordPracticeTempoInput.min = String(AUDIO_TRACK_MIN_BPM);
    chordPracticeTempoInput.max = String(AUDIO_TRACK_MAX_BPM);
    chordPracticeRepeatInput.min = String(AUDIO_TRACK_MIN_TIMES);
    chordPracticeRepeatInput.max = String(AUDIO_TRACK_MAX_TIMES);
})();

async function openChordPracticeDialog() {
    chordPracticeDialogOpener = document.activeElement;
    chordPracticeStatus.textContent = '';

    // Which voice and how loud live in Settings; this dialog only decides whether to speak.
    await ensureChordPracticeReady();

    if (chordPracticeLevelSelect.options.length === 0) {
        for (const level of progressionModel.levels) {
            const option = document.createElement('option');
            option.value = level.id;
            option.textContent = level.name;
            chordPracticeLevelSelect.append(option);
        }
    }
    if (chordPracticeBorrowingSelect.options.length === 0) {
        for (const tier of progressionModel.borrowing.tiers) {
            const option = document.createElement('option');
            option.value = tier.id;
            option.textContent = tier.name;
            if (tier.id === 'occasional') option.defaultSelected = true;
            chordPracticeBorrowingSelect.append(option);
        }
    }
    // Rebuilds the key list on the way through, so this covers the first open too.
    resetChordPracticeDialog();

    chordPracticeSpeakCheckbox.disabled = !spokenNamesSupported;
    // Checked by default, but not when it cannot be: a box read as checked and unavailable says
    // the names will be spoken when they will not.
    if (!spokenNamesSupported) chordPracticeSpeakCheckbox.checked = false;
    // Said only when something is wrong: it is why the checkbox is unavailable.
    chordPracticeSpeechNote.textContent = spokenNamesSupported
        ? '' : SPOKEN_NAMES_MISSING;
    chordPracticeSpeechNote.hidden = spokenNamesSupported;

    chordPracticeDialog.showModal();
    chordPracticeDialog.focus();
}

// --- Strumming Patterns -------------------------------------------------------------------------
// The patterns that ship with unstrung and the player's own, in one item opened from the menu:
// play any of them, make new ones, copy a built-in one to change it, edit and delete the player's
// own, and export or import them as a text file. Built-in patterns cannot be changed, so a name
// always means the same strokes. See docs/strumming-patterns-and-metronome.md.

// Play in the Strumming Patterns item and the pattern dialog: a short progression, two measures of
// each chord, round and round until Pause, with the metronome on the beats.
const PATTERN_PREVIEW_CHORDS = [
    { root: 'G', suffix: 'major' }, { root: 'C', suffix: 'major' },
    { root: 'D', suffix: 'major' }, { root: 'F', suffix: 'major' }
];
const PATTERN_PREVIEW_MEASURES_EACH = 2;
const PATTERN_PREVIEW_TEMPO = DEFAULT_TEMPO;

let strummingPatternsItemId = null;
let strummingPatternsUi = null;

/** Every pattern the item lists, built-in then the player's own, by time signature. */
function allListedPatterns() {
    const builtInSignatures = [...new Set(BUILT_IN_PATTERNS.map(p => p.timeSignature))];
    const ownOnly = [...new Set(ownStrummingPatterns.map(p => p.timeSignature))]
        .filter(signature => !builtInSignatures.includes(signature))
        .sort((a, b) => {
            const [aBeats, aUnit] = a.split('/').map(Number);
            const [bBeats, bUnit] = b.split('/').map(Number);
            return aUnit - bUnit || aBeats - bBeats;
        });
    const listed = [];
    for (const signature of [...builtInSignatures, ...ownOnly]) {
        const [beatsPerBar, beatUnit] = signature.split('/').map(Number);
        for (const pattern of patternsFor(beatsPerBar, beatUnit, ownStrummingPatterns)) {
            listed.push({ ...pattern, timeSignature: signature, beatsPerBar, beatUnit });
        }
    }
    return listed;
}

// The Play button that is playing, if any, and the player it plays on. Only one plays at a time,
// the item's or the dialog's. `token` tells a start still loading whether it has been overtaken.
const patternPreview = { button: null, state: null, token: 0 };
// The feel the Strumming Patterns item plays its patterns with, one of FEELS' ids or null for
// straight, kept while the item is closed. It was a Swing checkbox until 2026-11-12.
let strummingPatternsFeel = null;

function setPreviewButton(button, playing) {
    button.textContent = playing ? 'Pause' : 'Play';
    button.setAttribute('aria-pressed', String(playing));
}

/** Stops the pattern preview, and puts its button back to Play. */
function stopPatternPreview() {
    patternPreview.token++;
    if (patternPreview.state) dropAudioTransport(patternPreview.state.transport);
    patternPreview.state = null;
    if (patternPreview.button) setPreviewButton(patternPreview.button, false);
    patternPreview.button = null;
}

/**
 * Plays a pattern on G, C, D and F, two measures each, at DEFAULT_TEMPO with the metronome on the
 * beats, round and round until stopped. `button` is the Play button, which reads Pause while it
 * plays.
 *
 * On the audio track player since 2026-11-12 (docs/one-player.md, decision 19): the eight measures
 * are written as a progression is saved and played with Loop on and no count-in, so the preview
 * sounds as a progression with that pattern does. Like everything that
 * makes sound, it plays on its own (stopOtherActivities).
 */
async function startPatternPreview(button, pattern, beatsPerBar, { beatUnit = null, feel = null } = {}) {
    stopPatternPreview();
    stopOtherActivities(patternPreview);
    patternPreview.button = button;
    setPreviewButton(button, true);
    const myToken = patternPreview.token;
    // Asked for in the press, since a phone only lets sound start from one.
    getSharedAudioContext();

    await ensureChordPracticeReady();
    if (myToken !== patternPreview.token) return;
    const unit = beatUnit ?? 4;
    const progression = {
        key: 'G', mode: 'major', beatsPerBar, beatUnit: unit,
        chords: PATTERN_PREVIEW_CHORDS.flatMap(chord => Array(PATTERN_PREVIEW_MEASURES_EACH).fill(chord))
    };
    // With a feel only where the caller gives the time signature and asks for one: the Strumming
    // Patterns item and the pattern dialog both follow the item's Feel list.
    let score;
    try {
        score = progressionScore(progression, { tempo: PATTERN_PREVIEW_TEMPO, pattern, feel });
    } catch {
        const problem = progressionProblem({ ...progression, pattern }, { library: chordLibrary, pattern, feel });
        stopPatternPreview();
        announcePatternPreview(button, problem?.field === 'beatUnit' ? BEAT_UNIT_ERROR
            : `That pattern is too fast to play in ${beatsPerBar}/${unit}.`);
        return;
    }
    const state = newTrackPlayerState({
        score,
        targetTempo: PATTERN_PREVIEW_TEMPO,
        quarterScale: progressionQuarterTempo(1, unit),
        metronome: true,
        countIn: false,
        countInArmed: false,
        loop: true,
        ui: { playButton: button }
    });
    state.audioTrack = deriveAudioTrack(state);
    state.lastMeasure = state.audioTrack.barCount;
    patternPreview.state = state;
    await playPatternPreview(state);
}

/** Loads the preview's samples and starts it, unless it has been stopped by then, or says why it cannot play. */
async function playPatternPreview(state, { from = 0, fresh = false } = {}) {
    // Again where the guitar was changed meanwhile.
    let track;
    do {
        track = state.audioTrack;
        await loadAudioTrackSamples(state);
        if (state !== patternPreview.state) return;
    } while (state.audioTrack !== track);
    const problem = selectionProblem(state, { loaded: true });
    if (problem) {
        const { button } = patternPreview;
        stopPatternPreview();
        announcePatternPreview(button, problem);
        return;
    }
    startAudioTrackPlayback(state, from, { fresh });
}

/** Says why a preview cannot play, where its Play button is: the pattern dialog, or the item. */
function announcePatternPreview(button, message) {
    if (button === patternPlayButton) announceLiveRegion(patternStatus, message);
    else strummingPatternsUi?.announce(message);
}

/** Play and Pause in one button: starts the preview from this button, or stops it. */
function togglePatternPreview(button, pattern, beatsPerBar, options = {}) {
    if (patternPreview.button === button) {
        stopPatternPreview();
        return false;
    }
    startPatternPreview(button, pattern, beatsPerBar, options);
    return true;
}

/** Keeps the player's patterns, and refills every list that offers them. Throws where they cannot be kept. */
async function saveOwnStrummingPatterns(patterns) {
    ownStrummingPatterns = await window.unstrung.saveStrummingPatterns(patterns);
    for (const { state } of chordPracticeStates) {
        const played = playedProgression(state);
        fillPatternSelect(state.ui.patternSelect, played.beatsPerBar, played.beatUnit, progressionPattern(played));
        refreshChordPracticeStrumming(state);
    }
    refreshMetronomePatterns();
}

/** What the item says about the pattern chosen in its list. */
function describeListedPattern(pattern) {
    const words = `In words: ${describeStrummingPattern(pattern.slots, pattern.slotsPerBeat, patternMeasures(pattern))}.`;
    return pattern.own ? `One of yours. ${words}` : `${pattern.about} ${words}`;
}

/**
 * Fills the item's two lists, time signatures and then that time signature's patterns, and
 * chooses a pattern: the one named by `choose` ({ timeSignature, name }) where given, else the one
 * chosen before, else the first of the time signature shown, else Down Only in 4/4.
 *
 * Two plain dropdowns rather than one list box grouped by time signature: NVDA read the list box
 * as a run of "clickable" items, named its groups only at their first item, and in focus mode its
 * arrows went nowhere. See docs/screen-reader-findings.md.
 */
function renderStrummingPatternList(choose = null) {
    const ui = strummingPatternsUi;
    if (!ui) return;
    const before = chosenListedPattern();
    const wanted = choose
        ?? (before ? { timeSignature: before.timeSignature, name: before.name } : null)
        ?? (ui.signatureSelect.value ? { timeSignature: ui.signatureSelect.value, name: null } : null);
    ui.all = allListedPatterns();

    const signatures = [...new Set(ui.all.map(p => p.timeSignature))];
    ui.signatureSelect.replaceChildren(...signatures.map(signature => {
        const option = document.createElement('option');
        option.value = signature;
        option.textContent = signature;
        return option;
    }));
    ui.signatureSelect.value = signatures.includes(wanted?.timeSignature) ? wanted.timeSignature : signatures[0];
    fillListedPatterns(wanted?.name ?? null);
}

/** Fills the Pattern list for the time signature chosen, choosing `name` where it is there. */
function fillListedPatterns(name = null) {
    const ui = strummingPatternsUi;
    ui.patterns = ui.all.filter(p => p.timeSignature === ui.signatureSelect.value);
    ui.list.replaceChildren(...ui.patterns.map((pattern, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = `${pattern.name}: ${pattern.text}${pattern.own ? ', yours' : ''}`;
        return option;
    }));
    const found = name ? ui.patterns.findIndex(p => p.name === name) : -1;
    ui.list.value = String(Math.max(0, found));
    ui.about.textContent = describeListedPattern(ui.patterns[Number(ui.list.value)]);
    ui.showFeel?.();
}

function chosenListedPattern() {
    return strummingPatternsUi?.patterns?.[Number(strummingPatternsUi.list.value)] ?? null;
}

async function openStrummingPatternsItem() {
    // Only ever one, like the chord library.
    const existing = openItems.find(item => item.id === strummingPatternsItemId);
    if (existing) {
        showItem(existing.id);
        strummingPatternsUi?.signatureSelect.focus();
        return;
    }
    await ensureChordPracticeReady();

    const container = document.createElement('div');
    const heading = document.createElement('h2');
    heading.textContent = 'Strumming Patterns';
    container.append(heading);

    const listHeading = document.createElement('h3');
    listHeading.textContent = 'Patterns';
    container.append(listHeading);

    // The time signature first, then the patterns in it, as the Chord Practice dialog asks.
    const signatureParagraph = document.createElement('p');
    const signatureSelect = document.createElement('select');
    signatureSelect.id = uniqueControlId('strumming-patterns-time-signature');
    const signatureLabel = document.createElement('label');
    signatureLabel.htmlFor = signatureSelect.id;
    signatureLabel.textContent = 'Time signature';
    signatureParagraph.append(signatureLabel, signatureSelect);
    container.append(signatureParagraph);

    const listParagraph = document.createElement('p');
    const list = document.createElement('select');
    list.id = uniqueControlId('strumming-patterns-list');
    const listLabel = document.createElement('label');
    listLabel.htmlFor = list.id;
    listLabel.textContent = 'Pattern';
    listParagraph.append(listLabel, list);
    container.append(listParagraph);

    // Not a description on the list, which would be read every time it is reached; it is here,
    // after it, for reading when wanted.
    const about = document.createElement('p');
    container.append(about);

    // For hearing a pattern with a feel. It is not part of a pattern: a progression says which feel
    // it has, so this is kept only while unstrung is open.
    const feel = buildFeelParagraph('strumming-patterns-feel', strummingPatternsFeel);
    container.append(feel.paragraph);
    const previewOptions = pattern => ({ beatUnit: pattern.beatUnit, feel: feel.select.value || null });
    const showFeel = () => {
        const pattern = chosenListedPattern();
        if (pattern) showFeelNote(feel.note, feel.select.value, pattern.beatsPerBar, pattern.beatUnit, pattern.slotsPerBeat);
    };

    const actions = createButtonRow();
    const makeButton = (row, label) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        row.append(button);
        return button;
    };
    const playButton = makeButton(actions, 'Play');
    const newButton = makeButton(actions, 'New Pattern');
    const copyButton = makeButton(actions, 'Copy to My Patterns');
    const editButton = makeButton(actions, 'Edit');
    const deleteButton = makeButton(actions, 'Delete');
    container.append(actions);

    const exchangeHeading = document.createElement('h3');
    exchangeHeading.textContent = 'Export and Import';
    container.append(exchangeHeading);
    const exchange = createButtonRow();
    const exportButton = makeButton(exchange, 'Export My Patterns');
    const importButton = makeButton(exchange, 'Import Patterns');
    container.append(exchange);

    const status = document.createElement('p');
    status.setAttribute('aria-live', 'polite');
    const problems = document.createElement('ul');
    problems.setAttribute('role', 'list');
    problems.hidden = true;
    container.append(status, problems);

    const item = createOpenItem('Strumming Patterns', container, {
        kind: 'strumming-patterns',
        onClose: () => {
            stopPatternPreview();
            strummingPatternsUi = null;
            strummingPatternsItemId = null;
        }
    });
    strummingPatternsItemId = item.id;
    const announce = text => announceLiveRegion(status, text);
    strummingPatternsUi = { signatureSelect, list, about, status, problems, announce, showFeel, all: [], patterns: null };
    renderStrummingPatternList();

    // Choosing another pattern while it plays switches to that one, so patterns can be compared
    // by ear without pressing Play each time.
    const playChosenIfPlaying = () => {
        const pattern = chosenListedPattern();
        if (pattern && patternPreview.button === playButton) {
            startPatternPreview(playButton, pattern, pattern.beatsPerBar, previewOptions(pattern));
        }
    };
    signatureSelect.addEventListener('change', () => {
        fillListedPatterns();
        playChosenIfPlaying();
    });
    list.addEventListener('change', () => {
        const pattern = chosenListedPattern();
        if (pattern) about.textContent = describeListedPattern(pattern);
        showFeel();
        playChosenIfPlaying();
    });
    feel.select.addEventListener('change', () => {
        strummingPatternsFeel = feel.select.value || null;
        showFeel();
        playChosenIfPlaying();
    });
    playButton.setAttribute('aria-pressed', 'false');
    playButton.addEventListener('click', () => {
        const pattern = chosenListedPattern();
        if (!pattern) return;
        if (togglePatternPreview(playButton, pattern, pattern.beatsPerBar, previewOptions(pattern))) announce(`Playing ${pattern.name}.`);
    });
    newButton.addEventListener('click', () => {
        const pattern = chosenListedPattern();
        openPatternDialog({ beatsPerBar: pattern?.beatsPerBar ?? 4, beatUnit: pattern?.beatUnit ?? 4 });
    });
    copyButton.addEventListener('click', () => {
        const pattern = chosenListedPattern();
        if (!pattern) return;
        openPatternDialog({
            name: `${pattern.name} (copy)`, beatsPerBar: pattern.beatsPerBar, beatUnit: pattern.beatUnit, text: pattern.text
        });
    });
    editButton.addEventListener('click', () => {
        const pattern = chosenListedPattern();
        if (!pattern) return;
        if (!pattern.own) {
            announce(`${pattern.name} is built in. Copy to My Patterns makes one you can change.`);
            return;
        }
        openPatternDialog({
            editing: ownStrummingPatterns.find(p => p.timeSignature === pattern.timeSignature && p.name === pattern.name),
            name: pattern.name, beatsPerBar: pattern.beatsPerBar, beatUnit: pattern.beatUnit, text: pattern.text
        });
    });
    deleteButton.addEventListener('click', async () => {
        const pattern = chosenListedPattern();
        if (!pattern) return;
        if (!pattern.own) {
            announce(`${pattern.name} is built in, and stays.`);
            return;
        }
        const index = strummingPatternsUi.patterns.indexOf(pattern);
        const next = strummingPatternsUi.patterns[index + 1] ?? strummingPatternsUi.patterns[index - 1];
        try {
            await saveOwnStrummingPatterns(ownStrummingPatterns.filter(p =>
                !(p.timeSignature === pattern.timeSignature && p.name === pattern.name)));
        } catch (error) {
            announce(`Could not delete ${pattern.name}: ${error.message}.`);
            return;
        }
        renderStrummingPatternList(next ? { timeSignature: next.timeSignature, name: next.name } : null);
        announce(`Deleted ${pattern.name}.`);
    });
    exportButton.addEventListener('click', async () => {
        if (ownStrummingPatterns.length === 0) {
            announce('You have no patterns of your own to export yet.');
            return;
        }
        const text = formatPatternFile(ownStrummingPatterns);
        const tooLarge = tooLargeToSave(text, MAX_PATTERN_FILE_BYTES);
        if (tooLarge) {
            announce(`Not exported: ${tooLarge}.`);
            return;
        }
        let result;
        try {
            result = await window.unstrung.exportStrummingPatterns({ text, suggestedName: 'unstrung strumming patterns' });
        } catch (error) {
            announce(`Could not export: ${error.message}`);
            return;
        }
        if (!result) { announce('Not exported.'); return; }
        const count = ownStrummingPatterns.length;
        announce(`${result.downloaded ? 'Downloaded' : 'Exported'} ${count} ${count === 1 ? 'pattern' : 'patterns'} as ${result.name}.`);
    });
    importButton.addEventListener('click', async () => {
        let file;
        try {
            file = await window.unstrung.importStrummingPatterns();
        } catch (error) {
            announce(`Could not import: ${error.message}.`);
            return;
        }
        if (!file) return;
        const merged = mergeImportedPatterns(ownStrummingPatterns, file.text);
        try {
            if (merged.added > 0) await saveOwnStrummingPatterns(merged.own);
        } catch (error) {
            announce(`Could not import: ${error.message}.`);
            return;
        }
        renderStrummingPatternList();

        const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
        const parts = [`Imported ${plural(merged.added, 'pattern', 'patterns')} from ${file.name}.`];
        if (merged.skipped) parts.push(`${plural(merged.skipped, 'was', 'were')} already here.`);
        const notes = [
            ...merged.renamed.map(r => ({ line: r.line, text: `kept as ${r.to}, since ${r.from} is already a pattern with other strokes` })),
            ...merged.problems.map(p => ({ line: p.line, text: p.reason }))
        ].sort((a, b) => a.line - b.line);
        if (notes.length) parts.push(`${plural(notes.length, 'line needs', 'lines need')} a note, listed next.`);
        problems.replaceChildren(...notes.map(note => {
            const li = document.createElement('li');
            li.textContent = `Line ${note.line}: ${note.text}.`;
            return li;
        }));
        problems.hidden = notes.length === 0;
        announce(parts.join(' '));
    });

    showItem(item.id);
    signatureSelect.focus();
}

// The dialog for making, copying and editing a pattern of the player's own.
const patternDialog = document.getElementById('pattern-dialog');
const patternDialogHeadingName = document.getElementById('pattern-dialog-heading-name');
const patternNameInput = document.getElementById('pattern-name-input');
const patternBeatsInput = document.getElementById('pattern-beats-input');
const patternBeatUnitSelect = document.getElementById('pattern-beat-unit-select');
const patternStrokesInput = document.getElementById('pattern-strokes-input');
const patternReadback = document.getElementById('pattern-readback');
const patternStatus = document.getElementById('pattern-status');
const patternEditor = { editing: null, opener: null };

/** The dialog's strokes read as a pattern for its time signature, or why they cannot be. */
function patternDialogStrokes() {
    const beatsPerBar = Number(patternBeatsInput.value);
    const read = parseStrummingPattern(patternStrokesInput.value);
    if (read.error) return { error: read.error };
    // Up to four measures, with a bar line between them.
    const fit = fitStrokes(read, beatsPerBar);
    if (fit.error) return { error: fit.error };
    return { pattern: fit.pattern, beatsPerBar };
}

function updatePatternReadback() {
    if (!patternStrokesInput.value.trim()) {
        patternReadback.textContent = '';
        return;
    }
    const result = patternDialogStrokes();
    patternReadback.textContent = result.error
        ? `Not yet a pattern: ${result.error}`
        : `In words: ${describeStrummingPattern(result.pattern.slots, result.pattern.slotsPerBeat, patternMeasures(result.pattern))}.`;
}

/**
 * Opens the pattern dialog. With `editing`, one of the player's own patterns, it changes that one;
 * otherwise it makes a new one, starting from the name, time signature and strokes given.
 */
function openPatternDialog({ editing = null, name = '', beatsPerBar = 4, beatUnit = 4, text = '' } = {}) {
    patternEditor.editing = editing;
    patternEditor.opener = document.activeElement;
    patternDialogHeadingName.textContent = editing ? 'Edit Strumming Pattern' : 'New Strumming Pattern';
    patternNameInput.value = name;
    patternBeatsInput.value = String(beatsPerBar);
    patternBeatUnitSelect.value = String(beatUnit);
    patternStrokesInput.value = text;
    patternStatus.textContent = '';
    updatePatternReadback();
    patternDialog.showModal();
    patternNameInput.focus();
}

for (const input of [patternStrokesInput, patternBeatsInput, patternBeatUnitSelect]) {
    input.addEventListener('input', updatePatternReadback);
}

const patternPlayButton = document.getElementById('pattern-play-button');
patternPlayButton.addEventListener('click', () => {
    // Pause works whatever the field holds; Play needs strokes that make a pattern.
    if (patternPreview.button === patternPlayButton) {
        stopPatternPreview();
        return;
    }
    const result = patternDialogStrokes();
    if (result.error) {
        announceLiveRegion(patternStatus, result.error);
        patternStrokesInput.focus();
        return;
    }
    // With the feel the Strumming Patterns item's Feel list has, since the dialog opens from it.
    startPatternPreview(patternPlayButton, result.pattern, result.beatsPerBar,
        { beatUnit: Number(patternBeatUnitSelect.value), feel: strummingPatternsFeel });
});

document.getElementById('pattern-save-button').addEventListener('click', async () => {
    const checked = checkOwnPattern({
        name: patternNameInput.value,
        beatsPerBar: Number(patternBeatsInput.value),
        beatUnit: Number(patternBeatUnitSelect.value),
        text: patternStrokesInput.value
    }, { own: ownStrummingPatterns, replacing: patternEditor.editing });
    if (checked.error) {
        announceLiveRegion(patternStatus, checked.error);
        ({
            name: patternNameInput, timeSignature: patternBeatsInput, beatUnit: patternBeatUnitSelect,
            strokes: patternStrokesInput
        })[checked.field]?.focus();
        return;
    }
    const kept = patternEditor.editing
        ? ownStrummingPatterns.map(p => (p === patternEditor.editing ? checked.pattern : p))
        : [...ownStrummingPatterns, checked.pattern];
    try {
        await saveOwnStrummingPatterns(kept);
    } catch (error) {
        // The dialog stays open with everything typed, so Save can be tried again.
        announceLiveRegion(patternStatus, `Not saved: ${error.message}. The pattern is still here, to save again.`);
        return;
    }
    // Back to the list, on the pattern just saved.
    patternEditor.opener = strummingPatternsUi?.list ?? patternEditor.opener;
    patternDialog.close();
    renderStrummingPatternList({ timeSignature: checked.pattern.timeSignature, name: checked.pattern.name });
    strummingPatternsUi?.announce(`Saved ${checked.pattern.name}.`);
});

document.getElementById('pattern-cancel-button').addEventListener('click', () => patternDialog.close());

patternDialog.addEventListener('close', () => {
    if (patternPreview.button === patternPlayButton) stopPatternPreview();
    if (patternEditor.opener?.isConnected) patternEditor.opener.focus();
    patternEditor.opener = null;
    patternEditor.editing = null;
});

// --- Metronome ---------------------------------------------------------------------------------
// An item of its own, opened from the menu: clicks in the rhythm of a strumming pattern, built-in
// or the player's own, at a chosen tempo and volume. Which slots click, and how loud, comes from
// metronomeClicks in src/shared/metronome.mjs. See docs/strumming-patterns-and-metronome.md.
//
// Clicks are laid out on the audio clock a little ahead, as the pattern preview does, but slot by
// slot rather than a whole round at a time: tempo and pattern change while it plays, and a change
// takes effect from the next slot or beat, cancelling only what was laid out after it.

// How far ahead clicks are laid out, and how often more are added. The lead covers a timer held
// back to once a second, as a browser does to a page in a background tab.
const METRONOME_LEAD_SECONDS = 1.5;
const METRONOME_TICK_MS = 200;
// From pressing Start to the first click, so the first one is not cut short.
const METRONOME_START_DELAY_SECONDS = 0.1;
// A change takes effect no sooner than this after it is made: a click due sooner is already on its
// way and is left alone.
const METRONOME_CHANGE_MARGIN_SECONDS = 0.03;
// Volume changes glide this fast, so a change while a click sounds does not crackle.
const METRONOME_VOLUME_GLIDE_SECONDS = 0.01;

const metronome = {
    itemId: null,
    ui: null,
    playing: false,
    tempo: METRONOME_DEFAULT_TEMPO,
    // What Default Tempo goes back to: the tempo last typed into the Tempo field, or the starting
    // tempo before anything is typed. Faster and Slower leave it alone.
    defaultTempo: METRONOME_DEFAULT_TEMPO,
    volume: METRONOME_DEFAULT_VOLUME,
    // The chosen pattern, as { timeSignature, name }, kept while the item is closed.
    chosen: { timeSignature: '4/4', name: 'Down Only' },
    // The feel the clicks are played with, one of FEELS' ids or null for straight, kept while the
    // item is closed and lasting until unstrung closes. It was a Swing checkbox until 2026-11-12.
    feel: null,
    // The pattern being played: its clicks and grid.
    grid: null,
    anchor: null,
    nextSlot: 0,
    master: null,
    sources: [],
    timer: null
};

/** The pattern chosen in the item, from allListedPatterns, or null. */
function chosenMetronomePattern() {
    const ui = metronome.ui;
    return ui?.patterns?.[Number(ui.patternSelect.value)] ?? null;
}

/**
 * The clicks and grid of a listed pattern. A pattern of several measures clicks them in turn:
 * `slotsPerCycle` is all of them, and `slotsPerMeasure` one measure, by which a change of pattern
 * keeps its place in the measure (regridMetronome).
 */
function metronomeGrid(pattern) {
    const clicks = metronomeClicks(pattern);
    return {
        clicks, timeSignature: pattern.timeSignature, beatsPerBar: pattern.beatsPerBar, beatUnit: pattern.beatUnit,
        slotsPerBeat: pattern.slotsPerBeat, slotsPerMeasure: clicks.length / patternMeasures(pattern),
        slotsPerCycle: clicks.length, measures: patternMeasures(pattern)
    };
}

/**
 * Fills the item's two lists, time signatures and then that time signature's patterns, keeping
 * the pattern chosen where it is still there. As the Strumming Patterns item does.
 */
function fillMetronomeLists() {
    const ui = metronome.ui;
    ui.all = allListedPatterns();
    const signatures = [...new Set(ui.all.map(p => p.timeSignature))];
    ui.signatureSelect.replaceChildren(...signatures.map(signature => {
        const option = document.createElement('option');
        option.value = signature;
        option.textContent = signature;
        return option;
    }));
    ui.signatureSelect.value = signatures.includes(metronome.chosen.timeSignature)
        ? metronome.chosen.timeSignature : signatures[0];
    fillMetronomePatterns(metronome.chosen.name);
}

/** Fills the Strumming pattern list for the time signature chosen, choosing `name` where it is there. */
function fillMetronomePatterns(name = null) {
    const ui = metronome.ui;
    ui.patterns = ui.all.filter(p => p.timeSignature === ui.signatureSelect.value);
    ui.patternSelect.replaceChildren(...ui.patterns.map((pattern, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = `${pattern.name}: ${pattern.text}${pattern.own ? ', yours' : ''}`;
        return option;
    }));
    const found = name ? ui.patterns.findIndex(p => p.name === name) : -1;
    ui.patternSelect.value = String(Math.max(0, found));
    metronomePatternChosen();
}

/** Takes up the pattern now chosen in the list: says what it clicks, and plays it if playing. */
function metronomePatternChosen() {
    const pattern = chosenMetronomePattern();
    if (!pattern) return;
    metronome.chosen = { timeSignature: pattern.timeSignature, name: pattern.name };
    const grid = metronomeGrid(pattern);
    metronome.ui.about.textContent = describeMetronomeClicks(grid.clicks, grid.slotsPerBeat, grid.measures);
    const before = metronome.grid;
    metronome.grid = grid;
    showMetronomeFeelNote();
    if (!metronome.playing || !before) return;
    const context = getSharedAudioContext();
    reanchorMetronome(regridMetronome(metronome.anchor, context.currentTime + METRONOME_CHANGE_MARGIN_SECONDS,
        before, grid, metronomeSlotSeconds(metronome.tempo, grid.slotsPerBeat),
        { sameSignature: before.timeSignature === grid.timeSignature }));
}

/** Plays one click, { sound, strong }, through the metronome's own volume. */
function scheduleMetronomeStrokeClick(context, at, click) {
    const source = context.createBufferSource();
    source.buffer = metronomeToneBuffer(metronomeClickTone(click));
    const gain = context.createGain();
    gain.gain.value = metronomeClickGain(click);
    source.connect(gain).connect(metronome.master);
    source.start(at);
    return { source, at, endsAt: at + METRONOME_CLICK_SECONDS };
}

/** Lays out the clicks due in the next little while, then comes back to lay out more. */
function scheduleMetronomeAhead() {
    metronome.timer = null;
    if (!metronome.playing) return;
    const context = getSharedAudioContext();
    const now = context.currentTime;
    const until = now + METRONOME_LEAD_SECONDS;
    const { clicks, slotsPerCycle } = metronome.grid;
    // Only what is still to sound is kept, so a long session does not pile up finished sources.
    metronome.sources = metronome.sources.filter(entry => entry.endsAt > now);
    for (;;) {
        const slotAt = metronomeSlotTime(metronome.anchor, metronome.nextSlot);
        if (slotAt >= until) break;
        // Through every measure of the pattern, then round again.
        const slotInMeasure = metronomeSlotInMeasure(metronome.nextSlot, slotsPerCycle);
        const click = clicks[slotInMeasure];
        // The second of a pair clicks where the feel puts it; the slots stay even.
        const at = slotAt + metronomeFeelDelay(slotInMeasure, metronome.grid, metronome.anchor.slotSeconds, metronome.feel);
        // A slot already past, after a stalled timer, is skipped rather than played late.
        if (click && at >= now) metronome.sources.push(scheduleMetronomeStrokeClick(context, at, click));
        metronome.nextSlot++;
    }
    metronome.timer = setTimeout(scheduleMetronomeAhead, METRONOME_TICK_MS);
}

/** Carries on from a new anchor: what was laid out from its time on is cancelled and laid out again. */
function reanchorMetronome(anchor) {
    const cancelFrom = anchor.time - 1e-6;
    for (const entry of metronome.sources) {
        if (entry.at >= cancelFrom) {
            try { entry.source.stop(); } catch { /* already finished */ }
        }
    }
    metronome.sources = metronome.sources.filter(entry => entry.at < cancelFrom);
    metronome.anchor = anchor;
    metronome.nextSlot = anchor.slot;
    clearTimeout(metronome.timer);
    scheduleMetronomeAhead();
}

function setMetronomeButton(playing) {
    const button = metronome.ui?.startButton;
    if (!button) return;
    button.textContent = playing ? 'Stop' : 'Start';
    button.setAttribute('aria-pressed', String(playing));
}

function startMetronome() {
    if (metronome.playing || !metronome.grid) return;
    const context = getSharedAudioContext();
    const master = context.createGain();
    master.gain.value = metronomeVolumeGain(metronome.volume);
    master.connect(context.destination);
    metronome.master = master;
    metronome.sources = [];
    metronome.playing = true;
    metronome.anchor = {
        time: context.currentTime + METRONOME_START_DELAY_SECONDS, slot: 0,
        slotSeconds: metronomeSlotSeconds(metronome.tempo, metronome.grid.slotsPerBeat)
    };
    metronome.nextSlot = 0;
    setMetronomeButton(true);
    scheduleMetronomeAhead();
}

function stopMetronome() {
    if (!metronome.playing) return;
    metronome.playing = false;
    clearTimeout(metronome.timer);
    metronome.timer = null;
    const context = sharedAudioContext;
    if (context && metronome.master) {
        const now = context.currentTime;
        const gain = metronome.master.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(0, now + METRONOME_VOLUME_GLIDE_SECONDS);
        for (const entry of metronome.sources) {
            try { entry.source.stop(now + METRONOME_VOLUME_GLIDE_SECONDS); } catch { /* already finished */ }
        }
    }
    metronome.master = null;
    metronome.sources = [];
    setMetronomeButton(false);
}

function announceMetronome(text) {
    if (metronome.ui) announceLiveRegion(metronome.ui.announce, text);
}

function toggleMetronome() {
    if (metronome.playing) {
        stopMetronome();
        announceMetronome('Stopped.');
    } else {
        stopOtherActivities(metronome);
        startMetronome();
        announceMetronome(`Started, ${metronome.tempo} BPM.`);
    }
}

/** Sets the tempo, carrying on from the next slot when playing. */
function setMetronomeTempo(tempo) {
    metronome.tempo = tempo;
    if (metronome.ui) metronome.ui.tempoInput.value = String(tempo);
    if (!metronome.playing) return;
    const context = getSharedAudioContext();
    reanchorMetronome(retimeMetronome(metronome.anchor, context.currentTime + METRONOME_CHANGE_MARGIN_SECONDS,
        metronomeSlotSeconds(tempo, metronome.grid.slotsPerBeat)));
}

/** The note under the Feel list: said only when the pattern leaves the feel nothing to move. */
function showMetronomeFeelNote() {
    const note = metronome.ui?.feelNote;
    const grid = metronome.grid;
    if (!note || !grid) return;
    note.textContent = feelNote(metronome.feel, grid.beatsPerBar, grid.beatUnit, grid.slotsPerBeat);
    note.hidden = note.textContent === '';
}

/** Plays the clicks with another feel, carrying on from the next slot when playing. */
function setMetronomeFeel(feel) {
    metronome.feel = feel || null;
    showMetronomeFeelNote();
    if (!metronome.playing) return;
    const context = getSharedAudioContext();
    reanchorMetronome(retimeMetronome(metronome.anchor, context.currentTime + METRONOME_CHANGE_MARGIN_SECONDS,
        metronome.anchor.slotSeconds));
}

/** Faster or Slower: one step, saying the new tempo, or that it is already as far as it goes. */
function stepMetronomeTempo(delta) {
    const tempo = clampMetronomeTempo(metronome.tempo + delta);
    if (tempo === metronome.tempo) {
        announceMetronome(`${tempo} BPM is the ${delta > 0 ? 'fastest' : 'slowest'}.`);
        return;
    }
    setMetronomeTempo(tempo);
    // Just the number, as chord practice and audio tracks say it.
    announceMetronome(`${tempo} BPM`);
}

function defaultMetronomeTempo() {
    setMetronomeTempo(metronome.defaultTempo);
    announceMetronome(`Default tempo, ${metronome.defaultTempo} BPM`);
}

function setMetronomeVolume(volume) {
    metronome.volume = volume;
    if (metronome.ui) metronome.ui.volumeInput.value = String(volume);
    if (!metronome.master || !sharedAudioContext) return;
    metronome.master.gain.setTargetAtTime(metronomeVolumeGain(volume), sharedAudioContext.currentTime,
        METRONOME_VOLUME_GLIDE_SECONDS);
}

/** Louder or Quieter: one level, saying the new level, or that it is already as far as it goes. */
function stepMetronomeVolume(delta) {
    const volume = clampMetronomeVolume(metronome.volume + delta);
    if (volume === metronome.volume) {
        announceMetronome(`Volume ${volume} is the ${delta > 0 ? 'loudest' : 'quietest'}.`);
        return;
    }
    setMetronomeVolume(volume);
    announceMetronome(`Volume ${volume}`);
}

// Keys while focus is in the Metronome item. Bare keys, as for chord practice and audio tracks,
// so they need focus mode in NVDA; the buttons do the same outside it. F and S are faster and
// slower there too. The arrows are free here, since the item has nothing to move through.
//
// The tempo keys work from the two lists as well, so the tempo can be changed while trying one
// pattern after another. Every other key there, the arrows and spaceBar included, stays with the
// list: arrowing through patterns is the point of being there.
const METRONOME_LIST_KEYS = new Set(['f', 's', 'd']);
const METRONOME_SHORTCUTS = {
    ' ': () => toggleMetronome(),
    f: () => stepMetronomeTempo(METRONOME_TEMPO_STEP),
    s: () => stepMetronomeTempo(-METRONOME_TEMPO_STEP),
    d: () => defaultMetronomeTempo(),
    ArrowUp: () => stepMetronomeVolume(1),
    ArrowDown: () => stepMetronomeVolume(-1)
};

document.addEventListener('keydown', event => {
    const shortcut = METRONOME_SHORTCUTS[event.key];
    if (!shortcut || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const item = openItems.find(i => i.id === metronome.itemId);
    if (!item || currentItemId !== item.id || !item.panelEl.contains(event.target)) return;
    // Typing in a field wins: digits and arrows in Tempo and Volume, and in the lists everything
    // but the tempo keys. Space on a button starts and stops rather than pressing it, as it pauses
    // chord practice; Enter still presses the button.
    const inList = event.target.tagName === 'SELECT';
    if (inList ? !METRONOME_LIST_KEYS.has(event.key) : eventTargetSwallowsKey(event.target, event.key)) return;
    event.preventDefault();
    shortcut();
});

/** Refills the item's lists after the player's own patterns change. */
function refreshMetronomePatterns() {
    if (metronome.ui) fillMetronomeLists();
}

function openMetronomeItem() {
    // Only ever one: there is one metronome.
    const existing = openItems.find(item => item.id === metronome.itemId);
    if (existing) {
        showItem(existing.id);
        metronome.ui?.signatureSelect.focus();
        return;
    }

    const container = document.createElement('div');
    const heading = document.createElement('h2');
    heading.textContent = 'Metronome';
    container.append(heading);

    const settingsHeading = document.createElement('h3');
    settingsHeading.textContent = 'Settings';
    container.append(settingsHeading);

    const labelled = (control, idPrefix, text) => {
        const paragraph = document.createElement('p');
        control.id = uniqueControlId(idPrefix);
        const label = document.createElement('label');
        label.htmlFor = control.id;
        label.textContent = text;
        paragraph.append(label, control);
        container.append(paragraph);
        return control;
    };
    const numberField = (min, max, value) => {
        const input = document.createElement('input');
        input.type = 'number';
        // So a phone shows the number pad, as for every other number field. Whole numbers only.
        input.inputMode = 'numeric';
        input.min = String(min);
        input.max = String(max);
        input.step = '1';
        input.value = String(value);
        return input;
    };

    // The time signature first, then its patterns, as in the Strumming Patterns item.
    const signatureSelect = labelled(document.createElement('select'), 'metronome-time-signature', 'Time signature');
    const patternSelect = labelled(document.createElement('select'), 'metronome-pattern', 'Strumming pattern');
    // Where the clicks fall, after the list rather than as its description, so it is read when
    // wanted rather than on every visit.
    const about = document.createElement('p');
    container.append(about);
    // In place of Swing since 2026-11-12: Straight and the six feels, described by a note when the
    // pattern leaves the feel nothing to move. docs/one-player.md, decision 18.
    const feelSelect = labelled(document.createElement('select'), 'metronome-feel', 'Feel');
    for (const [value, label] of [['', 'Straight'], ...FEELS.map(f => [f.id, f.label])]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        feelSelect.append(option);
    }
    feelSelect.value = metronome.feel ?? '';
    const feelNoteElement = document.createElement('span');
    feelNoteElement.id = uniqueControlId('metronome-feel-note');
    feelNoteElement.hidden = true;
    feelSelect.setAttribute('aria-describedby', feelNoteElement.id);
    feelSelect.closest('p').append(' ', feelNoteElement);
    const tempoInput = labelled(numberField(METRONOME_MIN_TEMPO, METRONOME_MAX_TEMPO, metronome.tempo),
        'metronome-tempo', `Tempo, ${METRONOME_MIN_TEMPO} to ${METRONOME_MAX_TEMPO} BPM`);
    const volumeInput = labelled(numberField(METRONOME_MIN_VOLUME, METRONOME_MAX_VOLUME, metronome.volume),
        'metronome-volume', `Volume, ${METRONOME_MIN_VOLUME} to ${METRONOME_MAX_VOLUME}`);

    const controlsHeading = document.createElement('h3');
    controlsHeading.textContent = 'Controls';
    container.append(controlsHeading);

    const makeButton = (row, label) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        row.append(button);
        return button;
    };
    const startRow = createButtonRow();
    const startButton = makeButton(startRow, metronome.playing ? 'Stop' : 'Start');
    startButton.setAttribute('aria-pressed', String(metronome.playing));
    const tempoRow = createButtonRow();
    const slowerButton = makeButton(tempoRow, 'Slower');
    const fasterButton = makeButton(tempoRow, 'Faster');
    const defaultButton = makeButton(tempoRow, 'Default Tempo');
    const volumeRow = createButtonRow();
    const quieterButton = makeButton(volumeRow, 'Quieter');
    const louderButton = makeButton(volumeRow, 'Louder');
    container.append(startRow, tempoRow, volumeRow);

    // Answers to the buttons and keys. Not role="status", which maps to a status bar on Windows.
    const announce = document.createElement('p');
    announce.setAttribute('aria-live', 'polite');
    announce.setAttribute('aria-atomic', 'true');
    container.append(announce);

    const keysHeading = document.createElement('h3');
    keysHeading.textContent = 'Keyboard Control';
    container.append(keysHeading);
    const keysNote = document.createElement('p');
    keysNote.textContent =
        'These keys work while focus is in the metronome and your screen reader is passing keystrokes' +
        ' straight through to unstrung, which is focus mode in NVDA. Outside that, use the buttons' +
        ' above, which do the same things. In the Time signature and Strumming pattern lists, f, s' +
        ' and d still work, and the other keys move through the list.';
    container.append(keysNote);
    const keysList = document.createElement('ul');
    keysList.setAttribute('role', 'list');
    appendTextItems(keysList, [
        'spaceBar: start and stop.',
        `f: faster by ${METRONOME_TEMPO_STEP} BPM.`,
        `s: slower by ${METRONOME_TEMPO_STEP} BPM.`,
        'd: back to the default tempo, the one last typed into the Tempo field.',
        'upArrow: louder.',
        'downArrow: quieter.'
    ]);
    container.append(keysList);

    const item = createOpenItem('Metronome', container, {
        kind: 'metronome',
        onClose: () => {
            stopMetronome();
            metronome.ui = null;
            metronome.itemId = null;
        }
    });
    metronome.itemId = item.id;
    metronome.ui = {
        signatureSelect, patternSelect, about, feelSelect, feelNote: feelNoteElement, tempoInput, volumeInput,
        startButton, announce, all: [], patterns: null
    };
    metronome.grid = null;
    fillMetronomeLists();
    feelSelect.addEventListener('change', () => setMetronomeFeel(feelSelect.value));

    signatureSelect.addEventListener('change', () => fillMetronomePatterns());
    patternSelect.addEventListener('change', () => metronomePatternChosen());
    // Committed on change, not on each digit, as the other tempo fields are. A tempo typed here is
    // the one Default Tempo goes back to.
    tempoInput.addEventListener('change', () => {
        const tempo = clampMetronomeTempo(tempoInput.value);
        if (tempo === null) {
            tempoInput.value = String(metronome.tempo);
            return;
        }
        metronome.defaultTempo = tempo;
        setMetronomeTempo(tempo);
    });
    volumeInput.addEventListener('change', () => {
        setMetronomeVolume(clampMetronomeVolume(volumeInput.value) ?? metronome.volume);
    });
    startButton.addEventListener('click', () => toggleMetronome());
    fasterButton.addEventListener('click', () => stepMetronomeTempo(METRONOME_TEMPO_STEP));
    slowerButton.addEventListener('click', () => stepMetronomeTempo(-METRONOME_TEMPO_STEP));
    defaultButton.addEventListener('click', () => defaultMetronomeTempo());
    louderButton.addEventListener('click', () => stepMetronomeVolume(1));
    quieterButton.addEventListener('click', () => stepMetronomeVolume(-1));

    showItem(item.id);
    signatureSelect.focus();
}

// --- Tuner -----------------------------------------------------------------------------------
// The guitar tuner: an input, read about every 15 ms by the pitch detector in
// src/shared/pitchDetection.mjs, a continuous sound that follows the string, and spoken readings
// from src/shared/tunerSpeech.mjs: the note and how far off, once the string settles.
// docs/guitar-tuner.md has the reasoning, including how the sound is kept out of a microphone.
//
// Some choices are still there for Joel to compare by ear: radio buttons where they exclude each
// other, checkboxes where they combine. Others were trimmed on 2026-11-24 once he had chosen. They
// last until unstrung is closed and are not saved.
//
// The tuner has its own AudioContext, made on Start and closed on Stop, so it never touches the
// shared one, which playback replaces when its clock goes wrong.

const TUNER_TICK_MS = 15;
// How long the sound carries on after the last clear reading, so a brief dropout is not a gap.
const TUNER_HOLD_MS = 200;
// In tune for this long before the chime.
const TUNER_CHIME_AFTER_MS = 300;
// Quieter than this is not read: about -55 dBFS.
const TUNER_MIN_RMS = 0.0018;
// The level that tells a new pluck is taken over the last this many samples, about 21 ms, so it
// rises as soon as the string is struck rather than over a whole analysis window.
const TUNER_PLUCK_SAMPLES = 1024;
const TUNER_FILTER_HZ = 1000;
const TUNER_MIN_VOLUME = 1;
const TUNER_MAX_VOLUME = 10;
// The feedback tone moves six cents for every cent the string is off, so 50 cents is a minor third.
const TUNER_PITCH_SPREAD = 6;
// Pulses that slow down: a whole tone below the centre when flat, above when sharp.
const TUNER_PULSE_OFFSET_CENTS = 200;

const TUNER_OPTIONS = {
    mode: [
        ['chromatic', 'Chromatic: the nearest note'],
        ['string', 'String: the nearest string of the tuning chosen below']
    ],
    sound: [
        ['pitch', 'Rising and falling tone'],
        ['pulse', 'Pulses that slow down'],
        ['both', 'Both: a moving tone that pulses'],
        ['none', 'None']
    ],
    channel: [
        ['louder', 'Louder of the two'],
        ['first', 'First'],
        ['second', 'Second']
    ]
};

// Where the feedback tone and the chime sit. With a microphone and speakers in one device, a
// laptop or a phone, the tone is kept around 2,000 Hz, above a guitar's notes, so the microphone
// does not read it as the string. With headphones, or the guitar plugged in, the microphone cannot
// hear it, and around 660 Hz is easier on the ear.
const TUNER_TONE_HZ = { speakers: 2000, headphones: 660 };

// Readings smoothed, window analysed, and how much of each new reading the sound takes. The
// steadiest of the three responses that were offered; Joel chose it on 2026-11-24.
const TUNER_RESPONSE = { readings: 9, window: 4096, follow: 0.3 };

const tuner = {
    itemId: null,
    ui: null,
    running: false,
    starting: false,
    // Counts every start and stop, so an input that opens late knows whether it is still wanted.
    request: 0,
    // Options, kept while unstrung is open.
    deviceId: 'default',
    mode: 'chromatic',
    tuningId: 'standard',
    // Both, the moving tone pulsing, since 2026-12-03 at Joel's choice; the rising and falling tone before.
    sound: 'both',
    // Checked when the tuner's sounds cannot reach its input. See TUNER_TONE_HZ.
    headphones: false,
    channel: 'louder',
    chime: true,
    speak: true,
    filter: true,
    echoCancellation: false,
    volume: 5,
    // While running.
    audio: null,
    timer: null,
    smoother: null,
    target: null,
    cents: 0,
    lastHeardAt: 0,
    sounding: false,
    toneOn: false,
    speech: null,
    plucks: null,
    inTune: false,
    inTuneSince: 0,
    chimed: false,
    peaks: [],
    readoutText: '',
    readoutAt: 0
};

// The reading while there is nothing to read. Opening the input can wait on a person: a browser asks
// before a page may use the microphone.
const TUNER_STOPPED = 'Stopped.';
const TUNER_OPENING = 'Opening the input.';

function announceTuner(text) {
    if (tuner.ui) announceLiveRegion(tuner.ui.announce, text);
}

/**
 * Empties the live region on a new pluck or a silence, so a reading said before is gone when the
 * same words come again. Clearing just before refilling, as announceLiveRegion does, was not
 * enough here: Joel heard nothing for a string plucked again unchanged. Chromium seems to send
 * the accessibility tree in batches, at once after a key press but later otherwise, so with nobody
 * pressing anything the clear and the refill went out together as no change. A pluck comes at
 * least a second before its reading. See docs/guitar-tuner.md, Joel's second log.
 */
function clearTunerAnnouncement() {
    if (tuner.ui) tuner.ui.announce.textContent = '';
}

/** The feedback's loudness for a volume from 1 to 10: about -45 dBFS to -14. */
function tunerVolumeGain(volume) {
    return 0.2 * (volume / TUNER_MAX_VOLUME) ** 2;
}

/** A group of radio buttons under a legend, one per option. Returns the fieldset. */
function buildRadioGroup(name, legendText, options, value, onChange) {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = legendText;
    fieldset.append(legend);
    const groupName = uniqueControlId(name);
    for (const [optionValue, labelText] of options) {
        const paragraph = document.createElement('p');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = groupName;
        radio.id = uniqueControlId(`${name}-${optionValue}`);
        radio.value = optionValue;
        radio.checked = optionValue === value;
        radio.addEventListener('change', () => {
            if (radio.checked) onChange(optionValue);
        });
        const label = document.createElement('label');
        label.htmlFor = radio.id;
        label.textContent = labelText;
        paragraph.append(radio, label);
        fieldset.append(paragraph);
    }
    return fieldset;
}

function openTunerItem() {
    // Only ever one: there is one input to listen to.
    const existing = openItems.find(item => item.id === tuner.itemId);
    if (existing) {
        showItem(existing.id);
        tuner.ui?.startButton.focus();
        return;
    }

    const container = document.createElement('div');
    const heading = document.createElement('h2');
    heading.textContent = 'Tuner';
    container.append(heading);

    // What the tuner hears, as text. Not a live region: it changes several times a second. The
    // live region under Controls gives the spoken readings, and r says this on demand.
    const readout = document.createElement('p');
    readout.textContent = TUNER_STOPPED;
    container.append(readout);

    const makeButton = (row, label) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        row.append(button);
        return button;
    };
    const startRow = createButtonRow();
    const startButton = makeButton(startRow, 'Start');
    startButton.setAttribute('aria-pressed', 'false');
    const sayRow = createButtonRow();
    const sayReadingButton = makeButton(sayRow, 'Say Reading');
    const sayLevelButton = makeButton(sayRow, 'Say Input Level');
    const volumeRow = createButtonRow();
    const quieterButton = makeButton(volumeRow, 'Quieter');
    const louderButton = makeButton(volumeRow, 'Louder');

    // Not role="status", which maps to a status bar on Windows.
    const announce = document.createElement('p');
    announce.setAttribute('aria-live', 'polite');
    announce.setAttribute('aria-atomic', 'true');

    // The buttons and the live region, after the settings and before the keys, in a region named
    // by its heading so it can be reached as a landmark. Appended there, after the Log section.
    const controls = document.createElement('section');
    const controlsHeading = document.createElement('h3');
    controlsHeading.id = uniqueControlId('tuner-controls-heading');
    controlsHeading.textContent = 'Controls';
    controls.setAttribute('aria-labelledby', controlsHeading.id);
    controls.append(controlsHeading, startRow, sayRow, volumeRow, announce);

    // --- Input
    const inputHeading = document.createElement('h3');
    inputHeading.textContent = 'Input';
    container.append(inputHeading);
    const deviceParagraph = document.createElement('p');
    const deviceSelect = document.createElement('select');
    deviceSelect.id = uniqueControlId('tuner-input');
    const deviceLabel = document.createElement('label');
    deviceLabel.htmlFor = deviceSelect.id;
    deviceLabel.textContent = 'Input';
    deviceParagraph.append(deviceLabel, deviceSelect);
    container.append(deviceParagraph);
    // Shown only once an input with two channels has been opened, such as an audio interface
    // with two sockets. Most microphones have one, and then there is nothing to choose.
    const channelGroup = buildRadioGroup('tuner-channel', 'Input channel', TUNER_OPTIONS.channel, tuner.channel,
        value => { tuner.channel = value; });
    channelGroup.hidden = true;
    container.append(channelGroup);
    const filter = buildCheckboxParagraph('tuner-filter', 'Filter the input for a microphone', tuner.filter);
    const echo = buildCheckboxParagraph('tuner-echo', 'Echo cancellation', tuner.echoCancellation);
    container.append(filter.paragraph, echo.paragraph);

    // --- What it measures against
    const modeHeading = document.createElement('h3');
    modeHeading.textContent = 'Mode';
    container.append(modeHeading);
    container.append(buildRadioGroup('tuner-mode', 'Mode', TUNER_OPTIONS.mode, tuner.mode,
        value => setTunerMode(value)));
    const tuningParagraph = document.createElement('p');
    const tuningSelect = document.createElement('select');
    tuningSelect.id = uniqueControlId('tuner-tuning');
    for (const tuning of TUNINGS) {
        const option = document.createElement('option');
        option.value = tuning.id;
        option.textContent = tuning.name;
        tuningSelect.append(option);
    }
    tuningSelect.value = tuner.tuningId;
    const tuningLabel = document.createElement('label');
    tuningLabel.htmlFor = tuningSelect.id;
    tuningLabel.textContent = 'Tuning';
    tuningParagraph.append(tuningLabel, tuningSelect);
    container.append(tuningParagraph);

    // --- The sound
    const soundHeading = document.createElement('h3');
    soundHeading.textContent = 'Feedback';
    container.append(soundHeading);
    container.append(buildRadioGroup('tuner-sound', 'Feedback sound', TUNER_OPTIONS.sound, tuner.sound,
        value => { tuner.sound = value; }));
    const headphones = buildCheckboxParagraph('tuner-headphones',
        'I\'m using headphones or a plugged-in guitar, so the tuner\'s sounds can\'t reach its input', tuner.headphones);
    const chime = buildCheckboxParagraph('tuner-chime', 'Chime when in tune', tuner.chime);
    const speak = buildCheckboxParagraph('tuner-speak', 'Speak the note and how far off once it settles', tuner.speak);
    container.append(headphones.paragraph, chime.paragraph, speak.paragraph);

    container.append(controls);

    const keysHeading = document.createElement('h3');
    keysHeading.textContent = 'Keyboard Control';
    container.append(keysHeading);
    const keysNote = document.createElement('p');
    keysNote.textContent =
        'These keys work while focus is in the tuner and your screen reader is passing keystrokes' +
        ' straight through to unstrung, which is focus mode in NVDA. Outside that, use the buttons' +
        ' under the Controls heading, which do the same things. In a group of radio buttons the arrows' +
        ' move through the group.';
    container.append(keysNote);
    const keysList = document.createElement('ul');
    keysList.setAttribute('role', 'list');
    appendTextItems(keysList, [
        'spaceBar: start and stop.',
        'r: say the reading.',
        'l: say the input level.',
        'upArrow: louder.',
        'downArrow: quieter.'
    ]);
    container.append(keysList);

    const item = createOpenItem('Tuner', container, {
        kind: 'tuner',
        onClose: () => {
            stopTuner();
            tuner.ui = null;
            tuner.itemId = null;
        }
    });
    tuner.itemId = item.id;
    tuner.ui = { readout, startButton, announce, deviceSelect, tuningSelect, channelGroup };

    startButton.addEventListener('click', () => toggleTuner());
    sayReadingButton.addEventListener('click', () => sayTunerReading());
    sayLevelButton.addEventListener('click', () => sayTunerLevel());
    louderButton.addEventListener('click', () => stepTunerVolume(1));
    quieterButton.addEventListener('click', () => stepTunerVolume(-1));
    deviceSelect.addEventListener('change', () => {
        tuner.deviceId = deviceSelect.value;
        // Its channels are not known until it is opened.
        if (!tuner.running) channelGroup.hidden = true;
        restartTunerInput();
    });
    tuningSelect.addEventListener('change', () => {
        tuner.tuningId = tuningSelect.value;
        resetTunerReading();
    });
    filter.checkbox.addEventListener('change', () => {
        tuner.filter = filter.checkbox.checked;
        applyTunerFilter();
    });
    echo.checkbox.addEventListener('change', () => {
        tuner.echoCancellation = echo.checkbox.checked;
        restartTunerInput();
    });
    headphones.checkbox.addEventListener('change', () => { tuner.headphones = headphones.checkbox.checked; });
    chime.checkbox.addEventListener('change', () => { tuner.chime = chime.checkbox.checked; });
    speak.checkbox.addEventListener('change', () => {
        tuner.speak = speak.checkbox.checked;
        // Turned back on, it starts with the full reading.
        tuner.speech?.restart();
    });

    fillTunerDevices();
    showItem(item.id);
    startButton.focus();
}

// Inputs come and go, a Scarlett plugged in for example. Listened for once, used while the item is open.
if (navigator.mediaDevices?.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', () => {
        if (tuner.ui) fillTunerDevices();
    });
}

/**
 * Fills the Input list with the audio inputs the system has, the system default first and chosen
 * unless another was. A browser gives the names only once the page may use an input, so the list
 * is filled again after Start.
 */
async function fillTunerDevices() {
    const select = tuner.ui?.deviceSelect;
    if (!select) return;
    let inputs = [];
    try {
        inputs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
    } catch {
        inputs = [];
    }
    // Windows's communications device is the default for calls; it is in the list in its own right.
    inputs = inputs.filter(d => d.deviceId !== 'communications');
    if (!inputs.some(d => d.deviceId === 'default')) {
        inputs.unshift({ deviceId: 'default', label: 'System default' });
    }
    if (!tuner.ui) return;
    select.replaceChildren();
    inputs.forEach((input, index) => {
        const option = document.createElement('option');
        option.value = input.deviceId;
        option.textContent = input.label || (input.deviceId === 'default' ? 'System default' : `Input ${index}`);
        select.append(option);
    });
    if (!inputs.some(d => d.deviceId === tuner.deviceId)) tuner.deviceId = 'default';
    select.value = tuner.deviceId;
}

function toggleTuner() {
    if (tuner.running || tuner.starting) {
        stopTuner();
        return;
    }
    stopOtherActivities(tuner);
    startTuner();
}

function setTunerStartButton() {
    if (!tuner.ui) return;
    const on = tuner.running || tuner.starting;
    tuner.ui.startButton.textContent = on ? 'Stop' : 'Start';
    tuner.ui.startButton.setAttribute('aria-pressed', String(on));
}

/** Why the input could not be opened, in words that say what to do. */
function tunerInputError(error) {
    switch (error?.name) {
        case 'NotAllowedError':
        case 'SecurityError':
            return window.unstrung.platform === 'electron'
                ? 'unstrung was not allowed to use the input. In Windows Settings, under Privacy and security,' +
                  ' Microphone, turn on letting desktop apps use the microphone.'
                : 'The browser did not allow this page to use the input. Allow the microphone in the site\'s settings.';
        case 'NotFoundError':
        case 'OverconstrainedError':
            return 'No input was found. Plug in a microphone or an audio interface, or choose another input.';
        case 'NotReadableError':
            return 'The input could not be opened. Another app may be using it.';
        default:
            return `The input could not be opened: ${error?.message || error}`;
    }
}

async function startTuner() {
    if (!navigator.mediaDevices?.getUserMedia) {
        announceTuner('Audio input is not available here.');
        return;
    }
    // Start, Stop, Start before the input opens makes two requests, and only the last counts.
    const request = ++tuner.request;
    tuner.starting = true;
    setTunerStartButton();
    // Not announced: usually over in a moment, and "Listening." follows.
    setTunerReadout(TUNER_OPENING);
    try {
        const audio = await openTunerAudio();
        if (request !== tuner.request) {
            closeTunerAudio(audio);
            return;
        }
        tuner.audio = audio;
        showTunerChannels();
    } catch (error) {
        if (request !== tuner.request) return;
        tuner.starting = false;
        setTunerStartButton();
        setTunerReadout(TUNER_STOPPED);
        announceTuner(tunerInputError(error));
        return;
    }
    tuner.starting = false;
    tuner.running = true;
    resetTunerReading();
    // The new audio graph starts silent.
    tuner.sounding = false;
    tuner.toneOn = false;
    tuner.peaks = [];
    tuner.timer = setInterval(tunerTick, TUNER_TICK_MS);
    setTunerStartButton();
    setTunerReadout('Listening.');
    announceTuner('Listening.');
    // Names may only now be available.
    fillTunerDevices();
}

function stopTuner({ quiet = false } = {}) {
    const wasOn = tuner.running || tuner.starting;
    tuner.request++;
    tuner.starting = false;
    tuner.running = false;
    clearInterval(tuner.timer);
    tuner.timer = null;
    if (tuner.audio) closeTunerAudio(tuner.audio);
    tuner.audio = null;
    setTunerStartButton();
    setTunerReadout(TUNER_STOPPED);
    if (wasOn && !quiet) announceTuner(TUNER_STOPPED);
}

/**
 * Shows the Input channel group when the input just opened has two channels or more, or does not
 * say how many it has. Hidden, the first channel is used.
 */
function showTunerChannels() {
    const channels = tuner.audio?.channels;
    if (tuner.ui) tuner.ui.channelGroup.hidden = channels === 1;
}

/** Opens the chosen input and builds the analysis and feedback graph. */
async function openTunerAudio() {
    const constraints = {
        audio: {
            echoCancellation: tuner.echoCancellation,
            noiseSuppression: false,
            autoGainControl: false,
            // Two where there are two: a Scarlett Solo has the guitar on the first, a microphone
            // socket on the second.
            channelCount: { ideal: 2 }
        }
    };
    if (tuner.deviceId && tuner.deviceId !== 'default') constraints.audio.deviceId = { exact: tuner.deviceId };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    // From here the input is on. If the rest cannot be built nothing else would turn it off again.
    // Finding 10 of docs/unstrungApp-code-review-astra63.html.
    let context = null;
    try {
        context = new AudioContext({ latencyHint: 'interactive' });
        if (context.state === 'suspended') await context.resume().catch(() => {});
        return buildTunerGraph(stream, context);
    } catch (error) {
        closeTunerAudio({ stream, context });
        throw error;
    }
}

/** The analysis and feedback graph on an open input. */
function buildTunerGraph(stream, context) {
    // Input: each channel through two low-pass stages into an analyser.
    const source = context.createMediaStreamSource(stream);
    const splitter = context.createChannelSplitter(2);
    source.connect(splitter);
    // Analysers are only run when something downstream pulls on them, in some browsers.
    const sink = context.createGain();
    sink.gain.value = 0;
    sink.connect(context.destination);
    const filters = [];
    const analysers = [0, 1].map(channel => {
        const first = context.createBiquadFilter();
        const second = context.createBiquadFilter();
        filters.push(first, second);
        const analyser = context.createAnalyser();
        analyser.fftSize = 4096;
        splitter.connect(first, channel);
        first.connect(second).connect(analyser).connect(sink);
        return analyser;
    });

    // Feedback: a tone, a tremolo for the pulses, an envelope and the volume.
    const tone = context.createOscillator();
    tone.type = 'sine';
    tone.frequency.value = tunerToneHz();
    const tremolo = context.createGain();
    tremolo.gain.value = 1;
    const pulse = context.createOscillator();
    pulse.frequency.value = 4;
    const pulseDepth = context.createGain();
    pulseDepth.gain.value = 0;
    pulse.connect(pulseDepth).connect(tremolo.gain);
    const envelope = context.createGain();
    envelope.gain.value = 0;
    const master = context.createGain();
    master.gain.value = tunerVolumeGain(tuner.volume);
    tone.connect(tremolo).connect(envelope).connect(master).connect(context.destination);
    tone.start();
    pulse.start();

    // How many channels the input really has, which may be fewer than asked for. Null if the
    // browser does not say.
    const channels = stream.getAudioTracks()[0]?.getSettings().channelCount ?? null;
    const audio = {
        stream, context, analysers, filters, tone, tremolo, pulse, pulseDepth, envelope, master,
        channels, buffers: [new Float32Array(4096), new Float32Array(4096)]
    };
    applyTunerFilter(audio);
    return audio;
}

function closeTunerAudio(audio) {
    for (const track of audio.stream.getTracks()) track.stop();
    audio.context?.close().catch(() => {});
}

/** Opens the input again, after the device or echo cancellation changes, if the tuner is on. */
async function restartTunerInput() {
    if (!tuner.running) return;
    stopTuner({ quiet: true });
    await startTuner();
}

function applyTunerFilter(audio = tuner.audio) {
    if (!audio) return;
    for (const filter of audio.filters) {
        // An all-pass leaves every frequency at its level: the same graph, unfiltered.
        filter.type = tuner.filter ? 'lowpass' : 'allpass';
        filter.frequency.value = TUNER_FILTER_HZ;
        filter.Q.value = Math.SQRT1_2;
    }
}

function setTunerMode(mode) {
    tuner.mode = mode;
    resetTunerReading();
}

function tunerToneHz() {
    return TUNER_TONE_HZ[tuner.headphones ? 'headphones' : 'speakers'];
}

/** Forgets the current note, so the next reading starts fresh and is said in full. */
function resetTunerReading() {
    tuner.smoother = createPitchSmoother(TUNER_RESPONSE.readings);
    tuner.speech = createTunerSpeech();
    tuner.plucks = createPluckDetector({ floor: TUNER_MIN_RMS });
    tuner.target = null;
    tuner.inTune = false;
    tuner.chimed = false;
}

/** A silence or a new pluck: the next reading is a new sound, named in full and chimed again. */
function restartTunerSound() {
    tuner.smoother.clear();
    tuner.speech.restart();
    clearTunerAnnouncement();
    tuner.target = null;
    tuner.inTune = false;
    tuner.chimed = false;
}

function rmsOf(samples) {
    let sum = 0;
    for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
    return Math.sqrt(sum / samples.length);
}

function peakOf(samples) {
    let peak = 0;
    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
    return peak;
}

/** One reading: analyse, smooth, and move the sound, the readout and what is said. */
function tunerTick() {
    const audio = tuner.audio;
    if (!audio) return;
    const now = performance.now();
    const [first, second] = audio.buffers;
    audio.analysers[0].getFloatTimeDomainData(first);
    audio.analysers[1].getFloatTimeDomainData(second);
    let samples = first;
    if (audio.channels === 1) samples = first;
    else if (tuner.channel === 'second') samples = second;
    else if (tuner.channel === 'louder' && rmsOf(second) > rmsOf(first)) samples = second;

    // The input level, for Say Input Level: the peak of each tick, kept for a second.
    tuner.peaks.push({ at: now, peak: peakOf(samples) });
    while (tuner.peaks.length && now - tuner.peaks[0].at > 1000) tuner.peaks.shift();

    // A new pluck starts the reading over, even while the string before it is still ringing.
    const level = rmsOf(samples.subarray(samples.length - TUNER_PLUCK_SAMPLES));
    const pluck = tuner.plucks.add(level);
    if (pluck && tuner.target) restartTunerSound();

    const { window, follow } = TUNER_RESPONSE;
    const reading = detectPitch(samples.subarray(samples.length - window), audio.context.sampleRate,
        { minRms: TUNER_MIN_RMS });
    const clear = Boolean(reading && reading.clarity >= TUNER_MIN_CLARITY);

    if (clear) {
        tuner.lastHeardAt = now;
        const midi = tuner.smoother.add(frequencyToMidi(reading.frequency));
        const frequency = midiToFrequency(midi);
        const tuning = TUNINGS.find(t => t.id === tuner.tuningId) ?? TUNINGS[0];
        const target = tuner.mode === 'string' ? nearestString(frequency, tuning.midi) : nearestNote(frequency);
        const sameNote = tuner.target && tuner.target.midi === target.midi && tuner.target.string === target.string;
        if (!sameNote) {
            tuner.inTune = false;
            tuner.chimed = false;
        }
        // The sound eases toward each reading, except on a new note, where it goes straight there.
        tuner.cents = sameNote ? tuner.cents + follow * (target.cents - tuner.cents) : target.cents;
        tuner.target = { ...target, cents: tuner.cents };
        // Followed even when not spoken, so turning speech on does not say something stale.
        const words = tuner.speech.heard(tuner.target, now);
        if (words && tuner.speak) announceTuner(words);
        setTunerSound(tuner.cents, now);
        setTunerReadout(describeReading(tuner.target), now);
        return;
    }

    if (tuner.sounding && now - tuner.lastHeardAt > TUNER_HOLD_MS) {
        tuner.sounding = false;
        tuner.toneOn = false;
        restartTunerSound();
        audio.envelope.gain.setTargetAtTime(0, audio.context.currentTime, 0.05);
        setTunerReadout('Nothing heard.', now);
    }
}

/** Moves the feedback sound to say how far off the string is: negative cents are flat. */
function setTunerSound(cents, now) {
    const audio = tuner.audio;
    const t = audio.context.currentTime;
    const size = Math.abs(cents);
    const wasInTune = tuner.inTune;
    tuner.inTune = wasInTune ? size <= LEAVE_TUNE_CENTS : size <= IN_TUNE_CENTS;
    if (tuner.inTune && !wasInTune) tuner.inTuneSince = now;
    if (!tuner.inTune) tuner.chimed = false;

    const clamped = Math.max(-50, Math.min(50, cents));
    const centre = tunerToneHz();
    let toneCents = 0;
    if (!tuner.inTune) {
        if (tuner.sound === 'pulse') toneCents = Math.sign(clamped) * TUNER_PULSE_OFFSET_CENTS;
        else toneCents = clamped * TUNER_PITCH_SPREAD;
    } else if (tuner.sound !== 'pulse') {
        toneCents = clamped * TUNER_PITCH_SPREAD;
    }
    audio.tone.frequency.setTargetAtTime(centre * 2 ** (toneCents / 1200), t, 0.02);

    // Pulses: faster the further off, like beating, and none once in tune.
    const pulsing = tuner.sound !== 'pitch' && !tuner.inTune;
    audio.pulse.frequency.setTargetAtTime(1.5 + Math.abs(clamped) * 0.25, t, 0.03);
    audio.pulseDepth.gain.setTargetAtTime(pulsing ? 0.5 : 0, t, 0.02);
    audio.tremolo.gain.setTargetAtTime(pulsing ? 0.5 : 1, t, 0.02);

    tuner.sounding = true;
    // None: the tone stays silent and only the chime and speech are heard. Checked on every
    // reading so changing the sound takes effect at once.
    const toneOn = tuner.sound !== 'none';
    if (toneOn !== tuner.toneOn) {
        tuner.toneOn = toneOn;
        audio.envelope.gain.setTargetAtTime(toneOn ? 1 : 0, t, toneOn ? 0.01 : 0.05);
    }

    if (tuner.inTune && tuner.chime && !tuner.chimed && now - tuner.inTuneSince >= TUNER_CHIME_AFTER_MS) {
        tuner.chimed = true;
        playTunerChime();
    }
}

/** Two short notes, rising a fifth, in the register of the feedback tone. */
function playTunerChime() {
    const audio = tuner.audio;
    const context = audio.context;
    const centre = tunerToneHz();
    [[centre, 0], [centre * 1.5, 0.09]].forEach(([frequency, delay]) => {
        const start = context.currentTime + delay;
        const oscillator = context.createOscillator();
        oscillator.frequency.value = frequency;
        const gain = context.createGain();
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(1.5, start + 0.005);
        gain.gain.setTargetAtTime(0, start + 0.01, 0.05);
        oscillator.connect(gain).connect(audio.master);
        oscillator.start(start);
        oscillator.stop(start + 0.4);
    });
}

/**
 * The reading as text, changed at most four times a second so the page is not constantly redrawn.
 * A change to or from stopped or opening the input always shows.
 */
function setTunerReadout(text, now = performance.now()) {
    if (!tuner.ui || text === tuner.readoutText) return;
    const isState = [TUNER_STOPPED, TUNER_OPENING].some(state => state === text || state === tuner.readoutText);
    if (now - tuner.readoutAt < 250 && !isState) return;
    tuner.readoutText = text;
    tuner.readoutAt = now;
    tuner.ui.readout.textContent = text;
}

function sayTunerReading() {
    if (!tuner.running) {
        announceTuner(tuner.starting ? TUNER_OPENING : 'The tuner is stopped.');
        return;
    }
    announceTuner(tuner.target ? describeReading(tuner.target) : 'Nothing heard.');
}

/** The loudest the input has been in the last second, in dB below full scale. */
function sayTunerLevel() {
    if (!tuner.running) {
        announceTuner(tuner.starting ? TUNER_OPENING : 'The tuner is stopped.');
        return;
    }
    const peak = tuner.peaks.reduce((highest, entry) => Math.max(highest, entry.peak), 0);
    const decibels = rmsToDecibels(peak);
    if (decibels < -60) {
        announceTuner('Input peak below -60 dB: almost nothing is coming in.');
    } else if (decibels > -1) {
        announceTuner(`Input peak ${Math.round(decibels)} dB: clipping. Turn the input gain down.`);
    } else {
        announceTuner(`Input peak ${Math.round(decibels)} dB.`);
    }
}

function stepTunerVolume(delta) {
    const volume = Math.max(TUNER_MIN_VOLUME, Math.min(TUNER_MAX_VOLUME, tuner.volume + delta));
    if (volume === tuner.volume) {
        announceTuner(`Volume ${volume} is the ${delta > 0 ? 'loudest' : 'quietest'}.`);
        return;
    }
    tuner.volume = volume;
    if (tuner.audio) {
        tuner.audio.master.gain.setTargetAtTime(tunerVolumeGain(volume), tuner.audio.context.currentTime, 0.03);
    }
    announceTuner(`Volume ${volume}`);
}

// Keys while focus is in the Tuner item, bare as for the metronome, so they need focus mode in
// NVDA; the buttons do the same outside it. A radio group keeps its arrows, a list everything.
const TUNER_SHORTCUTS = {
    ' ': () => toggleTuner(),
    r: () => sayTunerReading(),
    l: () => sayTunerLevel(),
    ArrowUp: () => stepTunerVolume(1),
    ArrowDown: () => stepTunerVolume(-1)
};

document.addEventListener('keydown', event => {
    const shortcut = TUNER_SHORTCUTS[event.key];
    if (!shortcut || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const item = openItems.find(i => i.id === tuner.itemId);
    if (!item || currentItemId !== item.id || !item.panelEl.contains(event.target)) return;
    const target = event.target;
    if (target.type === 'radio' && event.key.startsWith('Arrow')) return;
    if (eventTargetSwallowsKey(target, event.key)) return;
    event.preventDefault();
    shortcut();
});

// --- Unsaved changes -------------------------------------------------------------------------
//
// One question, asked on closing a tab or quitting with a progression that has changed since it
// was saved: Save, Don't Save, or Cancel. Escape is Cancel.

const unsavedDialog = document.getElementById('unsaved-dialog');
const unsavedDialogMessage = document.getElementById('unsaved-dialog-message');
let unsavedDialogResolve = null;
let unsavedDialogChoice = null;
let unsavedDialogOpener = null;

function askAboutUnsavedChanges(message) {
    return new Promise(resolve => {
        unsavedDialogResolve = resolve;
        unsavedDialogChoice = null;
        unsavedDialogOpener = document.activeElement;
        unsavedDialogMessage.textContent = message;
        unsavedDialog.showModal();
        unsavedDialog.focus();
    });
}

for (const [id, choice] of [
    ['unsaved-dialog-save-button', 'save'],
    ['unsaved-dialog-discard-button', 'discard'],
    ['unsaved-dialog-cancel-button', 'cancel']
]) {
    document.getElementById(id).addEventListener('click', () => {
        unsavedDialogChoice = choice;
        unsavedDialog.close();
    });
}

// Answered from the close event rather than the click, so focus is back where it was before
// anything that follows -- a Save dialog, a tab closing -- moves it again.
unsavedDialog.addEventListener('close', () => {
    if (unsavedDialogOpener?.isConnected) unsavedDialogOpener.focus();
    unsavedDialogOpener = null;
    const resolve = unsavedDialogResolve;
    unsavedDialogResolve = null;
    resolve?.(unsavedDialogChoice ?? 'cancel');
});

/** Whether it is all right to let this tab's progression go, saving it first if asked to. */
async function confirmDiscardChordPractice(state, reason) {
    if (!state.dirty) return true;
    // The menu's Close Tab still fires while a dialog is up. Stacking this question over it would
    // leave focus somewhere unexpected, so the tab simply stays open. Quitting is different: the
    // window is going either way, so it asks regardless.
    if (reason === 'closing' && document.querySelector('dialog[open]')) return false;
    const name = state.item?.name ?? 'This progression';
    const choice = await askAboutUnsavedChanges(
        `${name} has unsaved changes. Save them before ${reason === 'quitting' ? 'quitting' : 'closing it'}?`);
    if (choice === 'cancel') return false;
    if (choice === 'discard') return true;
    return saveChordPractice(state);
}

// The window is closing and at least one tab has unsaved changes. Each is brought to the front and
// asked about in turn; Cancel on any of them, or cancelling its Save dialog, keeps the app open.
// The editor is asked about first, since it is in front and its changes may become a tab's.
window.unstrung.onConfirmQuit(async () => {
    // First, before anything can wait: the main process lets a close through if a page never
    // says it has the question, which is how a hung page can still be closed.
    window.unstrung.acknowledgeConfirmQuit();
    if (unsavedDialog.open) return;
    if (editorHasChanges() && !await confirmDiscardEditor()) return;
    for (const entry of [...chordPracticeStates]) {
        if (!entry.state.dirty) continue;
        showItem(entry.itemId, { focusContent: true });
        if (!await confirmDiscardChordPractice(entry.state, 'quitting')) return;
    }
    window.unstrung.confirmQuit();
});

// --- Open Saved Progression -------------------------------------------------------------------
//
// The progressions folder as a tree: folders to open and close, progressions to open. Built fresh
// on every open from a scan of the folder, so something copied in from Explorer is simply there.
// Every file is checked on the way in, and any that would not open are listed after the tree with
// the reason, rather than offered and then refused.

const progressionOpenDialog = document.getElementById('progression-open-dialog');
const progressionOpenFolderText = document.getElementById('progression-open-folder');
const progressionOpenEmpty = document.getElementById('progression-open-empty');
const progressionOpenTree = document.getElementById('progression-open-tree');
const progressionOpenSkipped = document.getElementById('progression-open-skipped');
const progressionOpenSkippedSummary = document.getElementById('progression-open-skipped-summary');
const progressionOpenSkippedList = document.getElementById('progression-open-skipped-list');
const progressionOpenStatus = document.getElementById('progression-open-status');

let progressionOpenOpener = null;
let progressionOpenOptions = null;
// Remembered for the session, so coming back finds the tree as it was left.
const progressionExpandedFolders = new Set();
let progressionLastOpened = null;

/**
 * Adds tree items for one level of the folder, returning how many progressions it holds.
 *
 * A folder with nothing openable in it is still shown, marked empty and without an expanded state,
 * so a folder made in the Save dialog does not seem to have vanished.
 */
function buildProgressionTreeItems(nodes, container, skipped) {
    let count = 0;
    for (const node of nodes) {
        const item = document.createElement('li');
        item.setAttribute('role', 'treeitem');
        item.tabIndex = -1;
        item.dataset.path = node.path;

        if (node.error && node.type === 'folder') {
            skipped.push(`${node.path} - ${node.error}`);
            continue;
        }
        if (node.type === 'folder') {
            item.dataset.kind = 'folder';
            // Named by its label alone. Left to its content, a folder's name would take in every
            // progression inside it once it is open.
            const label = document.createElement('span');
            label.id = uniqueControlId('progression-folder');
            item.setAttribute('aria-labelledby', label.id);
            const group = document.createElement('ul');
            group.setAttribute('role', 'group');
            const inside = buildProgressionTreeItems(node.children, group, skipped);
            if (inside === 0) {
                label.textContent = `${node.name} (empty)`;
                item.append(label);
            } else {
                const expanded = progressionExpandedFolders.has(node.path);
                label.textContent = node.name;
                item.setAttribute('aria-expanded', String(expanded));
                group.hidden = !expanded;
                item.append(label, group);
            }
            count += inside;
        } else {
            const parsed = node.error ? { error: node.error } : readProgressionFile(node.text);
            if (parsed.error) {
                skipped.push(`${node.path} - ${parsed.error}`);
                continue;
            }
            item.dataset.kind = 'file';
            item.textContent = node.name;
            count++;
        }
        container.append(item);
    }
    return count;
}

/** Items that can be reached with the arrows: everything not inside a closed folder. */
function visibleProgressionTreeItems() {
    return [...progressionOpenTree.querySelectorAll('[role="treeitem"]')]
        .filter(item => !item.parentElement.closest('ul[role="group"][hidden]'));
}

function progressionTreeItemName(item) {
    const label = item.dataset.kind === 'folder' ? item.querySelector(':scope > span') : item;
    return (label?.textContent ?? '').trim().toLowerCase();
}

function focusProgressionTreeItem(item) {
    if (!item) return;
    for (const other of progressionOpenTree.querySelectorAll('[role="treeitem"]')) other.tabIndex = -1;
    item.tabIndex = 0;
    item.focus();
}

function setProgressionFolderExpanded(item, expanded) {
    if (!item.hasAttribute('aria-expanded')) return;
    item.setAttribute('aria-expanded', String(expanded));
    item.querySelector(':scope > ul[role="group"]').hidden = !expanded;
    if (expanded) progressionExpandedFolders.add(item.dataset.path);
    else progressionExpandedFolders.delete(item.dataset.path);
}

async function openSavedProgressionFile(relativePath) {
    progressionOpenStatus.textContent = '';
    let file;
    try {
        file = await window.unstrung.readProgression(relativePath);
    } catch (error) {
        progressionOpenStatus.textContent = `Could not open that progression: ${error.message}`;
        return;
    }
    const parsed = readProgressionFile(file.text);
    if (parsed.error) {
        // Checked when the tree was built, but the file is read again here and may have changed.
        progressionOpenStatus.textContent = `Could not open ${file.name}: ${parsed.error}.`;
        return;
    }
    progressionLastOpened = relativePath;

    // Focus goes to the tab, not back to whatever opened the dialog.
    progressionOpenOpener = null;
    progressionOpenDialog.close();

    // A file already open is shown rather than opened twice, so two open items can never
    // save over each other.
    const wanted = file.filePath.toLowerCase();
    const existing = chordPracticeStates.find(entry => entry.state.filePath?.toLowerCase() === wanted);
    if (existing) {
        showItem(existing.itemId, { focusContent: true });
        setStatus(`${file.name} is already open.`);
        return;
    }
    openChordPracticeTab(prepareProgression(parsed.progression), openedProgressionOptions(parsed, progressionOpenOptions),
        { filePath: file.filePath, fileName: file.name, dirty: false });
    setStatus(openedProgressionText(file.name, parsed));
}

/**
 * "Opened name.", and, once, where sections were renamed for differing from an earlier section of
 * their name, which ones and what saving does about it (docs/progression-sections.md, Play order).
 */
function openedProgressionText(name, parsed) {
    const renamed = renamedSectionsText(parsed.renamed ?? []);
    return `Opened ${name}.${renamed ? ` ${renamed}` : ''}`;
}

/** Playback options for an opened progression: the tempo saved with it, where it has one. */
function openedProgressionOptions(parsed, options) {
    const tempo = parsed.progression.tempo;
    if (!Number.isFinite(tempo)) return options;
    return { ...options, tempo: Math.max(AUDIO_TRACK_MIN_BPM, Math.min(AUDIO_TRACK_MAX_BPM, Math.round(tempo))) };
}

/**
 * Open Saved Progression where there is no folder to list: the browser's file upload picker, for
 * one progression file. The platform asks for the file before anything here is awaited, so the
 * picker still counts as answering the key press or click.
 *
 * The progression opens with no file to save back to, since nothing can be saved here anyway. A
 * file that does not read as a saved progression is refused with the reason, as the folder tree
 * does.
 */
async function openProgressionFromUpload() {
    let file;
    try {
        file = await window.unstrung.pickProgressionFile();
    } catch (error) {
        setStatus(`Could not open that progression: ${error.message}.`);
        return;
    }
    if (!file) return;
    await ensureChordPracticeReady();
    const parsed = readProgressionFile(file.text);
    if (parsed.error) {
        setStatus(`Could not open ${file.name}: ${parsed.error}.`);
        return;
    }
    openChordPracticeTab(prepareProgression(parsed.progression),
        openedProgressionOptions(parsed, chordPracticePlaybackOptions({ fromDialog: false })),
        { filePath: null, fileName: file.name, dirty: false });
    setStatus(openedProgressionText(file.name, parsed));
}

function activateProgressionTreeItem(item) {
    if (!item) {
        progressionOpenStatus.textContent = 'There is no progression to open.';
    } else if (item.dataset.kind === 'file') {
        openSavedProgressionFile(item.dataset.path);
    } else if (item.hasAttribute('aria-expanded')) {
        setProgressionFolderExpanded(item, item.getAttribute('aria-expanded') !== 'true');
    } else {
        progressionOpenStatus.textContent = 'That folder has no progressions in it.';
    }
}

progressionOpenTree.addEventListener('keydown', event => {
    const item = event.target.closest('[role="treeitem"]');
    if (!item || event.ctrlKey || event.metaKey || event.altKey) return;
    const visible = visibleProgressionTreeItems();
    const index = visible.indexOf(item);
    const expandable = item.hasAttribute('aria-expanded');
    const expanded = item.getAttribute('aria-expanded') === 'true';

    switch (event.key) {
        case 'ArrowDown': focusProgressionTreeItem(visible[index + 1]); break;
        case 'ArrowUp': focusProgressionTreeItem(visible[index - 1]); break;
        case 'Home': focusProgressionTreeItem(visible[0]); break;
        case 'End': focusProgressionTreeItem(visible[visible.length - 1]); break;
        case 'ArrowRight':
            if (expandable && !expanded) setProgressionFolderExpanded(item, true);
            else if (expanded) focusProgressionTreeItem(item.querySelector('[role="treeitem"]'));
            break;
        case 'ArrowLeft':
            if (expanded) setProgressionFolderExpanded(item, false);
            else focusProgressionTreeItem(item.parentElement.closest('[role="treeitem"]'));
            break;
        case 'Enter': activateProgressionTreeItem(item); break;
        default: {
            // Type a letter to move to the next item starting with it, as in a file list.
            if (event.key.length !== 1 || !/\S/.test(event.key)) return;
            const letter = event.key.toLowerCase();
            const ordered = [...visible.slice(index + 1), ...visible.slice(0, index + 1)];
            const match = ordered.find(candidate => progressionTreeItemName(candidate).startsWith(letter));
            focusProgressionTreeItem(match);
        }
    }
    event.preventDefault();
});

progressionOpenTree.addEventListener('click', event => {
    const item = event.target.closest('[role="treeitem"]');
    if (!item) return;

    focusProgressionTreeItem(item);
    if (item.dataset.kind === 'folder') activateProgressionTreeItem(item);
});

progressionOpenTree.addEventListener('dblclick', event => {
    const item = event.target.closest('[role="treeitem"]');
    if (item?.dataset.kind === 'file') openSavedProgressionFile(item.dataset.path);
});

document.getElementById('progression-open-button').addEventListener('click', () => {
    const item = progressionOpenTree.querySelector('[role="treeitem"][tabindex="0"]');
    if (item?.dataset.kind === 'folder') {
        progressionOpenStatus.textContent = 'That is a folder. Choose a progression inside it.';
        return;
    }
    activateProgressionTreeItem(item);
});

document.getElementById('progression-open-folder-button').addEventListener('click', async () => {
    const { directory, error } = await window.unstrung.openProgressionsFolder();
    progressionOpenStatus.textContent = error
        ? `Could not open the folder: ${error}`
        : `Opened ${directory} in your file manager.`;
});

document.getElementById('progression-open-cancel-button')
    .addEventListener('click', () => progressionOpenDialog.close());

progressionOpenDialog.addEventListener('close', () => {
    if (progressionOpenOpener?.isConnected) progressionOpenOpener.focus();
    progressionOpenOpener = null;
});

async function openProgressionOpenDialog({ opener = document.activeElement, options = null } = {}) {
    if (!hasFileAccess) {
        openProgressionFromUpload();
        return;
    }
    await ensureChordPracticeReady();
    progressionOpenOpener = opener;
    progressionOpenOptions = options ?? chordPracticePlaybackOptions({ fromDialog: false });
    progressionOpenStatus.textContent = '';

    // Said only if the folder takes a moment to read, so opening a small one is not announced.
    const reading = setTimeout(() => setStatus('Reading the folder of saved progressions…'), 500);
    let listing;
    try {
        listing = await window.unstrung.listProgressions();
    } finally {
        clearTimeout(reading);
    }
    progressionOpenFolderText.textContent = listing.denied
        ? `Permission to use the folder ${listing.directory} was not given, so nothing can be listed. ` +
            'Choose Open Saved Progression from the menu to be asked again, or choose another folder in Settings.'
        : listing.problem
        ? `The folder ${listing.directory} ${listing.problem}. Choose another folder in Settings, or try again.`
        : listing.directory
            ? `From the folder ${listing.directory}.` + (listing.incomplete
                ? ' It holds too much to read in full, so only part of it is listed. ' +
                    'Choose a folder just for saved progressions in Settings.'
                : '')
            : 'No folder for saved progressions has been chosen. Choose one in Settings.';

    const skipped = [];
    progressionOpenTree.replaceChildren();
    const count = buildProgressionTreeItems(listing.tree, progressionOpenTree, skipped);
    const hasItems = progressionOpenTree.children.length > 0;
    progressionOpenTree.hidden = !hasItems;
    // Only where the whole folder was read and nothing was left out. Otherwise work that is there
    // would be said not to be. Finding 12 of docs/unstrungApp-code-review-astra63.html.
    const readInFull = listing.directory && !listing.denied && !listing.problem && !listing.incomplete && skipped.length === 0;
    progressionOpenEmpty.hidden = count > 0 || !readInFull;

    progressionOpenSkipped.hidden = skipped.length === 0;
    progressionOpenSkippedSummary.textContent = skipped.length === 1
        ? 'One file could not be opened and is not listed:'
        : `${skipped.length} files could not be opened and are not listed:`;
    progressionOpenSkippedList.replaceChildren();
    appendTextItems(progressionOpenSkippedList, skipped);

    // With nothing to arrow through, the dialog itself takes focus and reads why. A folder listed
    // only in part says so as the dialog opens, since focus goes past that line to the tree.
    if (!hasItems) {
        progressionOpenDialog.setAttribute('aria-describedby', readInFull ? 'progression-open-empty'
            : `progression-open-folder${skipped.length > 0 ? ' progression-open-skipped-summary' : ''}`);
    } else if (listing.incomplete) progressionOpenDialog.setAttribute('aria-describedby', 'progression-open-folder');
    else progressionOpenDialog.removeAttribute('aria-describedby');

    progressionOpenDialog.showModal();
    const items = visibleProgressionTreeItems();
    const last = items.find(item => item.dataset.path === progressionLastOpened);
    if (items.length > 0) focusProgressionTreeItem(last ?? items[0]);
    else progressionOpenDialog.focus();
}

// --- Built-in Practice Progressions ----------------------------------------------------------
//
// BiPPs: practice progressions shipped with unstrung, listed by level in a dialog of disclosures.
// Opening one puts it in a chord practice tab as a new progression with no file, as if made with
// Manually Create Chord Progression: it can be edited, and saving asks for a name and a place.
// docs/built-in-practice-progressions.md.

const bippDialog = document.getElementById('bipp-dialog');
const bippLevels = document.getElementById('bipp-levels');
let bippOpener = null;
// The BiPP last opened, by id, so the dialog reopens on it.
let bippLastOpened = null;

/** The dialog's levels and progressions, built once: they never change while the app runs. */
function buildBippDialog() {
    if (bippLevels.childElementCount > 0) return;
    for (const level of builtInPracticeProgressions()) {
        const levelDetails = document.createElement('details');
        levelDetails.className = 'bipp-level';
        levelDetails.dataset.level = String(level.number);
        const levelSummary = document.createElement('summary');
        levelSummary.textContent = `${level.name}, ${level.bipps.length} progressions`;
        // A button for each BiPP, named by its chords, which opens it. The list has no bullets, and
        // role="list" because WebKit drops list semantics from a list without them.
        const list = document.createElement('ul');
        list.className = 'bipp-list';
        list.setAttribute('role', 'list');
        for (const bipp of level.bipps) {
            const item = document.createElement('li');
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'bipp';
            open.dataset.bippId = bipp.id;
            open.textContent = practiceProgressionLabel(bipp);
            open.addEventListener('click', () => openBipp(bipp));
            item.append(open);
            list.append(item);
        }
        levelDetails.append(levelSummary, list);
        bippLevels.append(levelDetails);
    }
}

/**
 * Opens the dialog on the BiPP last opened, where there was one, with its level expanded; on How
 * Built-in Practice Progressions Work otherwise. What was expanded stays so between openings.
 */
async function openPracticeProgressionsDialog({ opener = document.activeElement } = {}) {
    await ensureChordPracticeReady();
    buildBippDialog();
    bippOpener = opener;
    bippDialog.showModal();
    const last = bippLastOpened && bippLevels.querySelector(`button.bipp[data-bipp-id="${bippLastOpened}"]`);
    if (last) {
        last.closest('details.bipp-level').open = true;
        last.focus();
    } else {
        document.querySelector('#bipp-about > summary').focus();
    }
}

/**
 * Opens a BiPP in a new chord practice tab, at its tempo, playing in play order once through: a
 * BiPP is a practice session with an end, so Loop is off, where other progressions start with it on.
 */
function openBipp(bipp) {
    bippLastOpened = bipp.id;
    // Focus goes to the tab, not back to whatever opened the dialog.
    bippOpener = null;
    bippDialog.close();
    const progression = prepareProgression(practiceProgression(bipp));
    const options = {
        ...chordPracticePlaybackOptions({ fromDialog: false }),
        tempo: BIPP_TEMPO, playInOrder: true, timesToPlay: 1, loop: false
    };
    // Not marked unsaved until it is edited, as a generated progression is not: closing one that
    // was only played asks nothing. An edit marks it, and Save asks for a name and a place.
    openChordPracticeTab(progression, options, { draftName: bipp.fullName });
    setStatus(`Opened ${bipp.fullName}, ${durationText(bipp.seconds)}.`);
}

document.getElementById('bipp-close-button').addEventListener('click', () => bippDialog.close());

bippDialog.addEventListener('close', () => {
    if (bippOpener?.isConnected) bippOpener.focus();
    bippOpener = null;
});


// --- Progression editor ------------------------------------------------------------------------
//
// One dialog for editing a progression and for writing one from nothing. The measures are a list
// box, one option per measure named by its chords; a single chord field below it edits whichever
// measure is current. However long the progression, getting to any chord is arrowing to it and
// one Tab, where a field per measure would put hundreds of stops in the way.
//
// A measure's chords are typed as a list, "G D C@4": see measureChords.mjs for how they are
// placed. editor.measures holds each measure as [{ root, suffix, beat }], or null before it has
// any. editor.sections holds, measure by measure, the name of the section starting there, or null
// (docs/progression-sections.md). editor.measurePatterns holds each measure's own strumming
// pattern, and editor.sectionPatterns the pattern of the section starting there, or null
// (docs/strumming-patterns-and-metronome.md, Step 1). editor.playOrder is the order the whole song
// plays its sections in, null for the default (docs/progression-sections.md, Play order).

const editorDialog = document.getElementById('progression-editor-dialog');
// The dialog's name, without the words Dialog Box that follow it in its heading.
const editorHeading = document.getElementById('progression-editor-heading-name');
const editorKeySelect = document.getElementById('progression-editor-key-select');
const editorBeatsInput = document.getElementById('progression-editor-beats-input');
const editorBeatUnitSelect = document.getElementById('progression-editor-beat-unit-select');
const editorPatternSelect = document.getElementById('progression-editor-pattern-select');
// The tempo saved with the progression, labelled and ranged as Playback Settings' Tempo is.
const editorTempoInput = document.getElementById('progression-editor-tempo-input');
editorDialog.querySelector(`label[for="${editorTempoInput.id}"]`).textContent = PLAYBACK_SETTING_LABELS.tempo;
editorTempoInput.min = String(AUDIO_TRACK_MIN_BPM);
editorTempoInput.max = String(AUDIO_TRACK_MAX_BPM);

// The editor's Strumming pattern and Feel lists, kept in step with its time signature.
const editorFeelSelect = document.getElementById('progression-editor-feel-select');
const editorStrumming = wirePatternAndFeel({
    beatsInput: editorBeatsInput, beatUnitSelect: editorBeatUnitSelect,
    patternSelect: editorPatternSelect, feelSelect: editorFeelSelect,
    feelNote: document.getElementById('progression-editor-feel-note')
});
const editorMeasures = document.getElementById('progression-editor-measures');
const editorChordLabel = document.getElementById('progression-editor-chord-label');
const editorChordInput = document.getElementById('progression-editor-chord-input');
const editorSuggestions = document.getElementById('progression-editor-suggestions');
const editorVoicings = document.getElementById('progression-editor-voicings');
const editorStatus = document.getElementById('progression-editor-status');
const editorApplyButton = document.getElementById('progression-editor-apply-button');
const editorSectionLabel = document.getElementById('progression-editor-section-label');
const editorSectionInput = document.getElementById('progression-editor-section-input');
const editorSectionSuggestions = document.getElementById('progression-editor-section-suggestions');
const editorSectionPatternSelect = document.getElementById('progression-editor-section-pattern-select');
const editorMeasureStrumming = document.getElementById('progression-editor-measure-strumming');
const editorStrumFirstInput = document.getElementById('progression-editor-strum-first-input');
const editorStrumLastInput = document.getElementById('progression-editor-strum-last-input');
const editorMeasurePatternSelect = document.getElementById('progression-editor-measure-pattern-select');
const editorNotesDetails = document.getElementById('progression-editor-notes');
const editorNotesInput = document.getElementById('progression-editor-notes-input');
const editorInstructionsDetails = document.getElementById('progression-editor-instructions');
const editorInstructionsInput = document.getElementById('progression-editor-instructions-input');

/** The notes as the editor's field has them, cleaned as the progression keeps them. */
function editorNotes() {
    return cleanScoreText(editorNotesInput.value);
}

/** The instructions as the editor's field has them, cleaned as the progression keeps them. */
function editorInstructions() {
    return cleanScoreText(editorInstructionsInput.value);
}

const editor = {
    measures: [],
    sections: [],
    measurePatterns: [],
    sectionPatterns: [],
    sectionSuggestions: [],
    sectionSuggestionIndex: -1,
    // The play order's section names, or null for every section once, in order; and its current
    // entry (docs/progression-sections.md, Play order).
    playOrder: null,
    playOrderCurrent: 0,
    current: 0,
    entry: null,
    origin: { made: 'hand' },
    options: null,
    opener: null,
    original: '',
    suggestions: [],
    suggestionIndex: -1
};

function editorKey() {
    const [key, mode] = editorKeySelect.value.split('|');
    return { key, mode };
}

function editorSnapshot() {
    const keys = list => list.map(pattern => (pattern ? patternKey(pattern) : null));
    return JSON.stringify([editorKeySelect.value, editorBeatsInput.value, editorBeatUnitSelect.value,
        editorTempoInput.value, editor.measures.map(measure => (measure
            ? [formatMeasureChords(measure), ...measure.map(chord => (chord.frets ? fretsText(chord.frets) : ''))] : null)),
        editorPatternSelect.value, editorFeelSelect.value, editor.sections,
        keys(editor.measurePatterns), keys(editor.sectionPatterns), editorNotes(), editorInstructions(),
        keptPlayOrder(editorSectionMeasures(), editor.playOrder)]);
}

/** The progression's pattern as the editor's Strumming pattern list has it, made to fit. */
function editorBasePattern() {
    return progressionPattern({ beatsPerBar: editorBeatsPerBar(), pattern: selectedPattern(editorPatternSelect) });
}

/** The editor's measures as strummingLayers.mjs reads them: section, its pattern, the measure's own. */
function editorLayerChords() {
    return editor.measures.map((_, index) => ({
        section: editor.sections[index] ?? null,
        sectionPattern: editor.sectionPatterns[index] ?? null,
        pattern: editor.measurePatterns[index] ?? null
    }));
}

function editorKeyClasses() {
    const { key, mode } = editorKey();
    return keyPitchClasses(progressionModel, mode, key);
}

/**
 * What a measure option says: its chords, and which are outside the key. One chord says only
 * "outside the key"; with several, the ones outside it are named. A measure starting a section
 * says its name first: "Chorus: G". A voicing other than the default is said next: "F, voicing 3". A measure with a strumming pattern of its own says it last: "C, strumming Boom-Chicka".
 */
function editorMeasureLabel(measure, keyClasses, section = null, strumming = '') {
    const prefix = section ? `${section}: ` : '';
    if (!measure) return `${prefix}no chord${strumming}`;
    const outside = measure.filter(chord => !isChordInKey(chord, keyClasses));
    const text = prefix + formatMeasureChords(measure) + editorVoicingWords(measure);
    if (outside.length === 0) return text + strumming;
    if (measure.length === 1) return `${text}, outside the key${strumming}`;
    const names = [...new Set(outside.map(chordDisplayName))];
    const listed = names.length === 1 ? names[0]
        : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    return `${text}, ${listed} outside the key${strumming}`;
}

/**
 * The voicings of a measure's chords that are not the default, after a comma: ", voicing 3",
 * or, with several chords, ", F voicing 3". '' where every chord is in its default.
 */
function editorVoicingWords(measure) {
    return measure.filter(chord => chord.frets).map(chord =>
        `, ${measure.length > 1 ? `${chordDisplayName(chord)} ` : ''}` +
        playedVoicingWords(chordLibraryEntry(chord), chord.frets)).join('');
}

/** What strummingLayers.mjs needs to word the editor's measures, worked out once for a pass. */
const editorLayers = () => ({
    chords: editorLayerChords(), base: editorBasePattern(),
    beatsPerBar: editorBeatsPerBar(), beatUnit: signatureNumber(editorBeatUnitSelect)
});

/** The label of measure `index` in the list. */
function editorOptionText(index, keyClasses, layers) {
    return editorMeasureLabel(editor.measures[index], keyClasses, editor.sections[index],
        measureStrummingWords(layers.chords, index, layers.base, layers.beatsPerBar, layers.beatUnit));
}

/** Puts a measure's chords, section and strumming into its option in the list, in place. */
function refreshEditorMeasureOption(index) {
    const option = editorMeasures.children[index];
    if (option) option.textContent = editorOptionText(index, editorKeyClasses(), editorLayers());
}

/**
 * Every option's text, in place: for a change that can alter what other measures say, such as a
 * section's pattern, a section starting or ending, or the progression's pattern.
 */
function refreshEditorMeasureOptions() {
    const keyClasses = editorKeyClasses();
    const layers = editorLayers();
    for (const [index, option] of [...editorMeasures.children].entries()) {
        option.textContent = editorOptionText(index, keyClasses, layers);
    }
}

function renderEditorMeasures() {
    const keyClasses = editorKeyClasses();
    const layers = editorLayers();
    editorMeasures.replaceChildren();
    for (const index of editor.measures.keys()) {
        const option = document.createElement('li');
        option.setAttribute('role', 'option');
        option.id = `progression-editor-measure-${index}`;
        option.tabIndex = index === editor.current ? 0 : -1;
        option.setAttribute('aria-selected', String(index === editor.current));
        option.textContent = editorOptionText(index, keyClasses, layers);
        editorMeasures.append(option);
    }
    for (const input of [editorStrumFirstInput, editorStrumLastInput]) input.max = String(editor.measures.length);
    renderEditorPlayOrder();
}

/** Makes a measure current without moving focus: what the buttons do. */
function setEditorCurrent(index) {
    editor.current = Math.max(0, Math.min(editor.measures.length - 1, index));
    for (const [position, option] of [...editorMeasures.children].entries()) {
        option.tabIndex = position === editor.current ? 0 : -1;
        option.setAttribute('aria-selected', String(position === editor.current));
    }
    syncEditorChordField();
}

/** Makes a measure current and moves focus to it: what the arrows in the list do. */
function focusEditorMeasure(index) {
    setEditorCurrent(index);
    editorMeasures.children[editor.current]?.focus();
}

/**
 * Points the chord field at the current measure.
 *
 * The field starts empty, ready for a new chord: with it empty, Down lists the key's chords, and
 * what the measure already holds would only have to be deleted first. The label says what that is
 * instead, so it is heard on arriving without being in the way.
 */
function syncEditorChordField() {
    const measure = editor.measures[editor.current];
    editorChordLabel.textContent = `Chords for measure ${editor.current + 1}, ` +
        (measure ? `now ${formatMeasureChords(measure)}` : 'no chord yet');
    editorChordInput.value = '';
    closeEditorSuggestions();
    renderEditorVoicings();
    syncEditorSectionField();
    syncEditorMeasureStrumming();
}

// --- Voicings ---
//
// A Voicing list for each chord of the current measure, after the chord field. It starts on the
// chord library's default, so a player who never touches it gets what progressions always played.
// docs/chord-voicings-in-progressions.md.

/** A voicing in the list: "Voicing option 3: x x 3 2 1 1, from fret 1, common alternative". */
function editorVoicingLabel({ voicing, number, frets }, isDefault) {
    const where = voicing.shape ?? (voicing.lowestFret === 0 ? 'open position' : `from fret ${voicing.lowestFret}`);
    return `Voicing option ${number}${isDefault ? ', the default' : ''}: ${fretsText(frets)}, ${where}, ${CONFIDENCE_LABELS[voicing.confidence]}`;
}

/** Builds the Voicing lists for the current measure's chords. */
function renderEditorVoicings() {
    const measure = editor.measures[editor.current] ?? [];
    editorVoicings.replaceChildren(...measure.map((chord, index) => {
        const id = `progression-editor-voicing-${index}`;
        const paragraph = document.createElement('p');
        const label = document.createElement('label');
        label.htmlFor = id;
        label.textContent = `Voicing for ${chordDisplayName(chord)}` +
            (measure.length > 1 ? ` on beat ${formatBeat(chord.beat)}` : '') + `, measure ${editor.current + 1}`;
        const select = document.createElement('select');
        select.id = id;

        const standard = defaultFrets(chordLibrary, chord);
        const options = voicingChoices(chordLibraryEntry(chord)).map(choice =>
            ({ frets: choice.frets, label: editorVoicingLabel(choice, sameFrets(choice.frets, standard)) }));
        // Frets a file gave this chord that the library has no voicing for, offered in every
        // measure with the chord, as a pattern without a name is.
        for (const other of editor.measures.flatMap(m => m ?? [])) {
            if (!other.frets || other.root !== chord.root || other.suffix !== chord.suffix) continue;
            if (options.some(option => sameFrets(option.frets, other.frets))) continue;
            options.push({ frets: other.frets, label: `From this progression: ${fretsText(other.frets)}` });
        }
        if (options.length === 0) {
            options.push({ frets: standard, label: 'The chord library has no voicing for this chord' });
        }
        for (const [value, option] of options.entries()) addOption(select, String(value), option.label);
        select.value = String(options.findIndex(option => sameFrets(option.frets, chord.frets ?? standard)));

        // The lists are left in place, so focus stays on this one while its options are arrowed through.
        select.addEventListener('change', () => {
            const frets = ownFrets(chordLibrary, chord, options[Number(select.value)].frets);
            if (frets) chord.frets = frets;
            else delete chord.frets;
            refreshEditorMeasureOption(editor.current);
        });
        // As in the editor's other fields for a measure, enter goes back to it in the list.
        select.addEventListener('keydown', event => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            focusEditorMeasure(editor.current);
        });
        paragraph.append(label, ' ', select);
        return paragraph;
    }));
}

// Emptied a few seconds after each message. The message is spoken when it is set; left in place,
// it would be read again, out of date, by anyone reading down through the dialog later.
const EDITOR_STATUS_SECONDS = 4;
let editorStatusTimer = null;

function editorAnnounce(text) {
    clearTimeout(editorStatusTimer);
    announceLiveRegion(editorStatus, text);
    editorStatusTimer = setTimeout(() => { editorStatus.textContent = ''; }, EDITOR_STATUS_SECONDS * 1000);
}

/**
 * Adds a measure after the current one. `toChordField` is Control+I: an empty measure is there to
 * be given chords, so focus goes straight to the field, whose label says which measure it is.
 */
function editorInsert({ duplicate = false, moveFocus = false, toChordField = false } = {}) {
    if (editor.measures.length >= MAX_MEASURES) {
        editorAnnounce(`A progression can have at most ${MAX_MEASURES} measures.`);
        return;
    }
    const source = editor.measures[editor.current];
    const copy = duplicate && source ? source.map(chord => ({ ...chord })) : null;
    editor.measures.splice(editor.current + 1, 0, copy);
    // A new measure, or a copy, starts no section: it joins the one it is inserted into.
    editor.sections.splice(editor.current + 1, 0, null);
    editor.sectionPatterns.splice(editor.current + 1, 0, null);
    // A copy keeps the measure's own strumming pattern; a new measure has none.
    editor.measurePatterns.splice(editor.current + 1, 0,
        copy ? editor.measurePatterns[editor.current] ?? null : null);
    editor.current += 1;
    renderEditorMeasures();
    if (toChordField) {
        setEditorCurrent(editor.current);
        editorChordInput.focus();
        return;
    }
    if (moveFocus) focusEditorMeasure(editor.current);
    else setEditorCurrent(editor.current);
    editorAnnounce(copy
        ? `Duplicated ${formatMeasureChords(copy)} as measure ${editor.current + 1}.`
        : `Inserted measure ${editor.current + 1}, with no chord yet.`);
}

function editorRemove({ moveFocus = false } = {}) {
    if (editor.measures.length === 1) {
        editorAnnounce('A progression needs at least one measure.');
        return;
    }
    const removed = editor.current + 1;
    editor.measures.splice(editor.current, 1);
    // A section starting at the measure removed starts at the one after it instead, where that
    // measure starts none of its own: removing the first measure of a chorus keeps the chorus.
    const gone = editor.sections[editor.current] ?? null;
    const { sections, moved } = removeMeasureSection(editor.sections, editor.current);
    editor.sections = sections;
    // A section that ends with it leaves the play order too.
    if (gone && !moved) dropEditorSectionFromPlayOrder(gone);
    // The section's strumming pattern goes where its start goes.
    const sectionPattern = editor.sectionPatterns[editor.current] ?? null;
    editor.sectionPatterns.splice(editor.current, 1);
    if (moved) editor.sectionPatterns[editor.current] = sectionPattern;
    editor.measurePatterns.splice(editor.current, 1);
    editor.current = Math.min(editor.current, editor.measures.length - 1);
    renderEditorMeasures();
    if (moveFocus) focusEditorMeasure(editor.current);
    else setEditorCurrent(editor.current);
    editorAnnounce(`Removed measure ${removed}. ${editor.measures.length} measures left.` +
        (moved ? ` ${moved} now starts at measure ${removed}.` : ''));
}

function editorMove(delta, { moveFocus = false } = {}) {
    const target = editor.current + delta;
    if (target < 0 || target >= editor.measures.length) {
        editorAnnounce(delta < 0 ? 'Already the first measure.' : 'Already the last measure.');
        return;
    }
    const measures = editor.measures;
    [measures[editor.current], measures[target]] = [measures[target], measures[editor.current]];
    // A section start moves with its measure.
    // A measure keeps its own strumming pattern, and a section start keeps its section's.
    for (const list of [editor.sections, editor.sectionPatterns, editor.measurePatterns]) {
        [list[editor.current], list[target]] = [list[target], list[editor.current]];
    }
    editor.current = target;
    renderEditorMeasures();
    if (moveFocus) focusEditorMeasure(target);
    else setEditorCurrent(target);
    const moved = measures[target];
    editorAnnounce(`Moved ${moved ? formatMeasureChords(moved) : 'the empty measure'} to measure ${target + 1}.`);
}

editorMeasures.addEventListener('keydown', event => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    const index = [...editorMeasures.children].indexOf(option);
    const key = event.key;
    const plain = !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey;

    if (event.altKey && !event.ctrlKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
        editorMove(key === 'ArrowUp' ? -1 : 1, { moveFocus: true });
    } else if (plain && key === 'ArrowDown') {
        focusEditorMeasure(index + 1);
    } else if (plain && key === 'ArrowUp') {
        focusEditorMeasure(index - 1);
    } else if (plain && key === 'Home') {
        focusEditorMeasure(0);
    } else if (plain && key === 'End') {
        focusEditorMeasure(editor.measures.length - 1);
    } else if (plain && key === 'Enter') {
        editorChordInput.focus();
    } else if (plain && key === 'Delete') {
        editorRemove({ moveFocus: true });
    } else if (event.ctrlKey && !event.altKey && key.toLowerCase() === 'i') {
        editorInsert({ toChordField: true });
    } else if (event.ctrlKey && !event.altKey && key.toLowerCase() === 'd') {
        editorInsert({ duplicate: true, moveFocus: true });
    } else if (event.ctrlKey && !event.altKey && key.toLowerCase() === 'e') {
        focusEditorSectionField();
    } else if (event.ctrlKey && !event.altKey && key.toLowerCase() === 'u') {
        focusEditorMeasurePattern();
    } else {
        return;
    }
    event.preventDefault();
});

// A click on a measure goes to the chord field, as Enter does. A screen reader in browse mode sends
// Enter on a measure as a click, so this is the same key whichever mode it is in. In browse mode
// NVDA shows the list as one line, and Enter there clicks the list itself: that goes into it, to
// the current measure, where the screen reader changes to focus mode.
editorMeasures.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (!option) {
        focusEditorMeasure(editor.current);
        return;
    }
    setEditorCurrent([...editorMeasures.children].indexOf(option));
    editorChordInput.focus();
});

document.getElementById('progression-editor-insert-button').addEventListener('click', () => editorInsert());
document.getElementById('progression-editor-duplicate-button')
    .addEventListener('click', () => editorInsert({ duplicate: true }));
document.getElementById('progression-editor-remove-button').addEventListener('click', () => editorRemove());
document.getElementById('progression-editor-up-button').addEventListener('click', () => editorMove(-1));
document.getElementById('progression-editor-down-button').addEventListener('click', () => editorMove(1));

// The key only changes which chords are marked as outside it and which are suggested first; the
// chords already chosen stay as they are.
editorKeySelect.addEventListener('change', () => {
    renderEditorMeasures();
    closeEditorSuggestions();
});

// --- The chord field, a combo box ---

/** Library chords by their written name, and by that name in lower case for forgiving typing. */
let editorChordNames = null;

function editorChordByName(text) {
    if (!editorChordNames) {
        editorChordNames = { exact: new Map(), folded: new Map() };
        for (const entry of chordLibrary?.chords ?? []) {
            const name = chordDisplayName(entry);
            editorChordNames.exact.set(name, entry);
            const folded = name.toLowerCase();
            // Two chords can differ only by case ("Am" against "AM" does not happen today, but a
            // guess between two is worse than no guess), so an ambiguous folding matches nothing.
            editorChordNames.folded.set(folded, editorChordNames.folded.has(folded) ? null : entry);
        }
    }
    return editorChordNames.exact.get(text) ?? editorChordNames.folded.get(text.toLowerCase()) ?? null;
}

/**
 * The chord being typed: the last word in the field, without any @ and beat after it.
 *
 * The field holds a list, "G D C@4", and the suggestions are for the chord at the end of it. After
 * a space nothing of the next chord is typed yet, so Down offers the key's chords for it.
 */
function editorLastWord() {
    const value = editorChordInput.value;
    const start = value.search(/\S*$/);
    const word = value.slice(start);
    const at = word.indexOf('@');
    return { start, name: at < 0 ? word : word.slice(0, at), rest: at < 0 ? '' : word.slice(at) };
}

/**
 * What the chord field offers for the chord being typed.
 *
 * Nothing typed: the chords the key is built from, in scale order with their degrees, since that is
 * what a progression is mostly made of. Something typed: every library chord whose name starts
 * with it, the ones in the key first. Outside the key is said, never refused.
 */
function editorSuggestionsFor(text) {
    // Degrees are said as numbers: a screen reader reads "ii" as two letters.
    const degreeNumber = degree => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
        .indexOf(degree.toUpperCase()) + 1;
    const keyClasses = editorKeyClasses();
    const trimmed = text.trim();
    if (trimmed === '') {
        const { key, mode } = editorKey();
        return degreeChords(progressionModel, mode, key)
            .filter(chord => chordLibraryEntry(chord))
            .map(chord => ({ chord, label: `${chordDisplayName(chord)}, degree ${degreeNumber(chord.degree)}` }));
    }
    const needle = trimmed.toLowerCase();
    return (chordLibrary?.chords ?? [])
        .map(entry => ({ entry, name: chordDisplayName(entry) }))
        .filter(({ name }) => name.toLowerCase().startsWith(needle))
        .map(({ entry, name }) => ({ entry, name, inKey: isChordInKey(entry, keyClasses) }))
        .sort((a, b) =>
            Number(b.name === trimmed) - Number(a.name === trimmed) ||
            Number(b.inKey) - Number(a.inKey) ||
            a.name.length - b.name.length ||
            a.name.localeCompare(b.name))
        .slice(0, 40)
        .map(({ entry, name, inKey }) => ({
            chord: { root: entry.root, suffix: entry.suffix },
            label: name + (inKey ? '' : ', outside the key')
        }));
}

function closeEditorSuggestions() {
    editor.suggestions = [];
    editor.suggestionIndex = -1;
    editorSuggestions.replaceChildren();
    editorSuggestions.hidden = true;
    editorChordInput.setAttribute('aria-expanded', 'false');
    editorChordInput.removeAttribute('aria-activedescendant');
}

function renderEditorSuggestions() {
    editorSuggestions.replaceChildren();
    for (const [index, suggestion] of editor.suggestions.entries()) {
        const option = document.createElement('li');
        option.setAttribute('role', 'option');
        option.id = `progression-editor-suggestion-${index}`;
        option.setAttribute('aria-selected', String(index === editor.suggestionIndex));
        option.textContent = suggestion.label;
        option.addEventListener('mousedown', event => event.preventDefault());
        option.addEventListener('click', () => takeEditorSuggestion(suggestion.chord));
        editorSuggestions.append(option);
    }
    const open = editor.suggestions.length > 0;
    editorSuggestions.hidden = !open;
    editorChordInput.setAttribute('aria-expanded', String(open));
    if (editor.suggestionIndex >= 0) {
        editorChordInput.setAttribute('aria-activedescendant',
            `progression-editor-suggestion-${editor.suggestionIndex}`);
    } else {
        editorChordInput.removeAttribute('aria-activedescendant');
    }
}

function openEditorSuggestions(highlight) {
    editor.suggestions = editorSuggestionsFor(editorLastWord().name);
    editor.suggestionIndex = editor.suggestions.length > 0 ? highlight : -1;
    renderEditorSuggestions();
}

/** The beats in a measure, as the time signature field has them now. */
function editorBeatsPerBar() {
    return signatureNumber(editorBeatsInput);
}

/**
 * A sentence for each chord the strumming pattern chosen does not strike where it starts, or ''.
 * Said after the chords are taken: it is how they will sound, not a mistake.
 */
function editorLateChordsNote(measure) {
    // The pattern this measure strums: its own, its section's or the progression's.
    const pattern = layeredPatterns(editorLayerChords(), editorBasePattern(), editorBeatsPerBar())[editor.current].strokes;
    const late = chordsStruckLate(measure, pattern, editorBeatsPerBar());
    return late.map(({ chord, heardAt }) => (heardAt === null
        ? `The pattern does not strum ${chordDisplayName(chord)} before the next chord.`
        : `The pattern first strums ${chordDisplayName(chord)} on ${formatBeat(heardAt)}.`)).join(' ');
}

/**
 * Gives the current measure its chords.
 *
 * With `returnToList`, focus goes back to that measure in the list, which reads out its new
 * chords; that is what Enter and a click do. Otherwise -- leaving the field with Tab -- focus
 * stays where it went and the change is announced instead.
 */
function commitEditorChords(measure, { returnToList = false } = {}) {
    // A chord the measure already had keeps its voicing: typing F C over F adds a C to the same F.
    measure = keepVoicings(editor.measures[editor.current], measure);
    editor.measures[editor.current] = measure;
    refreshEditorMeasureOption(editor.current);
    syncEditorChordField();
    const note = editorLateChordsNote(measure);
    if (returnToList) {
        focusEditorMeasure(editor.current);
        if (note) editorAnnounce(note);
    } else {
        editorAnnounce(`Measure ${editor.current + 1} is ${formatMeasureChords(measure)}.${note ? ` ${note}` : ''}`);
    }
}

/**
 * Takes what was typed as the measure's chords, if it reads.
 *
 * An empty field changes nothing: the field starts empty, so empty means no new chord was given.
 * Anything that does not read is announced with the reason; `revert` empties the field too, for
 * when it is being left, while Enter leaves the text there to be corrected.
 */
function commitEditorTypedChord({ revert = false, returnToList = false } = {}) {
    const text = editorChordInput.value.trim();
    if (text === '') {
        closeEditorSuggestions();
        if (returnToList) focusEditorMeasure(editor.current);
        return true;
    }
    const read = parseMeasureChords(text, { beatsPerBar: editorBeatsPerBar(), chordByName: editorChordByName });
    if (!read.error) {
        commitEditorChords(read.chords, { returnToList });
        return true;
    }
    editorAnnounce(read.error);
    if (revert) editorChordInput.value = '';
    return false;
}

/**
 * Puts a chosen suggestion in place of the chord being typed, keeping any @ and beat after it,
 * and takes the whole field. With one chord in the field this is simply choosing it.
 */
function takeEditorSuggestion(chord) {
    const { start, rest } = editorLastWord();
    editorChordInput.value = editorChordInput.value.slice(0, start) + chordDisplayName(chord) + rest;
    closeEditorSuggestions();
    commitEditorTypedChord({ returnToList: true });
}

editorChordInput.addEventListener('input', () => openEditorSuggestions(-1));

editorChordInput.addEventListener('keydown', event => {
    const open = !editorSuggestions.hidden;
    if (event.key === 'ArrowDown') {
        if (!open) openEditorSuggestions(0);
        else {
            editor.suggestionIndex = Math.min(editor.suggestions.length - 1, editor.suggestionIndex + 1);
            renderEditorSuggestions();
        }
    } else if (event.key === 'ArrowUp') {
        if (!open) return;
        editor.suggestionIndex = Math.max(0, editor.suggestionIndex - 1);
        renderEditorSuggestions();
    } else if (event.key === 'Enter') {
        if (open && editor.suggestionIndex >= 0) {
            takeEditorSuggestion(editor.suggestions[editor.suggestionIndex].chord);
        } else {
            commitEditorTypedChord({ returnToList: true });
        }
    } else if (event.key === 'Escape') {
        // Closes the list and nothing else. Only with the list already closed does Escape reach
        // the dialog.
        if (!open) return;
        closeEditorSuggestions();
    } else {
        if (event.key === 'Tab') {
            closeEditorSuggestions();
            // Taken before focus moves, so the chord's Voicing list is there to be the next stop.
            // The change event comes too late: the browser has chosen the next stop by then.
            if (!event.shiftKey) commitEditorTypedChord({ revert: true });
        }
        return;
    }
    event.preventDefault();
});

editorChordInput.addEventListener('change', () => commitEditorTypedChord({ revert: true }));

// --- The section field, a combo box ---
//
// Free text, with the common names offered: downArrow lists Intro, Verse, Pre-Chorus, Chorus and
// the rest, then the names this progression already uses, and typing narrows the list to the names
// starting with what is typed. Any name can be typed, such as Verse 2 or A. Unlike the chord field
// it shows what the measure has, since clearing it is how a section is ended.

/** Points the section field at the current measure. */
function syncEditorSectionField() {
    editorSectionLabel.textContent = `Section starting at measure ${editor.current + 1}`;
    editorSectionInput.value = editor.sections[editor.current] ?? '';
    closeEditorSectionSuggestions();
    syncEditorSectionPatternSelect();
}

function editorSectionSuggestionsFor(text) {
    const needle = text.trim().toLowerCase();
    const names = [...COMMON_SECTION_NAMES];
    for (const name of editor.sections) {
        if (name && !names.some(n => n.toLowerCase() === name.toLowerCase())) names.push(name);
    }
    // A name another section has is not offered, since a name is used once; the measure's own is.
    const taken = name => editor.sections.some((section, i) => i !== editor.current && sameSectionName(section, name));
    return names.filter(name => name.toLowerCase().startsWith(needle) && !taken(name));
}

function closeEditorSectionSuggestions() {
    editor.sectionSuggestions = [];
    editor.sectionSuggestionIndex = -1;
    editorSectionSuggestions.replaceChildren();
    editorSectionSuggestions.hidden = true;
    editorSectionInput.setAttribute('aria-expanded', 'false');
    editorSectionInput.removeAttribute('aria-activedescendant');
}

function renderEditorSectionSuggestions() {
    editorSectionSuggestions.replaceChildren();
    for (const [index, name] of editor.sectionSuggestions.entries()) {
        const option = document.createElement('li');
        option.setAttribute('role', 'option');
        option.id = `progression-editor-section-suggestion-${index}`;
        option.setAttribute('aria-selected', String(index === editor.sectionSuggestionIndex));
        option.textContent = name;
        option.addEventListener('mousedown', event => event.preventDefault());
        option.addEventListener('click', () => takeEditorSectionName(name));
        editorSectionSuggestions.append(option);
    }
    const open = editor.sectionSuggestions.length > 0;
    editorSectionSuggestions.hidden = !open;
    editorSectionInput.setAttribute('aria-expanded', String(open));
    if (editor.sectionSuggestionIndex >= 0) {
        editorSectionInput.setAttribute('aria-activedescendant',
            `progression-editor-section-suggestion-${editor.sectionSuggestionIndex}`);
    } else {
        editorSectionInput.removeAttribute('aria-activedescendant');
    }
}

function openEditorSectionSuggestions(highlight) {
    editor.sectionSuggestions = editorSectionSuggestionsFor(editorSectionInput.value);
    editor.sectionSuggestionIndex = editor.sectionSuggestions.length > 0 ? highlight : -1;
    renderEditorSectionSuggestions();
}

/**
 * Gives the current measure the section name in the field, or takes its section start away where
 * the field is empty. Returns whether it could. Said only where something changed. With `returnToList`, focus goes back to
 * the measure, whose option then says the name.
 */
function commitEditorSection({ returnToList = false } = {}) {
    closeEditorSectionSuggestions();
    const index = editor.current;
    const name = cleanSectionName(editorSectionInput.value);
    const before = editor.sections[index] ?? null;
    // A name is used once, ignoring case: a section is played again through the play order, not
    // made twice (docs/progression-sections.md, Play order). Refused, the field keeps what was typed.
    const other = name ? editor.sections.findIndex((section, i) => i !== index && sameSectionName(section, name)) : -1;
    if (other >= 0) {
        editorAnnounce(`${editor.sections[other]} is already used, at measure ${other + 1}.`);
        editorSectionInput.focus();
        return false;
    }
    editorSectionInput.value = name ?? '';
    // What plays, measure by measure, to tell whether ending a section changed it.
    const playedBefore = editorPlayedMeasures();
    if (name !== before) {
        editor.sections[index] = name;
        // Ending a section takes its pattern and its entries in the play order with it; a new one
        // goes into the play order where it keeps the song playing as before.
        if (!name) {
            editor.sectionPatterns[index] = null;
            dropEditorSectionFromPlayOrder(before);
        } else if (before) {
            renameEditorSectionInPlayOrder(before, name);
        } else {
            addEditorSectionToPlayOrder(index, name);
        }
        // Other measures can change what they say: one whose own pattern is now its section's.
        refreshEditorMeasureOptions();
        syncEditorSectionPatternSelect();
        renderEditorPlayOrder();
    }
    if (returnToList) focusEditorMeasure(index);
    if (name === before) return true;
    if (name) {
        // Starting a section inside an entry played more than once plays each part that many times
        // in turn, so the measures play in another order; then the new play order is said too
        // (docs/progression-sections.md, Times to play). The name is heard from the option itself
        // when focus goes back to it.
        const order = editorPlayedMeasures() !== playedBefore ? editorPlayOrderSentence() : '';
        const text = [returnToList ? '' : `${name} starts at measure ${index + 1}.`, order].filter(Boolean).join(' ');
        if (text) editorAnnounce(text);
        return true;
    }
    const joined = sectionOfMeasure(editor.sections, index);
    // Ending a section can change what plays, where the play order played it apart from the
    // section before it; then the new play order is said (docs/progression-sections.md, Changed
    // on review).
    editorAnnounce(`Measure ${index + 1} no longer starts a section. ` +
        (joined ? `It is part of ${joined}.` : 'It is before the first section.') +
        (editorPlayedMeasures() !== playedBefore ? ` ${editorPlayOrderSentence()}` : ''));
    return true;
}

/** The measures the play order plays, in turn, as text to compare. */
function editorPlayedMeasures() {
    return playOrderBars(editorSectionMeasures(), editor.playOrder).map(bar => bar.index).join(' ');
}

/** "The play order is now Intro, Verse 20 times.", or "The play order is now empty." */
function editorPlayOrderSentence() {
    const measures = editorSectionMeasures();
    return effectivePlayOrder(measures, editor.playOrder).length === 0
        ? 'The play order is now empty.'
        : `The play order is now ${playOrderText(measures, editor.playOrder)}.`;
}

/**
 * ctrl+e in the list of measures: the section field for the current measure, as ctrl+i goes to the
 * chord field of a new one. The Sections disclosure is expanded if it is not, and the name the
 * measure has is selected, so typing replaces it and delete clears it. enter then goes back to the
 * measure. ctrl+e was free in the app, and a page can take it from the browser, where ctrl+t and
 * ctrl+w cannot be; ctrl+s means save everywhere else.
 */
function focusEditorSectionField() {
    editorSectionInput.closest('details').open = true;
    syncEditorSectionField();
    editorSectionInput.focus();
    editorSectionInput.select();
}

function takeEditorSectionName(name) {
    editorSectionInput.value = name;
    commitEditorSection({ returnToList: true });
}

editorSectionInput.addEventListener('input', () => openEditorSectionSuggestions(-1));

editorSectionInput.addEventListener('keydown', event => {
    const open = !editorSectionSuggestions.hidden;
    if (event.key === 'ArrowDown') {
        if (!open) openEditorSectionSuggestions(0);
        else {
            editor.sectionSuggestionIndex = Math.min(editor.sectionSuggestions.length - 1, editor.sectionSuggestionIndex + 1);
            renderEditorSectionSuggestions();
        }
    } else if (event.key === 'ArrowUp') {
        if (!open) return;
        editor.sectionSuggestionIndex = Math.max(0, editor.sectionSuggestionIndex - 1);
        renderEditorSectionSuggestions();
    } else if (event.key === 'Enter') {
        if (open && editor.sectionSuggestionIndex >= 0) {
            takeEditorSectionName(editor.sectionSuggestions[editor.sectionSuggestionIndex]);
        } else {
            commitEditorSection({ returnToList: true });
        }
    } else if (event.key === 'Escape') {
        // Closes the list and nothing else, as in the chord field.
        if (!open) return;
        closeEditorSectionSuggestions();
    } else {
        if (event.key === 'Tab') closeEditorSectionSuggestions();
        return;
    }
    event.preventDefault();
});

editorSectionInput.addEventListener('change', () => commitEditorSection());

// --- The play order, a list box ---
//
// How the whole song is played: a list of entries { name, times }, each a section and how many
// times in a row to play it; a section may be in more than one entry. editor.playOrder is null while
// it is the default, every section once in the order they are made, and follows the sections as
// they change; once an entry is inserted, removed, moved or given a count it is a list of its own.
// Measures before the first section are played once, before it, and are not entries. The list takes
// the Measures list's keys. docs/progression-sections.md, Play order and Times to play.

const editorPlayOrderDetails = document.getElementById('progression-editor-play-order');
const editorPlayOrderNone = document.getElementById('progression-editor-play-order-none');
const editorPlayOrderControls = document.getElementById('progression-editor-play-order-controls');
const editorPlayOrderList = document.getElementById('progression-editor-play-order-list');
const editorPlayOrderSectionSelect = document.getElementById('progression-editor-play-order-section-select');
const editorPlayOrderTimesInput = document.getElementById('progression-editor-play-order-times-input');
const editorPlayOrderTimesLabel = document.getElementById('progression-editor-play-order-times-label');

/** The editor's sections as playOrder.mjs reads measures. */
function editorSectionMeasures() {
    return editor.sections.map(section => ({ section }));
}

/** The play order as it stands: the editor's own, or every section once, in order. */
function editorPlayOrder() {
    return effectivePlayOrder(editorSectionMeasures(), editor.playOrder);
}

/** The play order made the editor's own, for an entry inserted, removed or moved. */
function ownEditorPlayOrder() {
    editor.playOrder = editorPlayOrder();
    return editor.playOrder;
}

/** "Chorus, 3 of 8", or "Chorus, 20 times, 3 of 8": an entry as its option says it. */
function editorPlayOrderEntryText(order, index) {
    const { name, times } = order[index];
    return `${name}, ${times > 1 ? `${times} times, ` : ''}${index + 1} of ${order.length}`;
}

/**
 * Builds the list of entries again, and the Section to insert list. Without sections there is
 * nothing to order, and the disclosure says so in place of the controls. An empty play order is
 * one option saying so, so the list can still be reached and ctrl+i still inserts.
 */
function renderEditorPlayOrder() {
    const names = sectionNames(editorSectionMeasures());
    editorPlayOrderNone.hidden = names.length > 0;
    editorPlayOrderControls.hidden = names.length === 0;
    const order = editorPlayOrder();
    editor.playOrderCurrent = Math.max(0, Math.min(order.length - 1, editor.playOrderCurrent));
    editorPlayOrderList.replaceChildren();
    if (order.length === 0) {
        const option = document.createElement('li');
        option.setAttribute('role', 'option');
        option.id = 'progression-editor-play-order-empty';
        option.tabIndex = 0;
        option.setAttribute('aria-selected', 'true');
        option.textContent = 'No sections in the play order. ctrl+i inserts one.';
        editorPlayOrderList.append(option);
    }
    for (const index of order.keys()) {
        const option = document.createElement('li');
        option.setAttribute('role', 'option');
        option.id = `progression-editor-play-order-${index}`;
        option.tabIndex = index === editor.playOrderCurrent ? 0 : -1;
        option.setAttribute('aria-selected', String(index === editor.playOrderCurrent));
        option.textContent = editorPlayOrderEntryText(order, index);
        editorPlayOrderList.append(option);
    }
    const chosen = editorPlayOrderSectionSelect.value;
    editorPlayOrderSectionSelect.replaceChildren(...names.map(name => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name;
        return option;
    }));
    // The name chosen before stays chosen; otherwise the current entry's section.
    editorPlayOrderSectionSelect.value = names.includes(chosen) ? chosen : (order[editor.playOrderCurrent]?.name ?? names[0] ?? '');
    syncEditorPlayOrderTimes();
}

/**
 * Times to play follows the current entry, as the section field follows the current measure:
 * "Times to play Chorus, entry 3". With the play order empty it has no entry and is disabled.
 */
function syncEditorPlayOrderTimes() {
    const entry = editorPlayOrder()[editor.playOrderCurrent];
    editorPlayOrderTimesInput.disabled = !entry;
    editorPlayOrderTimesLabel.textContent = entry
        ? `Times to play ${entry.name}, entry ${editor.playOrderCurrent + 1}` : 'Times to play';
    editorPlayOrderTimesInput.value = String(entry?.times ?? 1);
}

/** Makes an entry current, moving focus to it with `focus`. */
function setEditorPlayOrderCurrent(index, { focus = false } = {}) {
    const order = editorPlayOrder();
    editor.playOrderCurrent = Math.max(0, Math.min(order.length - 1, index));
    if (order.length > 0) {
        for (const [position, option] of [...editorPlayOrderList.children].entries()) {
            option.tabIndex = position === editor.playOrderCurrent ? 0 : -1;
            option.setAttribute('aria-selected', String(position === editor.playOrderCurrent));
        }
    }
    syncEditorPlayOrderTimes();
    if (focus) editorPlayOrderList.children[order.length === 0 ? 0 : editor.playOrderCurrent]?.focus();
}

/**
 * Inserts the section chosen in Section to insert after the current entry, or as the first where
 * the play order is empty. `toList` is enter in Section to insert, which goes back to the new entry,
 * whose option says what it is; from the button focus stays, and the insertion is said.
 */
function editorPlayOrderInsert({ toList = false } = {}) {
    const name = editorPlayOrderSectionSelect.value;
    if (!name) return;
    const order = ownEditorPlayOrder();
    const at = order.length === 0 ? 0 : editor.playOrderCurrent + 1;
    order.splice(at, 0, { name, times: 1 });
    editor.playOrderCurrent = at;
    renderEditorPlayOrder();
    if (toList) setEditorPlayOrderCurrent(at, { focus: true });
    else editorAnnounce(`Inserted ${name} as ${at + 1} of ${order.length} in the play order.`);
}

function editorPlayOrderRemove({ moveFocus = false } = {}) {
    const order = ownEditorPlayOrder();
    if (order.length === 0) {
        editorAnnounce('The play order is empty.');
        return;
    }
    const at = editor.playOrderCurrent;
    const [{ name }] = order.splice(at, 1);
    editor.playOrderCurrent = Math.min(at, order.length - 1);
    renderEditorPlayOrder();
    if (moveFocus) setEditorPlayOrderCurrent(editor.playOrderCurrent, { focus: true });
    editorAnnounce(`Removed ${name}, ${at + 1} in the play order. ` +
        (order.length === 0 ? 'The play order is empty.' : `${order.length} left.`));
}

function editorPlayOrderMove(delta, { moveFocus = false } = {}) {
    const order = ownEditorPlayOrder();
    const at = editor.playOrderCurrent;
    const target = at + delta;
    if (order.length === 0 || target < 0 || target >= order.length) {
        editorAnnounce(order.length === 0 ? 'The play order is empty.'
            : delta < 0 ? 'Already the first in the play order.' : 'Already the last in the play order.');
        return;
    }
    [order[at], order[target]] = [order[target], order[at]];
    editor.playOrderCurrent = target;
    renderEditorPlayOrder();
    if (moveFocus) setEditorPlayOrderCurrent(target, { focus: true });
    editorAnnounce(`Moved ${order[target].name} to ${target + 1} of ${order.length}.`);
}

/** ctrl+i in the play order: Section to insert, on the current entry's section. */
function focusEditorPlayOrderSectionSelect() {
    const current = editorPlayOrder()[editor.playOrderCurrent];
    if (current) editorPlayOrderSectionSelect.value = current.name;
    editorPlayOrderSectionSelect.focus();
}

/**
 * ctrl+e in the play order: Times to play for the current entry, its number selected, so typing
 * replaces it, as ctrl+e in the list of measures goes to the section field.
 */
function focusEditorPlayOrderTimes() {
    if (editorPlayOrder().length === 0) {
        editorAnnounce('The play order is empty.');
        return;
    }
    syncEditorPlayOrderTimes();
    editorPlayOrderTimesInput.focus();
    editorPlayOrderTimesInput.select();
}

/**
 * Gives the current entry the count in Times to play, a whole number from 1 to 99; what cannot be
 * read as one is put back as it was. Said where something changed and focus stays; with
 * `returnToList`, focus goes back to the entry, whose option says its count.
 */
function commitEditorPlayOrderTimes({ returnToList = false } = {}) {
    const entry = editorPlayOrder()[editor.playOrderCurrent];
    if (!entry) return;
    const typed = editorPlayOrderTimesInput.value.trim();
    const times = typed === '' || !Number.isFinite(Number(typed)) ? entry.times : playTimes(typed);
    editorPlayOrderTimesInput.value = String(times);
    const changed = times !== entry.times;
    if (changed) {
        ownEditorPlayOrder()[editor.playOrderCurrent] = { name: entry.name, times };
        renderEditorPlayOrder();
    }
    if (returnToList) {
        setEditorPlayOrderCurrent(editor.playOrderCurrent, { focus: true });
    } else if (changed) {
        editorAnnounce(`${entry.name}, entry ${editor.playOrderCurrent + 1}, plays ${times === 1 ? 'once' : `${times} times`}.`);
    }
}

// enter takes the count and goes back to the entry; escape goes back without it; leaving takes it.
editorPlayOrderTimesInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
        commitEditorPlayOrderTimes({ returnToList: true });
    } else if (event.key === 'Escape') {
        syncEditorPlayOrderTimes();
        setEditorPlayOrderCurrent(editor.playOrderCurrent, { focus: true });
    } else {
        return;
    }
    event.preventDefault();
});
editorPlayOrderTimesInput.addEventListener('blur', () => commitEditorPlayOrderTimes());

editorPlayOrderList.addEventListener('keydown', event => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    const index = [...editorPlayOrderList.children].indexOf(option);
    const key = event.key;
    const plain = !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey;
    const last = editorPlayOrder().length - 1;

    if (event.altKey && !event.ctrlKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
        editorPlayOrderMove(key === 'ArrowUp' ? -1 : 1, { moveFocus: true });
    } else if (plain && key === 'ArrowDown') {
        setEditorPlayOrderCurrent(index + 1, { focus: true });
    } else if (plain && key === 'ArrowUp') {
        setEditorPlayOrderCurrent(index - 1, { focus: true });
    } else if (plain && key === 'Home') {
        setEditorPlayOrderCurrent(0, { focus: true });
    } else if (plain && key === 'End') {
        setEditorPlayOrderCurrent(last, { focus: true });
    } else if (plain && key === 'Delete') {
        editorPlayOrderRemove({ moveFocus: true });
    } else if (event.ctrlKey && !event.altKey && key.toLowerCase() === 'i') {
        focusEditorPlayOrderSectionSelect();
    } else if (event.ctrlKey && !event.altKey && key.toLowerCase() === 'e') {
        focusEditorPlayOrderTimes();
    } else {
        return;
    }
    event.preventDefault();
});

editorPlayOrderList.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (!option || editorPlayOrder().length === 0) return;
    setEditorPlayOrderCurrent([...editorPlayOrderList.children].indexOf(option), { focus: true });
});

// enter inserts and goes back to the list; escape goes back without inserting.
editorPlayOrderSectionSelect.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
        editorPlayOrderInsert({ toList: true });
    } else if (event.key === 'Escape') {
        setEditorPlayOrderCurrent(editor.playOrderCurrent, { focus: true });
    } else {
        return;
    }
    event.preventDefault();
});

document.getElementById('progression-editor-play-order-insert-button').addEventListener('click', () => editorPlayOrderInsert());
document.getElementById('progression-editor-play-order-remove-button').addEventListener('click', () => editorPlayOrderRemove());
document.getElementById('progression-editor-play-order-up-button').addEventListener('click', () => editorPlayOrderMove(-1));
document.getElementById('progression-editor-play-order-down-button').addEventListener('click', () => editorPlayOrderMove(1));

/**
 * A section newly started at measure `index` goes into a play order of the editor's own where it
 * keeps the song playing the same measures: after every entry of the section it was split from, or
 * first, for measures that were before the first section. A default play order follows the
 * sections already.
 */
function addEditorSectionToPlayOrder(index, name) {
    if (!editor.playOrder) return;
    const from = sectionOfMeasure(editor.sections.map((section, i) => (i === index ? null : section)), index);
    if (!from) {
        editor.playOrder.unshift({ name, times: 1 });
        return;
    }
    // The new section is played as often as the one it was split from, right after it. An entry
    // played once still plays the same measures; one played more than once now plays each part that
    // many times in turn (docs/progression-sections.md, Times to play).
    editor.playOrder = editor.playOrder.flatMap(entry => (entry.name === from ? [entry, { name, times: entry.times }] : [entry]));
}

/** A section renamed: its entries in the play order take the new name. */
function renameEditorSectionInPlayOrder(before, name) {
    if (editor.playOrder) editor.playOrder = editor.playOrder.map(entry => (entry.name === before ? { ...entry, name } : entry));
}

/** A section gone, its name taken away or its measure removed: its entries go too. */
function dropEditorSectionFromPlayOrder(name) {
    if (editor.playOrder) editor.playOrder = editor.playOrder.filter(entry => entry.name !== name);
}

// --- Sections left out of the play order ---
//
// One dialog when the editor's changes are applied, since saving writes only what the play order
// plays: a checkbox naming each section left out, OK, disabled until it is checked, and Cancel, the
// default, which goes back to the play order.

const leftOutDialog = document.getElementById('play-order-left-out-dialog');
const leftOutCheckbox = document.getElementById('play-order-left-out-checkbox');
const leftOutLabel = document.getElementById('play-order-left-out-label');
const leftOutOkButton = document.getElementById('play-order-left-out-ok-button');
let leftOutConfirmed = false;

function askAboutLeftOutSections(names) {
    leftOutLabel.textContent = leftOutConfirmText(names);
    leftOutCheckbox.checked = false;
    leftOutOkButton.disabled = true;
    leftOutConfirmed = false;
    leftOutDialog.showModal();
    leftOutDialog.focus();
}

leftOutCheckbox.addEventListener('change', () => { leftOutOkButton.disabled = !leftOutCheckbox.checked; });
leftOutOkButton.addEventListener('click', () => {
    if (!leftOutCheckbox.checked) return;
    leftOutConfirmed = true;
    leftOutDialog.close();
});
document.getElementById('play-order-left-out-cancel-button').addEventListener('click', () => leftOutDialog.close());
// Cancel is the default: enter anywhere but on a button cancels.
leftOutDialog.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.target.closest('button')) return;
    event.preventDefault();
    leftOutDialog.close();
});
leftOutDialog.addEventListener('close', () => {
    if (leftOutConfirmed) {
        applyProgressionEditor({ leftOutConfirmed: true });
        return;
    }
    editorPlayOrderDetails.open = true;
    renderEditorPlayOrder();
    setEditorPlayOrderCurrent(editor.playOrderCurrent, { focus: true });
});

// --- Strumming for a section and for some measures ---
//
// Three layers, the most specific winning: a measure's own pattern, its section's, the
// progression's (strummingLayers.mjs). The Strumming pattern list at the top stays the
// progression's. docs/strumming-patterns-and-metronome.md, Step 1.

/**
 * Fills a list of patterns for a section or some measures: first "The progression's pattern",
 * whose value is '', then the patterns for the time signature, then any pattern without a name
 * that this progression already strums, so it can be put on other measures too. `current` is
 * chosen where it is there.
 */
function fillLayerPatternSelect(select, current) {
    const beatsPerBar = editorBeatsPerBar();
    const beatUnit = signatureNumber(editorBeatUnitSelect);
    const patterns = patternsFor(beatsPerBar, beatUnit, ownStrummingPatterns).map(p => ({ ...p }));
    for (const pattern of [editorBasePattern(), ...editor.sectionPatterns, ...editor.measurePatterns]) {
        if (!patternFits(pattern, beatsPerBar) || patterns.some(p => samePattern(p, pattern))) continue;
        patterns.push({ name: null, slotsPerBeat: pattern.slotsPerBeat, slots: pattern.slots, measures: pattern.measures });
    }
    select.patterns = patterns;
    const first = document.createElement('option');
    first.value = '';
    first.textContent = "The progression's pattern";
    select.replaceChildren(first, ...patterns.map((pattern, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = pattern.name ? `${pattern.name}: ${pattern.text}`
            : `From this progression: ${formatPatternText(pattern)}`;
        return option;
    }));
    const chosen = patternFits(current, beatsPerBar) ? patterns.findIndex(p => samePattern(p, current)) : -1;
    select.value = chosen >= 0 ? String(chosen) : '';
}

/** The pattern chosen in a list filled by fillLayerPatternSelect, or null for the progression's. */
function selectedLayerPattern(select) {
    return select.value === '' ? null : selectedPattern(select);
}

/** The index of the measure starting the section measure `index` is in, or -1 before the first. */
function editorSectionStart(index) {
    for (let i = index; i >= 0; i--) if (editor.sections[i]) return i;
    return -1;
}

/** Points Strumming for this section at the section the current measure is in. */
function syncEditorSectionPatternSelect() {
    const start = editorSectionStart(editor.current);
    fillLayerPatternSelect(editorSectionPatternSelect, start >= 0 ? editor.sectionPatterns[start] : null);
}

/** First measure and Last measure start on the current measure, and the list on its own pattern. */
function syncEditorMeasureStrumming() {
    editorStrumFirstInput.value = String(editor.current + 1);
    editorStrumLastInput.value = String(editor.current + 1);
    fillLayerPatternSelect(editorMeasurePatternSelect, editor.measurePatterns[editor.current] ?? null);
}

/** A pattern's name, or its strokes, in the editor's time signature. */
function editorPatternName(pattern) {
    return patternName(pattern, editorBeatsPerBar(), signatureNumber(editorBeatUnitSelect), ownStrummingPatterns);
}

/**
 * Sets the pattern of the section the current measure is in, and says so. A measure before the first
 * section has no section to set. Until the play order, names could repeat, and every section with
 * the name was set: "Set for 3 sections named Chorus." A file opened with them has them folded or
 * renamed.
 */
function setEditorSectionPattern() {
    const pattern = selectedLayerPattern(editorSectionPatternSelect);
    const result = setSectionPattern(editor.sections, editor.sectionPatterns, editor.current, pattern);
    if (!result) {
        editorSectionPatternSelect.value = '';
        editorAnnounce(`Measure ${editor.current + 1} is before the first section, so there is no section to strum.`);
        return;
    }
    editor.sectionPatterns = result.sectionPatterns;
    refreshEditorMeasureOptions();
    const what = pattern ? editorPatternName(pattern) : "the progression's pattern";
    editorAnnounce(`${result.name} strums ${what}.`);
}

/**
 * ctrl+u in the list of measures: the Strumming pattern list of Strumming for Some Measures, for the
 * current measure, as ctrl+e goes to the section field. The disclosure is expanded if it is not.
 * First measure and Last measure are already on the measure, so a pattern chosen and Apply to
 * Measures give that measure alone its pattern; shift+tab reaches Last measure to take in more.
 * Asked for by Joel on 2026-11-29. ctrl+u was free in the app; Chrome and Firefox show the page's
 * source with it, which a page may take from them, unlike ctrl+t or ctrl+w.
 */
function focusEditorMeasurePattern() {
    editorMeasureStrumming.open = true;
    syncEditorMeasureStrumming();
    editorMeasurePatternSelect.focus();
}

/**
 * Apply to Measures: gives First measure to Last measure the pattern chosen, or, with "The
 * progression's pattern", takes their own away, so they strum their section's or the
 * progression's. Focus then goes back to the current measure in the list, the one First and Last
 * measure started on, as enter in the section field does (asked for by Joel, 2026-11-29).
 */
function applyEditorMeasurePattern() {
    const count = editor.measures.length;
    const first = Number(editorStrumFirstInput.value);
    const last = Number(editorStrumLastInput.value);
    for (const [input, value] of [[editorStrumFirstInput, first], [editorStrumLastInput, last]]) {
        if (!Number.isInteger(value) || value < 1 || value > count) {
            input.focus();
            editorAnnounce(`Measures are numbered from 1 to ${count}.`);
            return;
        }
    }
    if (last < first) {
        editorStrumLastInput.focus();
        editorAnnounce(`Last measure, ${last}, is before First measure, ${first}.`);
        return;
    }
    const pattern = selectedLayerPattern(editorMeasurePatternSelect);
    for (let i = first - 1; i < last; i++) editor.measurePatterns[i] = pattern;
    refreshEditorMeasureOptions();
    focusEditorMeasure(editor.current);
    const one = first === last;
    // The measure's option, read as focus returns to it, already says a pattern it was given, so
    // that is not said twice. Taking a pattern away, or one the measure would strum anyway, leaves
    // nothing in the option to say it, so those are said.
    const shown = ownPatternShown(editorLayerChords(), editor.current, editorBasePattern(), editorBeatsPerBar());
    if (one && first === editor.current + 1 && pattern && shown && samePattern(shown, pattern)) {
        // Nor is a refusal from a moment ago left standing.
        clearTimeout(editorStatusTimer);
        editorStatus.textContent = '';
        return;
    }
    const which = one ? `Measure ${first}` : `Measures ${first} to ${last}`;
    editorAnnounce(pattern
        ? `${which} ${one ? 'strums' : 'strum'} ${editorPatternName(pattern)}.`
        : `${which} ${one ? 'has no pattern of its own' : 'have no pattern of their own'}.`);
}

editorSectionPatternSelect.addEventListener('change', setEditorSectionPattern);
document.getElementById('progression-editor-measure-pattern-button').addEventListener('click', applyEditorMeasurePattern);
// The progression's pattern decides which measures and sections differ from it, and the time
// signature which patterns are offered. Registered after wirePatternAndFeel's own listeners, so
// the Strumming pattern list is refilled first.
for (const control of [editorPatternSelect, editorBeatsInput, editorBeatUnitSelect]) {
    control.addEventListener('change', () => {
        refreshEditorMeasureOptions();
        syncEditorSectionPatternSelect();
        fillLayerPatternSelect(editorMeasurePatternSelect, selectedLayerPattern(editorMeasurePatternSelect));
    });
}

// --- Opening, applying and cancelling ---

function populateEditorKeys() {
    if (editorKeySelect.options.length > 0) return;
    for (const key of KEY_ROOTS) {
        for (const mode of ['major', 'minor']) {
            const option = document.createElement('option');
            option.value = `${key}|${mode}`;
            option.textContent = `${key} ${mode}`;
            editorKeySelect.append(option);
        }
    }
}

/**
 * Opens the editor on a tab's progression, or on a new one.
 *
 * `state` is the chord practice tab being edited. Without it this is a new progression in C major,
 * 4/4, with one empty measure.
 */
async function openProgressionEditor({ state = null, opener = document.activeElement, options = null } = {}) {
    await ensureChordPracticeReady();
    populateEditorKeys();

    editor.entry = state ? chordPracticeStates.find(entry => entry.state === state) ?? null : null;
    editor.opener = opener;
    editor.options = options ?? chordPracticePlaybackOptions({ fromDialog: false });
    editor.current = 0;

    if (editor.entry) {
        const progression = state.progression;
        editorKeySelect.value = `${progression.key}|${progression.mode}`;
        editorBeatsInput.value = String(progression.beatsPerBar);
        editorBeatUnitSelect.value = String(progression.beatUnit);
        editor.measures = progression.chords.map(measure => chordsInMeasure(measure)
            .map(chord => ({
                root: chord.root, suffix: chord.suffix, beat: chord.beat, ...(chord.frets ? { frets: chord.frets } : {})
            })));
        editor.sections = progression.chords.map(measure => measure.section ?? null);
        editor.sectionPatterns = progression.chords.map(measure => (measure.section ? measure.sectionPattern ?? null : null));
        editor.measurePatterns = progression.chords.map(measure => measure.pattern ?? null);
        editor.playOrder = progression.playOrder ? progression.playOrder.map(playOrderEntry) : null;
        editor.origin = progression.origin ?? { made: 'hand' };
        // The progression's own pattern is chosen, and offered even if it is not a built-in one.
        editorPatternSelect.patterns = null;
        fillPatternSelect(editorPatternSelect, progression.beatsPerBar, progression.beatUnit,
            progressionPattern(progression));
        editorHeading.textContent = 'Editing Chord Progression';
        editorApplyButton.textContent = 'Apply Changes';
    } else {
        editorKeySelect.value = 'C|major';
        editorBeatsInput.value = '4';
        editorBeatUnitSelect.value = '4';
        editor.measures = [null];
        editor.sections = [null];
        editor.sectionPatterns = [null];
        editor.measurePatterns = [null];
        editor.playOrder = null;
        editor.origin = { made: 'hand' };
        editorPatternSelect.patterns = null;
        fillPatternSelect(editorPatternSelect, 4, 4);
        editorHeading.textContent = 'Creating Chord Progression';
        editorApplyButton.textContent = 'Create Progression';
    }

    editorFeelSelect.value = editor.entry?.state.progression.feel ?? '';
    editorStrumming.showFeel();
    // The tempo it is saved with, not the one Playback Settings plays at; a new progression's is the
    // Chord Practice dialog's.
    editorTempoInput.value = String(editor.entry?.state.writtenTempo ?? editor.options.tempo);
    editorMeasureStrumming.open = false;
    editorPlayOrderDetails.open = false;
    editor.playOrderCurrent = 0;
    // Each expanded where it has text, so it is met without looking for it.
    editorNotesInput.value = editor.entry?.state.progression.notices ?? '';
    editorNotesDetails.open = editorNotesInput.value !== '';
    editorInstructionsInput.value = editor.entry?.state.progression.instructions ?? '';
    editorInstructionsDetails.open = editorInstructionsInput.value !== '';

    editor.original = editor.entry ? editorSnapshot() : '';
    editorStatus.textContent = '';
    renderEditorMeasures();
    syncEditorChordField();

    editorDialog.showModal();
    syncUnsavedProgressions();
    // Editing starts in the measures, which is what is being changed. A new progression starts at
    // the key, which is the first thing to decide.
    if (editor.entry) editorMeasures.children[0]?.focus();
    else editorKeySelect.focus();
}

/**
 * Applies the editor: makes the progression, or changes the tab's, and closes the dialog.
 *
 * Returns the tab's state, or null where something has to be put right first, which it says and
 * leaves focus on.
 */
function applyProgressionEditor({ leftOutConfirmed = false } = {}) {
    // What was typed and not yet taken counts, as if the field had been left.
    if (!commitEditorTypedChord({ revert: false })) {
        editorChordInput.focus();
        return null;
    }
    // Likewise a section name typed and not yet taken. Refused, it has said why, with focus on it.
    if (editorSectionDiffers()) {
        editorSectionInput.closest('details').open = true;
        if (!commitEditorSection()) return null;
    }
    const verb = editor.entry ? 'applied' : 'created';
    const empty = editor.measures.findIndex(chord => !chord);
    if (empty >= 0) {
        focusEditorMeasure(empty);
        editorAnnounce(`Measure ${empty + 1} has no chord. Every measure needs one before the ` +
            `progression can be ${verb}.`);
        return null;
    }
    const beatsPerBar = Number(editorBeatsInput.value);
    const beatUnit = Number(editorBeatUnitSelect.value);
    if (!Number.isInteger(beatsPerBar) || beatsPerBar < 1 || beatsPerBar > MAX_BEATS) {
        editorBeatsInput.focus();
        editorAnnounce(`Beats per measure needs a whole number from 1 to ${MAX_BEATS}.`);
        return null;
    }
    // Nothing is chosen when the progression came from a file with a note value not in the list.
    if (!BEAT_UNITS.includes(beatUnit)) {
        editorBeatUnitSelect.focus();
        editorAnnounce(BEAT_UNIT_ERROR);
        return null;
    }
    const tempo = Number(editorTempoInput.value);
    if (!Number.isInteger(tempo) || tempo < AUDIO_TRACK_MIN_BPM || tempo > AUDIO_TRACK_MAX_BPM) {
        editorTempoInput.focus();
        editorAnnounce(`The tempo needs a whole number from ${AUDIO_TRACK_MIN_BPM} to ${AUDIO_TRACK_MAX_BPM}.`);
        return null;
    }
    // A shorter measure can leave a chord past its end.
    const overlong = editor.measures.findIndex(measure => measure.some(chord => chord.beat >= beatsPerBar + 1));
    if (overlong >= 0) {
        const chord = editor.measures[overlong].find(c => c.beat >= beatsPerBar + 1);
        focusEditorMeasure(overlong);
        editorAnnounce(`Measure ${overlong + 1} has ${chordDisplayName(chord)} on beat ${formatBeat(chord.beat)}, ` +
            `past the end of a measure of ${beatsPerBar} beats.`);
        return null;
    }

    // A play order with nothing in it, and no measures before the first section, plays nothing and
    // would save nothing.
    if (editor.sections[0] && editorPlayOrder().length === 0) {
        editorPlayOrderDetails.open = true;
        setEditorPlayOrderCurrent(0, { focus: true });
        editorAnnounce(`The play order is empty, so the progression would play nothing. Insert a section into it.`);
        return null;
    }
    // Nothing changed: close as Cancel would, rather than marking the tab as having changes.
    if (editor.entry && editorSnapshot() === editor.original) {
        const { state } = editor.entry;
        editorDialog.close();
        return state;
    }
    // Sections the play order leaves out are lost on saving, so that is asked about once: the
    // dialog applies again with leftOutConfirmed, or goes back to the play order.
    const leftOut = sectionsLeftOut(editorSectionMeasures(), editor.playOrder);
    if (leftOut.length > 0 && !leftOutConfirmed) {
        askAboutLeftOutSections(leftOut);
        return null;
    }

    const { key, mode } = editorKey();
    const previous = editor.origin ?? { made: 'hand' };
    const origin = previous.made === 'hand'
        ? { made: 'hand' }
        : { made: 'edited', levelId: previous.levelId, borrowingId: previous.borrowingId };
    // Refilled first, in case the time signature was typed and Apply pressed without leaving it.
    editorStrumming.refreshPatterns();
    // Measure and section patterns that no longer fit the beats per measure are dropped, and said.
    const dropped = unfittingPatterns(editor.measurePatterns,
        editor.sectionPatterns.filter((_, index) => editor.sections[index]), beatsPerBar);
    const base = progressionPattern({ beatsPerBar, pattern: selectedPattern(editorPatternSelect) });
    // Kept only where they make a difference, as reading the saved file back would keep them.
    const chords = tidyPatternLayers(editor.measures.map(([first, ...later], index) => ({
        root: first.root, suffix: first.suffix, laterChords: later,
        ...(first.frets ? { frets: first.frets } : {}),
        ...(editor.sections[index] ? { section: editor.sections[index] } : {}),
        ...(editor.sections[index] && editor.sectionPatterns[index] ? { sectionPattern: editor.sectionPatterns[index] } : {}),
        ...(editor.measurePatterns[index] ? { pattern: editor.measurePatterns[index] } : {})
    })), base, beatsPerBar);
    const progression = prepareProgression({
        key, mode, beatsPerBar, beatUnit, origin, chords,
        pattern: selectedPattern(editorPatternSelect),
        feel: editorFeelSelect.value || null,
        notices: editorNotes(),
        instructions: editorInstructions(),
        playOrder: editor.playOrder
    });
    const droppedNote = droppedPatternsNote(dropped, beatsPerBar, beatUnit);
    // Asked while the dialog is still open, so nothing typed is lost (progressionProblem).
    const problem = progressionProblem(progression, {
        library: chordLibrary, tempo, pattern: progressionPattern(progression), feel: progression.feel ?? null
    });
    if (problem) {
        if (problem.field === 'pattern' && !slotsCanBeWritten(base.slotsPerBeat, beatUnit)) editorPatternSelect.focus();
        else focusEditorMeasure(problem.measure - 1);
        editorAnnounce(problem.reason);
        return null;
    }

    // Focus goes to the tab, not back to whatever opened the dialog.
    editor.opener = null;
    editorDialog.close();

    if (editor.entry) {
        const state = replaceChordPracticeProgression(editor.entry, progression, { dirty: true, writtenTempo: tempo });
        state.ui.editButton.focus();
        state.announce(`Changes applied. ${progression.chords.length} measures, not saved yet.${droppedNote}`);
        return state;
    }
    const { state } = openChordPracticeTab(progression, { ...editor.options, tempo, defaultTempo: tempo }, { dirty: true });
    setStatus(`Created a progression of ${progression.chords.length} measures in ${key} ${mode}. ` +
        `It is not saved yet.${droppedNote}`);
    return state;
}

/**
 * " Strumming patterns on 2 measures and 1 section were dropped, since they do not fit 3/4.", or
 * '' where none were: what Apply says after the beats per measure change.
 */
function droppedPatternsNote({ measures, sections }, beatsPerBar, beatUnit) {
    if (measures === 0 && sections === 0) return '';
    const counted = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const parts = [measures && counted(measures, 'measure'), sections && counted(sections, 'section')].filter(Boolean);
    return ` Strumming patterns on ${parts.join(' and ')} were dropped, since they do not fit ${beatsPerBar}/${beatUnit}.`;
}

/**
 * Whether the editor is open with something that would be lost if it closed: a measure given or
 * changed, the key, time signature or pattern changed, or chords typed into the field and not yet
 * taken.
 */
function editorHasChanges() {
    if (!editorDialog.open) return false;
    if (editorChordInput.value.trim() !== '') return true;
    if (editorSectionDiffers()) return true;
    return editorChanged();
}

/** Whether the editor's progression differs from the one it opened on, or a new one has anything. */
function editorChanged() {
    return editor.entry
        ? editorSnapshot() !== editor.original
        : editor.measures.some(Boolean) || editorNotes() !== '' || editorInstructions() !== '';
}

/**
 * The window is closing with changes in the editor. Asked as a tab's unsaved changes are: Save
 * applies them and saves the progression they make, Don't Save lets them go, and Cancel goes back
 * to the editor. Until 2026-11-11 they were lost without a word, since only an applied change
 * marked a progression unsaved. Finding 9 of the November review.
 */
async function confirmDiscardEditor() {
    const choice = await askAboutUnsavedChanges(
        'The progression editor has changes that are not applied. Save them before quitting?');
    if (choice === 'cancel') return false;
    if (choice === 'discard') {
        editorDialog.close();
        return true;
    }
    // Where the editor cannot apply them yet, it has said why, and the window stays.
    const state = applyProgressionEditor();
    if (!state) return false;
    return !state.dirty || saveChordPractice(state);
}

/** Whether the section field holds a name, or an empty field, that the measure does not have yet. */
function editorSectionDiffers() {
    return cleanSectionName(editorSectionInput.value) !== (editor.sections[editor.current] ?? null);
}

editorApplyButton.addEventListener('click', () => applyProgressionEditor());
document.getElementById('progression-editor-cancel-button')
    .addEventListener('click', () => editorDialog.close());

// Escape would throw away every change without a word. With changes made it says how to leave
// instead, and Cancel -- a deliberate choice -- is what discards them.
editorDialog.addEventListener('cancel', event => {
    if (!editorChanged()) return;
    event.preventDefault();
    editorAnnounce('There are changes. Press Cancel to discard them, or apply them first.');
});

editorDialog.addEventListener('close', () => {
    closeEditorSuggestions();
    closeEditorSectionSuggestions();
    if (editor.opener?.isConnected) editor.opener.focus();
    editor.opener = null;
    editor.entry = null;
    syncUnsavedProgressions();
});


// --- end chord practice ---

// --- Exercises: Chord Recall --------------------------------------------------------------------
//
// A chord is strummed, the player plays it back in a silence of the same beat, and it is strummed
// again and named. The dialog asks for little and remembers it; Create Exercise opens an item with the
// shared player, so its keys, buttons and media keys are a progression's, moving by chord rather than
// by measure. What is dealt, played and said is worked out in src/shared/chordRecall.mjs.
// docs/exercises-and-chord-recall.md.
//
// `state.recall` marks a player as an exercise's: { settings, turns, deck }. The player's functions
// ask for it where a chord takes the place of a measure.

const recallDialog = document.getElementById('chord-recall-dialog');
const recallControl = name => document.getElementById(`chord-recall-${name}`);
const recallSourceSelect = recallControl('source-select');
const recallListInput = recallControl('list-input');
const recallSuggestions = recallControl('suggestions');
const recallLevelSelect = recallControl('level-select');
const recallKeySelect = recallControl('key-select');
const recallBorrowingSelect = recallControl('borrowing-select');
const recallNameCheckbox = recallControl('name-checkbox');
const recallLengthSelect = recallControl('length-select');
const recallMinutesInput = recallControl('minutes-input');
const recallChordsInput = recallControl('chords-input');
const recallSignatureSelect = recallControl('signature-select');
const recallTempoInput = recallControl('tempo-input');
const recallMeasuresInput = recallControl('measures-input');
const recallMetronomeCheckbox = recallControl('metronome-checkbox');
let recallDialogOpener = null;
// Which of the names offered for the player's own list is highlighted, or -1.
let recallSuggestionIndex = -1;
// For the dialog and for Playback Settings.
const RECALL_MEASURES_LABEL = 'Measures for you to play each chord';

// Every exercise open, as { itemId, state }.
let recallEntries = [];

/** The player of the exercise being shown, or null. */
function activeRecallState() {
    return recallEntries.find(entry => entry.itemId === currentItemId)?.state ?? null;
}

(function labelRecallNumbers() {
    for (const [input, text, [least, most]] of [
        [recallMinutesInput, 'Minutes', RECALL_LIMITS.minutes],
        [recallChordsInput, 'Number of chords', RECALL_LIMITS.chords],
        [recallTempoInput, 'Tempo in beats per minute', RECALL_LIMITS.tempo],
        [recallMeasuresInput, RECALL_MEASURES_LABEL, RECALL_LIMITS.recallMeasures]
    ]) {
        recallDialog.querySelector(`label[for="${input.id}"]`).textContent = `${text}, ${least} to ${most}`;
        input.min = String(least);
        input.max = String(most);
    }
    for (const signature of RECALL_TIME_SIGNATURES) addOption(recallSignatureSelect, signature, signature);
})();

/** The keys the level can offer, keeping the one chosen where it is among them, and G major otherwise. */
function refreshRecallKeys(wanted = recallKeySelect.value) {
    const options = chordPracticeKeyOptions(recallLevelSelect.value);
    recallKeySelect.replaceChildren();
    for (const { value, label } of options) addOption(recallKeySelect, value, label);
    const has = value => options.some(option => option.value === value);
    recallKeySelect.value = has(wanted) ? wanted : has('G|major') ? 'G|major' : options[0]?.value ?? '';
}

/** What the dialog is set to, with anything out of range put right. */
function recallDialogSettings() {
    const [key, mode] = recallKeySelect.value.split('|');
    return readRecallSettings({
        chooseBy: recallSourceSelect.value, chordList: recallListInput.value,
        levelId: recallLevelSelect.value, key, mode, borrowingId: recallBorrowingSelect.value,
        sayName: recallNameCheckbox.checked, lengthBy: recallLengthSelect.value,
        minutes: recallMinutesInput.value, chords: recallChordsInput.value,
        timeSignature: recallSignatureSelect.value, tempo: recallTempoInput.value,
        recallMeasures: recallMeasuresInput.value, metronome: recallMetronomeCheckbox.checked
    });
}

/** What is wrong with the player's own list, as a sentence, or '' where it reads or is not in use. */
function recallListError() {
    if (recallSourceSelect.value !== 'list') return '';
    return readRecallChordList(recallListInput.value, chordLibrary).error ?? '';
}

/**
 * Which fields are there, and the line saying how long the exercise will be. Where the player's own
 * list does not read, that line says why, so it is heard on reaching Create Exercise.
 */
function refreshRecallDialog() {
    const ownList = recallSourceSelect.value === 'list';
    recallControl('level-fields').hidden = ownList;
    recallControl('list-fields').hidden = !ownList;
    recallControl('minutes-paragraph').hidden = recallLengthSelect.value !== 'minutes';
    recallControl('chords-paragraph').hidden = recallLengthSelect.value !== 'chords';
    const settings = recallDialogSettings();
    if (ownList) {
        const { chords, error } = readRecallChordList(settings.chordList, chordLibrary);
        if (!error) markRecallListWrong(false);
        recallControl('length').textContent = error ??
            `${recallLengthText(settings)}, chosen from the ${chords.length} in your list.`;
        return;
    }
    const pool = recallPool(progressionModel, chordLibrary, settings);
    const outside = outsideChordCount(progressionModel, settings.borrowingId, pool, recallChordCount(settings));
    recallControl('length').textContent = `${recallLengthText(settings)}, chosen from ${pool.inKey.length} in the key` +
        (outside > 0 ? ` and ${outside} outside it.` : '.');
}

/** Marks the list as not reading, described by the reason in the length line, or takes the mark off. */
function markRecallListWrong(wrong) {
    if (wrong) {
        recallListInput.setAttribute('aria-invalid', 'true');
        recallListInput.setAttribute('aria-describedby', recallControl('length').id);
    } else {
        recallListInput.removeAttribute('aria-invalid');
        recallListInput.removeAttribute('aria-describedby');
    }
}

/** The chord name being typed: the last in the field, empty after a space or comma. */
const recallTypedName = () => recallListInput.value.match(/[^\s,]*$/)[0];

/** Offers names, with number `index` of them highlighted. An empty list closes. */
function showRecallSuggestions(names, index = -1) {
    recallSuggestionIndex = names.length > 0 ? index : -1;
    recallSuggestions.replaceChildren(...names.map((name, i) => {
        const option = document.createElement('li');
        option.setAttribute('role', 'option');
        option.id = `chord-recall-suggestion-${i}`;
        option.setAttribute('aria-selected', String(i === recallSuggestionIndex));
        option.textContent = name;
        option.addEventListener('mousedown', event => event.preventDefault());
        option.addEventListener('click', () => takeRecallSuggestion(name));
        return option;
    }));
    recallSuggestions.hidden = names.length === 0;
    recallListInput.setAttribute('aria-expanded', String(names.length > 0));
    if (recallSuggestionIndex >= 0) {
        const option = recallSuggestions.children[recallSuggestionIndex];
        recallListInput.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({ block: 'nearest' });
    } else {
        recallListInput.removeAttribute('aria-activedescendant');
    }
}

/** Puts a name in place of the one being typed, with a space after it, ready for the next. */
function takeRecallSuggestion(name) {
    const { value } = recallListInput;
    recallListInput.value = `${value.slice(0, value.length - recallTypedName().length)}${name} `;
    showRecallSuggestions([]);
    refreshRecallDialog();
    recallListInput.focus();
}

/** Says which chords the list has, as the chord library names them, or why it does not read. */
function announceRecallList() {
    const { chords, error } = readRecallChordList(recallListInput.value, chordLibrary);
    refreshRecallDialog();
    markRecallListWrong(!!error);
    announceLiveRegion(recallControl('status'), error ??
        `${chords.length} chord${chords.length === 1 ? '' : 's'}: ${chords.map(chordDisplayName).join(', ')}.`);
}

recallListInput.addEventListener('input', () => {
    recallControl('status').textContent = '';
    showRecallSuggestions(recallChordSuggestions(recallTypedName(), chordLibrary));
});
recallListInput.addEventListener('keydown', event => {
    const names = [...recallSuggestions.children].map(option => option.textContent);
    if (event.key === 'ArrowDown') {
        if (names.length > 0) showRecallSuggestions(names, Math.min(names.length - 1, recallSuggestionIndex + 1));
        else showRecallSuggestions(recallChordSuggestions(recallTypedName(), chordLibrary), 0);
    } else if (event.key === 'ArrowUp') {
        if (names.length === 0) return;
        showRecallSuggestions(names, Math.max(0, recallSuggestionIndex - 1));
    } else if (event.key === 'Enter') {
        if (recallSuggestionIndex >= 0) {
            takeRecallSuggestion(names[recallSuggestionIndex]);
        } else {
            showRecallSuggestions([]);
            announceRecallList();
        }
    } else if (event.key === 'Escape') {
        // Closes the names first. Only with none showing does Escape close the dialog.
        if (names.length === 0) return;
        showRecallSuggestions([]);
    } else {
        if (event.key === 'Tab') showRecallSuggestions([]);
        return;
    }
    event.preventDefault();
});
// Not the change event, which does not come after a name has been put in by takeRecallSuggestion. A
// name the library does not have is said, and stays to be corrected; an empty list waits for Create.
recallListInput.addEventListener('blur', () => {
    refreshRecallDialog();
    if (recallListInput.value.trim() !== '' && recallListError()) announceRecallList();
});

/** Opens the dialog as it was last left, so a second exercise is a matter of pressing Create Exercise. */
async function openChordRecallDialog() {
    recallDialogOpener = document.activeElement;
    await ensureChordPracticeReady();
    const kept = readRecallSettings((await window.unstrung.getSettings()).exercises?.chordRecall);

    if (recallLevelSelect.options.length === 0) {
        for (const level of progressionModel.levels) addOption(recallLevelSelect, level.id, level.name);
        for (const tier of progressionModel.borrowing.tiers) addOption(recallBorrowingSelect, tier.id, tier.name);
    }
    const choose = (select, value) => {
        select.value = value;
        if (select.selectedIndex === -1) select.selectedIndex = 0;
    };
    recallSourceSelect.value = kept.chooseBy;
    recallListInput.value = kept.chordList;
    showRecallSuggestions([]);
    markRecallListWrong(false);
    recallControl('status').textContent = '';
    choose(recallLevelSelect, kept.levelId);
    refreshRecallKeys(`${kept.key}|${kept.mode}`);
    choose(recallBorrowingSelect, kept.borrowingId);
    recallNameCheckbox.checked = kept.sayName;
    recallLengthSelect.value = kept.lengthBy;
    recallMinutesInput.value = String(kept.minutes);
    recallChordsInput.value = String(kept.chords);
    recallSignatureSelect.value = kept.timeSignature;
    recallTempoInput.value = String(kept.tempo);
    recallMeasuresInput.value = String(kept.recallMeasures);
    recallMetronomeCheckbox.checked = kept.metronome;
    recallControl('timing').open = false;
    refreshRecallDialog();

    recallDialog.showModal();
    recallDialog.focus();
}

function createRecallExercise() {
    if (recallListError()) {
        // The field is described by the length line, which has the reason, so it is heard with it.
        refreshRecallDialog();
        markRecallListWrong(true);
        recallListInput.focus();
        return;
    }
    const settings = recallDialogSettings();
    // Only a convenience for next time: not worth stopping for where it cannot be kept.
    window.unstrung.saveExerciseChoices('chordRecall', settings)
        .catch(error => console.warn('The Chord Recall choices were not kept:', error));
    // Focus goes to the exercise, not back to whatever opened the dialog.
    recallDialogOpener = null;
    recallDialog.close();
    openRecallItem(makeRecallExercise(progressionModel, chordLibrary, settings));
}

recallLevelSelect.addEventListener('change', () => refreshRecallKeys());
recallDialog.addEventListener('change', refreshRecallDialog);
// A number is put within its range as the field is left, so what is shown is what will be used.
for (const [input, name] of [[recallMinutesInput, 'minutes'], [recallChordsInput, 'chords'],
    [recallTempoInput, 'tempo'], [recallMeasuresInput, 'recallMeasures']]) {
    input.addEventListener('change', () => { input.value = String(recallDialogSettings()[name]); });
}
recallControl('create-button').addEventListener('click', createRecallExercise);
recallControl('cancel-button').addEventListener('click', () => recallDialog.close());
recallDialog.addEventListener('close', () => {
    if (recallDialogOpener?.isConnected) recallDialogOpener.focus();
    recallDialogOpener = null;
});

/** The number, from 1, of the chord playback is on. "Next chord" still belongs to the chord before it. */
function recallChordNumber(state) {
    return recallPlace(state.recall, measureIndexAt(state, audioTrackPosition(state))).turn + 1;
}

/** Where a chord starts, in seconds, held to the chords there are. */
function recallChordSeconds(state, number) {
    const turn = Math.max(0, Math.min(state.recall.turns.length - 1, number - 1));
    return state.audioTrack.barStartSeconds[recallTurnStart(state.recall, turn)];
}

function seekRecallChord(state, number) {
    seekAudioTrack(state, recallChordSeconds(state, number));
}

/** Writes the exercise's Metadata, or the lines of it that a change to the timing has made different. */
function refreshRecallMetadata(state) {
    const list = state.ui.metadataList;
    const rows = recallMetadataRows(state);
    if (list.children.length === 0) appendTextItems(list, rows);
    for (const [index, row] of rows.entries()) {
        if (list.children[index].textContent !== row) list.children[index].textContent = row;
    }
}

/** The end of an exercise's name, in its heading and in the list of open items. */
const recallTitle = ({ chooseBy, key, mode }) =>
    `Chord Recall - ${chooseBy === 'list' ? 'My own list' : `${key} ${mode}`}`;

/**
 * The exercise's Metadata as it plays, worded as a progression's is. The name option and the
 * metronome are left out, as they are for a progression: Playback Settings shows how they stand.
 */
function recallMetadataRows(state) {
    const { settings, turns, deck } = state.recall;
    const outside = deck.filter(chord => chord.borrowed).length;
    const borrowing = progressionModel.borrowing.tiers.find(tier => tier.id === settings.borrowingId);
    const chosenBy = settings.chooseBy === 'list' ? ['Chords chosen by - My own list'] : [
        `Key - ${settings.key} ${settings.mode}`,
        `Level - ${progressionLevelName(settings.levelId)}`,
        `Chords from outside the key - ${borrowing?.name ?? 'Stay in the key'}` + (outside > 0 ? `, ${outside} used` : '')
    ];
    const yours = settings.recallMeasures === 1 ? 'one measure' : `${settings.recallMeasures} measures`;
    return [
        ...chosenBy,
        `Time signature - ${settings.timeSignature}`,
        `Tempo - ${state.targetTempo} beats per minute`,
        `Each chord - strummed for one measure, ${yours} for you to play it, then strummed again and named`,
        `Length - ${recallLengthText({ ...settings, tempo: state.targetTempo }, turns.length)}`
    ];
}

/** Say the chord's name before your turn, on or off, carrying on from where playback is. */
function setRecallSayName(state, sayName) {
    state.recall.settings.sayName = sayName;
    state.speechPlan = null;
    replayFromHere(state);
}

/** The Score an exercise plays, in the time signature and with the turn it is set to. */
function recallScore({ settings, turns }) {
    const progression = recallProgression({ settings, turns });
    return {
        score: progressionScore(progression, { tempo: settings.tempo, pattern: progression.pattern }),
        quarterScale: progressionQuarterTempo(1, progression.beatUnit)
    };
}

/**
 * Changes the time signature or the measures for the player's turn, `changes`, for this exercise only.
 * The chords stay as dealt. It goes on from the start of the chord it was on, as Play does after a
 * pause: the place within a turn means nothing once the turn is another length.
 */
function setRecallTiming(state, changes) {
    const number = recallChordNumber(state);
    const wasPlaying = state.playing;
    const fresh = wasPlaying && pauseAudioTrackPlayback(state);
    Object.assign(state.recall.settings, changes);
    Object.assign(state, recallScore(state.recall));
    state.trackCache.clear();
    state.audioTrack = deriveAudioTrack(state);
    state.lastMeasure = state.audioTrack.barCount;
    state.rangeCache = null;
    state.speechPlan = null;
    state.anchorSeconds = recallChordSeconds(state, number);
    state.anchorContextTime = null;
    refreshRecallMetadata(state);
    if (wasPlaying && state.ready) startAudioTrackPlayback(state, state.anchorSeconds, { fresh });
}

/** Loads the spoken names and "next chord". The first Play waits for them (prepareAudioTrack). */
async function loadRecallSpeech(state) {
    const nameCheckbox = state.ui.speakCheckbox;
    try {
        await loadAudioTrackSpeech(state);
    } catch {
        // In a browser, a dropped connection. The exercise can still be played by ear.
        showAudioTrackSpeakUnavailable(state,
            'The spoken chord names could not be loaded. Check the connection, then create the exercise again.');
    }
    state.speechLoading = null;
    if (state.speak) nameCheckbox.checked = state.recall.settings.sayName;
}

/**
 * Opens an exercise as an item, ready to play. Laid out as a progression's item is
 * (buildChordPracticeTab): Metadata, Chords Used, Playback Settings, then Playback Controls.
 */
function openRecallItem(exercise) {
    const { settings, deck } = exercise;
    const state = newTrackPlayerState({
        recall: exercise,
        ...recallScore(exercise),
        targetTempo: settings.tempo,
        defaultTempo: settings.tempo,
        metronome: settings.metronome,
        // Always, with no setting for it: a screen reader is still speaking as Play is pressed, and
        // would talk over the first chord. Joel, 2026-12-28; docs/exercises-and-chord-recall.md.
        countIn: true,
        speak: true,
        media: true
    });
    state.audioTrack = deriveAudioTrack(state);
    state.lastMeasure = state.audioTrack.barCount;

    const container = document.createElement('div');
    const add = (tag, text) => {
        const element = document.createElement(tag);
        if (text) element.textContent = text;
        container.append(element);
        return element;
    };
    const heading = add('h2');
    add('h3', 'Metadata');
    const metadataList = add('ul');
    metadataList.setAttribute('role', 'list');

    // Every chord that will come up, for looking over beforehand. In alphabetical order: the order
    // they are played in would give the answers away.
    add('h3', `Chords Used (${deck.length})`);
    const list = add('ul');
    list.setAttribute('role', 'list');
    list.className = 'chord-progression chords-used';
    for (const chord of deck) {
        list.append(buildChordPracticeRow(chord, [{ frets: chord.frets ?? null, numbers: [], outsideKey: null }]));
    }

    add('h3', 'Playback Settings');
    const tempo = buildNumberParagraph('chord-recall-tab-tempo', PLAYBACK_SETTING_LABELS.tempo,
        { min: AUDIO_TRACK_MIN_BPM, max: AUDIO_TRACK_MAX_BPM, value: state.targetTempo });
    // The dialog's timing settings, with the tempo and time signature first, as a progression has them.
    const signature = document.createElement('p');
    const signatureSelect = document.createElement('select');
    signatureSelect.id = uniqueControlId('chord-recall-tab-signature');
    for (const option of RECALL_TIME_SIGNATURES) addOption(signatureSelect, option, option);
    signatureSelect.value = settings.timeSignature;
    const signatureLabel = document.createElement('label');
    signatureLabel.htmlFor = signatureSelect.id;
    signatureLabel.textContent = 'Time signature';
    signature.append(signatureLabel, signatureSelect);
    const [fewest, most] = RECALL_LIMITS.recallMeasures;
    const yours = buildNumberParagraph('chord-recall-tab-measures', `${RECALL_MEASURES_LABEL}, ${fewest} to ${most}`,
        { min: fewest, max: most, value: settings.recallMeasures });
    const name = buildCheckboxParagraph('chord-recall-tab-name', 'Say the chord\'s name before your turn', settings.sayName);
    const speakNote = document.createElement('p');
    speakNote.id = uniqueControlId('chord-recall-tab-name-note');
    speakNote.hidden = true;
    const metronomeBox = buildCheckboxParagraph('chord-recall-tab-metronome', PLAYBACK_SETTING_LABELS.metronome, state.metronome);
    container.append(tempo.paragraph, signature, yours.paragraph, name.paragraph, speakNote, metronomeBox.paragraph);

    add('h3', 'Playback Controls');
    add('p', 'Type ? for keyboard commands.');
    const playRow = buildActionRow(state, [
        ['Play', toggleAudioTrackPlayback],
        ['Where Am I', announceCurrentMeasure]
    ]);
    const playButton = playRow.firstElementChild;
    playButton.setAttribute('aria-pressed', 'false');
    container.append(playRow);
    const error = add('p');
    error.setAttribute('role', 'alert');
    container.append(buildActionRow(state, [
        ['Slower', state2 => stepAudioTrackTempo(state2, -AUDIO_TRACK_TEMPO_STEP_BPM)],
        ['Faster', state2 => stepAudioTrackTempo(state2, AUDIO_TRACK_TEMPO_STEP_BPM)],
        ['Default Tempo', defaultAudioTrackTempo]
    ]), buildActionRow(state, [
        ['Restart Exercise', restartAudioTrackSelection],
        ['Previous Chord', state2 => seekAudioTrackByMeasure(state2, -1)],
        ['Next Chord', state2 => seekAudioTrackByMeasure(state2, 1)],
        ['Start of Chord', seekToStartOfCurrentMeasure]
    ]));
    // As a track's panel has them: what the keys and buttons say, and how loading is going.
    const announce = add('p');
    announce.setAttribute('aria-live', 'polite');
    announce.setAttribute('aria-atomic', 'true');
    const status = add('p');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    state.ui = {
        playButton, error, announce, status, metadataList, tempoInput: tempo.input,
        metronomeCheckbox: metronomeBox.checkbox, speakCheckbox: name.checkbox, speakNote
    };
    refreshRecallMetadata(state);
    tempo.input.addEventListener('change', () => {
        const requested = Number(tempo.input.value);
        applyAudioTrackTempo(state, requested);
        if (Number.isFinite(requested) && requested > 0) state.defaultTempo = state.targetTempo;
    });
    signatureSelect.addEventListener('change', () => setRecallTiming(state, { timeSignature: signatureSelect.value }));
    yours.input.addEventListener('change', () => {
        // Left empty, or nothing that is a number, it goes back to what it was.
        const typed = Number(yours.input.value) > 0 ? yours.input.value : settings.recallMeasures;
        const { recallMeasures } = readRecallSettings({ recallMeasures: typed });
        yours.input.value = String(recallMeasures);
        if (recallMeasures !== settings.recallMeasures) setRecallTiming(state, { recallMeasures });
    });
    name.checkbox.addEventListener('change', () => setRecallSayName(state, name.checkbox.checked));
    metronomeBox.checkbox.addEventListener('change', () => setAudioTrackMetronome(state, metronomeBox.checkbox.checked));
    state.speechLoading = loadRecallSpeech(state);

    const entry = { itemId: null, state };
    const item = createOpenItem(recallTitle(settings), container, {
        kind: 'chord-recall',
        onClose: () => {
            dropAudioTransport(state.transport);
            clearMediaSession(state);
            recallEntries = recallEntries.filter(other => other !== entry);
        }
    });
    entry.itemId = item.id;
    state.item = item;
    heading.textContent = item.label;
    recallEntries.push(entry);
    showItem(item.id, { focusContent: true });
    setStatus(`Created Chord Recall, ${exercise.turns.length} chords. Press Play to start.`);
    return entry;
}

// --- Media keys --------------------------------------------------------------------------------
//
// The Media Session API hands the system's media controls -- the keyboard's play/pause key,
// headphone buttons, the lock screen -- to a page that is playing. Chord progressions and audio
// tracks answer them. The thinking is in docs/media-session-experiment.md.
//
// A system offers its controls only to a page playing a media element; Web Audio alone does not
// qualify. Nor, in Chromium, does an element playing a media stream: routing a progression through
// one was tried first, and Windows never listed the app. So playback goes through Web Audio exactly
// as before, and alongside it an <audio> element loops a silent WAV, playing and pausing with it.
// That element is what Windows sees.

const mediaSessionSupported = 'mediaSession' in navigator;

let mediaSessionElement = null;
// What the media keys belong to, as { kind, state }: the progression or audio track last played,
// until it goes away.
let mediaSessionOwner = null;

/**
 * Starts the silent element, making it first if need be.
 *
 * Called at the top of a play, before anything is awaited: a browser lets a media element start
 * only in answer to a key press or click, and loading a progression's samples can take long enough
 * for that to lapse. A refusal costs only the media keys, so it is ignored.
 */
function playMediaSessionElement() {
    if (!mediaSessionSupported) return;
    if (!mediaSessionElement) {
        mediaSessionElement = new Audio(
            URL.createObjectURL(new Blob([silentWav()], { type: 'audio/wav' })));
        mediaSessionElement.loop = true;
    }
    if (mediaSessionElement.paused) mediaSessionElement.play().catch(() => {});
}

/**
 * Discards the silent element.
 *
 * Pausing is not enough once what was playing has gone: Windows keeps a paused session as the one
 * the media keys go to, so they would reach unstrung, which no longer does anything with them,
 * instead of whatever else is playing. Emptying the element is what ends the session.
 */
function releaseMediaSessionElement() {
    if (!mediaSessionElement) return;
    const url = mediaSessionElement.src;
    mediaSessionElement.pause();
    mediaSessionElement.removeAttribute('src');
    mediaSessionElement.load();
    URL.revokeObjectURL(url);
    mediaSessionElement = null;
}

// What the keys do with each kind of playback. Next and previous do not move by a measure. On
// headphones a double or triple press is no direction at all, and going on to the next measure is
// of no use in practice: what is wanted is to go over something again. So next goes back to the
// start of the measure, as downArrow does, and previous goes back to the start, as upArrow does.
//
// A song's track and a progression are the same to the keys, both being players on the track
// player: one set of actions since 2026-11-13, where there had been a table of two kinds that
// differed only in the two functions below.

/**
 * Whether a key may act on this player: it is still open, and, for a song's track, expanded, as for
 * the playback keys. A collapsed track is stopped, and starting it again from a key would be
 * playing something hidden. Not necessarily loaded: the first play loads the samples, from the
 * headphones as from the Play button. A progression that was edited or closed has a closed
 * transport, its tab having a new player or none.
 */
function mediaSessionAvailable(state) {
    if (state.transport.closed) return false;
    if (state.progression || state.recall) return true;
    return [...audioTrackPanels.values()].some(entry => entry.state === state && entry.details.open);
}

/** What the system shows as playing: the progression's name, or the song and its track. */
function mediaSessionTitle(state) {
    if (state.progression) return state.item?.name ?? 'Practice';
    if (state.recall) return state.item?.label ?? 'Chord Recall';
    const song = state.score.title?.trim() ||
        openItems.find(item => item.id === state.songItemId)?.label || 'Song';
    return `${song} - ${state.trackLabel}`;
}

/**
 * The player a media key acts on, or null.
 *
 * What is playing, wherever it is. Otherwise what spaceBar would act on: the progression in front,
 * or the audio track in front. Otherwise what was last played, so the play key resumes it from
 * another item.
 */
function mediaSessionTarget() {
    const owner = mediaSessionOwner && mediaSessionAvailable(mediaSessionOwner) ? mediaSessionOwner : null;
    if (owner?.playing) return owner;
    // The progression in front, or the expanded track in front.
    return activeAudioTrackState() ?? owner;
}

// play and pause arrive separately, chosen by the system from playbackState, so each checks first
// rather than toggling blind. AirPods send nexttrack for a double press and previoustrack for a
// triple; some systems send the seek pair instead when there are no track handlers, so both are
// registered.
const MEDIA_SESSION_ACTIONS = {
    play: state => { if (!state.playing) toggleAudioTrackPlayback(state); },
    pause: state => { if (state.playing) toggleAudioTrackPlayback(state); },
    stop: state => { if (state.playing) toggleAudioTrackPlayback(state); },
    nexttrack: seekToStartOfCurrentMeasure,
    previoustrack: restartAudioTrackSelection,
    seekforward: seekToStartOfCurrentMeasure,
    seekbackward: restartAudioTrackSelection
};

function setMediaSessionHandlers(enabled) {
    for (const [action, run] of Object.entries(MEDIA_SESSION_ACTIONS)) {
        const handler = enabled ? () => {
            const target = mediaSessionTarget();
            if (target) run(target);
        } : null;
        // A browser that does not know an action throws rather than ignoring it.
        try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* unsupported */ }
    }
}

/** Keeps what the system shows in step with a progression or audio track starting or stopping. */
function updateMediaSession(state) {
    if (!mediaSessionSupported) return;
    if (state.playing) {
        if (mediaSessionOwner === null) setMediaSessionHandlers(true);
        mediaSessionOwner = state;
        navigator.mediaSession.metadata = new MediaMetadata({ title: mediaSessionTitle(state), artist: 'unstrung' });
        navigator.mediaSession.playbackState = 'playing';
        playMediaSessionElement();
    } else if (state === mediaSessionOwner) {
        navigator.mediaSession.playbackState = 'paused';
        mediaSessionElement?.pause();
    }
}

/** Takes the media controls away when what they belong to goes. */
function clearMediaSession(state) {
    if (!mediaSessionSupported || state !== mediaSessionOwner) return;
    mediaSessionOwner = null;
    setMediaSessionHandlers(false);
    navigator.mediaSession.metadata = null;
    navigator.mediaSession.playbackState = 'none';
    releaseMediaSessionElement();
}

// --- end media keys ---

// --- Interruptions -----------------------------------------------------------------------------
//
// A phone takes the audio away from a page for a call, for Siri, for another app starting to play,
// and, unless the page is allowed to play in the background, for the screen locking. The context
// stops running and its clock stops, and nothing else tells the page. Left alone, unstrung went on
// showing a progression as playing through all of it, and when the phone gave the audio back the
// notes already scheduled simply carried on, mid-measure, with nobody having pressed play.
//
// So an interruption pauses whatever is playing, as the pause key would. If the context then comes
// back by itself, as it does when a call ends, what was paused starts again, the way a podcast app
// carries on after a call. When another app took the audio it stays away until play is pressed,
// and pressing play is what brings it back.

// The players an interruption paused, to start again if the context comes back by itself. Anything starting in the meantime clears it.
let interruptedPlayback = [];

// Whether the shared context may no longer make sound. On an iPhone a context that lost the audio
// while nothing was playing -- the page paused, then the screen locked -- did not recover: every
// progression and track stayed silent until Chrome was restarted, however play was pressed. Which
// state it was left in is not known, and it may even report itself running, so its state cannot
// be trusted to say. Instead it is replaced, on the next play, by a new one, which is what
// restarting Chrome amounted to. Decoded samples are not tied to a context and carry over.
let sharedAudioContextSuspect = false;

function anythingPlaying() {
    // Songs, progressions and the pattern preview all play on the track player.
    return metronome.playing || [...audioTransports].some(transport => transport.state?.playing);
}

/**
 * Drops the shared context so the next request makes a new one.
 *
 * Only while nothing is playing, so there is nothing to fade or stop: the references to its nodes
 * are cleared rather than stopped, since the stop functions take a new playback token, and this
 * runs from inside a start that has already taken its own.
 */
// The last time the shared context's clock was seen to move, as { wall, audio }: performance.now()
// and the context's currentTime at that moment.
//
// A context can report itself running and make no sound. On an iPhone a progression ran to its end
// with the screen locked, and afterwards nothing would play: no state change had said anything was
// wrong, so it was neither suspect nor refused. But a context that is really running keeps its
// clock moving with real time, and that one's had stopped. So the clock is compared with real time,
// and a running context whose clock stood still is treated as dead, however it got that way.
let sharedAudioClockMark = null;

/**
 * Looks at the shared context's clock, and marks the context suspect if it claims to be running
 * while its clock stood still.
 *
 * Done whenever playback starts or stops, whenever the page is hidden or shown, and before play
 * makes use of the context. The mark only moves on when the clock does, so a clock that has
 * stopped keeps the evidence until something looks.
 */
function checkSharedAudioClock() {
    const context = sharedAudioContext;
    if (!context || context.state !== 'running') return;
    const now = performance.now();
    const mark = sharedAudioClockMark;
    if (mark === null || context.currentTime > mark.audio + 0.01) {
        sharedAudioClockMark = { wall: now, audio: context.currentTime };
    }
    if (mark === null) return;
    const wallSeconds = (now - mark.wall) / 1000;
    const audioSeconds = context.currentTime - mark.audio;
    if (wallSeconds > 1 && audioSeconds < wallSeconds / 2) sharedAudioContextSuspect = true;
}

function replaceSharedAudioContext() {
    const old = sharedAudioContext;
    sharedAudioContext = null;
    sharedAudioContextSuspect = false;
    sharedAudioClockMark = null;
    for (const transport of audioTransports) {
        transport.masterGain = null;
        transport.sources = [];
    }
    old.close().catch(() => {});
}

// Hidden with nothing playing is when the phone takes the audio away and may not give it back.
document.addEventListener('visibilitychange', () => {
    checkSharedAudioClock();
    if (document.hidden && !anythingPlaying()) sharedAudioContextSuspect = true;
});

// How long a start has to get the sound running before it counts as refused.
const AUDIO_START_SECONDS = 1;

// Until when a change of the context's state belongs to a start rather than being an interruption.
// Taking the audio back from a podcast that was playing, an iPhone moved the context through a
// stopped state on its way to running. Read as an interruption, that paused the progression again
// at once, saying "Paused at measure 3", and play had to be pressed a second time.
let audioStartDeadline = 0;

/** Called whenever a progression or audio track starts or stops. */
function playbackChanged(state) {
    checkSharedAudioClock();
    if (state.playing) {
        // Something starting is the answer to an interruption, so nothing paused by one is
        // restarted on top of it.
        interruptedPlayback = [];
        confirmAudioStarted(state);
    }
    updateMediaSession(state);
}

/**
 * Goes back to paused if the sound never started.
 *
 * A phone can refuse to start audio, as an iPhone appears to when play is pressed on headphones
 * with the screen locked. Without this the page went on showing playback that was not happening,
 * and the headphones and the button disagreed about whether it was playing. The context is
 * replaced on the next try.
 *
 * Judged by the context's clock moving, not by the state it reports: a context on an iPhone said
 * it was running while making no sound. If the check itself runs late, as it does when a locked
 * phone holds the page's timers, it waits another second from then rather than judging a start
 * the phone may only now have allowed.
 */
function confirmAudioStarted(state) {
    audioStartDeadline = performance.now() + AUDIO_START_SECONDS * 1000;
    const context = sharedAudioContext;
    const startWall = performance.now();
    const startAudio = context?.currentTime ?? 0;
    setTimeout(() => {
        if (!state.playing || context !== sharedAudioContext) return;
        const wallSeconds = (performance.now() - startWall) / 1000;
        if (wallSeconds > AUDIO_START_SECONDS * 2) {
            confirmAudioStarted(state);
            return;
        }
        const audioSeconds = context.currentTime - startAudio;
        if (context.state === 'running' && audioSeconds >= wallSeconds / 2) return;
        sharedAudioContextSuspect = true;
        toggleAudioTrackPlayback(state);
        announceAudioTrack(state, 'The sound could not start. Press play to try again.');
    }, AUDIO_START_SECONDS * 1000);
}

function handleAudioInterruption(context) {
    if (context !== sharedAudioContext || context.state === 'closed') return;
    if (context.state === 'running') {
        const paused = interruptedPlayback;
        interruptedPlayback = [];
        for (const state of paused) {
            if (!state.playing && mediaSessionAvailable(state)) toggleAudioTrackPlayback(state);
        }
        return;
    }
    // Still starting: ask again, and leave the start check to decide whether it worked.
    if (performance.now() < audioStartDeadline) {
        context.resume().catch(() => {});
        return;
    }
    // Every player is on the track player, so the transports are all there is to look through.
    const everyPlayer = [...audioTransports].map(transport => transport.state).filter(state => state?.playing);
    const playing = everyPlayer.filter(state => state.media);
    const chordsBusy = chordPlaybackBusy();
    // Losing the audio with nothing playing is the case that did not recover. Losing it mid-play,
    // as to a call, keeps the context, so that it can carry on by itself when the call ends.
    if (everyPlayer.length === 0 && !chordsBusy && !metronome.playing) sharedAudioContextSuspect = true;
    for (const state of playing) toggleAudioTrackPlayback(state);
    // The pattern preview and the Chords item's Play stop, and stay stopped: until 2026-11-13 an
    // interruption missed them, and what they had scheduled carried on when the sound came back.
    if (everyPlayer.length > playing.length) stopPatternPreview();
    if (chordsBusy) stopChordPlayback('Stopped: another app took the sound.');
    // The metronome stops rather than waiting to carry on: clicks coming back by themselves after
    // a call would be a surprise, and Start is one key away.
    if (metronome.playing) {
        stopMetronome();
        announceMetronome('Stopped: another app took the sound.');
    }
    interruptedPlayback.push(...playing);
}

// --- end interruptions ---

// --- The menu --------------------------------------------------------------------------------
//
// The Menu button at the top of the left column, with a menu and submenus that behave like a
// desktop application's. How it works with the keyboard and a screen reader is in menu.js; this
// part only says what each item does. There is no native menu bar: a browser has none, and this
// way the app works the same in both.

const recentFilesMenu = document.getElementById('menu-recent-files');

const MENU_COMMANDS = {
    'open-file': () => window.unstrung.openFileDialog(),
    'open-recent': item => window.unstrung.openRecentFile(item.dataset.path),
    'chord-practice': () => openChordPracticeDialog(),
    'practice-progressions': () => openPracticeProgressionsDialog(),
    'new-progression': () => openProgressionEditor(),
    'chord-recall': () => openChordRecallDialog(),
    'open-progression': () => openProgressionOpenDialog(),
    'strumming-patterns': () => openStrummingPatternsItem(),
    metronome: () => openMetronomeItem(),
    tuner: () => openTunerItem(),
    'chord-library': () => openChordLibraryTab(),
    'frets-to-chord': () => openFretsToChordDialog(),
    'guitar-samples': () => openGuitarSamplesDialog(),
    settings: () => openSettingsDialog(),
    'help-document': item => openHelpDocument(item.dataset.helpDocument),
    about: async () => openAboutDialog({ version: await window.unstrung.getAppVersion() })
};

createMenuButton(document.getElementById('app-menu-button'), document.getElementById('app-menu-list'), {
    onActivate: item => MENU_COMMANDS[item.dataset.command]?.(item)
});

/** A menu item, for building the Recent Files submenu. */
function createMenuItem(text, { command = null, disabled = false } = {}) {
    const li = document.createElement('li');
    li.setAttribute('role', 'none');
    const item = document.createElement('div');
    item.setAttribute('role', 'menuitem');
    item.tabIndex = -1;
    item.textContent = text;
    if (command) item.dataset.command = command;
    if (disabled) item.setAttribute('aria-disabled', 'true');
    li.append(item);
    return { li, item };
}

/**
 * The Recent Files submenu, newest first, each item opening its file. Named by file name; two files
 * with the same name also say which folder each is in. With none, one item says so and does
 * nothing, so the submenu is never empty to arrow into.
 */
function renderRecentFiles(files) {
    const nameCounts = new Map();
    for (const file of files) nameCounts.set(file.name, (nameCounts.get(file.name) ?? 0) + 1);

    recentFilesMenu.replaceChildren();
    for (const file of files) {
        // A browser gives a file's name but never its folder, so there the name alone has to do.
        const folder = window.unstrung.capabilities.typedFolderPaths
            ? file.path.slice(0, Math.max(0, file.path.length - file.name.length - 1))
            : '';
        const { li, item } = createMenuItem(
            nameCounts.get(file.name) > 1 && folder ? `${file.name} (${folder})` : file.name, { command: 'open-recent' });
        item.dataset.path = file.path;
        if (folder) item.title = file.path;
        recentFilesMenu.append(li);
    }
    if (files.length === 0) recentFilesMenu.append(createMenuItem('No recent files', { disabled: true }).li);
}

window.unstrung.getRecentFiles().then(renderRecentFiles);
window.unstrung.onRecentFilesChanged(renderRecentFiles);

// Ctrl+O opens a file and Ctrl+Shift+O a saved progression, from anywhere. Both keys reach the page
// in a browser as well, which Ctrl+T and Ctrl+W, the old ones, never would.
document.addEventListener('keydown', event => {
    if (!event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== 'o') return;
    if (document.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (event.shiftKey) openProgressionOpenDialog();
    else window.unstrung.openFileDialog();
});

// Links in the page itself, such as the banner, open in the default browser. The page never
// navigates away from itself. Links in dialogs are handled by the dialog, which also closes it.
document.addEventListener('click', event => {
    if (event.defaultPrevented) return;
    const link = event.target.closest('a[href^="http"]');
    if (!link) return;
    event.preventDefault();
    window.unstrung.openExternalLink(link.href);
});
// --- end menu ---
