# Made-up test songs

Built 2026-12-24 and 2026-12-25.
The songs unstrung's checks open are made up, and are in the repository in `scripts/test-songs/`.
They replaced Joel's copies of four Ripple files, which are licensed to him, so nobody who clones the repository has them.

## Why

An environment variable for a folder of song files was planned first; see `removing-musicfiles.md`.
It would have let someone who cloned the repository run most of the scripts over songs of their own, but not check that a particular measure is read a particular way, since that needs a song whose contents are known.
Joel asked on 2026-12-24 whether test songs could be generated instead, one for each case, and kept in the repository.

## The rule

Nothing in a test song comes from a real one.
Not a part of a published song, and not a real file with its notes changed: a scrambled copy still comes from an arrangement licensed to one person.
When a real file shows something worth testing, name the feature, such as "a chord printed between beats", and write new notes that have it.
The music is scales, open chords and picking patterns, under the repository's own licence.

## Where things are

- `scripts/test-songs/songs.mjs`: the songs, written as alphaTex, with what unstrung should say of a measure beside it.
- `scripts/test-songs/*.gp`, and one `.gpx` and one `.gp5`: the files built from it, committed so they can be opened in the app by hand.
- `scripts/build-test-songs.mjs`, run by `npm run build:test-songs`: writes the files. Building twice gives the same bytes.
- `scripts/lib/older-formats.mjs`: writes `.gpx` and `.gp5`, which alphaTab reads but does not write.
- `scripts/lib/test-songs.mjs`: what a script uses to open one, `readTestSong` and `testSongPath`.
- `scripts/lib/score-features.mjs`: the list of features, and the code that finds them in a score.
- `scripts/songs/check-test-songs.mjs`: the check, part of `npm test`.
- `scripts/songs/survey-features.mjs <folder>`: which features real song files have, and which of those no test song has.

## The songs

- Long Song: 104 swung measures, sections written as text over the notes, repeats, a capo part that comes in at measure 2. The app-driving scripts open this one by default.
- Very Long Song: 240 measures, with a section every 16.
- Band Song: drums, piano and two singers ahead of three guitars and a bass, with words.
- Techniques: a measure for each way of playing a note that unstrung names.
- Strums and Strokes: stated strokes, muted strings, part-chords, a chord with two names.
- Rhythm: every length of note, dots and tuplets.
- Swing Feels: the six triplet feels, and straight.
- Time and Tempo: a pickup, eleven time signatures, changes of key and tempo.
- Repeats: endings, one of them shared, and a repeat of one measure.
- Chord Symbols: on and off the beat, over rests, with diagrams shown, hidden and missing.
- Fingerstyle: three voices, altered tunings, two staves.
- Words and Text: words under a guitar part, and text that does and does not name a section.
- Empty Track: a guitar track with nothing in it.
- Three Formats: one song as `.gp`, `.gpx` and `.gp5`, which has to read and play the same from each.

## What the check covers

- The committed files are what `songs.mjs` builds.
- Every measure with a reading written beside it is read that way.
  The readings were written by hand from the notation, and where unstrung differed each difference was looked at.
  Write new ones the same way: a reading copied from unstrung's output checks nothing.
- No reading has "undefined" or "NaN" in it.
- The song in three formats gives the same words and the same notes, and a strum sounds its strings in the right order in each.
- Each of the 142 features listed is in a test song.

On 2026-12-24 the 40 song files in Joel's Guitar folder had 108 features between them, and the test songs have all 108.
The other 34 are things none of those files has, such as pinch harmonics, snapped feels, a seven-string guitar, a minor key, and an ending shared by two of the times through.

## Adding a case

1. Add the measure to a song in `songs.mjs`, with what should be read.
2. If it is a kind of thing unstrung treats differently, add it to `FEATURES` and to the code that finds it in `score-features.mjs`.
3. Run `npm run build:test-songs`, then `npm test`.
4. Commit the files with the source.

To look for gaps, run `survey-features.mjs` over a folder of real files.
It prints feature names and counts, and no title, note or word of a song.

## What they do not cover

- Files written by Guitar Pro or Songsterr themselves. These are written by alphaTab and by `older-formats.mjs`, so they cannot show an oddity of another program's files. `npm run test:songs` over real files is still worth running before a release.
- Whether Guitar Pro opens them. They have only been read with alphaTab.
- `.gp3`, `.gp4` and MusicXML. No test song is in those formats.

## What they turned up

A guitar track with two staves plays both, but its measures describe only the first, so the second is heard and never read.
`extractMeasures` in `src/shared/scoreMetadata.mjs` takes the first staff alone, while `buildAudioTrack` in `src/shared/audioTrack.mjs` plays them all.
None of the 40 real files has such a guitar track.
Not changed; it is the same kind of gap as the voices after the first, which were given lines of their own on 2026-11-11.
