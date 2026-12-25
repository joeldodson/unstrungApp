# Time signature for playback

Decided with Joel and built on 2026-12-08.
A progression's Playback Settings has a Time signature list, to practice the same chords with more or fewer beats each, without editing the progression.

## The question

Joel asked for a way to change a progression's timing from Playback Settings, such as 4/4 to 3/4, so the chords change more often.
He did not want to edit the progression, be told it had unsaved changes, or change what is saved.
He noted that changing a song's time signature would break it, but that for a progression it is about more chord changes in less time.

## How a progression's time signature works

The time signature is part of the music in the saved file.
A progression is saved as alphaTex, and its first measure carries `\ts (4 4)`, as any score states its time signature.
Opening the file reads it back from alphaTab's first master bar.
A chord's beat, such as the D of G D@3, is likewise the beat its notes start on, not a separate property.

A progression is a list of measures, each naming its chords.
The time signature only says how many beats each measure lasts.
So changing 4/4 to 3/4 in the editor keeps every measure's chord and shortens the measure: four beats of G become three.
Joel had expected the other reading, where the beats stay and the bar lines move: four beats of G, then four of D, regrouped into measures of three.
That is what a time signature change means for written-out music, where the notes are fixed.
For a progression the measure is the unit, and that is exactly the "more chord changes in less time" he asked for.

The editor never moves a chord when the time signature changes.
A chord that still fits keeps its beat.
One past the end of the shorter measure blocks Apply Changes, which names the measure and the chord.
Measure and section patterns that no longer fit are dropped, and Apply Changes says so.

## What was decided

- **Only for one chord per measure.** Joel wanted a very restricted feature. With one chord per measure no chord can fall past the end of a shorter measure or need moving, so playback never has to decide where a chord goes. A progression with a measure of several chords has a sentence in place of the list: "Time signature - 4/4. It can be changed for playback only when every measure has one chord."
- **The list.** The written time signature first, "4/4, as written", then 2/4 to 6/4 and 3/8, 6/8, 9/8 and 12/8, whatever the progression is written in. Joel chose both groups over only those with built-in patterns, or only the progression's lower number.
- **The lower number does not matter to timing.** The tempo counts the time signature's lower number, so a measure lasts its beats at the tempo either way: 6/8 and 6/4 at 60 are both six seconds. The lower number changes only which strumming patterns are offered, and whether an eighth-note feel such as swing applies, which needs a quarter-note beat. The note after the Feel list already says when a feel has no effect.
- **The pattern.** The pattern playing is kept where it fits the new number of beats, a pattern of the same name for the new time signature next, as All Down-Up in 4/4 becomes All Down-Up in 3/4, and Down Only otherwise. Joel asked for Down Only where the pattern does not fit, and chose keeping a same-named one over always Down Only. Back to as written, the progression's own pattern plays again.
- **Not saved, not an unsaved change.** The time signature, and any pattern chosen while it is in effect, are never written into the progression. Saving writes the progression as written. The Metadata list says what it is playing in: "Time signature - 4/4, playing in 3/4".

## How it is built

In `src/renderer/renderer.js`, under "Time signature for playback":

- `state.playback` holds what Playback Settings plays in place of the progression's own: any of `beatsPerBar` and `beatUnit`, `pattern`, and `feel`. It starts empty.
- `playedProgression(state)` is the progression with those in place of its own. The Score the player plays is written from it, and so are Where Am I's strumming words, which measures name their chords rather than "repeat", the Strumming line and the Feel note. `state.progression` is changed only by the editor, so saving and the editor see the progression as written.
- `setProgressionPlaybackSignature` refills the Strumming pattern list, sets `quarterScale` for the new lower number, holds Number of beats to count in within the shorter measure, and rebuilds the Score from the same measure, as a pattern change does. The feel chosen is kept; going back to as written drops the pattern chosen, so the progression's own plays.
- Applying changes in the editor rebuilds the tab, which opens as written. So does saving a progression whose sections the play order reorders.

`scripts/progressions/verify-playback-time-signature.mjs` checks it in the app.

## Nothing in Playback Settings is saved

Until this change, the Strumming pattern, Feel and Tempo set in Playback Settings were written into the file on save, though none counted as an unsaved change.
Asked whether that should stay, Joel decided on 2026-12-08 that no change in Playback Settings marks the progression unsaved or is written on save.
Only saving an edited progression changes the file.
Since 2026-12-24 the app says so, in Joel's words, in a line after the Playback Settings heading: "These changes do not affect the saved progression. To persist changes, use Edit Progression."
Moving by control passes that line by, so the status bar also says it at the first change to a setting, once until unstrung closes.
The playback keys and the Playback Controls buttons don't count.
`scripts/progressions/verify-playback-not-saved.mjs` checks it.

- The pattern and feel chosen go to `state.playback`, as the time signature does.
- The tempo saved is `state.writtenTempo`: the one the progression was opened with, from its file, or made with, from the Chord Practice dialog or a BiPP. The Tempo field changes only `targetTempo`, the tempo playing. An edit carries both across.
- The editor opens on the progression as written, so its Strumming pattern and Feel lists show the saved ones, not what is playing. Changing those in the editor is how the saved pattern and feel change.
- That left no way to change a saved progression's tempo, so the editor has a Tempo field, added the same day at Joel's request. It comes after the time signature, labelled and ranged as Playback Settings' Tempo is, and starts on `state.writtenTempo`, or for a new progression the Chord Practice dialog's default tempo, 60. Apply refuses a tempo outside 15 to 300. Applying a new one sets `writtenTempo`, and the tab plays at it and Default Tempo goes back to it; applying with it unchanged keeps the tempo playing (`replaceChordPracticeProgression`).
