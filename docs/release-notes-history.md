# Release notes history

The notes for every Unstrung release, newest first, copied from the GitHub releases page. Releases
before 0.4.0 were deleted from GitHub on 2026-10-02 to tidy the releases page; their notes survive
only here, and their git tags still mark the commits they were built from.

Each release's own sections are one level below its heading. Links to downloads in the older notes
no longer work for the deleted releases.

When a new release is published, add a copy of its notes at the top of this file, under a level 2
heading with the release's title and the date it was published.

## unstrung 0.15.1 - Your Own Chords in Chord Recall

Published 2026-12-29.

0.15.1 lets you choose the chords for Chord Recall, and updates Electron and most of the other packages unstrung is built with.

### Your Own Chords in Chord Recall

Chord Recall can now use a list of chords you type, such as D, Dm, D7, Dm7 and D6. Use it to work on the chords you want to tell apart. In the Chord Recall dialog, set Choose chords by to My own list, then type the chords with spaces or commas between them. As you type, downArrow goes through the matching names in the Chord Library. The dialog remembers your last list.

The chords come in random order, each about as often as the others. The same chord can come twice in a row, so part of the test is hearing that it hasn't changed.

Choosing by level and key works as it did.

### A Count-in for Chord Recall

An exercise now starts with one measure of clicks before the first chord, so your screen reader has time to finish speaking.

### Items With the Same Name

If an open item already has the same name, the new one has a number after it, such as "Chord Recall - My own list - 1". That goes for exercises, progressions and songs.

### Updated Packages

- The desktop app now runs on Electron 45. It was on Electron 43, whose support ends on 2027-01-05. The new version includes fixes for known security problems.
- The tools that build unstrung, and the Atkinson Hyperlegible font, are updated as well.

### Fixed

With Count in checked, holding down an arrow key while a song or progression played could start a count-in partway through. It no longer does.

## unstrung 0.15.0 - Steel-string Guitar and Full Bass

Published 2026-12-27.

0.15.0 adds a steel-string acoustic guitar, plays bass tracks on a bass from their lowest note to their highest, and tunes every recording unstrung plays.

### A Steel-string Acoustic Guitar

unstrung now has two guitars: the green Gretsch, an electric guitar and still the one you hear by default, and a steel-string acoustic. Guitar, under Instruments in Settings, chooses the one that plays songs, progressions, exercises, strumming patterns and the Chord Library.

g, a new playback key, goes to the other guitar and says its name. You can press it while something plays, and it carries on from the same place on the other guitar.

The steel-string was recorded string by string, so the same note sounds different on another string, as it does on a real guitar. The recordings are from Meta Open Sound.

### Bass Tracks

A bass track now plays the bass throughout. Before, its notes from E2 up were played on the guitar.

Guitar tracks stay on the guitar as well, down to B1, so a guitar in a lowered tuning such as drop D no longer changes to the bass for its lowest notes.

### Hammer-ons, Pull-offs, Staccato and Muted Notes

Where a song file marks them, these now sound different from picked notes. The Gretsch has its own recordings of hammer-ons, staccato notes and strings being let go. The rest are made from normal notes: a pull-off, for example, is played without the sound of the pick.

A muted note, written x, is now heard on the Gretsch, as the short sound of the strings being let go. That goes for muted strums in progressions too. On the steel-string and the bass it's still silent.

### Recordings in Tune

Some of the recordings were slightly out of tune, by as much as a quarter of a semitone. Each one is now corrected, so notes and chords are in tune with each other, and with your guitar when it's in tune.

They're also compressed in the desktop app, as they already were in the web version. The installer is about half its earlier size, even with the second guitar.

A song loads more recordings than it did, so the first Play in the web version can take longer. After that the browser keeps them.

### Chord Recall and Beginner Chords

- Chords from outside the key now come up about as often as the others. They're chosen when you create the exercise, at least two with occasional, and more in a longer exercise. Before, you might hear one only once, or not at all.
- Beginner no longer has barre chords, in Chord Recall or Generate Practice Progression. F is played as the small F on four strings. Some keys are no longer offered at Beginner, because too few of their chords can be played without a barre.

### Listen to Guitar Samples

Listen to Guitar Samples has moved from the Chords submenu to the Help submenu. It now has a choice of instrument and technique, and can play the steel-string's six strings by string or by fret.

### Help

Release History, a new help document, says what each release of unstrung added and changed.

## unstrung 0.14.0 - Chord Recall, the First Exercise

Published 2026-12-25.

0.14.0 adds exercises: practice with your hands on the guitar. The first is Chord Recall, which is ear training for the sounds of chords.

### Exercises

Exercises is a new submenu in the unstrung menu. An exercise plays something, leaves you a silence to answer in on your guitar, then plays the answer. It all happens in time, so your hands can stay on the guitar. unstrung doesn't listen to you play. You compare what you played with what you hear.

### Chord Recall

Chord Recall is for learning the sounds of different chords, so you recognize a chord when you hear it. Each chord is strummed for a measure and named, then you have a measure of silence to play it, then it's strummed again with its name. unstrung says "next chord", and two beats later the next one starts.

- It starts on Beginner in G major, with five chords: G, C, D, Am and Em. You can choose another level or key, and chords from outside the key.
- The chords are dealt like a shuffled deck of cards. Every chord in the key comes up once, in random order, before any of them comes up again.
- Say the chord's name before your turn is checked by default, so you learn which sound goes with which name. Uncheck it to work out the chord by ear.
- Set the length in minutes, 5 by default, or in number of chords.
- The time signature, the tempo, how many measures you get to play in, and whether the metronome clicks are under Timing and Metronome. You can also change them in the exercise's Playback Settings, while it plays.
- The dialog opens the way you last left it.

An exercise opens as an item in the list of open items, laid out like a chord progression. It doesn't start until you press Play. Chords Used has the fingering of every chord, so you can look them over first.

The playback keys work as they do for a progression, moving by chord instead of by measure. "Next track" on headphones goes back to the start of the current chord, so you can hear it again without putting down the guitar.

### Help

- What Is unstrung? has a new section, Hands-on Exercises, and links to the articles that explain key, timing and chords.
- Features describes exercises and Chord Recall.
- A link in a help document to a section of another now opens it at that section's heading. Before, it opened at the start.

## unstrung 0.13.1 - Saving, Samples and Tuner Fixes

Published 2026-12-25.

0.13.1 fixes faults found in a review of unstrung's code, mostly in what happens when a file can't be saved, a sample can't be downloaded or the microphone can't be opened.

### Saving

- The progression editor stays open when a progression can't be written, says why, and moves to what to change. Before, it closed and the progression was lost.
- The note value that gets one beat is now a list of 1, 2, 4, 8 and 16, wherever a time signature is asked for.
- A strumming pattern that couldn't be saved, deleted or imported is no longer said to have been. unstrung says it failed, and the dialog stays open.
- A progression too large to be opened again is refused, with its size, where it was saved and couldn't be opened.
- Apply in the progression editor stops at a section name that isn't accepted.
- In the desktop app, a name typed in the Save dialog with another extension gets .atex added, and unstrung now asks before replacing a file that already has that name.
- Open Saved Progression says when a folder is missing, can't be read, or isn't listed completely. Before, it said the folder was empty.

### Playing

- When some guitar samples can't be downloaded, unstrung says so, and pressing Play again tries just those.
- Changing the strumming pattern while paused no longer leaves out notes when you press Play.
- A progression still waiting for its samples no longer starts over the metronome or whatever else you've started since.
- A chord that starts on a missed stroke after a muted one keeps its place when the progression is saved and opened again.
- Working out the timing of a very long song is faster, and closing a song frees the memory it used.

### Chords Outside the Key

Whether a chord is outside the key now goes by the notes of the voicing played. In C major, B7sus4 is in the key in its default voicing, and outside it in voicing 2, which adds an F#.

### Tuner

The tuner lets go of the microphone when it can't start. Pressing Start, Stop and Start quickly uses only the last request for it.

### Web Version

- When the browser won't keep the guitar samples, they're downloaded instead. Before, nothing played.
- On a narrow screen, a submenu opens under the item it belongs to, not off the edge of the page. The keys are the same.
- With a Windows contrast theme, the menu item that has focus can be seen.

### In the Repository

The checks that open songs now use songs made up for the purpose, which are in the repository, so anyone who clones it can run them.

## unstrung 0.13.0 - Chord Voicings, One Activity at a Time

Published 2026-12-24.

0.13.0 lets you choose how each chord of a progression is played, makes unstrung do one thing with sound at a time, and adds a practice progression in the key of A.

### Choosing a Voicing

A voicing is one way of playing a chord: which strings, at which frets. In the progression editor, each chord in the current measure now has a Voicing list after the chord field, such as "Voicing for F, measure 1". It starts on the chord library's default. tab from the chord field takes the chord and goes to the list.

A voicing is for that chord in that measure only. It's saved with the progression, and opening a file now keeps the strings and frets it has. Before, every chord opened in the default voicing.

Chords Used says a voicing other than the default after the chord's name, such as "F, voicing 3". Wherever a chord's details expand, they name the voicing.

### One Activity at a Time

Playing a song, a progression, a strumming pattern or chords, listening to the guitar samples, the metronome and the tuner are now each done on their own. Starting one stops whichever was going, and the status bar says what stopped, such as "The metronome stopped."

Showing another open item also stops what you were doing. The metronome is the exception: it keeps clicking until you start something else, so you can read a song's measures and play them to the clicks.

### Built-in Practice Progressions

Level 1 has a new progression in the key of A, which practices the change between A and E. There are now 27.

Level 3 now plays F as the small F on four strings, as its description says. It had been playing the full barre.

### Smaller Changes

- When nothing is open, unstrung names the tools that need no song file: the Metronome, Tuner, Chord Library and Built-in Practice Progressions.
- A progression's Playback Settings says that changes there aren't saved, in a line after the heading and once in the status bar at the first change.
- Add measure says "Selection started over." when the measure is already in the selection and the selection becomes that measure alone.
- The tuner says "Opening the input." while it waits for the microphone, where it said "Stopped."
- A progression that opens on a missed stroke keeps its first chord's name when it's opened again.
- What Is unstrung? suggests generating a chord progression first, which needs no file.

## unstrung 0.12.3 - Time Signature for Playback

Published 2026-12-08.

0.12.3 lets you play a chord progression in another time signature, keeps Playback Settings out of the saved file, and makes the built-in practice progressions longer.

### Time Signature for Playback

A progression's Playback Settings has a Time signature list after the tempo. It starts on the progression's own, such as "4/4, as written", followed by 2/4 to 6/4, and 3/8, 6/8, 9/8 and 12/8.

Each measure keeps its chord and takes the new number of beats, so a 4/4 progression played in 3/4 changes chord every three beats instead of every four. The Metadata list says what it's playing in, such as "Time signature - 4/4, playing in 3/4".

The Strumming pattern list changes to the patterns for the time signature chosen. A pattern with the same name there, such as All Down-Up, is kept, and any other becomes Down Only.

The list is only offered when every measure has one chord. Otherwise a sentence takes its place, saying so.

### Playback Settings Aren't Saved

Nothing changed in Playback Settings is counted as an unsaved change, and none of it is saved: not the tempo, time signature, strumming pattern or feel. Saving writes the progression as it was opened or last edited.

To change what's saved, use Edit Progression. It now has a Tempo field after the time signature, for the tempo saved with the progression.

### Longer Built-in Practice Progressions

Each built-in practice progression now lasts about 21 minutes, up from 15 to 17. Its sections are played more times: three-chord sections 9 times, the Blues chords 11 times, and four-chord sections 5 and 6 times in turn. A BiPP's notes say how many times each section is played.

## unstrung 0.12.2 - Built-in Practice Progressions

Published 2026-12-06.

0.12.2 adds Built-in Practice Progressions, practice for changing between chords that comes with unstrung.

### Built-in Practice Progressions

Built-in practice progressions, BiPPs, are 26 progressions in three levels: open major and minor chords, sevenths, and F and Bm. Choose Built-in Practice Progressions… from the Chord Progressions submenu.

Each BiPP is about fifteen minutes of practice. It's made of sections of three or four chords, and a section has every change between its chords, in both directions, once each. Each section is played over and over for three to four minutes, at 50 beats a minute, with a downstroke on each beat.

The dialog starts with a collapsed group, How Built-in Practice Progressions Work. After it comes a collapsed group for each level, holding a button for each progression. A button names the chords the progression uses and how many are in each section, such as "Chords: G, Am, C, D and Em, 3 per section". The chords are in alphabetical order, starting from the key's root.

A BiPP opens as a new item in the list of open items, as if unstrung had generated it for you. It isn't marked as having unsaved changes until you edit it. Its notes list the sections, each with its chords in the order they're played. You can change the tempo and the strumming, or edit and save it as you would any progression.

### Chord Library

A, and two shapes of G, have a new open fingering each: A x02220 fingered 0 0 2 1 3 0, G 320003 fingered 3 2 0 0 0 4, and G 320033 fingered 2 1 0 0 3 4.

C/G 332010 is now ranked as an open chord, so it's the first C/G rather than the third.

### Lists in Safari

Safari, and VoiceOver on an iPhone, didn't read lists shown without bullets as lists. Every such list in unstrung, the help documents included, now says it's a list, so the web version reads them as lists too.

## unstrung 0.12.1 - Tuner Fixes

Published 2026-12-03.

0.12.1 fixes the tuner naming the A string an octave high, and changes two of its defaults.

### Tuner

Through a laptop microphone, the tuner named the open A string A3, and the low E string held at the fifth fret too. Both are A2. The first fifth of a second of the pluck reads an octave high, and the tuner kept that octave for the rest of the sound. It now moves down to A2 about a third of a second after the pluck, before anything is spoken.

The feedback sound now starts on Both, the moving tone that pulses.

The headphones checkbox now reads "I'm using headphones or a plugged-in guitar, so the tuner's sounds can't reach its input".

## unstrung 0.12.0 - Chord Progressions as Songs

Published 2026-12-01.

0.12.0 lets a chord progression hold a simplified song: sections, a play order, strumming for sections and measures, and notes and instructions.

### Sections

A progression can now have sections, such as Intro, Verse and Chorus. The editor has a collapsed Sections section after the measure buttons. Its field, "Section starting at measure 9", follows the current measure, and downArrow lists common names. ctrl+e on a measure in the list of measures goes straight to it. A measure that starts a section says its name first, such as "Chorus: G".

The progression's item has a level 4 heading for each section in its Progression list, and Measures to Play can play one section. A song file with sections gets the same: a level 4 heading for each section, with its measures at level 5.

### Play Order

Each section is made once, and the play order says how the whole song plays: a list of sections, in order, each played a number of times in a row. A chorus made once can be played after every verse. The editor's Play Order section lists the entries. In the list, ctrl+i inserts a section, ctrl+e goes to Times to play, delete removes an entry, and alt+upArrow and alt+downArrow move it. Times to play is useful for practice too: play each section 20 times before moving on to the next.

Measures to Play has a Play using play order checkbox, and Where Am I says the entry and which time through it. Speak the next measure names a section's chords at its first measure each time through, and says "repeat" only within a section.

Saving writes the sections in play order, with an entry played more than once inside repeat signs, so other programs play it as meant. A section left out of the play order isn't saved, and a dialog asks before that happens.

### Strumming for Sections and Measures

A section, or some measures, can strum a different pattern from the progression's. The most specific wins: a measure's own pattern, then its section's, then the progression's. Sections has a Strumming for this section list, and a new Strumming for Some Measures section gives a pattern to a run of measures. ctrl+u on a measure goes straight to it.

Your own strumming patterns can now be up to four measures long, written with a bar line between measures.

### Notes and Instructions

A progression can carry notes, such as where it comes from, and instructions for what chords and strumming can't hold, such as a picked intro. The editor has a Notes and an Instructions section, each a text area written in Markdown. The progression's item shows them under a level 3 heading, Notes and Instructions. In the desktop app, a link in them asks before it opens in your browser.

A song file that carries notes and instructions, including a progression opened with Open File, shows them at the end of Song Summary.

### Documents

Resources now lists video lessons, each with its site and YouTube channel, and the song lesson channels for GuitarLessons365 and Justin Guitar. What Is unstrung? has a new section on the blurred line between chord progressions and songs.

## unstrung 0.11.0 - Guitar Tuner

Published 2026-11-24.

0.11.0 adds a guitar tuner, and regroups the Features document to follow the unstrung menu.

### Guitar Tuner

Tuner, a new item in the unstrung menu, listens to your guitar through a microphone or an audio interface. It answers with a sound that follows the string as you turn the tuning machine. Once the string settles after each pluck, it says the note and how far off it is, such as "E2, 5 cents flat". It says one thing for each pluck, so pluck again to hear where the string is now.

Chromatic mode names the nearest note. String mode measures against the nearest string of a tuning you choose, such as standard, drop D or DADGAD. The feedback sound is a rising and falling tone, pulses that slow down, both, or none, and a chime sounds when the string is in tune. Check Headphones or a plugged-in guitar for a gentler tone when the tuner's sound can't reach its input.

In focus mode, spaceBar starts and stops, r says the reading, l says the input level, and upArrow and downArrow change the volume of the tuner's sound.

This is a first version. Some of its settings are there so the sounds can be compared, and some will go once one way is settled on. On Windows, the desktop app needs permission to use the microphone: in Windows Settings, under Privacy and security, Microphone, turn on letting desktop apps use the microphone. In a browser, allow the microphone when the browser asks.

### Features

The Features document now has a section for each item or submenu of the unstrung menu, in the same order. It's rewritten in the style of the articles on eyesunstrung.vip, with music terms explained where they first come up, and it describes the tuner.

## unstrung 0.10.6 - The unstrung Menu Button

Published 2026-11-22.

0.10.6 makes the menu button quicker to hear with NVDA, and describes the banner's picture.

### The unstrung Menu Button

The Menu button is now named "unstrung menu". It no longer tells the screen reader it opens a menu, and its navigation landmark no longer has a label. Moving to it by landmark, NVDA used to say "unstrung menu menu button collapsed submenu", and now says "unstrung menu button collapsed". It opens and works exactly as before, and the items in it that open submenus still say so.

### Banner

The banner's alternative text now describes the picture, as on eyesunstrung.vip: an unstrung guitar on its side on a table, with sunglasses below the neck.

### Screen Reader Users

A new section, Verbosity, Clarity, and Intentional Tradeoffs, explains why most nav elements in unstrung and on eyesunstrung.vip have no label. unstrung is tuned for NVDA, and moving by landmark in Narrator is less clear as a result.

## unstrung 0.10.5 - Fmaj7/C

Published 2026-11-21.

0.10.5 adds one chord to the Chord Library.

### Fmaj7/C

The Chord Library now has Fmaj7/C, F major 7 over C, with three voicings:

- 8 8 10 9 10 8, fingered 1 1 3 2 4 1: the A shape major 7th barred at fret 8, listed first.
- x33210, fingered 3 4 2 1: the F/C x33211 with the index finger on string 2 alone, leaving string 1 open for the E.
- x33555, fingered 1 1 3 3 3: Fmaj7 xx3555 with C added in the bass.

Its name is spoken in both voices. The library now has 855 chords and 3,319 voicings.

## unstrung 0.10.4 - What Is unstrung?

Published 2026-11-17.

0.10.4 changes only the documentation: a new document, What Is unstrung?, and the end of the videos.

### What Is unstrung?

A new document, second in the Help menu after Introduction, says why unstrung was built, who it is for, and what its main parts are for: reading song files, playing measures to practice along with, chord progressions, the Chord Library and the articles on eyesunstrung.vip. Joel wrote it, and it is meant to change rarely. The Features document is the one that keeps up with each release.

### No More Videos

The YouTube videos about unstrung have been withdrawn, and the Introduction no longer links to them or to the videos page on eyesunstrung.vip. It says instead why they were dropped, and points to What Is unstrung? and Features.

### Help Menu Order

Resources now comes before Third Party Components, in the Help menu and in the documentation on eyesunstrung.vip.

## unstrung 0.10.3 - One player

Published 2026-11-13.

0.10.3 plays chord progressions on the same player as songs, adds a Feel list for swing and its relatives, and gives a song's player what chord practice had: Speak the next measure, Times to play and Loop.

### One Player

A progression is now played by the same player as a song's tracks, and sounds exactly as its saved file does when opened as a song with Open File. Its Playback Settings and Playback Controls have a track's settings, buttons and keys, l for Loop included. Its measures have Add measure to selection buttons, and Measures to Play sets the first and last measure to play.

One track or progression plays at a time. Starting one pauses whichever was playing, which keeps its place. Play Selected Chords in the Chord Library pauses a playing track or progression too, and one starting stops it.

The setting to collapse expanded sections when switching items now also pauses playback, so Play carries on from the same place when you come back. Turn it off to keep a progression playing while you look up a fingering in the Chord Library.

Pausing says where it stopped, such as "Paused at measure 3", from spaceBar, the button, headphones or a phone call. Where Am I says the measure, its chords, the beat and which time through: "Measure 9 of measures 7 through 21, G C@3, beat 2, play 2 of 3".

The tempo runs from 15 to 300 beats per minute everywhere, the Chord Practice dialog and the Metronome included.

A change made during the count-in, such as a new tempo, a move to another measure or another strumming pattern, starts the count-in again rather than dropping the rest of it.

### Times to Play and Loop

Repeat is replaced by Times to play, from 1 to 50, and Loop, which plays until you stop whatever Times to play says. When the measures have played that many times, playback stops and says how many times it played. A progression starts with Loop checked, a song's track with it unchecked.

### Speak the Next Measure on Songs

A song's track has Speak the next measure, off to begin with. Before each measure unstrung says the chords the file prints over it, and "repeat" for a measure with the same chords as the one before. The chords are only the ones the file prints, never worked out from the notes. With Count in unchecked, playing from the start waits one silent measure so the first measure's chords can be said.

### Feel

The Swing checkbox is replaced by a Feel list: Straight, then triplet, dotted and Scottish feels, each for pairs of eighths or of sixteenths. Triplet eighths is swing, or a shuffle. The list is in the Chord Practice dialog, a progression's Playback Settings, the progression editor, the Strumming Patterns item and the Metronome. A feel that would move nothing, such as an eighth feel in 6/8, says so in the list's description.

A progression is saved with its feel. A song the file marks as swung or shuffled is played with that feel, wherever the file marks it.

### Playing What the File Writes

unstrung plays exactly the notes a track writes. Tab often prints a chord over a single bass note, and unstrung plays that bass note alone; the chord is in the measure heading for you to strum if that is what the tab means.

A muted note (x) stops whatever its string was ringing, so a chuck cuts the chord before it. Accented notes are played half as loud again as the notes around them. A song that starts with a pickup clicks only on the beats the pickup holds, and the count-in leads into it. A second voice on the same staff, such as a bass held under fingerpicking, is described in its own line under the measure.

### Strums

Settings has Time between strings in a strum, from 0 to 50 milliseconds, used by every strum: songs, progressions, the pattern preview and the Chord Library. An upstroke is written and played on the chord's four highest strings. Play Selected Chords strums at the same level and with the same recordings as a progression.

A saved progression writes its tempo in quarter notes a minute, so a 6/8 progression opened as a song plays at its own speed. A 6/8 or 12/8 progression saved by an earlier version opens at twice its tempo; set the tempo and save it again.

### Spoken Chord Names

The voice and volume set in Settings are used from the moment unstrung starts. A change to either is taken up at once by an open track or progression, and one that is playing carries on from where it is.

### Smaller Changes

- The key signature is named as minor where the file marks it minor.
- A MusicXML tablature part that names no instrument is listed as a track.
- The playback keys work anywhere in a song or progression, on its buttons too, but not on the Menu button or in the list of open items.
- Quitting the desktop app with changes in the progression editor asks whether to save them.
- A progressions folder that holds a great deal else is listed in part, and the dialog says so.
- A phone shows the number pad in the Metronome's fields.
- A phone call stops the pattern preview and Play Selected Chords, as it pauses a track.
- On the web, a failed download is tried again, each guitar recording is decoded once, and a sample still plays when the browser's cache is full.

## unstrung 0.10.2 - Shorter count-ins

Published 2026-11-05.

0.10.2 lets a passage that repeats be counted in with fewer beats, and publishes the chord library for anyone to use.

### Counting In Repeats

Number of beats to count in sets how many clicks come before each repeat, from 1 to the beats in a measure. It is in a track's Playback Settings, the chord practice dialog and a chord practice tab, shown while Count in before every repeat is checked. It starts at a whole measure.

Fewer beats counts in with the end of the measure, so 2 in 4/4 clicks on beats 3 and 4. At a slow tempo a whole measure is a long wait, and a beat or two is enough to hear the top coming round. The count-in before the first time through is still a whole measure.

The chord practice dialog no longer says counting in every repeat needs the metronome on, which has not been so for some time.

### The Chord Library

Third Party Components links to the chord library, chord-library.json, so anyone can download every chord unstrung uses, with its fingerings and notes. The document and the file both carry the copyright notices and license of chords-db and tabsy-gr/chords-db, where its shapes come from.

## unstrung 0.10.1 - More chords

Published 2026-11-02.

0.10.1 lets a chord progression change chord partway through a measure, opens saved progressions as songs, and rebuilds the chord library so every chord has a fingering.

### More Than One Chord in a Measure

The progression editor's chord field takes a list of chords with spaces between them, such as G D C@4. Each chord starts on the next beat, or on the beat after its @, and lasts until the next one. A chord can start on the and of a beat: G C@2.5 changes to C on the upstroke after beat 2.

Speak the next measure replaces speaking the next chord. It says the measure as the editor writes it, such as "G, C, at 3", and "repeat" for a measure the same as the one before. Where Am I says the measure's chords the same way.

In browse mode, enter on a measure opens its chord field, and ctrl+i goes straight to a new measure's chord field. NVDA no longer reads the whole editor dialog when it opens.

### Saved Progressions as Songs

Open File now offers .atex files, so a saved progression can be opened as a song as well as a progression. Its measure headings name the chords it prints, as for any song. A file with no title takes its file name.

### Chord Library

The chord library now comes from tabsy-gr/chords-db, a fork of chords-db that documents and corrects it. It has 854 chords and 3,316 voicings, up from 564 chords, and every chord has at least one fingering. No fingering uses the thumb.

Most shapes now have the root as their lowest note, as the fork does. New chord types are major flat fifth, 7 sharp eleventh and 7 sus 2, with sus 4 add 6 and sus 4 add 9 for G. A shape can be listed under more than one name: 3x2013 is Gsus4add6, G6sus4 and C/G.

Difficulty starts on common alternatives rather than standard shapes only, so the open C/G 332010 is found. Standard shapes are still listed first.

Spoken chord names say a number after flat or sharp as an ordinal: C 7 flat fifth, B flat 9 sharp eleventh.

### Frets to Chord

Frets to Chord says where a shape is in the chord library, such as "C/G, voicing option 3" for 332010. View in Chord Library opens that chord with that voicing checked and lands on it, so Play Selected Chords plays the shape you entered. The Identified Chord heading is a tab stop between string 1 and View in Chord Library.

## unstrung 0.10.0 - Measure by measure

Published 2026-10-29.

0.10.0 is for learning a song a measure at a time. Each track's measures and playback are one section, every measure has Play and Add buttons, ? lists the playback keys, and a chord progression's playback is laid out the same way as a track's.

### Measures and Playback

Each track's measures and its playback are now one collapsed section after the track's details, Measures and Playback, with the number of measures. There is no Create Track button: the first time you play a track, unstrung loads its guitar samples and then plays.

Each track is a level 2 heading beside Song Summary. Inside the section, Playback Settings, Playback Controls and Measures are level 3 headings, and each measure is level 4. Chord Symbols is the last item in the track's details.

Playback Settings has the tempo, the metronome, Count in, Repeat until stopped, Count in before every repeat, shown only while Repeat is checked, and Measures to Play. Count in is its own setting, on to begin with, and works whether or not the metronome is on. Measures to Play has a Section dropdown with an entry for each section the file marks, such as Intro or Verse 2.

Playback Controls has three rows of buttons: Play and Where Am I; Slower, Faster and Default Tempo; Restart Selection, Previous Measure, Next Measure and Start of Measure.

### Practicing Measure by Measure

Each measure has two buttons under its heading.

- **Play measure 5** plays that measure on its own, once, or until stopped if Repeat is checked. It leaves the selection as it is, and remembers where the track had got to. While the measure plays, the button is named Stop measure 5.
- **Add measure 5 to selection** stretches the selection to include it and says what the track now is, such as "Audio track is now measures 1 through 5." On a measure already in the selection, it makes that measure the selection alone, which is how to start over from one measure. Add does not play the track, and stops anything playing.

spaceBar stays the track's play and pause key. While a measure plays on its own, spaceBar stops it and says "Stopped measure 5." Play, spaceBar, a media key or a move going from a measure back to the track says where the track is, such as "Back to the track at measure 12."

### Playback Keys

In focus mode, ? in a track's Measures and Playback section, or in a chord progression, opens the Playback Keys dialog. It lists the keys, and links to the Features document. Playback Controls starts with a reminder, and the keys are no longer printed in each track. l turns Repeat on or off.

### Chord Progressions

A progression's playback now has Playback Settings and Playback Controls headings, laid out as a track's are. Play Progression is now Play.

Playback Settings has a new Count in checkbox, on to begin with, which no longer depends on the metronome. Count in before every repeat is shown only when the progression plays more than once.

? opens the Playback Keys dialog with the keys for a progression. A progression has no l key, since it has a number of times to play rather than Repeat.

### Documentation

The Help documents have Joel's edits: how the window is laid out, playing in mobile browsers, and the semantic HTML unstrung relies on. Spelling and terms are made consistent across them.

## unstrung 0.9.3 - Printed chords only

Published 2026-10-27.

0.9.3 names only the chords a file prints. Guitar measure headings no longer work a chord out from the notes, the Anomalies section is gone, and Chords Used is now Chord Symbols.

### Printed chords only

A chord printed over a measure gives the harmony, and the notes of the measure need not spell it: a melody can stray from the harmony on purpose. Working the chord out from the notes gave wrong names too often, and nothing is better than a wrong chord. So a measure heading now names only the chords the file prints:

- "chord C" where the file prints a C at the start of the measure.
- "continues C" where the measure prints no chord and the last one printed was C.
- "continues C, chord G at beat 3" where a G is printed partway through, and "during beat 4" for one printed between beats.

A measure before the first printed chord, or on a track that prints none, names no chord. "holds", "(anomaly)" and "(harmony)" are no longer used, and the Anomalies section is gone.

### A chord stops at a section

A printed chord continues only to the end of its section. A new section names no chord until the file prints one in it. Some files stop printing chords partway through a song, and the last chord used to be carried through whole verses where it was plainly wrong.

### Naming a beat

A beat is named as a chord when it sounds three different notes or more, and listed string by string otherwise. Open strings 3 and 4 are no longer called G5, and no beat is named as a power chord. A stroke direction is given only where the file states one.

### Chord Symbols

Each guitar and bass track's Chords Used is now Chord Symbols: the chords the track prints, in the order they first appear, with how many times each is printed. A chord shows the fingering of the diagram the file gives with it, and the chord library's shapes where the file gives none. A track that prints no chords says so.

## unstrung 0.9.2 - Printed chords first

Published 2026-10-24.

0.9.2 reads a guitar measure as the chord the file prints over it first, keeps chords printed over rests, and opens songs with strummed guitar parts much faster.

### Printed chords first

On a guitar track, a measure the file prints one chord over is now read as that chord first, with the notes off it as exceptions, unless the notes clearly hold something else. Across the songs checked so far, 14 of 45 anomalies are gone.

A shape held without the chord's third, such as C with a D in place of the E measure after measure, is that sus chord and not the printed one, so it is still an anomaly.

A chord picked across several measures, none of which plays all of it, is now named where the measures beside it complete it, as in the first three measures of a G picked string by string.

### Chords printed over rests

A chord the file prints over a rest now changes the chord from there, as it does on sheet music. It used to be dropped with the rest, leaving the chord before it in effect.

### Faster opening

Songs whose guitar parts strum a chord and then the open strings while changing to the next could take a long time to open. Mazzy Star's Fade Into You took about 25 seconds, nearly all of it reading its two strummed guitar parts; each now takes under half a second. No measure heading changes.

## unstrung 0.9.1 - Notes on the click

Published 2026-10-22.

0.9.1 puts notes and chords on the metronome's click, names the chord shape the left hand holds in guitar measure headings, lists only the guitar and bass tracks of a song, and fixes an audio track's tempo reading NaN.

### Notes on the click

Notes and chords sounded slightly after the metronome's click: about 22 milliseconds on guitar and 27 on bass. Every recording unstrung plays opens with the pick or finger meeting the string, a quiet noise before the note itself, and each note was started on the beat from that noise. Now each note starts early by that much, so its attack sounds with the click and the pick noise comes just before it, where a player's pick would be.

This applies to chord practice, an audio track and chords played from the chord library, in the app and on the web. Listen to Guitar Samples still plays each recording from its start.

### Chord forms in measure headings

On a guitar track, a measure heading now says which chord shape the left hand holds, where the measure is simple enough to say it quickly, the way sheet music shows a chord only where it changes.

- "holds G" where a G shape is first held, and "continues G" where it carries over from the measure before.
- "holds G, one exception" where a note or two leave the shape and come back, such as a finger reaching for a bass note.
- "holds G, holds C at beat 3" for a change at a beat, and "holds G, holds C during beat 4" for a change between beats.
- "holds G for 2 and a half beats" where the shape is let go of and nothing else is held after it.

The shape is worked out from the notes the measure plays, so a part picked one string at a time still holds a G. Where the file prints a chord name that matches, the heading uses it. Where the notes hold a different chord from the one printed, the heading gives the printed chord followed by "(anomaly)", and a new Anomalies section on the track lists each one. Where a melody is played over a printed chord, the heading gives the chord followed by "(harmony)". A measure that changes chord more than once gives the printed chord names, as before.

Inside a measure that names a shape, a beat playing only part of it is listed string by string rather than named, so open strings 3 and 4 inside a G are no longer called G5. Under Chords Used, a guitar track's chords give the fingering as the track plays it first, then the chord library's.

### Only guitar and bass tracks

A song now lists only its guitar and bass tracks, since those are the only instruments unstrung has recordings of. Voice, keyboards, drums and other parts are left out, and the summary says how many. The words of a vocal part are still read, and shown with every listed track's measures.

### Fixed

Since 0.9.0, an audio track's Tempo line, and the message on creating a track, read "NaN BPM" instead of the file's tempo. Playback was not affected.

## unstrung 0.9.0 - Metronome

Published 2026-10-19.

0.9.0 adds a metronome whose clicks follow a strumming pattern, a key to go back to the default tempo while playing, and a default tempo of 60.

### Metronome

Metronome, a new item on the menu, clicks wherever a strumming pattern strikes the strings, and is silent where the hand passes without strumming. It uses the same patterns as the Strumming Patterns item: the ones that come with unstrung and your own.

The click follows the stroke. A down stroke is a low, round click, an up stroke a much higher, quieter tick, and a muted strum a short burst of noise. So Eighth-Note Downs is eight of the same click, and All Down-Up alternates the two. The first stroke of the measure is higher, so you can hear where the measure starts. It is also louder, and a down there is hit harder. A pattern with accents of its own, such as Three-Three-Two, makes its accents louder, and beat 1 is still the higher one.

Under Settings are the Time signature and Strumming pattern lists, a line saying where the clicks fall, such as "Clicks on 1 high strong down, 2 down, 2 and up", the Tempo, from 30 to 240, and the Volume, from 1 to 5.

Under Controls:

- Start, which reads Stop while the metronome plays. It is a toggle button, pressed while playing.
- Slower and Faster, by 5 beats per minute.
- Default Tempo, back to the tempo last typed into the Tempo field.
- Quieter and Louder.

Changing the tempo, the volume or the pattern while it plays carries on without starting the measure again. Each button says what it did, such as "85 BPM" or "Volume 4". The metronome keeps playing while you look at another open item, and stops when you close it.

While focus is in the metronome and your screen reader is in focus mode, spaceBar starts and stops, f is faster, s slower, d the default tempo, upArrow louder and downArrow quieter. f, s and d also work in the two lists, so you can change the tempo while trying one pattern after another; the arrows still move through the list.

### Back to the default tempo

d now goes back to the default tempo in a chord progression and an audio track as well. The default is the progression's or the song's own tempo, until you type another into the Tempo field.

### Default tempo of 60

Where no tempo is given, unstrung now uses 60 beats per minute: the metronome, the Chord Practice dialog, Play in the Strumming Patterns item, and a song file that states no tempo of its own. It was 80, 90 or 120, depending on the place.

## unstrung 0.8.0 - Strumming patterns

Published 2026-10-15.

0.8.0 adds strumming patterns: built-in ones for the common time signatures, a choice of pattern when generating, editing or playing a progression, and patterns of your own. Progressions are now saved in a new format, alphaTex, which also keeps the tempo and the strumming pattern.

### Strumming patterns

A progression is now strummed with a strumming pattern instead of always a downstroke on every beat. Patterns are written the way guitar teachers write them: D for a downstroke, U for an upstroke, a dash where the hand passes the strings without strumming, x for a muted chuck, and a greater-than sign before an accented stroke. Old Faithful is D - D U - U D U.

unstrung comes with patterns for 4/4, 3/4, 6/8, 2/4 and 12/8, among them Old Faithful, Boom-Chicka, Waltz Strum and Rolling Six. Every list starts with Down Only, which is how progressions were strummed before, and All Down-Up. Any other time signature has those two.

- The Chord Practice dialog has a Strumming pattern list after the time signature. It starts on Down Only.
- The progression editor has the same list, starting on the progression's own pattern.
- A progression's Playback section has it too, so you can try patterns while the progression plays. Changing it carries on from where the progression is, and it does not count as an unsaved change.
- The Metadata list names the pattern and gives its strokes, such as "Strumming - Old Faithful: D - D U - U D U".

An upstroke catches the top four strings and is a little softer, an accented stroke is louder, and a pattern with no accents leans a little on beat 1. Muted chucks stop the chord ringing but make no sound of their own yet.

### Your own strumming patterns

Strumming Patterns, a new item on the menu, lists every pattern by time signature: a Time signature list, then a Pattern list. Play plays the chosen pattern on G, C, D and F, two measures each, until you press Pause. Choosing another pattern while it plays switches to it.

New Pattern makes one of your own, and Copy to My Patterns starts one from any pattern. Edit and Delete change your own; the built-in patterns cannot be changed. The strokes are read back in words as you type them, such as "1 down, and miss, 2 down, and up". Your patterns are kept with your settings and appear in every pattern list.

Export My Patterns saves all of yours to a text file, one pattern per line, such as "4/4, Busy Folk: D - D U D U D U". Import Patterns adds the patterns in such a file to yours, and lists any line it could not add, with the reason.

### Progressions saved as alphaTex

Progressions are now saved as .atex files: alphaTex, a plain-text way of writing music that other programs built on alphaTab can open. A saved progression keeps its tempo and its strumming pattern as well as its key, time signature and chords. Opening one sets the tempo it was saved with.

Progressions saved by earlier versions, as .json files, no longer open. Open Saved Progression lists only .atex files.

### Removed

Copy to Clipboard, in a progression's item, and Edit Progression Text, in the progression editor, are gone. Opening a file through the upload picker now works in every browser, including on an iPhone or iPad, and saving there downloads a copy, so they are no longer needed.

## unstrung 0.7.7 - Playing again after finishing with the screen locked

Published 2026-10-13.

0.7.7 fixes a progression or audio track that would not play again on an iPhone after it had finished with the screen locked, and adds to the Features document.

### Playing again after finishing with the screen locked

On an iPhone or iPad, a progression that ran to its end while the screen was locked could leave unstrung silent afterwards: pressing play did nothing and said nothing. unstrung now notices when its sound has stopped working, even when nothing reports it, and starts it afresh when play is pressed. If the sound still cannot start, unstrung says "The sound could not start. Press play to try again."

Starting playback from headphones on a locked phone after unstrung has been idle for a while still does nothing. That is a limit iOS puts on web pages, which apps such as podcast players do not have.

### Features

The Features document has two new sections, Platform is a Feature and Media Controls Integration, which take the place of Media Keys and Headphones.

## unstrung 0.7.6 - A chord change on every measure

Published 2026-10-12.

0.7.6 makes generated chord progressions change chord on every measure, and speaks the chord names by default.

### No chord held over

The Chord Practice dialog has a new checkbox after Number of measures: **No chord held over into the next measure.** It is checked to begin with. The chord then changes on every measure, which is what practising changes needs. Chords with the same root count as the same chord, so G7 never follows G, and E7 never follows Em.

Before, a long progression could hold a chord several times, and now and then for three measures, such as C, C, C7. Uncheck the box for progressions that sometimes hold a chord for two measures, as most real songs do.

### Chord names spoken by default

Speak the name of the next chord is now checked when the Chord Practice dialog opens.

## unstrung 0.7.5 - Taking the sound back from another app

Published 2026-10-12.

0.7.5 fixes having to press play twice to take the sound back from another app on an iPhone or iPad.

### Taking the sound back from another app

On an iPhone or iPad, pressing play in unstrung while another app was playing, such as a podcast, could pause again at once, saying "Paused at measure" and the measure, so play had to be pressed a second time. One press now plays.

## unstrung 0.7.4 - Playing again after the screen was locked

Published 2026-10-12.

0.7.4 fixes playback on an iPhone or iPad that would not start again after the screen was locked while paused.

### Playing again after the screen was locked

- On an iPhone or iPad, pausing and then locking the screen could leave unstrung unable to play anything again until the browser was restarted. Pressing play now starts it.
- If the phone does not let the sound start, unstrung says "The sound could not start. Press play to try again." and stays paused, instead of showing playback that is not happening. Pressing play again tries afresh.

Starting playback from headphones while the screen is locked and nothing is playing still does nothing. Playback that is already going carries on with the screen locked, as in 0.7.3.

## unstrung 0.7.3 - Calls, other apps and the locked screen

Published 2026-10-12.

0.7.3 fixes playback on a phone after a call or another app has used the sound, and tries to keep playback going with the screen locked.

### Interruptions

- After another app had played, such as a podcast, an audio track or chord progression could stay silent while unstrung showed it playing. Pressing play now brings the sound back.
- When something takes the sound away, such as a call or another app starting to play, playback now pauses, and unstrung shows it paused. Before, it carried on by itself mid-measure when the sound came back.
- When the phone gives the sound back by itself, as it should after a call, playback carries on, as a podcast app does.

### Playing with the screen locked

On an iPhone or iPad, unstrung now tells Safari it plays media, as a music app does. This may let playback carry on with the screen locked. If it does not, locking the screen pauses playback cleanly.

## unstrung 0.7.2 - Media keys and headphone buttons

Published 2026-10-12.

0.7.2 lets the media keys on a keyboard, and the buttons on headphones, control an audio track or a chord progression.

### Media keys and headphone buttons

- **Play/pause** starts and stops playback, as spaceBar does.
- **Next track** goes back to the start of the measure you are in, as downArrow does.
- **Previous track** goes back to the start of the selected measures, or of the progression, as upArrow does.

On AirPods, next track is a double press and previous track a triple press. The keys work without focus mode, and while unstrung is in the background. They act on whatever is playing; when nothing is, on the progression or expanded audio track in front, or else on the one played last. If another app played more recently, such as a music player, the keys may go to it instead.

This has been tried in the desktop app on Windows. The web version should behave the same in Chrome and Edge. Whether it works in Firefox, in Safari, and on a phone is not known yet. On a phone, starting playback in unstrung may also pause music playing in another app.

## unstrung 0.7.1 - Other browsers and phones, and progressions as text

Published 2026-10-10.

0.7.1 makes the web version work in browsers other than Chrome and Edge, including on an iPhone or iPad. It adds a way to pass chord progressions around as text, and takes most of the explanatory text out from around the controls.

### Browsers other than Chrome and Edge

Firefox, Safari and every browser on an iPhone or iPad cannot use files the way Chrome and Edge do. In those browsers:

- Open File and Open Saved Progression open one file at a time through the browser's file picker, which on an iPhone or iPad is the Files app. To open a song or progression sent as an email attachment there, save it to Files first.
- Save Progression and Save Progression As download the progression as a file, wherever the browser keeps downloads.
- Recent Files and the folder settings are there but unavailable.

Chrome and Edge on a computer, and the desktop app, work as before.

### Copying progressions as text

- **Copy to Clipboard,** after Save Progression As in a progression's item, copies the progression as text, the same text a saved file holds. Paste it into an email or a message to pass it on.
- **Edit Progression Text,** collapsed at the start of the dialog for creating or editing a progression, takes that text back and fills in the dialog from it. It mends simple mistakes, such as curly quotation marks from an email, a missing comma, or chords written as names like Am7, and lists what it mended. Text it cannot read changes nothing, and unstrung says why, with the line and column.

### Less text around the controls

- The Chord Practice dialog is now its controls and their labels. What it used to explain is in Features, under Help.
- The Open Saved Progression and Create Progression by Hand buttons are gone from the Chord Practice dialog. Both are in the Chord Progressions submenu.
- Headings, collapsed sections and buttons now capitalise their main words. The audio track section is now called Audio Track and the track's name.

### Smaller changes

- The Menu button is in a navigation landmark named unstrung, so moving by landmark reaches it.
- A help document starts with its title as a level 1 heading in the main area, as on eyesunstrung.vip.
- A link from one help document to another opens it in unstrung, as the Help menu would.
- On a phone, number fields bring up the number pad.
- On eyesunstrung.vip, the web version's page has the site's menu bar.

## unstrung 0.7.0 - Documentation under Help, and on eyesunstrung.vip

Published 2026-10-07.

0.7.0 brings unstrung's documentation into the app, and puts the same documents on
eyesunstrung.vip. It also smooths saving and opening files in the web version, and removes the
command line.

### Documentation under Help

The Help submenu now lists five documents: Introduction, Screen Reader Users, Features, Third Party
Components and Resources. Each opens as an item in the list of open items, like a song, so it can
stay open beside what it describes. Choosing one that is already open goes back to it.

- **Introduction** says what unstrung is, how to run it in a browser or install it on Windows,
  and where to find the videos.
- **Screen Reader Users** covers the things most likely to catch out a screen reader user, such as
  the playback keys needing focus mode.
- **Features** describes every part of unstrung and its keys.
- **Third Party Components** credits the libraries, samples and font unstrung is built from.
- **Resources** suggests where to find song files.

About unstrung is still a dialog, last in the Help submenu, with the version.

The same documents are at https://eyesunstrung.vip/unstrung/docs/, and the introduction is
https://eyesunstrung.vip/unstrung/. The site shows the documents from the latest release, so they
always match the app you can download.

The What is Unstrung and Feedback entries are gone. Feedback goes to the email address at the
bottom of every page on eyesunstrung.vip.

### The name

unstrung is now written in lowercase everywhere in the app, including the window title. The
Documents\Unstrung\Progressions folder keeps its name, so saved progressions stay where they are.

### Saving and opening in the web version

- Saving a new progression opens the browser's Save dialog straight away. Before, unstrung could
  first check the progressions folder, which in some cases raised a permission question that a
  screen reader did not announce and left the Save dialog refused.
- While the browser is waiting on its permission question for a file or folder chosen on an
  earlier visit, the status bar says so. If you refuse, unstrung says so plainly rather than
  waiting.

### Smaller changes

- The Progression heading of a chord progression says "unsaved changes" while there are any, as
  the item's name and the heading at the top already did.
- The command line is gone: `unstrung ripple.gp` and `unstrung -h` no longer do anything, and the
  installer no longer puts `unstrung` on your path. Uninstalling removes the path entry an
  earlier version added.

### Installing

**Unstrung Setup 0.7.0.exe** is the installer.

**Unstrung 0.7.0.exe** is a portable build that runs without installing.

**Unstrung-web-0.7.0.tar.gz** is the web version that eyesunstrung.vip serves at
https://eyesunstrung.vip/unstrung/app/. It is not something to run from the download.

Windows only, as before. See Clone and Run in the README to run from source.

## Unstrung 0.6.1 - Tidier open items, and a web build

Published 2026-10-03.

0.6.1 tidies the list of open items and adds a build of Unstrung that runs in a web browser. There
are no new features in the desktop app.

### One line per open item

Each song, chord progression or chord library in the list of open items now takes one line. A
long name is cut off at the edge of the column with an ellipsis, and the whole name shows when the
mouse is over it, as the article list on eyesunstrung.vip does. Only the drawing is shortened: a
screen reader still reads the whole name.

The Close button beside each item is now drawn as a cross, to keep the column narrow. It is still
named "Close" followed by the item's name.

### A web version

This release has a third download, **Unstrung-web-0.6.1.tar.gz**. It is the same Unstrung, built
to run in Chrome or Edge, and it is what eyesunstrung.vip will serve at
https://eyesunstrung.vip/unstrung/app/. It is not something to run from the download: a browser
will not run it from a folder on disk, only from a web server.

The guitar samples and spoken chord names in it are compressed, 39 MB instead of 415 MB, and are
downloaded the first time each one is needed, then kept by the browser.

What works differently in a browser:

- Files and folders are chosen through the browser, which shows only a folder's name, never its
  full path. The browser may ask permission again on a later visit before opening a recent file or
  the progressions folder.
- Settings has a Choose Folder button for saved progressions in place of a typed path. The default
  folder for Open File, and the Open Folder button in Open Saved Progression, are not offered.
- Leaving the page while anything is open brings up the browser's own "Leave site?" question.
- Firefox and Safari cannot open files from a web page this way, so only Chrome and Edge are
  supported.

### Smaller changes

- Options on the command line, anything starting with two dashes, are no longer opened as if they
  were song files.
- For anyone running from source: `npm run start:web-audio` runs the desktop app using the
  compressed audio of the web version, to compare it with the original recordings.

### Installing

**Unstrung Setup 0.6.1.exe** is the installer, and puts the `unstrung` command on your path.
**Unstrung 0.6.1.exe** is a portable build that runs without installing.

Windows only, as before. Unstrung is an Electron app and should run on Mac and Linux, but I only
have a Windows laptop to build and test on. See Clone and Run in the README to run from source.

## Unstrung 0.6.0 - A new layout, ready for a web version

Published 2026-10-03.

0.6.0 changes how Unstrung is laid out and used, not what it does. There are no new features.
Reading songs, audio tracks, chord practice, saved progressions, the chord library and Frets to
Chord all work as they did in 0.5.0.

The changes bring the desktop app in line with what a web page in Chrome can support, so that a
web version of Unstrung, served from eyesunstrung.vip, can work exactly the same way. Doing it in
the desktop app first means the new layout gets used every day before any web version exists.

### Why things moved

Some of what the desktop app did cannot be done by a web page:

- Chrome keeps Control+T, Control+W and Control+Tab for itself. A page never sees them, so they
  could not open files, close tabs or move between tabs.
- A web page has no menu bar, and Alt opens Chrome's own menu.
- Inside a browser, Unstrung's tabs would sit inside a browser tab, and "Close Tab" or "tab, 2 of
  4" could mean either.

So the tabs and the menu bar are gone from the desktop app too.

### The window

The eyesunstrung.vip banner is across the top, and links to the site. Below it are two columns.
The left one holds the Menu button and the list of everything open. The right one shows whichever
of those you have chosen, and fills the window down to a status bar along the bottom. Control+Home
gets you to the top.

### The menu

The File, Tools and Help menus are replaced by one Menu button, which opens a menu that works like
a desktop application's:

- Enter, Space or the down arrow opens it on the first item; the up arrow opens it on the last.
- Up and down arrows move through the current menu only, and wrap around at either end.
- The right arrow opens a submenu. The left arrow and Escape back out one level at a time.
- A letter jumps to the next item starting with it. Enter runs the command.
- Tab leaves the menu and closes it.

The menu holds Open File, Recent Files, Chord Progressions, Chords, Settings and Help. Recent
Files, Chord Progressions, Chords and Help are submenus. Create Progression by Hand is now called
Manually Create Chord Progression.

### Open items instead of tabs

Every song, chord progression and the chord library you open is listed in the left column, newest
first. Each is a level 1 heading holding a button, followed by a Close button. Pressing the button
shows that item and moves focus to the start of it. In browse mode, 1 and Shift+1 move between the
open items. Closing one moves focus to the item that took its place in the list.

An item's own headings start at level 2, so the song summary and the list of tracks are level 2
and each track is level 3. The application's name is no longer a heading.

### Keyboard shortcuts

- Control+O opens a file. It replaces Control+T.
- Control+Shift+O still opens a saved progression.
- Control+S and Control+Shift+S still save a chord progression.
- Control+W and Control+Tab are gone. Use the Close button to close an item, and heading
  navigation to move between them.

### Audio tracks live in their track

The Create Audio Track button, and the separate tab it opened, are replaced by a collapsed region at
the end of each track, "Audio track for" and the track's name. Expand it to set up and play that
track's audio. It starts with a level 4 heading of the same name, so moving to the previous heading
and up one line gets you back to it.

Collapsing it stops playback, and expanding it again does not restart it; Play Track carries on
from where it stopped. Moving to another open item collapses it, if the setting to collapse
expanded sections is on, and so stops it too. The playback keys only act on an audio track that is
expanded.

### Dialogs say they are dialogs

Every dialog now starts with a level 1 heading ending in "Dialog Box", such as "Creating Chord
Progression Dialog Box", and its sections are level 2. While a dialog is open, the window title
names it. Before, the title went on naming whatever was open behind the dialog, which made it easy
to forget a dialog was open at all.

### Settings

"Collapse expanded sections when leaving a tab" now reads "Collapse expanded sections when
switching to another open item". It is the same setting, with the same default.

### Installing

**Unstrung Setup 0.6.0.exe** is the installer, and puts the `unstrung` command on your path.
**Unstrung 0.6.0.exe** is a portable build that runs without installing.

Windows only, as before. Unstrung is an Electron app and should run on Mac and Linux, but I only
have a Windows laptop to build and test on. See Clone and Run in the README to run from source.

## Unstrung 0.5.0 - Saved and hand-made chord progressions

Published 2026-09-24.

Chord progressions can now be saved and opened again, edited, or written from scratch, chord by chord.

### Save a progression and open it again

A chord practice tab has Save Progression and Save Progression As buttons, straight after the
list of chords. Control+S and Control+Shift+S do the same from anywhere in the tab.

The first save offers a name made from the key, the number of measures, the level and the setting
for chords from outside the key, for example `Am-60-intermediate-occasional`. Change it to anything
you like. The name you save under becomes the name of the tab, and the Metadata list says
"Saved as" with the name, or "Not saved".

Progressions are saved as ordinary files in a folder, Unstrung\Progressions in your Documents folder
unless you choose another in File, Settings, General. Because they are ordinary files, they can be
copied, backed up and shared, and sub folders made in the Save dialog or in Explorer are kept.

To open one, choose Open Saved Progression from the Tools menu (Control+Shift+O), or the button of
the same name at the top of the Chord Practice dialog. The folder is shown as a tree: up and down
arrows move, right and left open and close a folder, a letter jumps to the next name starting with
it, and Enter opens the progression in a new tab. A file that cannot be opened is listed after the
tree with the reason.

Only the progression is saved: its key, time signature and chords. Tempo, the metronome and the
number of times to play are not. A progression opened from the Chord Practice dialog uses the
playback settings in that dialog.

### Edit a progression, or write your own

Edit Progression, beside the Save buttons, opens a dialog with the progression's measures as a
list, one chord each. Arrow to a measure and press Enter to choose its chord. With the chord field
empty, the down arrow lists the chords of the key, each with its scale degree. Typing searches every
chord in the chord library. A chord from outside the key is marked as such but can still be chosen.
Enter takes the chord and goes back to the measure in the list.

In the list of measures, Delete removes a measure, Control+I inserts an empty one after it,
Control+D duplicates it, and Alt with the up or down arrow moves it. There are buttons for each of
these as well. The dialog also sets the key and time signature. Applying the changes replaces the
progression in the same tab.

Create Progression by Hand, in the Tools menu and in the Chord Practice dialog, opens the same
dialog with one empty measure.

A tab with changes that have not been saved says "unsaved changes" in its name, and asks whether to
save them before the tab is closed or Unstrung is quit. A progression that has just been generated
and never saved is not asked about.

### The seed is gone

The seed field in the Chord Practice dialog and the Copy Seed Information button are removed. A seed
only rebuilt the same progression while the way progressions are generated stayed exactly the same,
and 0.4.1 already changed that. A saved progression keeps its chords, so it stays the same whatever
changes in later versions. Seeds from earlier versions can no longer be entered.

### Rows of buttons read one at a time

Where several buttons sat together, such as Previous Measure, Next Measure, Start of Measure and
Restart, a screen reader in browse mode treated them as one line: Control with the down arrow read
every label at once. Each button is now its own line, while they still appear side by side on
screen. This applies everywhere in Unstrung that buttons are grouped.

### Installing

**Unstrung Setup 0.5.0.exe** is the installer, and puts the `unstrung` command on your path.
**Unstrung 0.5.0.exe** is a portable build that runs without installing.

Windows only, as before. Unstrung is an Electron app and should run on Mac and Linux, but I only
have a Windows laptop to build and test on. See Clone and Run in the README to run from source.

## Unstrung 0.4.1 - Loop counts and fewer held chords

Published 2026-09-17.

Two fixes to playing a passage over and over, which is what most practice is.

### The play count did not start again when you changed it

In Chord Practice, setting the number of times to play to 0 plays until you stop it. Change that to
a number afterwards and the count carried on from wherever the run had already got to. Ask for 10
plays after going round a dozen times and the run was already past 10, so it stopped at the end of
the play in progress.

A new number now starts the count again at play 1 of that number, and the music carries on from
where it is rather than stopping or going back to the top. Press B and it says "play 1 of 10".

The Audio Track panel already did this, and still does: changing how many times to play the
selected measures takes you back to the start of the selection at play 1.

### Fewer chords held for a second bar

Chord Practice sometimes holds a chord for two bars, because that is how real songs are written.
The chance of it was set per level and applied bar by bar, so a long progression got the same
share of held chords as a short one, and many more of them. At beginner level a 120-chord
progression came with about 18 bars repeating the chord before them, roughly one change in seven.
The point of the practice is changing chord.

Every level's chance of holding a chord is now about half what it was: beginner 25% to 12%,
intermediate 15% to 7%, advanced 10% to 5%. A 120-chord beginner progression now gets about 9 held
chords. An 8-chord progression still gets one about two thirds of the time, which is what keeps a
two-bar chord sounding idiomatic rather than absent.

One consequence: a progression code saved or shared before this release now gives different
chords. The code carries the same seed, but the held chords fall differently, and that changes what
is drawn after them.

### Installing

**Unstrung Setup 0.4.1.exe** is the installer, and puts the `unstrung` command on your path.
**Unstrung 0.4.1.exe** is a portable build that runs without installing.

Windows only, as before. Unstrung is an Electron app and should run on Mac and Linux, but I only
have a Windows laptop to build and test on. See Clone and Run in the README to run from source.

## Unstrung 0.4.0 - Bass samples, spoken chord names, and a lot of re-reading

Published 2026-08-18.

This release covers everything since 0.3.0. Two things you can hear, and a lot of reading that was
wrong or missing.

### The octave below the guitar

Nothing below E2 had a sample, E2 being a guitar's own lowest note. Every bass track in every file
I have failed to build outright, and so would a guitar in any drop tuning. Across the songs tested
that was 1735 unplayable notes. It is now 31, all of them on one Hammond organ part.

The seventeen notes from B0 to D#2 come from
[Black And Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses), by the
same creator as the guitar samples, released under the same CC0 licence and recorded the same way.
Together the two libraries cover every semitone from B0 to D6. That reaches the low B of a
five-string bass and every drop tuning down to drop A.

Each pitch is covered by one instrument only, chosen by pitch and nothing else, so a bass line
crossing E2 changes timbre there. Covering the range twice would be three times the samples and
would mean deciding what kind of instrument a track is before it could be played at all.

The samples are now about 397 MB, so the installer is larger than it was.

### Spoken chord names, in two voices

Chord names are spoken from recordings shipped with Unstrung rather than synthesized on the machine
running it, which is what makes them work in an installed build. Every chord the library can show
has one, in two voices: **Settings → General → Chord voices** chooses between Zira and David, and
sets the volume.

Names are spoken in Chord Practice, on the last beat of the measure before the chord arrives, and in
the Chord Library before a chord is played. Speaking them in Chord Practice is now a checkbox on the
progression tab rather than only a choice made in the dialog.

### What the files were already saying

A survey of 11 Guitar Pro 8 files across 56 tracks, none of which can be included here, settled a
run of assumptions. Most of this is information that was in the files all along and never reached
the reader.

**Section names ride on the measure heading**, beside the chord symbols, so a hundred numbered
measures now say which is the chorus:

    Measure 13 - Guitar Solo 1
    Measure 22 - Verse 1 - chord symbol C/G at beat 1

Some files write a section name as text on a beat instead of marking it on the bar. Ripple does
this and marks nothing, so its Intro, End Intro and Outro were invisible to heading navigation.
Text that names a section is lifted onto the heading, on every track, keeping its beat where it
does not fall on the first one. It is fenced so that a tuning instruction, an amp setting, or a
file storing its lyrics as beat text are not mistaken for structure.

**Lyrics lead each measure**, one line per singing part, on every track rather than only the one
carrying them. Guitar Pro stores a syllable per note, so they are joined back into words.

**Chord symbols sit on the measure they govern**, with the beat they start on, rather than hanging
off whichever note the file anchors them to. A D governing four measures used to arrive as a
footnote to one eighth note of the first.

**Each track lists the chords it uses**, in a collapsed region, ordered by how much of the track
each accounts for.

**Percussion tracks name their instruments.** A kick drum and a hi-hat read "A#0; G#-1" before,
which is not what the file says and not something a player can act on.

**Tuplets were reported at the wrong duration.** Three sixteenth-note triplets take the time of two
sixteenths, so calling each a plain sixteenth note misstated the note and the bar around it.

**Stroke direction now comes from the file alone.** It was being inferred from the order a beat
lists its notes, which is not a signal: two exports of the same song list 30 of its beats in
opposite order, so the same music read as up strokes from one and down strokes from the other.
Where the file says nothing, nothing is said, which is what a sighted player reads off the tab.
Playback was also inverted against Guitar Pro's own meaning of a downstroke, and ignored the brush
speed the file asks for.

Also: let ring is marked at the ends of each run, beat text is given verbatim, repeats and alternate
endings ride on the measure heading, the Chords Used list no longer shows one chord twice under two
spellings, sung notes are given as pitches rather than as string and fret, and the song summary
reports a tempo that changes and a swung feel.

### Fixes

**Form controls on a second audio track page had no labels.** The page built its controls with fixed
ids, which is correct until two are open at once. Then the ids collide, and one page's controls
announce as "checkbox, not checked" with nothing to say what they do, while the other page reads
each label twice. Ids are now unique per control. An audit walks every control, button and dialog
in the document and reports anything without a name.

**The window title names the current tab**, so asking a screen reader for the focused window says
which song is in front rather than only "Unstrung".

**The Track summary says where a part comes in.** The bass on Wish You Were Here is silent until
measure 29, and the note count alone gave no way to tell a quiet opening from a track built wrong.

**The Chord Practice dialog resets each time it opens.** A seed left behind from an earlier
progression silently overrode the key, level and length chosen beside it.

**A shape that does not sound every note of its chord says so**, under the notes it qualifies:
"Leaves out the fifth (G)." The open C7 is x32310, which has no fifth in it anywhere. 448 of the
2061 shapes in the library leave something out.

**Chord Library selections** no longer survive a change of search while being invisible and
unplayable, and the Settings panel no longer reads its own documentation aloud on opening.

### Installing

**Unstrung Setup 0.4.0.exe** is the installer, and puts the `unstrung` command on your path.
**Unstrung 0.4.0.exe** is a portable build that runs without installing.

Windows only, as before. Unstrung is an Electron app and should run on Mac and Linux, but I only
have a Windows laptop to build and test on. See Clone and Run in the README to run from source.

## Unstrung 0.3.0 - Chord Practice

Published 2026-08-14. The GitHub release was deleted on 2026-10-02; the tag v0.3.0 remains.

### Chord Practice

A new tool for practising chord changes. **Tools → Chord Practice** generates a chord
progression to play along with, and its audio track, in one tab.

You choose a key, an experience level, a time signature, a tempo, and how many measures. The
progression is generated fresh each time from weighted rules about how chords tend to move in a
key, so it is different every time but still goes somewhere rather than wandering.

**Only chords you can play.** Each level is tied to what is actually fretted: beginner is open
position, intermediate allows barre shapes and sevenths, advanced goes as far as extensions and
chords the library has no fingering for. A chord with no acceptable shape in the chosen key is
never offered. Open position does not cover all twelve keys, so a key it cannot support is
refused outright and the keys that do work are named.

**Chords from outside the key**, at three settings, because songs rarely stay strictly inside one.
Secondary dominants resolve to the chord they point at, and chords borrowed from the parallel minor
stand in for the diatonic chord of the same position.

**The tab** lists the metadata, then each distinct chord once with its fingering and notes, then
the progression itself as plain chord names, then playback. Playback works exactly as audio track
playback does, key for key: space, arrows to move by measure, B for where you are, M for the
metronome, S and F for tempo. Repeats, and a count-in before the first pass or before every one.

**Spoken chord names.** Optionally, the name of the next chord is spoken on the last beat of the
measure before it, at a volume you set. On Windows the names are rendered to audio so they land
exactly on the beat rather than being started on a timer and hoped for.

**Seeds.** Every progression reports a seed carrying its key, level, borrowing, length and time
signature. Paste one back and you get that exact progression, whatever else the dialog is set to,
so a progression worth practising can be written down or passed to somebody else. There is a
button to copy it.

### Fixes and tidying to what was already here

A good deal of this release is the rest of the app catching up.

**Chord names were spelled wrongly.** C sharp minor was listed as C#, E, Ab where it should be
C#, E, G#. The pitches were always right, so nothing that compares notes could catch it; the
names were wrong. Chord tones are now spelled as their chord requires. C sharp major, C augmented
and 7b5 chords were all affected.

**Notes are listed from the root.** F sharp minor read "C#, F#, A" — the right notes in an order
nobody builds a shape from.

**A voicing whose lowest note is not the root now says so**, and says which string to mute. A B
minor barred across all six strings sounds Bm/F#, which is a real way to play it and was silently
labelled as plain Bm. One voicing in five is affected.

**Chord Library**: a Playback heading after the search results, so a long list of results is one
jump from the play button, with the chords to be played listed in order ahead of it. The status
line follows the search instead of reporting whatever opened the library.

**Frets to Chord** clears the fretboard when reopened, rather than starting on the last shape.

**Audio track playback**: pressing B while a range of measures is selected now reports against the
selection — "measure 17 of measures 7 through 21" — rather than against the whole song. Asking the
same question twice now answers twice; a repeated answer used to go unspoken. Number fields no
longer swallow the transport keys.

Both kinds of playback now share one scheduler, which is what keeps them behaving the same.

## v0.2.0 - Audio tracks, chord library, and screen reader settings

Published 2026-08-05. The GitHub release was deleted on 2026-10-02; the tag v0.2.0 remains.

unstrung 0.2.0 is a large step up from 0.1.1. The headline is that unstrung can now
generate audio you can play along to, using real recorded guitar samples rather than a
synthesizer. There is also a chord library, tools for looking chords up in both
directions, and a set of settings and help documents written specifically for screen
reader users.

Windows only for now. There is an installer and a standalone portable exe below. As an
Electron app it should run on Mac and Linux from source; see Clone and Run in the README.

### Audio tracks

Any guitar track in a parsed file now has a Create Audio Track button, which opens the
track in its own tab and lets you play it.

- Tempo in beats per minute, from 15 to 300, which scales the song's own tempo changes
  rather than flattening them.
- Play all measures or pick a range, repeating from 1 to 50 times, or until you stop it.
- A metronome overlay, with a measure of clicks counting you in the first time through,
  and optionally before every repeat.
- Keyboard control while playing: space pauses, the arrow keys move by measure and
  restart, b says where you are, m toggles the metronome, s and f change the tempo.
  Buttons do the same moves, so nothing is keyboard only.

The audio comes from Black And Green Guitars by Karoryfer Lecolds, recorded by Brian
Wood and released under CC0. unstrung ships 430 recordings of a green Gretsch
Anniversary: three volumes of every note and up to four separate takes at each volume,
so a repeated note uses a different recording each time. That is most of the download
size, and it is bundled rather than fetched so nothing depends on a server years from
now.

### Chords

A chord library of 564 chords and 2,061 fingerings, under Tools. Every fingering is
re-derived from its fret positions and checked against the chord's interval formula
before it ships, so the seed data's real errors do not reach you. You can search by
name, filter by root, type and genre, and hear any fingering strummed.

Frets to Chord works the other way round: describe what each string is doing and it
names the chord. It has a tuning selector, and outside standard tuning it says plainly
that the stored fingerings do not apply, since those are standard tuning only.

Tools also has Listen to Guitar Samples, for hearing individual notes.

### Reading a song

The measure listing now names a chord where the notes unambiguously spell one, instead
of listing every string and fret. A beat reads as "Em7/D (G6/D), strings 1 through 4, up
stroke" rather than four string and fret pairs. Names come from the pitches sounded, so
a capo or an altered tuning makes no difference, and a second reading is given in
parentheses where the notes genuinely spell two chords. Beats that do not spell a
complete chord are still listed string by string, since a part chord needs telling that
way.

A track's tuning is now worked out from the pitches rather than read from the file's
label, which is often empty. A non-standard tuning is named along with how far each
string differs from standard.

### For screen reader users

- A Screen Reader tab in Settings, with an option to shorten each beat description once
  you know the chord shapes, and an option to collapse expanded sections when you leave
  a tab, which avoids waiting on the screen reader when you come back.
- A Screen Reader Users document under Help, gathering in one place the things worth
  knowing: that explanatory text sits beside controls and is easy to miss when tabbing,
  why the playback keys need focus mode and what goes wrong if you leave it on, and how
  to get around the tabs and a song.
- Help also has What is Unstrung and Feedback. All three are dialogs, so nothing is left
  open among your song and playback tabs.

### File menu

Recently opened files, and a Settings dialog with General, Files and Screen Reader tabs.
Settings covers the default folder for Open File, clearing recent files, and removing
files from the list that no longer exist.

### Fixes

- Entering a song tab took several seconds. A track's measures now sit behind a
  collapsed disclosure built only when opened, which took one panel from 221 exposed
  nodes to 19.
- Dense tracks crackled, because every note was scheduled at once. Notes are now
  scheduled in a rolling window, cutting a worst case from 2,198 live sources to 281.
- Two saves of the settings file landing together could corrupt it, which silently
  discarded the recent files list and every setting. Saves are queued and written
  atomically.
- The same file could appear twice in recent files when opened by a differently spelled
  path.
- Links written without a path, such as the one to claude.ai in the About dialog, closed
  the dialog and opened nothing.
- Ctrl+Tab stopped working when the Tabs menu was removed; it is handled directly now.

### Known limitations

- Bass tracks cannot be generated. The samples stop at E2 and a bass reaches a full
  octave lower. When you try, unstrung names the measures it could not play rather than
  leaving them out quietly.
- Chord library fingerings are for standard tuning only. Chord naming is not.
- The installer is unsigned, so Windows will warn about an unrecognised publisher.

## v0.1.1

Published 2026-07-20. The GitHub release was deleted on 2026-10-02; the tag v0.1.1 remains.

### Download

Two options below — pick whichever suits you:

- **`Unstrung Setup 0.1.1.exe`** (installer, recommended) — installs to your user profile, adds Unstrung to your PATH so you can run `unstrung` from a terminal, and creates a Start Menu shortcut. Starts almost instantly.
- **`Unstrung 0.1.1.exe`** (portable) — no installation, just run it. Re-extracts to a temp folder on every launch, so it's noticeably slower to start (a few seconds) and doesn't get a PATH entry or `-h`/`--help` terminal output.

Note: neither build is code-signed, so Windows SmartScreen will likely show a warning the first time you run it ("Windows protected your PC"). Click "More info" then "Run anyway" to proceed.

### What's new since 0.1.0

- **Help > About dialog** — accessible modal with app info, version, supported formats, and links to the project site, license, and source, reachable from a new Help menu.
- **Command-line support** — `unstrung file1.gp file2.gp5 ...` opens each file in its own tab on startup, just like using Ctrl+T. `unstrung -h` / `--help` prints usage info (works from the installer build and from a dev checkout; not from the portable build's console output, a known Windows/NSIS limitation).
- **Installer** — new NSIS installer alongside the portable build, adding/removing Unstrung from your PATH on install/uninstall.

### What it does

- Opens Guitar Pro and similar music notation files via the File menu (Ctrl+T)
- Multiple files open as tabs (Ctrl+Tab / Ctrl+Shift+Tab / Ctrl+W to navigate)
- Displays song summary, track details, and a measure-by-measure breakdown of notes and playing techniques (hammer-ons, bends, slides, harmonics, etc.)
- Synthesizes and plays back audio for the active file
- Built with semantic HTML and ARIA throughout for screen reader use (developed and tested with NVDA)

## v0.1.0 - Initial proof of concept

Published 2026-07-20. The GitHub release was deleted on 2026-10-02; the tag v0.1.0 remains.

Initial proof-of-concept release of Unstrung, an accessible song file inspector built for screen reader users.

### Download
Download `Unstrung 0.1.0.exe` below. It's a portable build — just run it, no installation needed.

Note: this build isn't code-signed, so Windows SmartScreen will likely show a warning the first time you run it ("Windows protected your PC"). Click "More info" then "Run anyway" to proceed.

### What it does
- Opens Guitar Pro and similar music notation files via the File menu (Ctrl+T)
- Multiple files open as tabs (Ctrl+Tab / Ctrl+Shift+Tab / Ctrl+W to navigate)
- Displays song summary, track details, and a measure-by-measure breakdown of notes and playing techniques (hammer-ons, bends, slides, harmonics, etc.)
- Synthesizes and plays back audio for the active file
- Built with semantic HTML and ARIA throughout for screen reader use (developed and tested with NVDA)
