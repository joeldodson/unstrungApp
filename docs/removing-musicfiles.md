# An environment variable for song files, and removing musicfiles

First written 2026-11-11, brought up to date 2026-12-24.
Nothing in this file is built yet.
It is the next piece of work after the fixes from Astra's code review, and is meant to be started in a session of its own.

## Starting the session

Say: "Read docs/removing-musicfiles.md and start on it."

The session should ask Joel the questions under Questions for Joel first, one at a time, then follow the order of work at the end of this file.

## What Joel wants

- An environment variable that says where song files are, in place of the `musicfiles` folder.
- Someone who clones the repository, with .gp files in a folder of their own, can point to that folder.
- On Joel's machine it points at the OneDrive Guitar folder, which holds everything `musicfiles` does.
- `musicfiles/` can then go. It is ignored by git, so nobody else has it.

Joel asked for the variable on 2026-12-24, and to remove the folder on 2026-11-11.

## What needs song files today

Joel thought the tests depended completely on `musicfiles`.
They depend on it in part. Checked again on 2026-12-24.

### Needs none

- `npm test`. Its checks build their own scores, and the two with nothing to check without song files are skipped.
- The checks added with the November review and with Astra's code review.

### Takes any folder already

- `npm run test:songs -- <folder>`. On 2026-12-24 all 33 scripts passed over the Guitar folder.

### App-driving scripts with a musicfiles path written in

There are ten:

- `scripts/progressions/audit-form-labels.mjs`
- `scripts/progressions/verify-audio-track.mjs`
- `scripts/progressions/verify-button-rows.mjs`, which uses `Ripple.gp5`
- `scripts/progressions/verify-loop-and-range.mjs`
- `scripts/progressions/verify-media-session.mjs`
- `scripts/progressions/verify-repeat-count-reset.mjs`
- `scripts/progressions/verify-section-headings.mjs`
- `scripts/progressions/verify-track-start-measure.mjs`
- `scripts/progressions/verify-window-title.mjs`, which uses two files
- `scripts/songs/verify-chord-symbols-in-app.mjs`, which also takes a song as an argument

### App-driving scripts that only default to it

These three take a song as an argument and fall back to Ripple:

- `scripts/progressions/verify-count-in-beats.mjs`
- `scripts/songs/verify-guitar-bass-tracks.mjs`
- `scripts/songs/verify-measure-practice.mjs`

### Investigation scripts

Thirteen in `scripts/gp-experiment/` read `musicfiles` by a relative path.
They are one-off studies, not checks:

- `alphatab-midi-spread.mjs`
- `capo-check.mjs`
- `chord-diagrams.mjs`
- `compare-orders.mjs`
- `cross-tab.mjs`
- `dump-strokes.mjs`
- `find-brushes.mjs`
- `gpx-order-sequence.mjs`
- `string-set-alternation.mjs`
- `verify-brush-timing.mjs`
- `verify-descriptions.mjs`
- `verify-sweep.mjs`
- `what-unstrung-says.mjs`

`dump-annotations.mjs` and `heading-vs-beat.mjs` only show `musicfiles` in their usage line and take the file as an argument.

### Documents and settings that mention it

- `docs/checks.md`, in Song files and in the last list under Not in npm test.
- `docs/chord-forms-workflow.md`, once.
- `docs/README.md`, in the entry for this file.
- `scripts/gp-experiment/gpParsingFindings.md`.
- `.gitignore`, which can lose its line with the folder.
- The November review documents mention it as a record of what was done, and stay as they are.

## The variable is not enough for every script

Three of the app-driving scripts check for what is in one particular file, `Grateful Dead-Ripple-12-20-2025.gp`:

- `verify-section-headings.mjs` expects Ripple's Intro, End Intro and Outro at measures 1, 18 and 86.
- `verify-track-start-measure.mjs` expects a track named Acoustic Capo VII that starts at measure 2.
- `verify-chord-symbols-in-app.mjs` expects the chords Ripple prints. Given another song, it leaves those checks out.

Someone with other songs cannot run the first two, whatever the variable says.
The rest look as if they would run with any song of enough measures, but that comes from searching them, not from running them with another song.
`verify-audio-track.mjs` says it uses Ripple on purpose, for its more than a hundred measures.

## The four files

- `Grateful Dead-Ripple-12-20-2025.gp`
- `Ripple.gp5`
- `Ripple Chord Solo.gp5`
- `Ripple Chord Solo.gpx`

Compared on 2026-12-24: each has a copy in the Guitar folder that is the same byte for byte, so deleting `musicfiles` loses nothing.
Each name was found there once.

## Suggested design

- The variable is `UNSTRUNG_SONGS`, to go with `UNSTRUNG_TEST_PROFILE`, the only one the app has now.
- It holds one folder, searched with its subfolders.
- One helper in `scripts/lib/`, used by every script that needs a song, with two ways to ask:
  - any song, with what the script needs of it, such as a least number of measures or a guitar track
  - one file by name, for the scripts that need Ripple
- A song given on the command line still wins, where a script takes one.
- Files are taken in a fixed order, so a script uses the same song each time, and it prints the name of the one it used.
- `npm run test:songs` uses the variable when no folder is given. `npm test` stays as it is, needing nothing.
- The variable is for the scripts only. The app itself does not read it.

The Guitar folder's path stays out of the repository, and so do the song files, which are licensed to Joel alone.

## Questions for Joel

1. **What should a script do with no variable set, or no suitable song?**
   Suggested: say so plainly, with how to set the variable, and count as skipped, not failed.
2. **What should become of the two scripts only Ripple can satisfy?**
   Suggested: give them a short score written in the script, with the same sections and late track, so anyone can run them.
   The other way is to leave them needing Ripple, and skip without it.
3. **Should the thirteen investigation scripts change?**
   Suggested: point them at the variable with the same helper, since it is a small change to each, but don't test each one closely.
   The other ways are to leave them broken with a note in `checks.md`, or delete them.
4. **When the scripts work without it, may `musicfiles/` be deleted?**
   Ask at that point, not before. It cannot be got back from git.

## Order of work

1. Ask questions 1 to 3.
2. Write the helper and a Node check for it that makes its own folder of files, so `npm test` covers it.
3. Set the variable on this machine. In PowerShell, with the real folder in place of the words in angle brackets:
   `[Environment]::SetEnvironmentVariable('UNSTRUNG_SONGS', '<folder>', 'User')`.
   Programs already running, the Claude app included, see it only after a restart.
   Until then it can be set for one command at a time.
4. Change the app-driving scripts and `scripts/run-checks.mjs`. Run each script with the variable set, and again without it.
   `verify-media-session.mjs` has to run with no other beside it, and `verify-count-in-beats.mjs` is best run that way too; see `checks.md`.
5. Run the scripts that take any song with `musicfiles` renamed and the variable on a folder without Ripple, which is what someone who cloned the repository would have.
6. Change the investigation scripts as decided.
7. Update `checks.md`, with how to set the variable for someone who has just cloned the repository, and `chord-forms-workflow.md`.
8. Ask question 4, then delete `musicfiles/` and its line in `.gitignore`.
