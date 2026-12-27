# Blues improvisation tools

A discussion on 2026-12-11 about what unstrung could add to help Joel learn to jam and improvise:
blues first, in the direction of players like Stevie Ray Vaughan and B.B. King, and jazz
improvisation further on. Nothing is built. Before any of it, Joel is writing an eyesunstrung
article on practising scales, major and minor, the pentatonic scales, and whether practising in
"boxes" is good practice. That article settles the scale and position ideas these tools rest on.

## Why this and not ear training

An ear training tool with tests, naming chord qualities and the like, was considered first. It
would be useful, but it is a long-term skill and does not lead directly to jamming.

Joel raised a fair worry: working on unstrung is sometimes a way of not practising. The test
agreed on for any new tool: does it put the guitar in his hands for longer, or does it replace
guitar time? The chord-change practice progressions pass that test, because they are played
along with. A tool for improvising should be the same kind of thing.

Plain 12-bar blues backing tracks already exist for free, on YouTube and elsewhere, and sound
better than anything unstrung can generate today. unstrung's advantages are a tempo down to 50
beats a minute, spoken chord changes, a known length and keyboard control. What nothing else
gives a blind player is licks you can hear slowly and read as string and fret, and a structured
way to practise them over the changes.

## How improvising is usually learned

The common path in blues teaching:

1. The 12-bar form, until the changes are felt without counting.
2. One scale position: A minor pentatonic at the fifth fret. Strings 6, 2 and 1 use frets 5 and
   8; strings 5, 4 and 3 use frets 5 and 7. This is the "box" the scales article looks into.
3. Five to ten short licks in that position.
4. Playing them over a backing track, then copying and answering phrases: call and response.
5. Varying the licks: different rhythm, fewer notes, bends, starting on a different beat. This is
   where it starts to become improvising.

After that come B.B. King's position higher up the neck and mixing the major and minor
pentatonic. Jazz is further down the same road: the jazz blues adds ii-V changes and chord
tones, and tools for targeting notes would belong there.

## What unstrung can already do

A 12-bar blues in A can be written now in the progression editor without new code: A7, D7 and
E7 with the quick change and the turnaround, the triplet eighths (swing) feel, spoken chord
names, and Loop checked. Its weakness is the sound: one strum per beat, swung or not, is not
much of a groove.

## Proposed tools

In the order suggested.

### 1. Blues jam backing tracks

12-bar shuffle progressions added to the built-in set, in A and E, at a slow and a medium tempo.
Mostly built on what exists. They would be used the week they ship.

### 2. A small lick library

Five to ten short licks, one or two measures each, in the fifth-fret A minor pentatonic
position. Each plays slowly and loops, is written out as string and fret, and names the role of
each note: root, flat third, fifth or flat seventh. The licks would be original ones in the
style, not copies from records. Data in `src/shared`, played through the existing track
playback.

### 3. Call and response

Over the backing, unstrung plays a lick for two measures, then leaves two measures of backing
alone for the player to play it back. Later, the gap is for the player's own answer instead of
a copy. This is the ear training that serves the goal: learning phrases by ear on the guitar,
rather than naming chord qualities.

Later still, the tuner's pitch detection could check whether the lick was played back. That is
the chord-check and timing plan in `docs/web-deployment-and-guitar-input.md`, and should wait
until the plain version has been used for a while.

### 4. An article with it

"A first blues jam" for eyesunstrung: the 12-bar form, the pentatonic position described by
finger and fret rather than as a box diagram, three licks, and how to practise them with tools 1
and 3. The position description fits better in an article than in a tool. The scales article
Joel is writing first comes before it.

## A bass line and riffs instead of strummed chords

Joel's point, the same day: a backing track mixing single notes and chords would be more
interesting than chords alone, and unstrung has bass recordings. That is right. Blues
accompaniment is usually a bass line, a riff or both, with chords as stabs or not at all.

Three parts a backing could combine:

- **A walking shuffle bass line:** root, third, fifth, sixth, flat seventh, sixth, fifth, third,
  one note to each swung eighth or each beat.
- **The boogie riff on guitar:** root and fifth, then root and sixth, on the two lowest strings
  of the chord, swung. The classic shuffle rhythm part; in E it is E2 with B2, then E2 with C#3.
- **Chords as short stabs,** on a few beats rather than every one.

### The limit of the bass recordings

Only the bass notes below the guitar's lowest note are bundled: B0 to D#2. From E2 up, every
note is played by the guitar samples, whatever track it is on. `src/main/main.js` and
`scripts/fetch-bass-samples.mjs` explain why: one recording per pitch, and the seam where a bass
line crosses E2 was accepted.

That matters for a walking bass line:

- In E, the line over E (E1 G#1 B1 C#2 D2) and over B (B0 D#1 F#1 G#1 A1) stays below E2 and is
  bass throughout.
- Over A, in either key, the line is A1 C#2 E2 F#2 G2, and its top three notes would change to
  guitar. It cannot move down an octave, since the bass recordings stop at B0.

So a bass line works best in E as things are. Making it work everywhere means bundling the bass
recordings above D#2 too and choosing the bass samples for a bass part by track. That reopens
the one-recording-per-pitch decision and adds sample size, which matters for the web version.

Planned since, on 2026-12-26: `steel-string-guitar.md` proposes bundling the bass up to E4 and choosing
the bass by track, so a bass line works in any key. Once compressed, the notes add about 19 MB.

The boogie riff and chord stabs are guitar parts in guitar range and have no such problem.

### Open questions

- Whether progression playback can play a second part at the same time as the chords, or
  whether a backing with a bass line has to be a song with several tracks. Not checked.
- Drums. There are no drum recordings; the metronome click is the only percussion. A backing
  with a bass line and no drums may still feel thin. A drum sample pack would be a separate
  decision, again weighed against size. Virtuosity Drums is the candidate; see the next section.

## Drums: Virtuosity Drums is the candidate

Noted 2026-12-26. Joel listened to demos of drum recordings and thought Virtuosity Drums sounded
pretty good. The idea is to use it for backing tracks once there are some licks to play over them.
Nothing is built or downloaded, and no pieces of the kit have been chosen.

- A jazz kit played with sticks, recorded at Virtuosity Musical Instruments in Boston, by
  Versilian Studios and Karoryfer, who also made the guitar and bass recordings unstrung uses.
- CC0, so the recordings can be shipped in the app and kept in this public repository.
- In SFZ format, which unstrung already reads for its guitar and bass. Whether its maps use
  anything `src/shared/sampleMap.mjs` does not read has not been checked.
- About 1,000 recordings in 4,900 files, 1.1 GB, because each is given from six microphone
  positions. unstrung would need one mix and a few pieces of the kit, a small part of that.
- Page: https://versilian-studios.com/virtuosity-drums/
- Repository: https://github.com/sfzinstruments/virtuosity_drums
