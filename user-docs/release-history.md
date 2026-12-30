# Release History

This is a very brief list of what each release added or changed.
A version number has three parts, major.minor.patch, such as 0.15.0.
Only the current minor release lists its patches separately.
Each older release is summarized in a short list of highlights.
Something listed in an older release might have been changed or removed since.
[Features](/unstrung/docs/features/) describes unstrung as it is now.

## Release 0

### Release 0.15

#### Release 0.15.1, 2026-12-29

- Chord Recall can now use your own list of chords, for working on the ones you want to tell apart.
- Chord Recall now counts in before the first chord.
- An open item with the same name as another now has a number after its name.
- The desktop app was updated to Electron 45, which includes security fixes, and most of the other packages unstrung is built with were updated too.

#### Release 0.15.0, 2026-12-27

- A steel-string acoustic guitar was added, and you can choose it or the electric guitar for songs, progressions and exercises.
- Bass tracks are now played on a bass throughout, where before their higher notes were played on the guitar.
- Hammer-ons, pull-offs, staccato and muted notes now sound different from picked notes.
- Every recording is now in tune, and the desktop installer is about half its earlier size.
- Chord Recall now repeats chords from outside the key as often as the others, and Beginner no longer has barre chords.

### Release 0.14, 2026-12-25

- Exercises were added to encourage hands-on guitar practice.
- The first exercise is Chord Recall, ear training for recognizing chords by their sound.
- A link in a help document can now open another document at a section.

### Release 0.13, 2026-12-24

- You can choose the voicing of each chord in a progression, meaning which strings and frets it's played on.
- unstrung now does one thing with sound at a time, so starting something stops whatever was going.
- A progression that can't be saved is no longer lost, and unstrung says when guitar samples can't be downloaded.

### Release 0.12, 2026-12-01

- A progression can now hold a simplified song, with sections such as Verse and Chorus, and a play order that says when each is played.
- Progressions can carry notes and instructions.
- Sections and measures can have their own strumming patterns.
- Built-in Practice Progressions were added, in three levels, for practicing the changes between chords.
- A progression can be played in another time signature.

### Release 0.11, 2026-11-24

- The Tuner was added, which listens to your guitar through a microphone or an audio interface.
- It guides you with a sound that follows the string as you tune, and by saying the note and how far off it is.

### Release 0.10, 2026-10-29

- Every measure of a song has buttons to play it or add it to the selection, for learning a song a measure at a time.
- Progressions are now played by the same player as songs, with the same settings and keys.
- unstrung can say the chords of the next measure of a song before it arrives.
- A measure of a progression can have more than one chord.
- A Feel list was added, for swing and other feels.
- The chord library was rebuilt, and grew from 564 chords to 855, each with at least one fingering.

### Release 0.9, 2026-10-19

- The Metronome was added, with clicks that follow a strumming pattern and sound different for down, up and muted strokes.
- Notes and chords now sound with the metronome's click, not slightly after it.
- A song now lists only its guitar and bass tracks, the instruments unstrung has samples of.
- Measure headings now name only the chords the file prints, and never work one out from the notes.

### Release 0.8, 2026-10-15

- Progressions are now played with strumming patterns, where before every beat was a downstroke.
- unstrung comes with patterns for the common time signatures, and you can make your own.
- Progressions are now saved as .atex files, which keep the tempo and strumming pattern, and the .json files from earlier versions no longer open.

### Release 0.7, 2026-10-07

- unstrung's documentation was added to the Help menu and to eyesunstrung.vip.
- The web version now works in Firefox and Safari, and on an iPhone or iPad.
- Media keys and the buttons on headphones control playback.
- Playback on an iPhone or iPad recovers after a call, another app or a locked screen.
- Generated progressions now change chord on every measure, unless you choose otherwise.

### Release 0.6, 2026-10-03

- One menu button and a list of open items replaced the menu bar and tabs, so the desktop app and the web version can work the same way.
- The first web version was added, for Chrome and Edge.
- Each track's audio moved from a separate tab into the track itself.

### Release 0.5, 2026-09-24

- Progressions can be saved as files, and opened again from a tree of your saved progressions.
- Progressions can be edited, or written from scratch, chord by chord.

### Release 0.4, 2026-08-18

- Bass tracks, and guitars in drop tunings, can now be played.
- Chord names are spoken from recordings, in a choice of two voices.
- Measures now include section names, chord symbols and lyrics from the file.
- Tuplet lengths and stroke directions are now read correctly from the file.

### Release 0.3, 2026-08-14

- Chord Practice was added, which generates a chord progression to play along with, in the key and at the level you choose.
- A progression can include chords from outside the key.
- The notes of a chord are now spelled correctly, so C sharp minor has a G# and not an Ab.

### Release 0.2, 2026-08-05

- Guitar tracks can be played with recorded guitar samples, with a metronome, a count-in and repeats for practice.
- The Chord Library was added, for finding chords and hearing them.
- Frets to Chord was added, which names the chord you describe string by string.
- A track's tuning is now worked out from its pitches.
- Settings, Recent Files and help for screen reader users were added.

### Release 0.1, 2026-07-20

- The first release opened Guitar Pro and similar files, described them as text, and played them with synthesized sound.
- It was built for screen readers, and tested with NVDA.
- An installer was added in 0.1.1.
