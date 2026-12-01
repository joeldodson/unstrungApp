# Sections in chord progressions

Decided with Joel on 2026-11-29, before building, and built the same day: see What was built, at
the end. Strumming by section is part of the strumming design, and was built straight after: see
Patterns on some measures, and patterns longer than one, and Step 1 as built, in
`strumming-patterns-and-metronome.md`.

## What Joel asked for

Groups of measures in a progression marked as sections, such as verse and chorus, and the
sections read out as they are in a song file's measure headings. A progression is a simplified
song (`strumming-patterns-and-metronome.md`, A boat or a ship), and Joel plans to make more
progressions that are songs. Generated progressions will rarely have sections, so a progression
without them must look and read as it does now. He also asked for a strumming pattern per
section, and for the sections' patterns to be listed in the metadata.

## Names

Notation has no fixed set of section names. Guitar Pro, MusicXML and alphaTex all take free text.
Jazz and classical scores often use rehearsal letters, A, B, C. Pop and rock share a common
vocabulary: intro, verse, pre-chorus, chorus, bridge, solo, interlude, break, outro, coda, tag,
refrain. unstrung already recognises 17 such nouns when it reads song files (`SECTION_NOUNS` in
`src/shared/scoreMetadata.mjs`).

## What was there

- alphaTex marks a section with `\section` on the measure where it starts, and it runs until the
  next one, as in Guitar Pro and MusicXML files.
- A song's measure headings put the section first, "Measure 9 - Chorus - chord G"
  (`measureHeadingText`), and its Measures to Play has a Section dropdown (`trackSections`).
- The song model in `src/shared/songScore.mjs` has `section` on each measure; `songToAlphaTex`
  writes `\section` where it is set and `readSongFromScore` reads it. `songFromProgression` always
  sets it to null and `progressionFromSong` drops it, so a song file with sections opens as a
  progression with its sections lost.
- `one-player.md`, decision 3: progressions get the Section dropdown when they get sections.

## Decisions

- **A section is a name on the measure where it starts**, as in the files. It runs to the next
  section's start, or to the end. Measures before the first section belong to none. This is the
  decision "Sections are labels on measures" in the strumming design, now made concrete.
- **The editor** has a collapsed "Sections" disclosure beside "Strumming for Some Measures". Its
  name field follows the current measure of the Measures list and is labelled "Section starting
  at measure 9". Typing a name starts a section there; clearing it removes the start, so the
  measure joins the section before.
- **Entering the name** is free text with the common names offered: downArrow lists Intro, Verse,
  Pre-Chorus, Chorus, Bridge, Solo, Interlude, Outro and the rest, and any name can be typed,
  such as Verse 2 or A. Chosen by Joel over a plain text field and over a list of the common names
  only.
- **The editor's Measures list**: a measure starting a section reads "Chorus: G". Others are
  unchanged.
- **The tab's Progression list** is split by section: a level 4 heading for each, "Chorus,
  measures 9 to 16", with its measures listed under it, so h moves from section to section as it
  moves through a song's measure headings. Measures before the first section get a level 4
  heading of their own, "Before the first section, measures 1 to 2", as in songs below. Without
  sections it is one list, as now. Chosen by Joel over naming the section on the first measure of
  one list.
- **Measures to Play** gets the Section dropdown, as `one-player.md` decision 3 said.
- **Metadata** gets a Sections line, only where there are sections: "Sections - Intro, Verse 1,
  Chorus, Verse 2, Chorus".
- **Saving and opening**: the writer writes `\section` for each section, and opening keeps them,
  so song files with sections keep them when opened as progressions.
- **Strumming by section**: a section can have its own pattern, set in the Sections disclosure for
  the section starting at the current measure. Setting it on one section sets it on every section
  with the same name, ignoring case, and says so: "Set for 3 sections named Chorus." Verse 1 and
  Verse 2 are different names. Chosen by Joel over setting each section on its own. The rest is
  in the strumming design.

## Section headings in songs too

Joel noticed before committing that a song track has no headings for sections, and asked for them,
to match progressions. Decided the same day.

- **What was there.** A track's measures are under a level 3 heading, "Measures - 32", each a level
  4 heading (`fillTrackMeasures`). A section shows only inside the heading of the measure where it
  starts: "Measure 9 - Chorus - chord G".
- **A track with sections** gets a level 4 heading for each, worded as a progression's: "Chorus,
  measures 9 to 16". Its measures move down to level 5. h4 then moves from section to section, h5
  from measure to measure.
- **Measures before the first section**, often a pickup or a count-in, get a level 4 heading of
  their own, "Before the first section, measures 1 to 2", so the levels stay in order. Progressions
  do the same. Chosen by Joel over leaving those measures at level 4 while the rest drop to 5.
- **The first measure of a section still names it**: "Measure 9 - Chorus - chord G", so moving by
  level 5 headings alone still hears where each section starts. Chosen by Joel over dropping the
  name, which the section heading just before already says.
- **A track without sections** keeps its measures at level 4, as now.
- When built, `user-docs/features.md` (which describes measures as level 4 headings) and the checks
  that find measures by their h4 headings change with it.

## Order

Sections first, standing on their own, with the song tracks' section headings. Then strumming by section and by measure together, then
patterns longer than one measure.

## What was built

Built on 2026-11-29, the first step in Order: sections in progressions and section headings in
song tracks. Strumming by section and by measure followed the same day (Step 1 as built, in
`strumming-patterns-and-metronome.md`), and then patterns over several measures (Step 2 as built,
in the same document). Joel has not yet heard them with NVDA.

- **Shared logic** is in `src/shared/sections.mjs`: the spans (`sectionSpans`, which the renderer's
  `trackSections` now calls), the groups shown under headings with the one before the first section
  (`sectionGroups`), the heading text (`sectionGroupText`), the Metadata line, the common names, and
  what removing a measure does to a section start.
- **Saving and opening.** `songFromProgression` writes each chord's `section`, and
  `progressionFromSong` keeps it on the chord, as `prepareProgression` does. A progression measure
  is `{ root, suffix, section?, laterChords? }`; the strumming steps added `pattern?` and
  `sectionPattern?`.
- **A section names its first chord.** The writer names a chord only where it changes, and a song's
  measure headings carry no chord across a section, so a section starting on the chord before named
  none when the file was opened as a song: "Measure 7 - Outro" for a G after a G. `songToAlphaTex`
  now names the first chord of every section, as sheet music reprints it. Found by the app check.
- **The editor.** The Sections disclosure is after the row of measure buttons, where Strumming for
  Some Measures is to go. Its field is a combo box built as the chord field is, not a `datalist`:
  downArrow lists `COMMON_SECTION_NAMES` (Intro, Verse, Pre-Chorus, Chorus, Bridge, Solo, Interlude,
  Break, Instrumental, Refrain, Tag, Vamp, Coda, Ending, Outro), then the names the progression
  already uses, and typing narrows them by their start. Unlike the chord field it shows the
  measure's name, since clearing it is how a section ends. enter takes the name and goes back to the
  measure, whose option says it; leaving with tab takes it and says "Chorus starts at measure 5."
  Clearing says "Measure 6 no longer starts a section. It is part of Chorus.", or "It is before the
  first section."
- **Editing measures.** A section start moves with its measure on alt+upArrow and alt+downArrow.
  An inserted or duplicated measure starts none, so it joins the section it is put in. Removing the
  measure that starts a section passes the start to the next measure, unless that one starts a
  section of its own or there is none, and says "Chorus now starts at measure 5." The sections are
  in the editor's snapshot, so a changed name is an unsaved change, and a name typed and not taken
  counts as one too, and is taken by Apply.
- **The tab.** Each section's list follows its level 4 heading directly in the tab, with no wrapper,
  so the Edit, Save and Save As row still comes straight after the last list. A section of one
  measure is "Outro, measure 7". The Metadata line comes after Length. The Section dropdown starts
  with Entire Progression; its entries use the heading's words, as a song's already did.
- **Song tracks** are as decided. Ripple's beat-text labels, which were already sections in its
  Section dropdown, are now headings too: "End Intro during beat 3, measures 18 to 85". That name
  marks where the intro ends rather than a section, and Joel may want it handled differently.
- **Checks.** `scripts/progressions/check-progression-sections.mjs`, in `npm test`, covers the
  shared logic and a round trip through alphaTab and its exporter.
  `scripts/progressions/verify-progression-sections.mjs` drives the app: the editor field, its label
  and list, moving, duplicating and removing, the tab's headings, Metadata and dropdown, saving,
  reopening, and the file opened as a song. `verify-section-headings.mjs`,
  `verify-chord-symbols-in-app.mjs` and `verify-measure-practice.mjs` find measures at level 4 or 5.
- **ctrl+e.** Reaching the section field from the list of measures was a tab past the chord field,
  its help, the five measure buttons and the Sections summary. Joel asked the same day for a key on
  a measure that adds, changes or removes its section, as ctrl+i inserts a measure. ctrl+e in the
  list expands Sections if it is collapsed and goes to the field with the measure's name selected,
  so typing replaces it and delete clears it; enter goes back to the measure. Chosen over ctrl+s,
  which means save in a progression's item, and ctrl+t, which the browser keeps. ctrl+e was free in
  the app, and a page can take it from the browser.

## Play order

Discussed with Joel on 2026-11-30. Designed, not built.

### What Joel asked for

A progression's sections played in an order given by their names, such as intro, verse, chorus1,
verse, chorus2, bridge, chorus1, outro, with each section written once, and the order kept in the
.atex file without a comment or any other one-off device.

### What alphaTex offers

- **No field for a named order.** alphaTex has no tag for a list of sections, and alphaTab 1.8.4
  reports a tag it does not know as "Unrecognized metadata", so a `\playorder` tag would be a hack,
  as would the list in `\notices` or `\instructions`. Guitar Pro and MusicXML have no such list
  either.
- **Repeats and jumps.** alphaTex has `\ro`, `\rc`, `\ae` and `\jump` (Segno, Coda,
  DalSegnoAlCoda, DaCapoAlFine and the rest); alphaTab reads, draws and plays them. They cannot
  hold an order like Joel's except by putting a segno inside a first ending, which readers take
  differently, and they cannot go back more than once or twice, so many orders cannot be written.
  Not chosen.
- **Written out in play order.** The file holds each section's measures every time it is played,
  each time starting with its `\section`. Any program plays it as meant. Chosen.

unstrung's own player (`buildAudioTrack` in `src/shared/audioTrack.mjs`) plays bars in the order
they are written, and a song file's repeats are described in measure headings but not played. A
file written out in play order needs no change to it. Following repeats in songs is a separate
matter.

### Decisions

#### What the play order is

- **The play order is only how the whole song is played.** Everything else works on the sections
  as made, each once: the editor, the tab's Progression list with its section headings, and
  Measures to Play, whose Entire Progression is measure 1 to the last measure, whatever the
  sections. Measure numbers are those of the sections as made, everywhere, as now. Joel's
  correction of 2026-11-30: an earlier draft had the tab, the Section dropdown and measure numbers
  follow the play order, and the editor count measures within each section to keep the two
  numberings apart. With the play order apart, there is one numbering and that is dropped.
- **The editor holds each section once,** with its measures, and a play order: a list of section
  names, which may name a section more than once. The repeated measures are never shown.
- **A section name is used once in the editor.** Today names may repeat in a progression, compared
  ignoring case, and a pattern set on one section is set on all with its name. That ends: naming a
  second section with a name already used is refused. Repeating a section is done in the play
  order.
- **The default play order** is every section once, in the editor's order, so every name is in it.
- **Editing the play order** is a list box in a collapsed Play Order disclosure after the Sections
  disclosure, one option per entry, such as "Chorus1, 3 of 8". It takes the Measures list's keys:
  ctrl+i inserts a section chosen from the progression's names, alt+upArrow and alt+downArrow move
  an entry, delete removes it. Chosen by Joel over a text field of names separated by commas, so a
  name cannot be misspelled.
- **Leaving a section out of the play order** brings up one dialog, when the edited order is taken,
  since saving writes only what the order plays. It has a checkbox, "I am intentionally excluding
  sections Bridge and Outro from the play order and understand they will be lost when the file is
  saved", naming each section not in the order, and OK and Cancel. OK is disabled until the box is
  checked. Cancel is the default and goes back to editing the play order. Chosen by Joel over a
  second "Are you sure?" dialog after OK.
- **Measures before the first section** are played once at the start, before the play order, and
  are not entries in it. To repeat or move them, they are given a section name. Chosen by Joel over
  requiring measure 1 to start a section once there are sections.

#### The file

- **Saving** follows the play order, writing each section's measures, with its `\section` label, as
  often as the order names it, after any measures before the first section.
- **Opening** reads the `\section` labels in turn as the play order. The first section with a name
  is its definition; a later one with the same name that is the same section is that section
  played again.
- **A copy is the same section** only if it matches in everything that is played: chords, the
  chords within a measure and their beats, and each measure's strumming pattern. Chosen by Joel
  over chords alone, so opening and saving a file never changes how it sounds.
- **Opening orders the sections by when each is first played.** The file holds only the play
  order, so the order they were made in is not kept: made as Chorus 1, Verse, Chorus 2, Intro and
  played as Intro, Verse, Chorus 1, Verse, Chorus 2, Verse, Chorus 1, they open as Intro, Verse,
  Chorus 1, Chorus 2. Keeping the order they were made in would need something in the file beyond
  `\section`. Joel confirmed this on 2026-11-30 and thinks it may even be a feature.
- **Saving reorders the open progression the same way,** so it never looks different after
  reopening than before closing. Chosen by Joel over reordering only on reopening.
- **A file whose same-named sections differ**, from a hand edit, another program or a song opened
  as a progression, has them renamed on opening: each section that differs from those before it
  with the name gets a number after the name, counting up, so Chorus, Chorus 2, Chorus 3. A number
  already used as a name is skipped. A later section matching one of them is that one played again.
- **Renaming on opening is announced once,** naming the sections renamed and warning that saving
  writes the new names to the file: "Renamed 2 sections whose measures differ from an earlier
  section of the same name: Chorus 2, Verse 2. Saving writes these names to the file. To keep the
  file as it is, use Save As and choose a different file name." Chosen by Joel over renaming
  silently, with the warning his addition.

#### Playing

- **Playing in play order** is a "Play in play order" checkbox at the start of Measures to Play.
  While it is checked, the play key plays the whole song in play order, First measure, Last measure
  and the Section dropdown are disabled, and Times to play, Loop, tempo and the count-in work as
  now. Unchecking it returns to the selection. Chosen by Joel over a key and menu item of its own.
- **Where Am I in play order** says the measure's own number, as the tab shows it, its section,
  and which entry of the play order, then the chords and beat as now: "Measure 11, Chorus 1, 5 of
  8 in play order, G C@3, beat 2". Chosen by Joel over counting measures as played, "Measure 27 of
  56", which would bring back a second numbering.
