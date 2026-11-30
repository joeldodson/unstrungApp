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
