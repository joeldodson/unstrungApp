# Sections in chord progressions

Decided with Joel on 2026-11-29, before building. Not built yet. Strumming by section is part of
the strumming design: see Patterns on some measures, and patterns longer than one, in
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
