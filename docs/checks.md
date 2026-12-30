# Checks

The scripts under `scripts/` that check unstrung, and which of them `npm test` runs.
Added on 2026-11-11, after the November review's findings were fixed, so that they stay fixed.

## npm test

`npm test` runs `scripts/run-checks.mjs`.
It runs every `scripts/**/check-*.mjs` and `scripts/gp-experiment/verify-synthetic-score.mjs` with Node, several at once.
None of them starts the app or a browser.
The songs they read are the made-up ones in `scripts/test-songs/`, so it needs nothing that is not in the repository.
It prints one line per script, ok or FAIL, with its time, then a total, and exits with 1 if any failed.
Under a script that failed it prints that script's FAIL lines, or its last lines when it printed none.
A new `check-*.mjs` anywhere under `scripts/` is picked up without changing the runner.

On 2026-12-25 it ran 35 scripts, all passing, in 29.3 seconds with three app drivers running beside it, and 34 in 17.7 on its own.
`check-tuner-speech.mjs` and `check-no-held-chords.mjs` take the longest.

## Song files

The songs in `scripts/test-songs/` were written for the checks and are in the repository.
`test-songs.md` says what is in them, how to add to them, and why nothing in them may come from a real song.
`scripts/songs/check-test-songs.mjs` checks what unstrung says of them against what was written beside each measure.

Real song files are licensed and are kept outside the repository, so no check names one.
Seven checks read every Guitar Pro file under the folders given to them:

- `scripts/songs/check-key-names.mjs`
- `scripts/songs/check-pickup-clicks.mjs`
- `scripts/songs/check-plays-as-written.mjs`
- `scripts/songs/check-track-listing.mjs`
- `scripts/songs/check-triplet-feel.mjs`
- `scripts/gp-experiment/check-section-promotion.mjs`
- `scripts/progressions/check-first-sounding-bar.mjs`

`npm test` gives them the test songs alone.
`check-section-promotion.mjs` is a report: it lists what it did and fails only if it cannot read a file.

`npm run test:songs -- <folder> [more folders]` runs every check, giving those seven the folders as well, subfolders included.
With no folder it uses the one in the `UNSTRUNG_SONGS` environment variable, so that the path need not be typed each time.
To set that for your Windows account, in PowerShell with your own folder in place of the words in angle brackets:

`[Environment]::SetEnvironmentVariable('UNSTRUNG_SONGS', '<folder>', 'User')`

Programs already running see it only after a restart.
Only `scripts/run-checks.mjs` reads it, and the app does not.
It is worth running over real files before a release, since they are written by programs that the test songs are not.

On 2026-12-25 all 34 passed over the 40 files in Joel's Guitar folder, in 29.8 seconds.

## Not in npm test

These drive the Electron app with Playwright, so they need a display, take longer, and one needs the packaged app.
The ones that open a song open a test song.
Four take another as an argument: `verify-count-in-beats.mjs`, `verify-chord-symbols-in-app.mjs`, `verify-guitar-bass-tracks.mjs` and `verify-measure-practice.mjs`.
Run each with `node <script>`; the comment at the top of each says what it takes.
The app plays the Opus copies in `dist-web/audio`, so run `npm run build:web-audio` first where they have not been built, or `npm start`, which does.
`--packaged` drives `release/win-unpacked`, which `npm run dist` makes, or `npx electron-builder --win dir` without touching the installers.

Run `verify-media-session.mjs` with no other driver beside it.
It sends play and pause through Windows to whichever copy of the app Windows lists, so on 2026-12-24 it failed, and stopped `verify-progression-player.mjs` and `verify-progression-switching.mjs` partway, when five drivers ran at once.
`verify-metronome.mjs` and `verify-chord-practice.mjs` measure timing, and each failed one check under the same load.
All five passed on their own.

On 2026-12-27 `verify-dialog-descriptions.mjs` ended once with "Target page, context or browser has been closed", after its third dialog, with nothing else driving the app.
It passed every time it was run after that, and nothing explains it.

- `scripts/accessibility/verify-dialog-descriptions.mjs`
- `scripts/accessibility/verify-item-names.mjs`, the number on a second item of the same name
- `scripts/accessibility/verify-list-roles.mjs`
- `scripts/audio/verify-note-timing.mjs`
- `scripts/audio/verify-techniques.mjs`, hammer-ons, pull-offs, staccato and dead notes as they are scheduled, and the Guitar Samples dialog's choices, techniques made from normal notes included
- `scripts/exercises/verify-chord-recall.mjs`
- `scripts/help/verify-help-links.mjs`
- `scripts/metronome/verify-one-at-a-time.mjs`
- `scripts/progressions/verify-audio-track.mjs`
- `scripts/progressions/verify-big-progressions-folder.mjs`
- `scripts/progressions/verify-button-rows.mjs`
- `scripts/progressions/verify-chord-playback-list.mjs`
- `scripts/progressions/verify-chord-practice.mjs`
- `scripts/progressions/verify-chord-search-selection.mjs`
- `scripts/progressions/verify-chord-tools.mjs`
- `scripts/progressions/verify-chord-voicings.mjs`
- `scripts/progressions/verify-count-in-beats.mjs`
- `scripts/progressions/verify-editor-quit.mjs`
- `scripts/progressions/verify-frets-to-library.mjs`
- `scripts/progressions/verify-hung-page-quit.mjs`
- `scripts/progressions/verify-long-patterns.mjs`
- `scripts/progressions/verify-loop-and-range.mjs`
- `scripts/progressions/verify-measure-chords.mjs`
- `scripts/progressions/verify-media-session.mjs`
- `scripts/progressions/verify-no-held-chords.mjs`
- `scripts/progressions/verify-play-order.mjs`
- `scripts/progressions/verify-play-order-speech.mjs`
- `scripts/progressions/verify-playback-not-saved.mjs`
- `scripts/progressions/verify-playback-time-signature.mjs`
- `scripts/progressions/verify-practice-progressions.mjs`
- `scripts/progressions/verify-progression-instructions.mjs`
- `scripts/progressions/verify-progression-measures.mjs`
- `scripts/progressions/verify-progression-player.mjs`
- `scripts/progressions/verify-progression-sections.mjs`
- `scripts/progressions/verify-progression-switching.mjs`
- `scripts/progressions/verify-repeat-count-reset.mjs`
- `scripts/progressions/verify-sample-range.mjs`, which measures the octave and tuning of every recording, in the packaged app too with `--packaged`
- `scripts/progressions/verify-save-failures.mjs`, with writes held back and failed in the main process
- `scripts/progressions/verify-saved-progressions.mjs`
- `scripts/progressions/verify-section-headings.mjs`
- `scripts/progressions/verify-spinner-keys.mjs`
- `scripts/progressions/verify-strumming-layers.mjs`
- `scripts/progressions/verify-track-start-measure.mjs`
- `scripts/progressions/verify-window-title.mjs`
- `scripts/settings/verify-default-folder-field.mjs`
- `scripts/settings/verify-guitar-choice.mjs`, the Guitar setting and the g key: a song, a progression, the Chord Library, a pattern preview and the Guitar Samples dialog on the steel-string
- `scripts/settings/verify-strum-spacing.mjs`
- `scripts/songs/verify-accents.mjs`
- `scripts/songs/verify-chord-symbols-in-app.mjs`
- `scripts/songs/verify-dead-notes.mjs`, a song, a progression and a pattern preview with muted strokes, and Chord Recall silent on its own
- `scripts/songs/verify-guitar-bass-tracks.mjs`
- `scripts/songs/verify-keys-stay-in-item.mjs`
- `scripts/songs/verify-measure-practice.mjs`
- `scripts/songs/verify-pattern-preview.mjs`
- `scripts/songs/verify-progression-files.mjs`
- `scripts/songs/verify-song-speech.mjs`
- `scripts/songs/verify-strumming-patterns.mjs`
- `scripts/songs/verify-swing.mjs`
- `scripts/songs/verify-times-and-loop.mjs`
- `scripts/songs/verify-transports.mjs`
- `scripts/songs/verify-where-am-i.mjs`
- `scripts/speech/verify-chord-voice-settings.mjs`
- `scripts/speech/verify-prerendered-speech.mjs`, against the packaged app with `--packaged`
- `scripts/tuner/verify-tuner.mjs`, with Chromium's fake input device playing generated recordings

These drive the web version in Edge, after `npm run build:web` and `npm run serve:web`.
The first two drive the Electron app instead when not given `--web` and an address:

- `scripts/audio/verify-chord-sample-cache.mjs`
- `scripts/metronome/verify-metronome.mjs`
- `scripts/web/verify-failed-fetch-retry.mjs`, the web version only
- `scripts/web/verify-failures.mjs`, the web version only: full storage, lost or late downloads, a refused cache, folder or input, and the menu on a narrow screen

These are Node only but are reports rather than checks, so `npm test` does not run them:

- `scripts/audio/report-progression-levels.mjs`, how loud a progression is on the audio track player against chord practice's player, from the bundled guitar samples
- `scripts/audio/report-sample-loading.mjs`, how many recordings a song loads before it plays, with their size to download and in memory
- `scripts/progressions/report-rebuild-time.mjs`, how long a 256-measure progression takes to rebuild when its pattern changes

`scripts/songs/survey-features.mjs <folder>` is a report too: which features the song files in a folder have, and which of those no test song has.
