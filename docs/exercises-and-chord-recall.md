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
- **Beginner uses the small F** on four strings, as the built-in practice progressions do. A generated
  Beginner progression played the library's default, the full barre, until Joel chose the small F for
  it as well on 2026-12-27. The fingering is with the level's `alsoAllow` in
  `src/assets/progressions/progression-model.json`, and both take it from there.
- **Five minutes by default.** It finishes on a whole chord.

A chord takes 12 seconds with the defaults, and two more before the next, so five minutes is 22 chords.

## Settled while building

Small choices nobody discussed, open to change once Joel has used it:

- G major is the first key offered. All five of its Beginner chords are open shapes.
- Chords from outside the key start on Stay in the key.
- No count-in, since the first chord is only listened to. Changed on 2026-12-28; see The count-in.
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

## The count-in

**Asked for by Joel on 2026-12-28: one measure of clicks before the first chord.** Without it the
first chord sounded while his screen reader was still speaking after Play.

- **There is no setting for it.** He thinks songs and progressions probably need not ask either, but
  theirs is there already and stays.
- **It is the player's own count-in,** on the starts that count in a song: the first Play, Restart
  Exercise, and Play once the exercise has finished. The clicks sound with the metronome off too.
- **Playing after a pause does not count in,** as for a song.
- **A change made during the count-in starts it again,** the time signature and the measures for the
  player's turn included, and in the new time signature.
- The length given in the dialog and the Metadata leaves it out. It is four seconds with the defaults.

It turned up a fault in the shared player, put right the same day. Every start is scheduled 0.12
seconds ahead, and that moment was taken for a count-in, so a second key within it, as when an arrow
key is held down, counted in partway through. Songs and progressions did the same with Count in
checked. Now only a run that began with a count-in, or the silent measure in its place, is in one:
`audioTrackInLeadIn` in `src/renderer/renderer.js`.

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

**Changed by Joel on 2026-12-27: at least two outside chords, more in a longer exercise, each dealt as
often as the chords in the key.** He ran 22 chords and heard G7, Dm and B7 once each, where he expected
every chord about as often as the others. Under the first rule, kept after this for the record, the
outside chord changed each time through the deck, so in five minutes each was heard once or not at all.
That is too little to learn a sound by, which is what the exercise is for.

- **They are chosen once,** when the exercise is created, and join the deck for all of it.
- **How many:** one for every 11 chords dealt with Occasional and never fewer than two, one for every 7
  with Frequent and never fewer than three. At Beginner in C major that is 2 and 3 in five minutes, and
  4 and 5 in ten. `OUTSIDE_CHORDS` in `src/shared/chordRecall.mjs` has the numbers.
- **It goes by the chords dealt, not the minutes,** since a slow ten minutes has no more chords to
  spread them over than a quick five.
- **A level with many chords in the key has more,** so that the share from outside is still about what
  the generator's is: 7 for Intermediate in G major with Frequent, however short.
- **An outside chord need not have a chord to lead to.** The generator offers D7 in D minor only where
  Gm can be played, since D7 leads there. Dealt at random it leads nowhere, and with the rule some
  Beginner keys had one outside chord.
- **Where a deck is longer than the exercise,** as at Advanced with Frequent in five minutes, not every
  chord comes up.

The first rule, of 2026-12-25: one deck of everything allowed would make Occasional mean mostly. Beginner in G major has 5 chords
in the key, and Occasional allows 7 from outside it: A7, B7, Cm, Dm, E7, F and G7. The generator
keeps them occasional by chance, 18 percent, and 38 percent for Frequent.

So the chords in the key are the deck, and each time through it a few outside chords are shuffled
in, taken in turn from a shuffled deck of their own. For 5 chords in the key that is 1 outside chord
for Occasional and 3 for Frequent, which are 17 and 38 percent.

An outside chord that would give one root more than half the deck waits for a later time through,
since that root would have to come twice running. The check found this in B minor at Beginner with
Frequent: E7 with Em and E in a deck of five.

### No barre chords at Beginner

Joel reported barre chords at Beginner on 2026-12-27, and there were six: Cm, C#m, Eb, Ebm, Fm and Gm.
A chord was let in if any fingering in the library was an open one, and then its default was played,
the barre. Now the default is what is judged, in `buildPlayability` in
`src/shared/chordProgressions.mjs`, so Generate Practice Progression is put right as well.

- **Beginner has fewer keys:** C, D, E, F, G and A major, and D, E, A and B minor. Eb and Bb major, and C, F,
  F#, G and Ab minor, had been offered on the strength of those barres.
- **E major has B7 for its five chord at Beginner,** since B is a barre. Without it there were two
  chords, too few for the key to be offered.
- **He also remembers Bm at Beginner, and the key as C major.** Neither could be reproduced. Every
  chord Beginner allowed in every key was listed, before the fix, and Bm was not among them. The eight
  chords he heard, G, C, D, Am, Em, Dm, G7 and B7, could be dealt in G major with Occasional and in no
  C major exercise. If either comes up again, note the exercise's heading and its Metadata.

### How big the deck is

In G major, staying in the key, there are 5 chords at Beginner, 12 at Intermediate and 17 at
Advanced. Five minutes with the defaults is 22 chords: about four times each at Beginner, and just
over once each at Advanced.

## The player's own list

**Asked for by Joel on 2026-12-29,** to work on a set of chords he picks: D, Dm, D7, Dm7 and D6, say.
"Choose chords by", first in the dialog, has Level and key, or My own list. With the list, one field,
Chords to practice, takes the place of the level, key and outside chords.

He was choosing between a field to type in and importing a saved progression. **The field was chosen.**
What importing had over it was searching for a chord's name, and the field offers the library's names
as they are typed, as the progression editor's does. A progression also has an order, sections and
strumming that the exercise would ignore, and has to be made and saved first. What is given up is
keeping several lists by name; only the last is remembered. If that is missed, a button that fills the
field from a saved progression could be added without changing anything else.

- **Names are read as a song's printed ones are,** with `chordNameLookup` in
  `src/shared/measureChords.mjs`: G#m is Abm, and CM7 is Cmaj7. Commas do as well as spaces, and
  lowercase roots are taken.
- **A name it does not know** is said on leaving the field and stays there. Create Exercise goes back to
  the field, whose description is the reason.
- **Enter with no name highlighted says the chords in the list,** as the library names them. That is how
  to hear that AM was taken as Am.
- **Each chord has the library's default fingering,** so F is the full barre. The small F belongs to the
  Beginner level, which a list does not have.
- **The item is named "Chord Recall - My own list",** and its Metadata starts "Chords chosen by - My own
  list" in place of the key, level and outside chords. A second one open at the same time is numbered, as
  any item is: No two items have the same name, in `browser-parity-layout.md`.

### Dealing a list

**Decided by Joel the same day: not the deck, and the same chord may come twice running.** He said it can
be a good test. The deck was wrong for a short list in two ways:

- The last chord of each deck is known before it is played: every fifth of five, and every second of two.
- Its rule against the same root running cannot be kept when every chord is a D. The rule gave way, and
  the same chord came twice running only where two decks met.

So the whole exercise is shuffled together, each chord in it as often as the others, give or take one,
and any root may follow any other. `dealListedChords` in `src/shared/chordRecall.mjs`.

**Never three times running** was added while building, since Joel agreed to two. A list of two chords
allows three: stopping at two there would give away the chord after every pair. Open to change once he
has used it.

A level and key are dealt as they were.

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
