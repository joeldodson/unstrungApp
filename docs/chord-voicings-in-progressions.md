# Chord voicings in progressions

Choosing how each chord of a progression is played. Asked for by Joel and built on 2026-12-24, after
Astra's review found that Level 3 of the built-in practice progressions played the six-string F
(`eyesunstrung-review-astra63-assessment.md`).

## What Joel asked for

- Choose a voicing when choosing a chord for a progression.
- The default is the chord library's default voicing, so what there was goes on working.
- The voicing is shown in the progression editor only. Elsewhere an F is just F.
- Ideas for presenting the voicing in the progression without it being chatty, to iterate on.

## Where a voicing is kept

The .atex file has no voicing in it, only the strings and frets of every strum, which is all that is
needed. The file format did not change.

What was missing was in reading. Until this change `progressionFromSong` kept only a chord's name, so
a file with a small F opened, and saved again, as the barre.

- A chord in a progression has `frets`, [{ string, fret }], only where they are not the default.
  A chord without them is played in the library's default, as every chord was.
- Opening a file compares each chord's frets with the default and keeps them where they differ. The
  Chord Library option is looked up from the frets when it is shown, and is never stored.
- So a file keeps its sound if the library's default ever changes.
- Frets the library has no voicing for are kept too. The editor offers them as "From this
  progression: x 3 2 0 x x", as it does a strumming pattern without a name.
- Frets are ignored in a file with another tuning, a capo or a transposition, since a progression has
  none of those and the same frets would sound other notes. Those chords open in the default.
- Two sections of one name with different voicings are different sections, so the second is renamed on
  opening, as with any other difference (`progression-sections.md`).

### Two voicings of one name

alphaTab keeps one `\chord` diagram for each name, the last declared, so a file declares each name
once, in the first voicing used. The strums carry the real frets. An upstroke writes only the top
four strings, which the two common F shapes share. So when a chord starts on an upstroke, the reader
looks first at the chord's next downstroke in that measure, then the diagram, then the library. Where
a measure has upstrokes only, the shape may be read as the other one, and what is heard is the same.

### Fingers are not in the file

G's options 1 and 2 are the same frets with different fingers, and so are A's. The file could not
tell them apart after saving, so the editor lists such voicings once, under the first number: G
offers 1, 3, 4, 5 and 6. Introducing Chords teaches option 2 for both, and says that
Chords Used shows option 1. Joel chose that on 2026-12-24 over swapping the two in the library. Keeping fingers needs
alphaTex's `lf` marks, proposed in `your-own-chords.md`.

## The editor

- After the chord field, a list for each chord in the current measure: "Voicing for F, measure 1", or
  "Voicing for F on beat 1, measure 2" where there are several.
- Each option has its Chord Library number, its frets from string 6, its position or shape and its
  difficulty: "Voicing option 3: x x 3 2 1 1, from fret 1, common alternative". The default says so.
  All difficulties are listed.
- tab from the chord field takes the chord and goes straight to its Voicing list. The chord is taken
  on the key press, since the browser has picked the next stop before the field's change event. The
  collapsed notes on the chord field and on voicings both come after the lists. Changed on
  2026-12-24 after Joel tried it: tab had landed on How the Chord Field Works.
- enter goes back to the measure in the list, as in the editor's other fields.
- In the list of measures only a voicing that is not the default is said: "F, voicing 3".
- A chord new to a measure gets the default. Typing F C over a measure with a small F keeps the
  small F. Duplicating a measure keeps its voicings.
- A choice is for one measure. There is no way yet to set every F at once.

## The progression

- The Progression list, Where Am I and the spoken chord names say only the chord's name.
- Chords Used describes the fingering played. Its button names a voicing only where it is not the
  default: "F, voicing 3". Inside, the first line always names it: "F - major, default voicing".
- A chord with two voicings is still one entry: "F, default voicing and voicing 3". Inside it each
  fingering is under its voicing and measures: "Voicing 3, in measures 1 to 2:".

At first the button said only F, and Joel had to read the fingering to learn which one it was. He
asked for the voicing on the button and in the content on 2026-12-24.

## Everywhere a chord's details expand

Joel asked for the voicing in the content wherever a chord's details expand, so it is also in chord
practice, in Fingering and Notes in the Chord Library, and in a track's Chord Symbols. In Chord
Symbols, a diagram in the file is named by the library voicing with the same frets for that very
chord. Nothing is said where the library has no such voicing or the track is not in standard tuning.

## Built-in practice progressions

`BIPP_VOICINGS` in `src/shared/practiceProgressions.mjs` gives F the small shape, as decided on
2026-12-05. Every other chord plays the library's default.

## Also fixed

A progression whose first measure opens on a missed stroke could open again with the wrong first
chord: E9 came back as Abm7b5, then E9 on beat 2. The name is written on the rest that opens the
file, and names on rests were passed over. That one is now read.

## Checks

- `scripts/progressions/check-chord-voicings.mjs`, in `npm test`: every voicing in the library saved
  and opened again, on downstrokes and starting on an upstroke.
- `scripts/progressions/verify-chord-voicings.mjs` drives the app: the lists, Chords Used, saving,
  opening again and Level 3.
- 40 Guitar Pro files, 14,763 measures, were read by the old code and the new on 2026-12-24. 12
  measures differ, all with a chord named and never strummed, whose frets now come from the file's
  diagram.
