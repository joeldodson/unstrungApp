# Built-in Practice Progressions (BiPPs)

Proposed with Joel on 2026-12-05 and built the same day: see As built, at the end.

## What Joel asked for

Practice progressions that ship with unstrung, called BiPPs (Built-in Practice Progressions,
pronounced "bipps"), for a beginning to advanced beginning student. They are grouped into levels.
Each BiPP is about 15 minutes of practice: several short progressions back to back, each played
over and over for 3 to 4 minutes, at 50 beats a minute in 4/4. The short progressions in a BiPP can
share chords, each one working on a different change between chords. A level holds several BiPPs,
loosely by key.

## The chords

Joel's list, with G7 added on 2026-12-05:

G, C, D, A, E, F, Dm, Am, Em, Bm, B7, D7, C7, E7, G7, Em7, A7, Am7.

- **The list is not too long.** Joel asked whether seventeen was too many. Each short progression uses two to four chords, so the size of the
  list matters less than the order the levels bring them in.
- **The dominant sevenths stay.** A7 and E7 are easier than A and E, and D7 about as hard as D. B7
  is the five chord in E and E minor, with no easy B major to stand in. Together they make the
  12-bar blues in A, E and G. C7 is the least used, mostly in the blues in G.
- **G7 was the gap.** It is the five chord in C, the most common beginner key, and the list had C7
  without it.
- **Em7 and Am7** are colour rather than function, and easy. They come in two-five-one changes.
- **Considered and left out for now:** Fmaj7 (xx3210), Cadd9, the sus chords, and F#m. Any of them
  can be added later. Power chords are a different track.

The chord library has a shape for every chord on the list. A progression plays the library's first
shape for each chord except F, whose first shape is the full barre. Until 2026-12-24 this said the
small F was first, and BiPPs played the barre; now they give F its voicing
(`chord-voicings-in-progressions.md`). The shapes are:

- F: xx3211, the small F on four strings, not the full barre.
- Bm: x24432, the barre from the fifth string.
- G7: 320001. C7: x32310. B7: x21202. D7: xx0212. A7: x02020. E7: 020100.
- Am7: x02010. Em7: 020000.

## Built from what is there

A BiPP is an ordinary chord progression, in the same alphaTex as a saved `.atex` file, shipped
inside unstrung (see Opening a BiPP). It needs nothing new in the format:

- **Each short progression is a section,** named for the chords it practises, such as "G, C and D".
- **The play order** lists each section once, with its **times to play** (1 to 99), saved as repeat
  signs, so a section played 10 times is written once. See Times to play in
  `progression-sections.md`.
- **The tempo is saved in the file** as `\tempo 50`, and a progression opens at its file's tempo.
  The student can still slow it down or speed it up. The times to play do not change, so at 40
  beats a minute a 16-minute BiPP lasts 20 minutes.
- **Notes and instructions** (`progression-instructions.md`) can say what the BiPP works on and what
  to listen for in each change.
- **Play using play order** in Measures to Play plays the whole BiPP. Without it, a single section
  can be chosen from the Section dropdown and looped, to stay on one change.

## Timing

Lengthened on 2026-12-08: see Lengthened to 20 to 22 minutes, after this section. What follows
is the timing first built.

Decided with Joel on 2026-12-05. Every section lasts between 3 and 4 minutes.

At 50 beats a minute in 4/4, a measure lasts 4.8 seconds.

- **Three chords:** six measures, 28.8 seconds. Played 7 times, 3 minutes 22 seconds, and five such
  sections make a BiPP of 16 minutes 48 seconds.
- **Four chords:** twelve measures, 57.6 seconds. Played 4 times, 3 minutes 50 seconds, and four such
  sections make a BiPP of 15 minutes 22 seconds.
- **Three chords, four sections:** six measures played 8 times last 3 minutes 50 seconds, exactly as
  long as twelve played 4 times. Used where a group has only four good sets of three chords.
- Played 6 times, six measures last 2 minutes 53 seconds, and twelve played 3 times the same, so
  neither is used.
- The count-in adds a few seconds at the start.

### Lengthened to 20 to 22 minutes

On 2026-12-08, before the release after 0.12.2, Joel asked for every BiPP to last closer to 20 minutes, 20
to 22, by more repeats or another section, whichever suited each. Every one got more repeats:

- **Three chords, five sections:** 9 times, 4 minutes 19 seconds a section, 21 minutes 36 seconds.
- **The Blues chords, three chords, four sections:** 11 times, 5 minutes 17 seconds a section, 21
  minutes 7 seconds. There is no other trio of dominant sevenths on the chord list to make a fifth
  section.
- **Four chords, four sections:** the first and third 5 times, 4 minutes 48 seconds, and the second
  and fourth 6 times, 5 minutes 46 seconds, 21 minutes 7 seconds. A time through is 57.6 seconds, and
  no equal number of times lands in the range: 5 each is 19 minutes 12 seconds, 6 each 23 minutes 2
  seconds. A fifth section at 4 times would also be 19:12, and few keys have a good fifth set of four
  chords. Joel chose the mix.

Another section was not used for the three-chord BiPPs either. Six sections at 7 times would have
been 20 minutes 10 seconds, but several keys have no good sixth set, Level 1's D among them, and
the Blues chords have none, so repeats kept every BiPP alike. A section now lasts 4 to 6 minutes, not
3 to 4.

`timesFor` in `src/shared/practiceProgressions.mjs` gives the times, by section. The summary in a
BiPP's Notes says which sections are played how many times where they differ.

## The shape of a section

Decided with Joel on 2026-12-05.

- **Three or four chords in every section,** Level 1 included. A BiPP's sections all have the same
  number of chords.
- **No chord twice in a row.** Every measure is a change, so a section is all practice at changing.
- **Every change, both ways, each once.** Three chords have six changes and a section is six
  measures; four chords have twelve and a section is twelve measures. Played over and over, the last
  measure goes back to the first, and that is one of the changes.

The first draft had sections of two chords, two measures on each, such as G G C C. The held
measure gave a beginner twice as long between changes. Joel turned it down: at 50 beats a minute a
measure is already 4.8 seconds, and a held chord is a measure not spent changing.

Joel's example, with G, C and D, was G C G D G C D C: all six changes, with G to C and C to G
twice. He then chose the shortest form, six measures for three chords and twelve for four.

### How a sequence is chosen

`sectionSequence` in `src/shared/practiceProgressions.mjs` takes each set of chords in its usual
order, such as G Em C D, and looks at every sequence that holds each change exactly once. It takes one that:

1. starts on the set's first chord, the key's home chord where the set has it;
2. ends on the set's last chord, so the step back to the start is the usual one, D to G in G;
3. opens with as much of the usual order as it can.

For three chords this always gives the same pattern, such as G C D C G D. For four it gives, for
example, G Em C D Em G C G D C Em D. `scripts/progressions/check-practice-progressions.mjs` fails on a chord not
on the list, a change missing or a chord held, in any BiPP.

Between sections, the change from the last chord of one section to the first of the next comes once,
after its repeats.

## Opening a BiPP

Decided with Joel on 2026-12-05.

- **Built into unstrung,** not files in the progressions folder. Nothing is asked of the browser:
  in the web version the folder tree in Open Saved Progression needs folder access, which only
  Chromium browsers have, and on an iPhone there is no tree at all, only a picker for one file
  (`eyesunstrung-site-and-web-app.md`).
- **A dialog of its own** lists the BiPPs, with details to read before choosing one.
- **Opening one** puts it in the ordinary chord progression tab, as if it had been made from scratch
  with Create Chord Progression. It has no file. It can be edited, and Save Progression asks for a
  name and a place, as for any new progression.

### The dialog

Decided 2026-12-05, after Joel asked for expandable widgets and whether it was getting too busy.

- **A disclosure for each level,** collapsed, its summary the level's name and how many BiPPs it
  holds: "Level 1: Open major and minor chords, 9 progressions".
- **Inside each, a disclosure for each BiPP,** collapsed, its summary naming the key, the chords per
  section and the length: "Key of G, 3 chords, 17 minutes". Expanding it showed what it practised,
  its sections, and an Open button.
- **Tab stops:** one per level while they are collapsed. With one level open, one per BiPP in it,
  at most nine today, and an Open button only in a BiPP that is expanded.

On 2026-12-06 each BiPP became a single button in a list, named by its chords, and a disclosure
explaining BiPPs came first. See Changed after building.

It is not too busy. The two layers keep the number of tab stops small however many BiPPs there are,
and nothing is read until it is expanded. The alternative was a tree, as in Open Saved Progression,
with one details area after it. It has fewer tab stops but needs focus mode and arrow keys, where
disclosures are plain `<details>`, as the Settings dialog already uses, and read in browse mode.

## The catalog

27 BiPPs, every chord on the list used, in `src/shared/practiceProgressions.mjs`, which is the
record of every section and its chords. Level 2 adds the sevenths to Level 1's chords, and Level 3
adds F and Bm. A section uses a chord or its seventh, never both, except where the seventh is a step
to the next chord, as in D D7 G.

- **Level 1, open major and minor chords:** key of G (3 and 4 chords), C (3 and 4), D (3), A (3), E
  minor (3 and 4), A minor (3 and 4). Ten BiPPs.
- **Level 2, sevenths:** key of G (3 and 4), C (3 and 4), D (3 and 4), E minor (3 and 4), and Blues
  chords (3, four sections). Nine BiPPs.
- **Level 3, F and Bm:** key of C (3 and 4), A minor (3 and 4), D (3 and 4), G (3 and 4). Eight BiPPs.

Every BiPP strums Down Only, a downstroke on each beat, decided with Joel on 2026-12-05. The player
can change the pattern, the tempo and the times to play.

The 12-bar blues was in the first draft. Its form holds chords for several measures, so it does not
fit the shape of a section. Its chords are kept as the Blues chords BiPP instead, each dominant
seventh trio as a section.

### Changed from the draft while building

A progression has one key, which decides the chords marked "outside the key" and the editor's
suggestions. The draft grouped some BiPPs under two keys, so they were made single keys on
2026-12-05:

- Level 1's "Key of A and A minor" became Key of A minor. A D E and A D E Am went; Am Dm Em came
  in, and the four-chord sets became Am Dm C E, Am C Dm G, Am Em C G and Am Dm G E.
- Level 2's "Key of D and A" became Key of D. A D E7 became Em G A7, A A7 D E7 became D Em D7 G,
  and D Em7 G A7 replaced A D Bm E7, which had used Bm a level early.
- Level 2's "Key of E and E minor" became Key of E minor. E A B7 and E E7 A became Em G B7 and Em
  Am7 B7, and E E7 A B7 became Em G C B7.
- The Blues chords span four keys and take A major's. The tab marks D7, G7, C7 and B7 as outside it,
  which is true, and the Metadata line counts them.

### Key of A added

Added on 2026-12-24, after Astra's review found that no BiPP changed between A and E, one of the
changes Introducing Chords says to practice first. The change had gone when Key of A and A minor
became Key of A minor.

Level 1's Key of A has five sections of three chords: A D E, A Dm E, A G E, A G D and A C D. The
first is the only trio on the chord list that stays in A major, since Bm is in Level 3 and C#m and
F#m are not on the list. The others borrow C, G and Dm, common in songs in A, and the tab marks them
as outside the key. Three sections hold the change between A and E. There is no four-chord one.

Joel chose this over swapping Key of D's D C G, which has the same chords as Key of G's G C D, for D
E A. Claude chose the four borrowed sections.

## Not the generator's levels

The progression generator already has levels, Beginner, Intermediate and Advanced
(`src/assets/progressions/progression-model.json`). BiPP levels are numbered instead, so the two
are not confused.

## As built

Built 2026-12-05.

- **Shared logic.** `src/shared/practiceProgressions.mjs` holds the chord list, the catalog, the
  sequence finder (`changeCircuits`, `sectionSequence`), each BiPP's summary and Notes, and
  `practiceProgression`, which gives the progression in the shape the editor's Apply gives one: a
  section name on each section's first measure, a play order of every section once with its times,
  Down Only, and `origin.made` of `hand`. No DOM, so the web version has it too.
- **The menu.** Built-in Practice Progressions… in the Chord Progressions submenu, after Generate
  Practice Progression and before Manually Create Chord Progression.
- **The dialog,** `bipp-dialog` in `src/renderer/index.html`, filled by `buildBippDialog` in
  `src/renderer/renderer.js` the first time it opens and kept, so what was expanded stays expanded.
  First, How Built-in Practice Progressions Work, a collapsed disclosure of four short paragraphs,
  written in `index.html`. Then each level, its summary "Level 1: Open major and minor chords, 9
  progressions", holding a list, `role="list"` and no bullets, of one button per BiPP, named by
  `practiceProgressionLabel`: "Chords: G, Am, C, D and Em, 3 per section". Pressing it opens the
  BiPP. Focus starts on How Built-in Practice Progressions Work, or on the button of the BiPP last
  opened, its level expanded. Close, or escape, goes back to where the dialog was opened from.
- **Opening one** builds the progression as the editor would and opens it with no file, named
  "Level 1, Key of G, 3 chords": the tab is "Practice - Level 1, Key of G, 3 chords", and the Save
  dialog offers that name. The name is the tab's `draftName`, new for this, used until the
  progression is saved; an edit keeps it. It opens at 50 beats a minute with Play using play order
  checked. The status bar says "Opened Level 1, Key of G, 3 chords, 16 minutes 48 seconds." It is
  not marked unsaved until it is edited (see Changed after building).
- **Checks.** `scripts/progressions/check-practice-progressions.mjs`, in `npm test`, checks every
  section (every change both ways once, no chord held, three or four chords, 3 to 4 minutes, five
  sections near 3 minutes and four near 4), every chord on the list, used, and in the chord library,
  and every BiPP saved as alphaTex with repeat signs and opened again with its chords, sections,
  play order, times, tempo, key and notes. `scripts/progressions/verify-practice-progressions.mjs`
  drives the app: the menu item, the dialog by keyboard, the tab opened, reopening, escape, the Blues
  chords' key, and saving.

### Assumed while building

- **Loop is off and Times to play is 1.** Other progressions open with Loop checked. A BiPP is a
  practice session with an end, so it stops after the last section.
- **"progressions", not "BiPPs", in the dialog's words.** How NVDA says "BiPPs" is not known, and it
  may spell it out. The menu item and dialog say Built-in Practice Progressions; the user documents
  introduce the name BiPPs.
- **The description is shown,** "Expand a level, then a progression, to read about it and open it.",
  and is the dialog's description, so it is read as focus enters the first summary.
- **Notes.** A BiPP's Notes name it, say what it practises, list each section's chords in order and
  times, and say that tempo, pattern and times can be changed. They are saved with it.

## Changed after building

Asked for by Joel on 2026-12-06, after using the dialog with NVDA.

- **No bullets on the lists of BiPPs.** Each list item holds only its button. With the bullet,
  Chromium puts a list marker first in each list item in the accessibility tree, so NVDA's i moved
  to the bullet rather than to what followed it. `.bipp-list` in `src/renderer/styles.css`.
  Chromium keeps the list semantics without the bullet, but WebKit drops them, so the lists have
  `role="list"`, as the list of open items does.
- **A button for each BiPP, named by its chords.** Each BiPP was a disclosure, "Key of G, 3 chords,
  17 minutes", holding what it practised, a list of its sections and an Open button. First the
  paragraph and the list were cut to one line, then the disclosure went too: each BiPP is now its
  Open button, "Chords: G, Am, C, D and Em, 3 per section", every chord its sections use, once
  each, and how many a section has. The key and the length were dropped from it. The key is in
  the progression once it is open, and does not matter when choosing which changes to practise.
  The Notes still give each section, and `practiceProgressionSummary` still starts them. No two
  BiPPs in a level share a label: where the chords are the same, as in Level 3's Key of D, the
  number per section differs. The tab and the Save dialog still use the level and key name.
- **The chords in a label in alphabetical order, from the key's root.** They were first in the
  order the sections come to them. Sorted, two labels with the same chords read alike, and labels
  that differ show by which chords. Each starts from the key's root and goes round the letters, so
  G major's is "G, Am, C, D and Em". Plain A to G would have made Level 1's Key of G and Key of E
  minor read the same, for the same five chords in different sections; from the root, E minor's is
  "Em, G, Am, C and D". Names on one letter sort as text: A, A7, Am, Am7. `chordsInKeyOrder` in
  `src/shared/practiceProgressions.mjs`. Joel suggested starting from the root.
- **How Built-in Practice Progressions Work,** a collapsed disclosure before the levels, says what
  a BiPP is made of, how long one lasts, that it opens as a generated progression would, and that
  it can be edited and saved. Joel described it as 16 to 17 minutes; it says 15 to 17, since the
  four-chord BiPPs last 15 minutes 22 seconds.
- **Not unsaved until edited.** A BiPP opened with unsaved changes, so closing one that had only
  been played asked whether to save it. It now opens as a generated progression does: no file, and
  not marked unsaved. The flag only decides the "(unsaved changes)" marker, the question on closing
  or quitting, and what the main process is told about unsaved progressions, and the generator
  already opened its progressions this way, so nothing shared needed changing. An edit applied in
  the editor marks it unsaved as for any progression, still under the BiPP's name, and Save
  Progression works with or without changes, asking for a name and a place.
