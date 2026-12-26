# Exercises, and Chord Recall

Discussed with Joel and built on 2026-12-25, starting from Astra's suggestions for engaging a blind
player in `eyesunstrung-review-astra63-assessment.md`. Joel tried it the same day and likes it, and
asked for the item to be laid out as other items are.

## What exercises are for

Joel wants practice that is hands on the guitar, ahead of quizzes about the articles. The two
combine: a flash card answered by playing. Each exercise gives a cue, leaves a silent turn to play
in, then gives the answer, all in time, so the hands stay on the guitar and no microphone is needed.

This fits the test in `blues-improvisation-tools.md`, whether a tool puts the guitar in his hands
for longer. That note set aside ear training by naming chord qualities. Here the answer is played.

Joel chose Chord Recall first. The others suggested, none designed:

- **Come Home:** a progression stops before its home chord, and the player plays it.
- **Echo:** a short phrase on one string, played back.
- **Major or Minor:** A or A minor is played, the player plays the one they heard.
- **Find the Note:** "string 5, C" is said, and the player finds it.

## What Chord Recall is for

**Ear training: learning the sounds of the different chords.** Joel said so on 2026-12-25, after
reading the Features document, which had it as finding a chord without stopping to think. Finding a
chord quickly and playing it is what chord progressions are for. Chord Recall helps with that, but it
is not the core benefit. Descriptions of it lead with the sounds, and so should changes to it.

The name said before the turn is how a beginner learns which sound goes with which name. Turning it
off, to work the chord out by ear, is where a player should be heading.

## Joel's design for Chord Recall

- An Exercises item in the unstrung menu, with a submenu holding one item for each exercise. Chord
  Recall is the first.
- It opens a dialog like Generate Practice Progression's, with experience level, key, and chords
  from outside the key. unstrung chooses the chords. No strumming pattern to make, and no order to
  arrange. It has to be very easy to get started.
- For each chord it is played, then there is a pause for the player to play it, then it is played
  again and named. Something like "next chord" is said between chords.
- The time signature sets the counts, rather than a setting for each: in 4/4 the chord is played
  four times, then four beats of pause, then four times more.
- The metronome sets the flow. Whether its clicks are heard is an option.
- The exercise lasts a number of minutes or a number of chords.

The defaults and the timing of the names are his too:

- **4/4 at 60 beats per minute.**
- **One measure for the player's turn,** not the two suggested. At 60 in 4/4, two would be eight
  seconds, which he thinks will feel too long.
- **The name is said before the turn by default,** on the last beat of the intro. It can be turned
  off, so that the chord has to be worked out by ear, which is much harder.
- **In the answer the name is said on the first beat,** always.

## Suggested in reply, and agreed

- **"Next chord" has a gap of its own,** with no chord played. Without one, the answer's strums run
  into the next chord's, and nothing says which is which. It also rests the hands. There is none after
  the last chord. It was a whole measure until Joel had tried it; see The gap between chords.
- **Tempo is a setting,** since a time signature gives beats, not seconds, and the turn can be 1 to
  4 measures.
- **Clicks on by default,** since they are all there is to count by during the turn.
- **Few settings in view.** Time signature, tempo, turn and clicks are in a collapsed group. The
  last choices are remembered, so the next time is open and create.
- **It opens as an item,** played by the shared player, with its chords and their fingerings listed
  to check before starting. They are in alphabetical order, since the order played would give the
  answers away, and Where Am I names a chord only once the exercise has said its name.
- **The start of a measure becomes the start of a chord.** The headphones' next track, and
  downArrow, go back to the intro of the current chord, so it can be retried without the keyboard.
- **Beginner uses the small F** on four strings, `BIPP_VOICINGS` in
  `src/shared/practiceProgressions.mjs`. A generated Beginner progression still plays the library's
  default, the full barre; whether it should is open.
- **Five minutes by default.** It finishes on a whole chord.

A chord takes 12 seconds with the defaults, and two more before the next, so five minutes is 22 chords.

## Settled while building

Small choices nobody discussed, open to change once Joel has used it:

- G major is the first key offered. All five of its Beginner chords are open shapes.
- Chords from outside the key start on Stay in the key.
- No count-in. The first chord is only listened to.
- Create Exercise opens the item and does not start it.
- Playing after a pause starts at the intro of the current chord, however far into it the pause was.
- The gap with "next chord" belongs to the chord before it, for downArrow and next track.
- The time signatures offered are 2/4, 3/4, 4/4, 5/4 and 6/8, and an exercise has 200 chords at most.

## The gap between chords

**Decided by Joel on 2026-12-25: two beats, at the tempo being played.** It was arrived at by trying:

1. A whole measure was too long. At 60 he heard "next chord" and then beats.
2. 2.5 seconds whatever the tempo, with no clicks, was awkward: it broke the beat.
3. Two beats keep the beat going, with the metronome clicking through them.

It runs from the end of the answer's last beat to the next chord's first strum, and "next chord" is
said on its first beat. In 6/8 the beats are eighths, as the tempo counts them. It is one number,
`RECALL_GAP_BEATS`, and not a setting.

## Timing in Playback Settings

Asked for by Joel the same day, with the dialog's choices: the time signature and the measures for the
player's turn, beside the tempo. The chords stay as dealt, and so does their number, so the length
changes. A change goes back to the start of the current chord, playing or not. It is for that exercise
only: the dialog keeps what was chosen there.

## The item's layout

As first built, the item had a sentence on its length and one on how it works, then Playback Controls,
Playback Settings and Chords Used. Joel found that inconsistent with a progression's item, and set the
order: Metadata, Chords Used, Playback Settings, Playback Controls.

- **Metadata** is a list: Key, Level, Chords from outside the key, Time signature, Tempo, Each chord and
  Length. The wording is a progression's. "Each chord" says how a turn goes, which had been the
  sentence. The timing is as it is being played, and changes with Playback Settings.
- **The name option and the metronome are not in the Metadata,** as for a progression. Their
  checkboxes in Playback Settings show how they stand.
- **No line saying the settings are not saved,** which a progression has. An exercise cannot be saved,
  so there is nothing for it to be about.
- **The buttons under Playback Controls** are in a progression's order as well: the tempo ones, then
  Restart, Previous, Next and Start.

## Choosing the chords

**Decided by Joel on 2026-12-25: a shuffled deck.** The level, key and outside chords settle which
chords are allowed, as the generator does, and they are dealt in random order, each once before any
comes again. No order like a song's. The same root never comes twice running, across a reshuffle too.

The generator's own order was the other choice. It favours the home chord and the five chord, and
the minor chords come up least. Over 1,000 runs of 20 chords, Beginner, staying in the key, with no
chord held over:

- G major: G 5.9 times, D 5.5, C 3.6, Em 2.9, Am 2.1.
- C major: C 5.9, G 5.5, F 3.6, Am 2.9, Dm 2.1.
- A minor: Am 6.4, G 5.8, F 3.7, Dm 2.5, Em 1.6.

### Outside chords in the deck

One deck of everything allowed would make Occasional mean mostly. Beginner in G major has 5 chords
in the key, and Occasional allows 7 from outside it: A7, B7, Cm, Dm, E7, F and G7. The generator
keeps them occasional by chance, 18 percent, and 38 percent for Frequent.

So the chords in the key are the deck, and each time through it a few outside chords are shuffled
in, taken in turn from a shuffled deck of their own. For 5 chords in the key that is 1 outside chord
for Occasional and 3 for Frequent, which are 17 and 38 percent.

An outside chord that would give one root more than half the deck waits for a later time through,
since that root would have to come twice running. The check found this in B minor at Beginner with
Frequent: E7 with Em and E in a deck of five.

### How big the deck is

In G major, staying in the key, there are 5 chords at Beginner, 12 at Intermediate and 17 at
Advanced. Five minutes with the defaults is 22 chords: about four times each at Beginner, and just
over once each at Advanced.

## How it is built

- `src/shared/chordRecall.mjs` has the settings and their defaults, the deck, the length, what is
  said and when, and Where Am I. `chordPool` in `src/shared/chordProgressions.mjs` gives the chords a
  level allows in a key, by the generator's own rules.
- The exercise is written as a progression and played by the shared player (`one-player.md`). Each
  measure has a pattern of its own: a down on every beat, or, for a silent measure, `x - - -`, a mute
  that strikes nothing and stops the strings. A mute stops only the strings its own chord uses, so a
  silent measure always carries the chord that came before it.
- Every measure of a progression is the same length, so the gap is a whole measure in the score, and
  `setRecallGaps` cuts it to two beats in the timeline the player plays from, moving everything after
  it.
- In `src/renderer/renderer.js`, `state.recall` marks a player as an exercise's. The player's own
  functions ask for it where a chord takes the place of a measure. The dialog and the item are under
  the comment Exercises: Chord Recall.
- "Next chord" is recorded in both voices by `scripts/speech/build-chord-speech.mjs`.
- The last choices are kept in the settings under `exercises`, by the exercise's name, through
  `window.unstrung.saveExerciseChoices`, in the desktop app and the web version alike. Nothing needs
  Electron, and another exercise can keep its choices without changing either.
- `scripts/exercises/check-chord-recall.mjs` checks the logic and runs in `npm test`.
  `scripts/exercises/verify-chord-recall.mjs` drives the app and checks every sound it schedules.
