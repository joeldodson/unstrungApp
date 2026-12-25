# Doing without the musicfiles folder

First written 2026-11-11, as a plan for an environment variable that says where song files are.
Built differently on 2026-12-24 and 2026-12-25, and finished that day. Kept as the record of what was planned and what was done.

`musicfiles/` was a folder in Joel's copy of the repository, ignored by git, holding four Ripple files licensed to him.
Many check scripts opened them, so nobody else could run those scripts.

## What was planned

An environment variable, `UNSTRUNG_SONGS`, naming a folder of the reader's own song files.
It was not enough.
Two scripts looked for what only one Ripple file has: a section at measure 86, and a track that starts at measure 2.
And a check that a measure is read a particular way needs a song whose contents are known.

## What was built

Joel asked instead for test songs that nobody else owns, one for each case, in the repository.
They are in `scripts/test-songs/`, and `test-songs.md` is about them.

- `npm test` reads them, and skips nothing now.
- The thirteen app-driving scripts that opened a Ripple file open a test song.
- `UNSTRUNG_SONGS` was kept for one thing: `npm run test:songs` uses it when no folder is given, to run the checks over real files as well. See `checks.md`.

That settled two of the plan's questions, what a script does with no song and what to do with the scripts only Ripple could satisfy.

## The investigation scripts

Thirteen scripts in `scripts/gp-experiment/` read `musicfiles`.
They were one-off studies of what those four files hold, and most of what they found is written up in `scripts/gp-experiment/gpParsingFindings.md`.
Joel had them deleted on 2026-12-25.
Commit `27d28c1` is the last to have them.

Two things only they checked were moved to `scripts/songs/check-test-songs.mjs` first: that no beat is read with "undefined" or "NaN" in it, and that a strum sounds its strings in the right order from each file format.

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

`dump-annotations.mjs` and `heading-vs-beat.mjs` take a file as an argument, so they stayed.

## The folder

`musicfiles/` and its line in `.gitignore` were deleted on 2026-12-25, when Joel said so.
That day each of its four files had a copy in the Guitar folder that was the same byte for byte:

- `Grateful Dead-Ripple-12-20-2025.gp`
- `Ripple.gp5`
- `Ripple Chord Solo.gp5`
- `Ripple Chord Solo.gpx`

The November review documents mention the folder as a record of what was done, and stay as they are.
