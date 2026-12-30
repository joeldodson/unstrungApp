# unstrung Features

Prompter's Note: This file was initially written by Claude.
I've lightly edited some areas and some sections are all human written.
There is still a lot that smells like AI writing though.
But it is accurate and has good details, I decided to leave it as is.

The user interface (UI) for unstrung is very accessible and, I think, intuitive.
You might want to simply try it and arrow around in the features when you use them.
If you have not yet, spend a few minutes skimming the [Introduction to unstrung](/unstrung/docs/introduction/).
It might help to understand the features and why they exist as they do.

This document describes everything unstrung does, in detail.
It starts with the platform, the window and the unstrung menu, and how media controls work.
After that it follows the menu, with a section for each item or submenu, in the order the menu lists them.
It doesn't assume a musical background, and it explains music terms the first time they come up.
For more on notes, scales and the parts of the guitar, read [Notes and Scales on the Guitar (opens in new tab)](/articles/notes-and-scales-on-the-guitar/).

## Platform is a Feature

As noted elsewhere, unstrung started as an Electron-based desktop app.
It was designed to be downloaded and installed.
I chose Electron for its web-based core and tight control over components and their versions.
Building an Electron app you know exactly what you are using, it's all packaged and installed with your own code.
It's a lot of work though to get into app stores and support multiple platforms, even only Windows and macOS.

As noted in the [Introduction to eyesunstrung](https://eyesunstrung.vip/articles/introduction/), Claude assured me almost all of unstrung would run in a browser.
So I did a complete redesign with the goal of a single look and feel for unstrung across any platform.
My initial thought though was to still require a Chromium-based browser to still have some level of consistency.
Then I wanted to try it on a browser on my phone.
I'll keep my rantings about Apple and WebKit to myself and simply note all browsers on iOS are effectively Safari (WebKit) underneath.
(I really wish Google could make TalkBack on Android less laggy, I'd switch.)
The unfortunate reality is most blind people, at least in the U.S., use iOS.
So I broadened my target to browsers on iOS which indirectly opens support for Firefox on Windows, macOS, and Linux.

I initially thought I'd limit functionality on non-Chromium-based browsers lacking support for some APIs.
Claude suggested workarounds though which sounded not too bad.
And I figured if people are using those platforms and browsers, that's the experience they'd expect anyway.

To get to my point, I've mostly abandoned the comforting idea of knowing what versions of which components unstrung is running on.
I try to test features on Electron, Chrome on Windows, and Chrome on iOS.
I hope that reduces most critical bugs.
You will run into issues, be ready to try and find workarounds.
You can read later in this document, under Media Controls Integration, about challenges I've already run into with media controls on iOS, including how I was able to get something to work again.
Be flexible and patient when you run into something not working as you'd expect.
Try to find a workaround.
And look in the footer of any page on eyesunstrung.vip for how to provide feedback.

The differences between the desktop app and the web version are listed at the end of this document, under The Desktop App and the Web Version.

## The Window

unstrung is designed to be identical in both the web and desktop versions.
This window description thus applies to both.
Well, one caveat now, the desktop version does not include the eyesunstrung.vip horizontal main menu bar.

First, at a high level, after the banner and menu button, the window is split into two columns.
The left column is the open items and should be at most 20% of the width of the window.
The remaining 80% I'll refer to as the main area.
Open items are a vertically stacked list of buttons with h1 headings to what is available in the main area.
Only one open item is active at a time and its contents fills the main area.
Next to each h1 is a close button.
Navigating by h1 headings should take you to all open items and the active one should say so.
There should be no other h1 headings in the app.
Caveat, the help documents start with h1 headings and they can be opened within the unstrung app.

Browse mode, which this document mentions often, is the screen reader's reading mode.
In it, single letters move through the page, such as h to the next heading and d to the next landmark.
Focus mode passes keys straight through to unstrung instead.
NVDA switches between them with nvdaKey+spaceBar.

From the top, the window has:

- The eyesunstrung banner, with a link to the main site.
- The eyesunstrung.vip main menu bar, in the web version only.
- **The unstrung menu button,** which opens every feature.
  It's in a navigation landmark, so in browse mode d and shift+d move to it.
- **Open items.** Every song, chord progression, tool and help document you open is listed here, newest first.
  Each is a level 1 heading holding a button, followed by a Close button.
  Pressing an item's button shows it in the main area and moves you to the start of it.
  If an open item already has the same name, the new one has a number after it: Chord Recall - G major, then Chord Recall - G major - 1, then Chord Recall - G major - 2.
  In browse mode, 1 and shift+1 move from one open item to the next.
- **The main area,** showing the open item you chose.
  Its own headings start at level 2.
  A help document is the exception: it starts with its title as a level 1 heading, as on its page on eyesunstrung.vip, so 1 also stops there.
- **The status bar,** at the end of the window, where unstrung says what it has just done.
  Your screen reader reads it as it changes, and nvdaKey+end reads it again.

### Keyboard Shortcuts

If your browser doesn't support the File System Access API, they work a little differently, as described under The Desktop App and the Web Version, later in this document.

- ctrl+o: open a song file.
- ctrl+shift+o: open a saved chord progression.
- ctrl+s: save the chord progression being shown.
- ctrl+shift+s: save it under a new name.

Playback, the Metronome and the Tuner have their own keys, described in their sections.
While a song or progression is open, ? lists its playback keys in a dialog.

### Dialogs

Every dialog starts with a level 1 heading ending in "Dialog Box", such as "Settings Dialog Box".
The window title names the dialog while it's open.
escape closes a dialog.

## The unstrung Menu

Press enter, spaceBar or downArrow on the unstrung menu button to open the menu.
It works like a desktop application's menu.

- upArrow and downArrow move through it, wrapping around at either end.
- rightArrow opens a submenu, and leftArrow closes it.
- A letter moves to the next item starting with that letter.
- enter runs the command.
- escape backs out one level, and from the top level it closes the menu.
- tab closes the menu and moves on.

The menu holds these items, and the rest of this document has a section for each, in the same order.

- **Open File…** and **Recent Files,** the last ten song files you opened, are under Open File and Recent Files.
- **Chord Progressions** is a submenu: Generate Practice Progression…, Built-in Practice Progressions…, Manually Create Chord Progression… and Open Saved Progression….
- **Chords** is a submenu: Chord Library and Frets to Chord….
- **Exercises** is a submenu: Chord Recall….
- **Strumming Patterns**
- **Metronome**
- **Tuner**
- **Settings…**
- **Help** is a submenu: the help documents, Listen to Guitar Samples… and About unstrung….

An item ending in three dots opens a dialog first.
Some items are unavailable in a browser without the File System Access API, as described under The Desktop App and the Web Version.

## Media Controls Integration

Before we get into playing audio tracks from a song or playing along with a chord progression, let's discuss controlling playback.
Media controls are a universal, platform independent idea.
Most keyboards have play/pause, next track, and previous track buttons.
Headphones and earbuds might have similar controls.
For example, some support single click for play/pause, double click for "next track", and triple click for "previous track."
Those might be mapped differently depending on the application; maybe fast forward and rewind some seconds instead of entire tracks.

You'll read later in this document about unstrung's keyboard commands to control audio playback.
Those are specific to unstrung and work only when the screen reader is in focus mode, when keys are passed through to the application.
In addition to the proprietary keyboard commands unstrung has defined, media controls are also supported.

Audio track and chord progression playback is focused on measures.
You select which measures to play, and how many times to play them.
Hit the play button and the audio will begin playing.
You can pause/resume playback with the media control mechanism, or using the spaceBar keyboard command.
You can restart the progression using previous track from media control, or upArrow on the keyboard.
Media control's "next track" (in quotes because we're kind of redefining that button), or downArrow on the keyboard, moves audio to the beginning of the current measure.
An exercise works the same way, except that "next track" goes back to the start of the current chord.
Remember the keyboard commands require your screen reader to be passing keyboard input through (focus mode in NVDA) while media controls work independent of the screen reader.

If you haven't, read the section earlier in this document about Platform is a Feature.
The web-based version of unstrung, especially on mobile, has implemented media control ... creatively (some might call it a hack).
There are times it will not work, or be inconsistent.
Suppose your phone goes to sleep.
A chord progression, for example, should continue to play.
And you should be able to start and stop it while the phone is still sleeping.
I've had times though when the progression has been stopped for a while, I could not get it to start again.
Even unlocking my phone and hitting play in the browser tab would not restart the progression.
I switched to another app and listened to some audio, then back to unstrung and the progression would now play.
Since version 0.7.7, unstrung tries to notice when the sound has stopped working and start it afresh.
So first, press play in the browser tab.
It should play, or say "The sound could not start. Press play to try again."
If it says that, press play again.
If that does not work, try what I did: play some audio in another app, then come back to unstrung and press play.
Worst case you might need to close the tab with unstrung and open a new one.

## One Activity at a Time

unstrung does one thing with sound at a time.
These are the activities:

- playing a song's track
- playing a chord progression
- playing an exercise
- trying a strumming pattern
- playing chords in the Chord Library
- listening to the guitar samples
- the metronome
- the tuner

Starting one stops whichever was going, and the status bar says what stopped, such as "The metronome stopped." or "The progression stopped at measure 5."
A track or progression keeps its place, so Play carries on from there.
An exercise carries on from the start of the chord it was on.

Showing another open item also stops what you were doing, and the status bar says so.
The metronome is the exception.
It keeps clicking until you start something else, so you can read a song's measures and play them to the clicks.
A setting keeps the others going too, all but the tuner; see Screen Reader, under Settings.

## Open File and Recent Files

These two menu items open song files.
A song file is a transcription of a song, usually written as tablature, or tab: for each note, which string to play and at which fret.
Each song opens as an item in the list of open items, and you're moved to the start of it.

### Choosing a File

Choose Open File from the menu, or press ctrl+o.
unstrung reads Guitar Pro files (.gp, .gpx, .gp5, .gp4 and .gp3), MusicXML files (.musicxml and .xml), and alphaTex files (.atex).
Guitar Pro and MusicXML files are easy to find on the web.

alphaTex is the format unstrung saves chord progressions in, so a saved progression can be opened as a song as well as a progression.
As a song, it has a track and measure headings like any other song, with its file name as its title.

Recent Files, in the menu, is a submenu of the last ten song files you opened.
Choosing one opens it again.

### Song Summary

The first heading is Song Summary.
It lists what the file says about the song:

- The title, artist and album, where the file has them.
- The tempo, the speed of the song in beats per minute.
- The feel, if the song is swung or shuffled, described under Feel, in Strumming Patterns.
- The number of bars, another name for measures, the short groups of beats a song is divided into.
- The time signature, such as 4/4, where the first number is the beats in a measure.
- The key signature.
- The number of tracks.
- Notes and Instructions, where the file has them, each a collapsed section.

The key signature is given as a key: "A minor" where the file marks the key as minor, and the major key alone, such as "C", where it doesn't.
Most files are marked major whatever the song is, so "C" names the signature, no sharps or flats, more than the key.
Where the tempo, time signature or key signature changes later in the song, the summary says so.

Notes and Instructions are writing kept in the file, such as a progression's notes and instructions, described under Notes and Instructions for a Progression.
Guitar Pro files can have them too.
Each is shown as Markdown, as a progression's are, but its headings are two levels higher, since they sit under Song Summary's level 2 heading: five number signs make a level 3 heading, and six make a level 4.

### Tracks

A track is one instrument's part.
unstrung lists only the guitar and bass tracks of a song, since those are the only instruments it has recordings of.
Voice, keyboards, drums and other parts are left out, and the summary says how many.
A MusicXML part that names no instrument is listed if it's written as tablature, and its instrument is given as none named in the file.
The words of a vocal part are still read, and shown with every listed track's measures.

After the Song Summary, each track has a level 2 heading with its number and name, such as "Track 1 - Acoustic Lead".
After the heading is a list of the track's instrument, tuning, capo and chord symbols.
The tuning is spelled out note by note, with its name when the file gives one.
A capo is a clamp across the strings at one fret, and the list says which fret, or None.

The last item of the list is **Chord Symbols,** a collapsed section with the number of chords.
A chord symbol is a chord name printed over the music, such as G or Am7.
Inside the section, each chord the file prints over the track is listed once, collapsed, in the order it first appears, with how many times it's printed.
Where the file gives a chord diagram, its fingering is shown; otherwise the fingering comes from the chord library.
The voicing is given with it, such as "default voicing" or "voicing 3", unless the file's fingering isn't in the chord library or the track is in another tuning.
A voicing other than the default is said after the chord's name as well.
A track the file prints no chords over says so.

After the list is a collapsed section, **Measures and Playback,** with the number of measures.
It holds the settings and controls for playing the track, described under Playing a Track, and then the measures.
It's collapsed because a song can run to hundreds of lines.
Expand it when you want the detail or want to play the track.

### Measures

The Measures heading is level 3, with the number of measures.
Each measure is a level 4 heading with its number, the section it starts if any, its repeat marks and its chord names, such as "Measure 1 - Intro" or "Measure 4 - chord C".
A section is a part of the song the file names, such as Intro, Verse or Chorus.

In a track whose file marks sections, each section has a level 4 heading with its name and measures, such as "Chorus, measures 9 to 16".
Its measures are level 5 headings under it, so 4 moves from section to section and 5 from measure to measure.
Measures before the first section, often a pickup or a count-in, are under a level 4 heading of their own, such as "Before the first section, measures 1 to 2".
The first measure of a section still names it, as in "Measure 9 - Chorus - chord G".
A track whose file marks no sections has its measures at level 4.

Under the heading are two buttons, Play and Add, described under Practicing Measure by Measure.
Then come the lyrics sung over the measure.
Then each beat is described: how long it lasts, the strings and frets played, how the strings are struck, and techniques such as slides, bends, vibrato, harmonics and let ring.
For example, "eighth note, string 5, fret 2".

Some files write a second part with its own rhythm on the same staff, called a voice, such as a bass held under the picking in a fingerstyle arrangement.
Each voice after the first is one line, after the lyrics and before the beats.
It starts "Voice 2" and gives each note with the beat it falls on, for example "Voice 2: half note, string 6, fret 3, at beat 1; half note, string 6, fret 3, at beat 3".
The beats that follow are the first voice.

### Chords in Measure Headings

A measure heading gives the chords the file prints over it, as sheet music does.

- "chord C" means the file prints a C at the start of the measure.
- "continues C" means the measure prints no chord and the last one printed was C.
- "continues C, chord G at beat 3" means a G is printed partway through, and "during beat 4" is for one printed between beats.

A chord continues only to the end of its section.
A new section names no chord until the file prints one in it.

A printed chord gives the harmony, and the notes of the measure don't need to spell it: a melody can stray from it.
unstrung doesn't work chords out from the notes, so a heading names no chord where the file prints none.
The chords come from the file only.
If a file prints the wrong chords, or stops printing them partway through a song, unstrung can't correct it.
Look for a better transcription of the song.

Inside a measure, a beat is named as a chord when it sounds three different notes or more, such as "G/B, strings 1 through 5".
A beat with fewer is listed string by string, so open strings 3 and 4 aren't called G5.
A stroke direction is given only where the file states one.

### Playing a Track

Expand the Measures and Playback section after a track's details.
It starts with the Playback Settings and Playback Controls headings, both level 3, and then the Measures heading.
From any measure, shift+3 goes back to the Measures heading, then Playback Controls, then Playback Settings.
To collapse the section, go to Playback Settings and then up one line.

One track or chord progression plays at a time, as described under One Activity at a Time.

Collapsing the Measures and Playback section stops playback.
Expanding it again doesn't restart it; press Play to carry on from where it stopped.
Showing another open item collapses the section and stops playback, unless you turn that setting off in Settings.

#### Playback Settings

- **Tempo in beats per minute,** from 15 to 300.
  It starts at the tempo the file gives, or 60 if the file gives none.
  A tempo you set stays until the song is closed.
- **Speak the next measure,** off by default.
  When the file prints no chords over the track, it's unavailable and says why.
- **Metronome,** clicks on the beats while the music plays, off by default.
- **Count in,** one measure of clicks before playing starts, on by default.
  It works whether or not the metronome is on.
- **Times to play,** from 1 to 50, and 1 by default.
- **Loop,** which plays the measures over and over until you stop, whatever Times to play says.
  It's off by default, and l turns it on and off.
- **Count in before every repeat,** off by default.
- **Number of beats to count in,** shown only while Count in before every repeat is checked.
- **Measures to Play,** a collapsed section saying which measures will play.

Speak the next measure says each measure's chords just before it, as a progression does.
It says them one beat ahead for a single chord, all of them together before a measure that changes chord partway, and "repeat" for a measure with the same chords as the one before.
The chords are the ones the file prints over the track, as the measure headings name them, never worked out from the notes.
A chord printed once carries on until the next, so measures that print none are "repeat".
The first measure of a section says its chords, even where they're the same as the measure before.
Measures before the first printed chord, and a section that prints none, say nothing.
A chord unstrung doesn't know isn't said, and one it spells another way is said its way, so G#m is said "A flat minor".
The first measure's chords are said during the count-in.
With Count in unchecked, playing from the start waits one silent measure so they can be said.
The voice and its volume are set in Settings.
Turning it on or off while playing carries on from where it is.

With the metronome on, each note is timed so that its attack sounds with the click, and the pick noise recorded before it comes just ahead.
A song that starts with a pickup, a short first measure, clicks only on the beats the pickup holds: a two-beat pickup in 4/4 clicks on 3 and 4.

Before a pickup, Count in counts a whole measure, then the beats before the pickup comes in: 1 2 3 4 1 2, and a two-beat pickup comes in on 3.
A change made before the first chord sounds starts the count-in again from its first click.
That's a new tempo, the metronome, Loop, a move to another measure, the strum spacing, the guitar or the voice in Settings, or a progression's strumming pattern or feel.
With Count in unchecked, the silent measure before the first chord starts again in the same way.

When the measures have played Times to play times, playback stops and says how many times it played.
Changing Times to play while playing starts again from the beginning of the measures, with the count back at 1.
Turning Loop on while playing carries on, counting each time through.
Turning it off while playing goes on until Times to play is reached.
If that's already been passed, the time through under way finishes, then playback stops.
Times to play and Loop each keep their value when the other changes.

Count in before every repeat has no effect when the measures play only once.
Number of beats to count in runs from 1 to the beats per measure of the first measure played, and starts at all of them.
Fewer counts in each repeat with only the last clicks of the count-in, which is a shorter wait at a slow tempo.
So 2 in 4/4 clicks on beats 3 and 4, or on 1 and 2 before a two-beat pickup.
The count-in before the first time through is always a whole measure.

Inside Measures to Play is a Section dropdown, starting with Entire Song, then one entry for each section the file marks, such as "Verse 2, measures 17 to 24".
A file that marks no sections has no dropdown.
Then come the first and last measure to play.
When the measures chosen aren't the whole song or a section, the dropdown has an entry for them, such as "Measures 3 to 7".
The measures chosen are called the selection.

#### Playback Controls

The heading is followed by a reminder that ? lists the keys.

- **Play,** which becomes Pause while playing.
- **Where Am I,** which says which measure is playing, its chords, the beat, and which time through.
- **Slower, Faster and Default Tempo,** which change the tempo by 5 beats per minute, or put it back.
- **Restart Selection, Previous Measure, Next Measure and Start of Measure,** which go to the start of the selection, back one measure, forward one measure, or to the start of the current measure.

Pausing says where it stopped, such as "Paused at measure 3", whether from spaceBar, the button, headphones or a phone call.
The first time you play a track, unstrung loads its guitar samples first, says so, and then plays.

Where Am I says something like "Measure 9 of measures 7 through 21, G C@3, beat 2, play 2 of 3".
The measure is counted against the selection when it isn't the whole song.
The chords are the ones the file prints, carried on from earlier measures as the measure headings carry them, and written as the progression editor writes them.
They're left out where the file prints none.
The beat follows the measure's own time signature.
Times through are "play 2 of 3", or "play 5" while Loop is on, and nothing when the measures play once.

After the buttons, unstrung says what it has done when you ask.
A collapsed section, About the Audio Track, gives how many notes the track has, how long it is, and its tempo.

#### How a Track Sounds

A guitar track plays one of two guitars, the green Gretsch or a steel-string acoustic, whichever you choose in Settings.
The green Gretsch is an electric guitar, and the one you hear unless you change it.
A bass track plays the bass.

unstrung plays exactly the notes the file writes.
Tab often prints a chord over a single bass note and leaves the rest to the player, and unstrung plays that bass note alone.
The chord is in the measure heading and the track's Chord Symbols, so you can strum it yourself if that's what the tab means.

Each string rings until it's played again, or until a muted note, written x, on that string stops it.
A muted note stops whatever its string was ringing, as damping it with the hand does.
So a muted strum, called a chuck, cuts off the chord before it, and strings it doesn't touch ring on.
On the Gretsch you hear the string being let go, a short quiet sound.
There are no recordings of that for the steel-string or the bass, so a muted note there is silent.

Where the file marks them, these are played differently from picked notes:

- **Hammer-on,** where a finger comes down on a higher fret to sound the next note.
  The Gretsch plays recordings of hammer-ons.
- **Pull-off,** where a finger leaves the string to sound a lower one.
  There are no recordings of pull-offs, so the note is played without the sound of the pick at its start.
  A note slurred to the same fret is played this way too.
  So are hammer-ons on the steel-string and the bass.
- **Staccato,** a note cut short.
  The Gretsch plays recordings of staccato notes, and the steel-string and the bass stop the note halfway through its written length.

Accented notes are played half as loud again as the notes around them, and heavy accents louder still.
Loudness otherwise comes from the dynamics the file writes, its markings for how loud to play.

On the Gretsch and the bass, most notes were recorded several times over, and a repeated note plays a different recording each time, as it does when a person plays it.
The steel-string has one recording of each note at each loudness, so a repeated note there sounds the same.
But it was recorded string by string, so the same note sounds different on another string, as it does on a real guitar.
A track plays the same recordings each time through, so a passage you repeat sounds the same.

A song the file marks as swung or shuffled is played that way, measure by measure, wherever the file marks it.
With triplet eighths, the feel Song Summary calls "triplet eighths (swung)", each pair of eighth notes is played long then short.
The second comes two thirds of the way through the beat instead of halfway.
Triplet sixteenths do the same to each pair of sixteenth notes.
The dotted and Scottish feels play their pairs as a dotted note and a short one, or the other way around.
Notes written as triplets, and eighth notes that don't fall in pairs on the beat, are played as written.
The metronome and the count-in still click on the beats.
Feel, in Strumming Patterns, describes each feel.

#### Practicing Measure by Measure

This is for learning a song a measure at a time.
Read a measure, listen to it until you have it, then add it to the measures you're learning, and so on.

Each measure has two buttons under its heading.

- **Play measure 5** plays that measure on its own, as many times as Times to play says, or until stopped if Loop is checked.
- **Add measure 5 to selection** changes the selection and says what the track now is, for example "Audio track is now measures 1 through 5."

Play measure leaves the selection as it is, and remembers where the track had got to.
While the measure plays, the button is named Stop measure 5, and pressing it stops the measure.
Press Play measure 5 again to hear the measure from its start.

Add measure works like this:

- If measure 5 is outside the selection, the selection stretches to include it.
- The selection is always one run of measures, so adding measure 5 to measures 1 to 2 gives 1 to 5.
- If measure 5 is already in the selection, the selection becomes measure 5 alone, and unstrung says "Selection started over. Audio track is now measure 5."

That's how to start over from one measure, including from the whole song, which is the selection to begin with.
Adding the old first and last measures back undoes it.
Add doesn't play the track; press Play when you're ready.
Anything playing stops.

In focus mode, enter presses the measure button you're on, as it does in browse mode.
spaceBar doesn't, because it's the track's play and pause key.

Two things can play here: the track, which is the selected measures, and a measure on its own.
Play, the playback keys and media keys belong to the track.
A measure's own button belongs to the measure.
The one exception is spaceBar while a measure plays on its own: it stops the measure and says "Stopped measure 5."

After listening to a measure on its own, Play goes back to the track, from where it was.
So do spaceBar, media keys, Restart Selection, Previous Measure, Next Measure, Start of Measure and their keys.
Each says where the track is as it goes back, for example "Back to the track at measure 12."
Nothing else about playing and stopping is said.
Where Am I says "Measure 5 on its own" while a measure plays on its own.

For example, with Loop checked:

1. Press Play measure 1 and listen until you have it.
2. Press Add measure 1 to selection.
3. Read measure 2, press Play measure 2, and listen until you have it.
4. Press Add measure 2 to selection.
5. Press Play to hear measures 1 and 2 together.

Play measure starts from the beginning of its measure, and Play after Add starts from the beginning of the selection.
Each counts in if Count in is checked.
The tempo stays as you set it.

#### Playback Keys

While your screen reader is in focus mode, these keys control playback.
They work while focus is anywhere in the song, on a button as well.
They don't work on the unstrung menu button or in the list of open items, where spaceBar and the arrows do what they do there.
? lists them in the Playback Keys dialog.
The dialog has a link to this document, which closes the dialog and opens this document.

- spaceBar: play and pause.
- leftArrow: back one measure.
- rightArrow: forward one measure.
- downArrow: back to the start of the current measure.
- upArrow: back to the start of the selection, counting in again.
- l: loop on or off.
- b: say which measure is playing, its chords, the beat, and which time through.
- m: metronome on or off.
- s: slower by 5 beats per minute.
- f: faster by 5 beats per minute.
- d: back to the default tempo, which is the song's own until you type another into the Tempo field.
- g: change guitar.
- ?: the list of keys.

g goes to the next guitar, and says its name.
There are two, the green Gretsch and the steel-string acoustic, so pressing it again goes back.
It changes Guitar in Settings, so everything else you play uses that guitar as well.
On a bass track it changes nothing, because there's only one bass.

## Chord Progressions

A chord progression is a series of chords played one after another.
Most songs are built on one.
unstrung plays a progression for you to play along with.
Each measure has one chord or more, strummed with the progression's strumming pattern, with a metronome and, if you want it, the next measure's chords spoken.

The Chord Progressions submenu has four items:

- **Generate Practice Progression…** makes a progression for you from a few choices.
- **Built-in Practice Progressions…** opens one of the practice progressions that come with unstrung.
- **Manually Create Chord Progression…** starts an empty one for you to fill in.
- **Open Saved Progression…** opens one you saved.

### Generate Practice Progression

The Chord Practice dialog asks for these.

- **Experience level.**
  Beginner uses open chords only, the chords played near the headstock with some strings left open.
  The exception is F, which is played as the small F on four strings, not the full barre.
  Intermediate adds barre chords, where one finger presses several strings at once, and seventh chords.
  Advanced adds extended chords and chords borrowed from other keys.
- **Key,** the set of notes and chords a song is built around, named after its home note, such as C major.
  Only keys with enough chords playable at the chosen level are listed.
- **Chords from outside the key:** stay in the key, occasional or frequent.
  These are mostly chords that lead into the next one, such as D7 before G in the key of C, and chords borrowed from the minor key.
- **Beats per measure** and **Note value that gets one beat,** the two numbers of the time signature.
  The tempo counts beats, so the lower number doesn't change the speed: 6/8 at 90 is ninety eighth notes a minute.
  The lower number is a list of 1, 2, 4, 8 and 16, the note lengths music is written in, and starts on 4.
- **Strumming pattern,** from the patterns for the time signature, described under Strumming Patterns.
  It starts on Down Only, and the list changes when the time signature does.
- **Feel,** Straight by default, described under Feel, in Strumming Patterns.
- **Tempo in beats per minute,** from 15 to 300, and 60 by default.
- **Number of measures,** from 2 to 256.
- **No chord held over into the next measure,** checked by default.
  The chord then changes on every measure, which is what practicing changes needs.
  Chords with the same root count as the same chord, so G7 never follows G.
  Unchecked, a chord is sometimes held for two measures, as in most real progressions.
- **Times to play,** from 1 to 50, and 1 by default.
- **Loop,** checked by default, which plays until you stop, whatever Times to play says.
  A progression opened from a file or made in the editor starts with Loop checked too, while a song's track starts with it unchecked.
- **Count in before every repeat.**
  Once that's checked, Number of beats to count in sets how many beats each repeat is counted in with, from 1 to the beats per measure.
  It starts at the beats per measure, and goes back to it when Beats per measure changes.
- **Metronome.**
  Each strum is timed so that its attack sounds with the click, and the pick noise recorded before it comes just ahead.
- **Speak the next measure,** checked by default.
  The next measure's chords are said just before it starts, as described under Playing a Progression.
  The voice and its volume are set in Settings.

Press Generate Progression.
The progression opens as a new item in the list of open items.

### Built-in Practice Progressions

Built-in practice progressions, BiPPs, come with unstrung.
Each is about twenty minutes of practice changing between chords, for a beginning or advanced beginning player.

A BiPP is made of sections, and each section uses three or four chords.
The chord changes on every measure, and a section has every change between its chords, in both directions, once each.
Three chords take six measures, as in G C D C G D, and four chords take twelve.
When a section starts again, its last chord changes back to its first, and that's one of the changes.

Each section is played over and over for four to six minutes, at 50 beats a minute, with a downstroke on each beat.
A BiPP of three-chord sections has five of them, each played 9 times, and lasts 21 minutes 36 seconds.
The Blues chords BiPP has four three-chord sections, each played 11 times, and lasts 21 minutes 7 seconds.
A BiPP of four-chord sections has four, the first and third played 5 times and the second and fourth 6 times, and lasts 21 minutes 7 seconds.

The BiPPs are in three levels, and within a level they're grouped by key.

- **Level 1, open major and minor chords:** G, C, D, A, E, Am, Em and Dm.
- **Level 2, sevenths:** adds D7, G7, A7, B7, E7, C7, Am7 and Em7.
  Its Blues chords BiPP practices the seventh chords of the blues in A, E, G and D.
- **Level 3, F and Bm:** adds those two barre chords, the first ones most players learn.
  F is played as the small F on four strings, not the full barre.
  To practice the full barre, change F's voicing in the progression editor.

Choose Built-in Practice Progressions… from the Chord Progressions submenu.
The dialog starts with a collapsed group, How Built-in Practice Progressions Work, which explains them in a few lines.
After it comes a collapsed group for each level, which says how many progressions it holds.
Expand a level, and it has a list of buttons, one for each progression.
Each button names every chord the progression uses and how many chords are in each section, such as "Chords: G, Am, C, D and Em, 3 per section".
The chords are in alphabetical order, starting from the key's root, so you can tell which progressions use the same chords.
Press a button to open that progression.
The next time the dialog opens, it's on the progression you opened last.

A BiPP opens as a new item in the list of open items, as if unstrung had generated it for you.
It's named after the BiPP's level and key, such as "Practice - Level 1, Key of G, 3 chords".
It isn't saved as a file, but it isn't marked as having unsaved changes until you edit it, so you can close one you've only played without being asked to save it.
Play using play order is checked, so it plays each section its number of times, one after another.
Loop is unchecked and Times to play is 1, so it stops at the end.
Its notes list the sections, each with its chords in the order they're played.

You can change the tempo, the strumming pattern and the rest, or edit it as you would any progression.
At a slower tempo it takes longer, since each section is still played the same number of times.
To stay on one section, uncheck Play using play order, choose the section from the Section dropdown in Measures to Play, and check Loop.
Save Progression asks for a name and a place, and offers the BiPP's name.

A progression has a single key, and any chords from outside it are marked as outside the key.
That goes by the notes of the voicing played, so a chord can be outside the key in one voicing and not in another.
In C major, B7sus4 is in the key in its default voicing, and outside it in voicing 2, which adds an F#.
Level 1's Key of A BiPP, which practices the change between A and E, borrows C, G and Dm.
The Blues chords BiPP is in A major too, though its chords come from several keys.

### The Progression

A progression's item has these parts.

- **Metadata:** the key, level, time signature, strumming pattern, length, its sections and play order if it has any, the cadence it ends with, how many chords come from outside the key, and whether it's been saved.
- **Notes and Instructions:** only if the progression has either, described under Notes and Instructions for a Progression.
- **Chords Used:** each different chord once, collapsed, with the fingering it's played with and its notes.
  A voicing other than the default is said after the chord's name, such as "F, voicing 3", numbered as in the Chord Library.
  Inside, the first line gives the voicing, such as "F - major, default voicing".
  A chord played in more than one voicing says them all, such as "F, default voicing and voicing 3", and inside it each one's fingering is under its voicing and the measures that use it.
- **Progression:** the measures in order, each written as the editor writes its chords, such as G D C@4.
- The Edit Progression, Save Progression and Save Progression As buttons.
- **Playback Settings** and **Playback Controls,** level 3 headings, described under Playing a Progression.

In the Metadata, the length is the number of measures and how long one time through takes at the tempo, such as "Length - 8 measures, 32 seconds at 60 beats per minute".
It changes with the tempo.
A progression with a play order of its own adds how long the whole song is, played in that order, such as "Length - 8 measures, 32 seconds at 60 beats per minute; 14 measures in play order, 56 seconds".
The strumming pattern is given by its name and its strokes, such as Old Faithful: D - D U - U D U.
A pattern unstrung doesn't have a name for is given by its strokes alone.
A progression with a feel names it after the strokes: Old Faithful: D - D U - U D U, triplet eighths (swing).
Where sections or measures have patterns of their own, described under Strumming for Sections and Measures, the line adds each section's and then the measures with their own, such as "Old Faithful: D - D U - U D U; Chorus, Eighth-Note Downs: D D D D D D D D; other patterns in measures 9 to 12".
The cadence is the chord change that ends a progression, and its name, such as authentic, says what kind of ending it is.
A progression with sections lists them in order, such as "Sections - Intro, Verse, Chorus, Bridge".
Where the play order isn't every section once, in that order, it's listed next, such as "Play order - Intro, Verse, Chorus, Verse, Chorus, Bridge, Chorus".
A section played more than once in a row says how many times, such as "Play order - Verse 20 times, Chorus 20 times".
Play order is described under Play Order, in Creating and Editing a Progression.

In Chords Used, a chord from outside the key says which key it comes from and why.

A progression with sections has its measures split by section under Progression.
Each section has a level 4 heading with its name and measures, such as "Chorus, measures 9 to 16", followed by its measures, so h moves from section to section as it does through a song's.
Measures before the first section are under "Before the first section, measures 1 to 2", as in a song.
A progression without sections is one list.
The list shows each section once, as it's made, whatever the play order.

A measure with a strumming pattern of its own says it after its chords, such as "C, strumming Boom-Chicka", and with a pattern longer than one measure which part it plays, such as "Am, strumming Folk Eight part 2".
A section with one says it in its heading, such as "Chorus, measures 9 to 16, strumming Eighth-Note Downs".
A pattern unstrung has no name for is given by its strokes.
Measures that strum their section's pattern, or the progression's, read as before.

In Progression, each measure is followed by a button, Add measure 5 to selection, which works as a track's does; see Practicing Measure by Measure.
It says what the selection now is, such as "Selection is now measures 2 through 5."
There's no Play measure button.
Open the saved progression as a song, with Open File, to go measure by measure that way.
While there are unsaved changes, the Progression heading, the item's name and the level 2 heading at the top all say "unsaved changes".

#### Playing a Progression

A progression is played by the same player as a song's tracks.
It sounds exactly as its saved file does when opened as a song with Open File.

Playback Settings has a track's settings, described under Playback Settings for a track, with three more after the tempo.
Nothing changed in Playback Settings is counted as an unsaved change, and none of it is saved.
Saving writes the progression as it was opened or last edited, with the tempo in Edit Progression.
A line after the Playback Settings heading says so.
The first time you change one of these settings after starting unstrung, the status bar says it too.
The playback keys, and the buttons under Playback Controls, don't count as a change.

- **Tempo in beats per minute,** from 15 to 300.
  It counts beats, so 6/8 at 90 is ninety eighth notes a minute.
- **Time signature,** to play the progression in another time signature without editing it.
  It starts on the progression's own, such as "4/4, as written", followed by 2/4 to 6/4, and 3/8, 6/8, 9/8 and 12/8.
  Each measure keeps its chord and takes the new number of beats, so a 4/4 progression played in 3/4 changes chord every three beats instead of every four.
  The tempo still counts beats, so a measure of 3/4 at 60 lasts three seconds.
  The Strumming pattern list changes to the patterns for the time signature chosen.
  A pattern with the same name there, such as All Down-Up, is kept, and any other becomes Down Only.
  Sections and measures with patterns of their own strum the chosen pattern instead, unless theirs still fits.
  The Time signature line in the Metadata list says what it's playing in: "Time signature - 4/4, playing in 3/4".
  Going back to the written time signature brings back the progression's pattern.
  Applying changes in the editor goes back to the written time signature too.
  It's only offered when every measure has one chord.
  Otherwise a sentence takes its place: "Time signature - 4/4. It can be changed for playback only when every measure has one chord."
  To change the time signature of a progression with several chords in a measure, edit the progression.
- **Strumming pattern.**
  Changing it carries on from where the progression is, so you can try patterns while it plays.
  It changes the progression's pattern only; sections and measures with their own keep them.
  To change the pattern that's saved, use Edit Progression, as for the tempo.
- **Feel,** described under Feel, in Strumming Patterns.
  Like the pattern, it changes while the progression plays.
  To change the feel that's saved, use Edit Progression.
- **Speak the next measure,** checked by default, where a song's isn't.
- **Metronome,** **Count in,** **Times to play,** **Loop,** **Count in before every repeat** and **Number of beats to count in,** as for a track.
- **Measures to Play,** collapsed, as for a track, with First measure to play and Last measure to play, and a Section dropdown if the progression has sections.
  A progression with sections also has a Play using play order checkbox, first in Measures to Play.

Changing Speak the next measure carries on from where the progression is.
A measure with one chord has its name said one beat before it.
A measure with several has them all said one after the other, finishing just before it starts, which may be earlier than one beat ahead.
They're said as the editor writes them, so a chord with an @ is followed by its beat: G C@3 is said "G, C, at 3".
Where there isn't time for them all, only the first is said.
A measure the same as the one before it is announced as "repeat", as long as it's in the same section and strums the same pattern.
The first measure of a section says its chords, each time it's played, and so does a measure where the strumming pattern changes.
A pattern of several measures carrying on, or starting over, isn't a change.
The first measure's chords are said during the count-in.
With Count in unchecked, playing from the start waits one silent measure so they can be said, as for a track.

Playing a progression a set number of times is a way to practice for a set time.
The Measures to Play summary says Entire Progression when every measure plays.
The Section dropdown starts with Entire Progression, then has one entry for each section, as a track's does.
Entire Progression is every measure once, as the sections are made, whatever the play order.

Play using play order plays the whole song in its play order, with each section as often as the play order has it.
While it's checked, First measure to play, Last measure to play and the Section dropdown are unavailable, and the Measures to Play summary says In play order.
They still show the selection, and unchecking the box goes back to it.
Times to play, Loop, the tempo and the count-in work as they do on a selection.
Pressing an Add measure to selection button unchecks it, and says so: "Play using play order is off. Selection is now measures 2 through 5."
Measures keep their own numbers in play order, so a chorus played three times is the same measures each time.

Playback Controls has a track's buttons: Play and Where Am I; Slower, Faster and Default Tempo; Restart Selection, Previous Measure, Next Measure and Start of Measure.
Default Tempo goes back to the tempo the progression opened with, until you type another into the Tempo field.
Where Am I names a measure's own strumming pattern after its chords, as the Progression list does: "Measure 9 of 16, C, strumming Boom-Chicka, beat 2".
In play order it says the measure's own number, its section, and which entry of the play order is playing, such as "Measure 11, Chorus, 5 of 8 in play order, G C@3, beat 2".
An entry played more than once also says which time through it is, such as "Measure 11, Chorus, 5 of 8 in play order, time 3 of 20, G C@3, beat 2".
A measure before the first section says so instead of a section: "Measure 1, before the first section, C, beat 1".

The keys are a track's, listed under Playback Keys, l for Loop included.
Like a track's, they work while focus is in the progression, and not on the unstrung menu button or in the list of open items.
? lists them in the Playback Keys dialog.

The media keys on your keyboard and headphone buttons control a progression as they do an audio track; see Media Controls Integration.

### Creating and Editing a Progression

The Edit Progression button in a progression's item opens the Editing Chord Progression dialog.
Manually Create Chord Progression, in the Chord Progressions submenu, opens the same dialog as Creating Chord Progression, with one empty measure.

The dialog sets the key, time signature, tempo, strumming pattern and feel, and lists the measures with their chords.
The tempo, strumming pattern and feel start as the progression is saved, not as Playback Settings plays it.
Changing any of them here is a change to apply, unlike in Playback Settings.
**Tempo in beats per minute,** from 15 to 300, comes after the time signature, and is the tempo saved with the progression.
A new progression's starts at 60.
Applying a new tempo plays the progression at it, and Default Tempo goes back to it.
A progression opened from a file whose pattern unstrung has no name for keeps it, listed as this progression's own.

The list of measures is used in focus mode.
In browse mode it's one line, Measures, and enter on it goes into the list at the current measure.
In the list of measures:

- enter: choose new chords for the measure.
- delete: remove the measure.
- ctrl+i: insert an empty measure after it and go to its chord field, ready to type its chords.
- ctrl+d: duplicate it.
- ctrl+e: go to its section field, to start, rename or end a section there, described under Sections in a Progression.
- ctrl+u: go to the strumming pattern for it, to give it a pattern of its own, described under Strumming for Sections and Measures.
- alt+upArrow and alt+downArrow: move it.

There are buttons for each of these as well.

The chord field starts empty.
While it's empty, downArrow lists the chords the key is built from, each with its scale degree, its place in the key's scale.
Typing searches every chord in the chord library instead.
A chord from outside the key is marked as such but can still be chosen.
enter takes the chord and goes back to the measure in the list.
tab takes it and goes to its Voicing list, described under Choosing a Voicing.

Apply Changes, or Create Progression for a new one, puts the progression in its item.
With changes made, escape doesn't close the dialog; press Cancel to discard them.
If you quit the desktop app with changes in the dialog, unstrung asks whether to save them first.
Save applies them and then saves the progression, Don't Save quits without them, and Cancel goes back to the dialog.

#### Choosing a Voicing

A voicing is one way of playing a chord: which strings, at which frets.
After the chord field, each chord in the current measure has a Voicing list, such as "Voicing for F, measure 1".
It starts on the default, the chord's first voicing option in the Chord Library.
Each option has its number in the Chord Library, its frets from string 6 to string 1, its shape or position, and its difficulty.
An x is a string that isn't played, so the small F on four strings is "Voicing option 3: x x 3 2 1 1, from fret 1, common alternative".
enter goes back to the measure in the list.

A voicing is for that chord in that measure only.
A chord typed into another measure starts on the default, and duplicating a measure keeps its voicings.
In the list of measures, a voicing other than the default is said after the chord, such as "F, voicing 3".
Outside the editor, the measures give only the chord's name, and Chords Used gives the voicing.

Saving keeps the strings and frets, not the fingers.
Where a chord has two voicings with the same frets and different fingers, as G does, the list has only the first.
A file can have frets for a chord that aren't in the chord library.
They're kept, and the list offers them as "From this progression".
In a file for another tuning or with a capo, chords open in their default voicings.

#### More Than One Chord in a Measure

Type the chords with spaces between them.
Each chord starts on the next beat, and the last one lasts to the end of the measure.
In 4/4:

- G D C Am is a chord on each beat.
- G D C is G on beat 1, D on beat 2, and C on beats 3 and 4.
- G D C@4 is G on beat 1, D on beats 2 and 3, and C on beat 4.

An @ and a beat after a chord starts it on that beat, so G C@3 is two beats each.
The same chord typed twice in a row carries on rather than starting again, so C C G G is the same as C G@3, and is written that way.

A chord can start partway through a beat.
2.5 is the and of 2, halfway between beats 2 and 3, and 2.25 and 2.75 are the sixteenths either side of it.
When a sixteenth note gets the beat, as in 6/16, a chord can start on a beat or halfway between two, but not on a quarter of one.
So G C@2.5 changes to C on the upstroke after beat 2.
A chord after one that starts on an and starts on the next whole beat: G C@2.5 D puts D on beat 3.

The list of chords offers matches for the last chord typed.
After a space, downArrow lists the key's chords for the next one.
Anything that can't be read isn't taken, and the reason is said, such as a chord past the end of the measure.
Where the strumming pattern doesn't strum a chord on the beat it starts, the editor says when it's first heard.
With Down Only, G C@2.5 says "The pattern first strums C on 3."

#### Sections in a Progression

A section is a group of measures with a name, such as Verse or Chorus.
It starts at a measure and runs to the next section, or to the end.
Measures before the first section belong to none.
Most progressions don't need sections; they're for progressions that are songs.

The editor has a collapsed section called Sections, after the measure buttons.
Its field is labeled "Section starting at measure 9", and follows the current measure in the list of measures.
ctrl+e on a measure in the list goes straight to the field, expanding Sections if it's collapsed.
The measure's section name, if it has one, is selected, so typing replaces it and delete clears it.
Type a name to start a section at that measure.
While the field is empty, downArrow lists common names, Intro, Verse, Pre-Chorus, Chorus, Bridge and others, leaving out names other sections have.
Typing narrows the list to names starting with what's typed, and any name can be typed, such as Verse 2 or A.
enter takes the name and goes back to the measure in the list.
Clearing the name ends the section there, and the measure joins the section before it.

Each section has a name of its own, whatever its capitals.
A name another section has is refused, and the field says which measure that section starts at.
To play a section more than once, such as a chorus after every verse, put it in the play order more than once.

In the list of measures, a measure that starts a section says its name first, such as "Chorus: G".

A section moves with the measure that starts it.
An inserted or duplicated measure starts no section, so it joins the one it's put in.
Removing the measure that starts a section starts it at the next measure instead, unless that measure starts a section of its own.

#### Play Order

The play order is how the whole song is played: a list of sections, in the order they're played.
A section can be in it more than once, so a chorus made once can be played after every verse.
Measures before the first section are played once, before the play order, and aren't in it.
Until you change it, the play order is every section once, in the order they're made, and it follows the sections as you add, move and remove them.

The play order is only how the whole song plays.
Everything else works on the sections as you made them, each once: the list of measures, the Progression list in the item, Measures to Play, and the measure numbers.

The editor has a collapsed section called Play Order, after Sections.
Without sections it says there are none yet.
With them, it has a list of the entries, each named by its section and its place, such as "Chorus, 3 of 8".
An entry played more than once says how many times, such as "Chorus, 20 times, 3 of 8".
The list is used in focus mode, as the list of measures is.
In the list:

- ctrl+i: go to Section to insert, a list of the section names, on the current entry's section.
- ctrl+e: go to Times to play, for the current entry.
- delete: remove the entry.
- alt+upArrow and alt+downArrow: move it.

In Section to insert, enter inserts the section chosen after the current entry and goes back to the list, on the new entry.
escape goes back without inserting.
There are buttons as well: Insert Section After, which inserts the section chosen in Section to insert, Remove from Play Order, Move Up in Play Order and Move Down in Play Order.

Times to play, right after the list, is how many times in a row an entry is played, from 1 to 99.
It follows the current entry, and is labeled for it, such as "Times to play Chorus, entry 3".
An entry starts at 1.
ctrl+e selects the number, so typing replaces it; enter takes it and goes back to the entry.
It's for practice as much as for songs: break a progression into sections, then play each one 20 times before moving on to the next.

Changing the sections changes the play order with them.
Renaming a section renames its entries.
Starting a section partway through another puts it after every entry of that one, played as many times; starting one in the measures before the first section puts it first.
Where the entry was played once, the song still plays the same measures.
Where it was played more than once, each part is now played that many times in turn, and the editor says the new play order.
Ending a section takes its entries out, and its measures join the section before it.
If that changes what plays, the editor says the new play order, such as "The play order is now Intro, Verse."

Saving writes the sections in play order, so a section the play order leaves out isn't saved.
An entry played more than once is saved once, inside repeat signs that say how many times it's played, so other programs play it as meant.
Opened as a song, a progression's repeats are described in its measure headings but played once, as a song's repeats are.
Apply Changes, or Create Progression, asks about that first, in the Sections Left Out of the Play Order dialog.
It has a checkbox naming each section left out, such as "I am intentionally excluding sections Bridge and Outro from the play order and understand they will be lost when the file is saved", then OK and Cancel.
OK is unavailable until the box is checked.
Cancel, enter and escape go back to the play order.
Until it's saved, the progression keeps a section left out, and it can still be played from Measures to Play.
A play order with nothing in it, and no measures before the first section, would play nothing, so Apply Changes says so and goes to the play order.

#### Strumming for Sections and Measures

The Strumming pattern list at the top of the dialog is the progression's pattern.
A section, or some measures, can strum a different one.
The most specific wins: a measure's own pattern, then its section's, then the progression's.
These are for progressions that are songs, where a verse might strum one way and a chorus another, and most progressions don't need them.

In Sections, after the name field, is a list called Strumming for this section.
It's for the section the current measure is in.
Its first option is The progression's pattern, then the patterns for the time signature.
Choosing one sets it on that section and says so, such as "Chorus strums Eighth-Note Downs."
A section strums its pattern every time the play order plays it.
On a measure before the first section there's no section to set, and choosing a pattern says so.

After Play Order is another collapsed section, Strumming for Some Measures.
It has First measure and Last measure, which start on the current measure, then a Strumming pattern list, then an Apply to Measures button.
ctrl+u on a measure in the list goes straight to the Strumming pattern list, expanding Strumming for Some Measures if it's collapsed.
First measure and Last measure are already on that measure, so choosing a pattern and pressing Apply to Measures gives it to that measure alone.
shift+tab goes back to Last measure to take in more.
Apply to Measures gives the pattern to those measures and every one between, and goes back to the measure in the list.
Where it applied to more than that measure, it says so, such as "Measures 9 to 12 strum Boom-Chicka."
Choosing The progression's pattern takes their own patterns away, so they strum their section's, or the progression's.
A pattern from a file that unstrung has no name for is in both lists, after the named ones, so it can be used on other measures too.

In the list of measures, a measure with its own pattern says it after its chords, such as "C, strumming Boom-Chicka".
With a pattern longer than one measure, it also says which of the pattern's measures it plays, such as "Am, strumming Folk Eight part 2".
Measures strumming a longer pattern as their section's or the progression's say nothing about it, as with any other pattern.
A measure keeps its pattern when it's moved or duplicated.
A section's pattern moves with the measure that starts it, as its name does.

Changing the beats per measure drops the patterns that no longer fit, and Apply Changes says how many, such as "Strumming patterns on 2 measures and 1 section were dropped, since they do not fit 3/4."

The feel is one setting for the whole progression, decided by the progression's pattern.
A feel moves only the notes it pairs, so a measure strumming sixteenths under a swing feel plays straight, as it would in a song file.

#### Notes and Instructions for a Progression

A progression can carry two pieces of writing in your own words.
Notes are anything you want to keep with it, such as where it comes from, or links to recordings.
Instructions say how to play what chords and strumming can't hold, such as a picked intro, or a riff between verses.

The editor has two collapsed sections, Notes and then Instructions, after Strumming for Some Measures.
Each is expanded when the progression already has some.
Their fields, Notes on this progression and Instructions for playing this progression, are text areas, so enter starts a new line rather than applying the dialog.
Changing either is a change to apply, as anything else in the dialog is.

In the progression's item, they come after the Metadata, under a level 3 heading, Notes and Instructions.
Under it, a level 4 heading, Notes, has the notes, and another, Instructions, has the instructions.
A progression with only one of them has only that level 4 heading, and a progression with neither has no Notes and Instructions heading.

Both are written in Markdown, a plain-text way of marking up writing.
unstrung understands these parts of it:

- A blank line starts a new paragraph, and lines with no blank line between them run together into one paragraph.
- A hyphen and a space at the start of a line make it an item in a list, and a number and a full stop make it an item in a numbered list.
- A link is its text in square brackets followed by the address in parentheses, such as `[the album version](address)`, and the address has to start with http or https.
- Five number signs and a space start a level 5 heading, and six start a level 6 heading.
- Text between two asterisks on each side is bold, and text between backticks is code.

Lists have no bullets before their items, and numbered lists keep their numbers.
A heading written with fewer than five number signs is shown at level 5, so it stays under the level 4 heading.
In the desktop app, activating a link first asks, "Open this address in your web browser?", and gives the whole address, because a file someone shares with you can have link text that doesn't say where it goes.
Open opens it in your default browser, and Cancel, the default, opens nothing.
In the web version, a link opens in a new tab without asking, as links on web pages do.
Anything else is shown as you typed it, HTML included.

They're saved in the progression's file as alphaTex's notices and instructions fields.
Guitar Pro files have the same fields, so other programs that read the file take them in their stride rather than refusing it.
Opened as a song, with Open File, a progression shows them at the end of Song Summary.

### Saving and Opening Progressions

Save Progression, or ctrl+s, saves the progression.
The first time, unstrung suggests a name such as Am-60-intermediate-occasional: the key, the number of measures, the level and the setting for chords from outside the key.
Save Progression As, or ctrl+shift+s, saves a copy under a new name.

The key, time signature, chords, sections, play order, strumming patterns, feel and tempo are saved, as the progression was opened, made or last edited.
Nothing set under Playback Settings is saved: not the tempo, time signature, strumming pattern or feel playing, the metronome or the number of repeats.
Opening a progression sets the tempo to the one it was saved with.

Progressions are saved as ordinary files in a folder you choose in Settings, so they can be copied, backed up and shared like any other file.
On the desktop version, the folder is Unstrung\Progressions in your Documents folder unless you choose another.
The files end in .atex.
They're alphaTex, a plain-text way of writing music that other programs built on alphaTab can open too.

A few details of how the file is written matter when it's opened as a song with Open File:

- The tempo is written in quarter notes a minute, as music programs read a tempo, so 6/8 at 80 is written as 40 and the file opened as a song plays at the same speed.
- A 6/8 or 12/8 progression saved by an earlier version wrote its own number, so it opens at twice its tempo; set the tempo and save it again.
- Every note is written mf, medium loud, so a progression plays the medium recordings, opened as a song too.
- Sections are marked on the measures where they start, as music programs mark them, so a song file with sections keeps them when it's opened as a progression, and a progression's sections are headings when it's opened as a song.
- Sections are written out in play order: each section's measures as often as the play order plays it, marked with its name each time, after any measures before the first section.
- So any program plays the file as the song goes, and opened as a song it's the whole song, measure by measure.
- No list of the play order is saved, because alphaTex has no place for one; the marks in turn are the play order.
- Opening keeps each section once: a section marked with a name already used, and the same in its chords, where they start, and its strokes, is that section played again.
- Saving keeps the sections in the order they're first played, and puts the open progression in that order too, so it looks the same when it's opened again.
- A section that differs from an earlier one with its name, as in a song file or a file changed by hand, opens renamed with a number after the name, such as Chorus 2, skipping any number already used as a name.
- A later section the same as a renamed one is that one played again.
- Opening says which sections were renamed, and that saving writes the new names; to keep the file as it is, use Save Progression As and choose a different name.
- The first chord of a section is named even when the measure before has the same chord, as sheet music reprints it, so the section's first measure heading names its chord.
- A feel is saved only where it has an effect, so a progression in 6/8 with Triplet eighths chosen opens as Straight.
- Each measure is written with the strokes it plays, and no pattern names are saved.
- Opening finds runs of measures that play one of your patterns longer than one measure, its measures in turn from the first, and reads them as that pattern.
- A run has to take in every measure of the pattern at least, and stops at a section, so a run cut short by the end of a section reads as patterns of one measure, which play the same.
- On a computer that doesn't have the pattern among its own, the measures read as patterns of one measure too.
- Opening works the patterns out again: the pattern on the most measures is the progression's, the earliest if two are tied.
- A section's pattern is the one on most of its measures, where it isn't the progression's, and any other measure has its own.
- So a chorus with a measure or two strummed differently comes back as you made it.
- The progression always plays the same, but which pattern counts as the progression's, or a section's, can differ from what you chose, such as where measures with their own pattern cover most of a section.
- That decides what the Strumming pattern list under Playback Settings changes.
- An upstroke is written on the four highest strings of the chord, or all of them for a chord of four strings or fewer, as a hand coming back up catches the top of the chord.
- Opened as a song, an upstroke plays that way, the lower strings ringing on from the stroke before.
- Earlier versions of unstrung wrote every string on an upstroke; those files still open, and are written the new way when saved again.

A file from elsewhere that's swung in 6/8 or over sixteenths opens as Straight too.
A file in any one feel opens with it.

To open one, choose Open Saved Progression from the Chord Progressions submenu, or press ctrl+shift+o.
The folder is shown as a tree.
upArrow and downArrow move, rightArrow and leftArrow open and close a folder, a letter moves to the next name starting with that letter, and enter opens the progression.

Any file that can't be opened is listed after the tree with the reason.
That includes music chord practice can't show, such as single notes rather than chords, or a feel, such as swing, that changes partway through.
A file like that can still be opened as a song with Open File, where it plays as written.
A folder that holds a great deal besides progressions, such as Documents itself, is listed only in part, and the dialog says so.
Choose a folder just for saved progressions.

If you close a progression with unsaved changes, or quit the desktop app with one open, unstrung asks whether to save first.
A progression that has just been generated and never saved isn't asked about.

## Chords

The Chords submenu has two items:

- **Chord Library** looks up a chord by name and plays it.
- **Frets to Chord…** names the chord for the strings and frets you give it.

### Chord Library

Choose Chord Library from the Chords submenu.
It opens as an item in the list of open items, with you in its search field.
The library has over 850 chords.

Type part of a chord name and a list of matching names appears.
upArrow and downArrow move through the list, enter takes the highlighted name, and escape closes the list and leaves what you typed.
tab also closes it and moves on.

The Filtering Options section narrows the results by difficulty, root note, chord type and genre.
Difficulty is standard shapes only, common alternatives, or advanced voicings.
It starts on common alternatives, which include the standard shapes.
A voicing is one way of playing a chord: which strings, at which frets.
A chord's standard shape is listed before its alternatives.

Under the Search Results heading, each matching chord has a checkbox, followed by a collapsed section with the number of its voicings, such as "4 Voicing Options".
Inside it, each voicing has a checkbox, followed by a collapsed section, Fingering and Notes, with which voicing it is, the chord's notes, its shape or position, the genres it's used in, any barre, and what each string does and with which finger.
The shortest matching name and its most common voicing start checked.

Every chord in the library has at least one voicing.
A shape can be listed under more than one name.
3x2013 is Gsus4add6, its other name G6sus4, and C/G, the chord its notes spell.

Under the Playback heading are the chords you've checked.
Play Selected Chords strums them, speaking each name first if "Speak chord name before playing" is checked.
Each chord is strummed down across every string it plays, then up across its four highest, at the same level and with the same recordings as a chord progression.
Clear Selected unchecks them all.

### Frets to Chord

Frets to Chord works the other way around: you say what each string is doing, and unstrung names the chord.
Choose it from the Chords submenu, and the Frets to Chord dialog opens.

Set the tuning, then each string from 6 to 1: open, not played, or a fret from 1 to 15.
The chord name follows the Identified Chord heading, and updates as you change each string.
The heading is a tab stop, between string 1 and View in Chord Library, so tabbing past the strings reads the chord.
After it come the notes played, how many strings sound, and what each string does.

Where the shape is in the chord library, the result says under which chord and which voicing option, such as F, voicing option 3, for xx3211.
View in Chord Library then opens that chord in the chord library, with Difficulty widened if needed so the shape's voicing shows.
That voicing is the one checked, so Play Selected Chords plays the shape you entered, and you land on it, with the chord's voicing options expanded.
Otherwise View in Chord Library opens the identified chord, and you land on the Search Results heading.

In a tuning other than standard, unstrung still names the chord from its notes, but says that the voicings in the chord library don't apply.

## Exercises

An exercise is practice with your hands on the guitar.
unstrung plays something, leaves you a silence to answer in on your guitar, then plays the answer.
It all happens in time, so you don't need to reach for the keyboard between one question and the next.
unstrung doesn't listen to you play.
You compare what you played with what you hear.

Exercises, in the menu, is a submenu with an item for each exercise.
Chord Recall is the first.

### Chord Recall

Chord Recall is ear training: it's for learning the sounds of different chords, so you recognize a chord when you hear it.
You hear a chord, play it yourself, then hear it again to compare.
It also helps with finding a chord quickly on the guitar, but playing along with a chord progression is better practice for that, as described under Chord Progressions.

For each chord:

1. The chord is strummed for one measure, once on every beat, and its name is said on the last beat.
2. It's your turn, in one measure of silence, to play the chord.
3. The chord is strummed for another measure, and its name is said on the first beat.
4. unstrung says "next chord", and two beats later the next one starts.

unstrung chooses the chords from a level and key, or you give it your own list.
From a level and key, they're dealt like a shuffled deck of cards: every chord in the exercise comes up once, in random order, before any of them comes up again.
So you hear each one about as often as the others, whether it's in the key or from outside it.
Two chords with the same root never come one after the other, so G7 never follows G.
Your own list is dealt differently, as described under My Own List.

Choose Chord Recall from the Exercises submenu to open its dialog.
It opens the way you last left it, so another exercise is a matter of pressing Create Exercise.

- **Choose chords by** level and key, or my own list.
  With Level and key, the next three settings are there.
  With My own list, the field Chords to practice takes their place.
- **Experience level** and **Key** are the ones Generate Practice Progression has.
  They start on Beginner and G major.
  At the Beginner level, F is played on the four thinnest strings, not as a full barre chord.
- **Chords from outside the key:** stay in the key, occasional or frequent.
  Occasional adds at least two different chords, and frequent at least three where the key has that many to offer.
  Longer exercises have more: at Beginner, ten minutes with occasional has four.
  They're chosen when you create the exercise, so the next exercise may have different ones.
- **Say the chord's name before your turn,** checked by default.
  Checked, you learn which sound goes with which name.
  Unchecked, the name is said only with the answer, so you have to work out the chord by ear.
  That's much harder, and it's what to work toward as you get to know the sounds.
- **Set the length in** minutes or number of chords.
  The field after it takes the number: 1 to 30 minutes, 5 by default, or 1 to 200 chords, 20 by default.
  An exercise always finishes on a whole chord.
- **Timing and Metronome,** which is collapsed, has the rest:
  - **Time signature,** 4/4 by default.
    It sets how many times each chord is strummed, and how many beats you get.
  - **Tempo in beats per minute,** from 15 to 300, and 60 by default.
  - **Measures for you to play each chord,** from 1 to 4, and 1 by default.
  - **Metronome,** checked by default.
    The clicks keep the beat for you during the silence.

After the settings, a line says how many chords that makes, about how long it lasts, and how many different chords it has, in the key and outside it or in your list.
Your screen reader says it when you reach Create Exercise as well.

#### My Own List

Use your own list to work on the chords you want to tell apart, such as D, Dm, D7, Dm7 and D6.
In Choose chords by, choose My own list, then type the chords in the field Chords to practice, with spaces or commas between them: D Dm D7 Dm7 D6.

- As you type a name, unstrung lists the chords in the Chord Library that start that way.
  downArrow and upArrow go through them, enter puts the one you're on in the field, and escape closes the list.
- With no name chosen from the list, enter says which chords you have.
- Capitals don't matter, and a chord can be spelled another way, such as G#m for Abm.
  unstrung uses the Chord Library's name for it.
- If a name isn't in the Chord Library, unstrung says so when you leave the field, and what you typed stays there to be corrected.
- Each chord is played with the fingering the Chord Library gives first, so F is the full barre chord.

The dialog remembers your last list.

The chords come in random order, each about as often as the others.
They aren't dealt as a deck, since with a short list you'd know the last chord of the deck before you heard it.
The same chord can come twice in a row, so part of the test is hearing that it hasn't changed.
It never comes three times in a row, unless your list has only two chords.

#### Playing an Exercise

Create Exercise opens the exercise in the list of open items, and moves you to it.
It doesn't start until you press Play, so you have time to look over the chords and pick up your guitar.
Play counts in with one measure of clicks before the first chord, so your screen reader has time to finish speaking.
The count-in is always there, even with Metronome unchecked.

An exercise's item has these parts, in the same order as a progression's, each with a level 3 heading.

- **Metadata:** the key, level, chords from outside the key and how many are used, or that the chords are from your own list; then the time signature, tempo, how each chord goes, and length.
  It changes as you change the timing in Playback Settings.
- **Chords Used:** every chord in the exercise, each collapsed, with its fingering inside.
  They're in alphabetical order, since the order they're played in would give the answers away.
- **Playback Settings:** the tempo, time signature, Measures for you to play each chord, Say the chord's name before your turn, and Metronome.
  They have the same choices as in the dialog, and you can change them while it plays.
  After a change to the time signature or the measures for you, it goes on from the start of the chord you were on.
  The chords and their order stay the same.
  They're for this exercise only, and the dialog keeps what you chose there.
- **Playback Controls:** Play and Where Am I; Slower, Faster and Default Tempo; Restart Exercise, Previous Chord, Next Chord and Start of Chord.

Where Am I says which chord you're on, and whether it's your turn, such as "Chord 5 of 22, Am, your turn."
It leaves out the chord's name if unstrung hasn't said it yet.

When you pause, Play starts again at the beginning of the chord you were on, without counting in.
Restart Exercise counts in again, and so does Play once the exercise has finished.
To hear a chord again without putting down the guitar, use "next track" on your headphones, which goes back to the start of the current chord.
That works until the next chord starts.

The keys are the ones listed under Playback Keys, moving by chord instead of by measure, and there's no loop.
? lists them in the Playback Keys dialog.

- spaceBar: play and pause.
- leftArrow: back one chord.
- rightArrow: forward one chord.
- downArrow: back to the start of the current chord.
- upArrow: back to the first chord, counting in again.
- b: say which chord is playing, and whether it's your turn.
- m: metronome on or off.
- s: slower by 5 beats per minute.
- f: faster by 5 beats per minute.
- d: back to the default tempo, which is the one the exercise was created with until you type another into the Tempo field.
- g: change guitar.
- ?: the list of keys.

## Strumming Patterns

A strumming pattern is the rhythm of downstrokes and upstrokes a strumming hand plays across the strings.
Progressions are strummed with one, and the Metronome can click one.
Choose Strumming Patterns from the menu to hear the patterns and make your own.

### Writing a Strumming Pattern

A strumming pattern is written the way guitar teachers write it, one stroke for each place the hand passes the strings.

- D is a downstroke, toward the floor.
- U is an upstroke.
- A dash is a place the hand passes without strumming, while the chord rings on.
- x is a muted strum, a chuck, which stops the chord ringing; on the Gretsch you hear the strings being let go, and on the steel-string it's silent.
- A greater-than sign before a stroke, as in >D, accents it.

An accented stroke is played about one and a half times as loud as the others.
A pattern with no accents plays every stroke at the same level.
With eight places in a measure of 4/4, the downstrokes fall on the beats and the upstrokes on the ands between them.
The and is the halfway point between two beats, as in counting "1 and 2 and".

#### Patterns Longer Than One Measure

A pattern can be up to four measures long, 16 beats in 4/4.
Put a bar line, the vertical line character, between the measures, as in D - D U - U D U | D - D U D U D U.
Each measure has to fill a whole measure of the time signature on its own, but they needn't be on the same grid: D D D D | D U D U D U D U is fine.
The patterns that come with unstrung are all one measure; make your own to have a longer one.

On a progression, a run of measures strumming the same pattern plays its measures in turn: first, second, first, second.
It starts again from its first measure at the start of a section, and after measures with another pattern.
A single measure strumming it plays its first measure.

### Patterns That Come with unstrung

These come with unstrung, and each list starts with Down Only and All Down-Up.
Any other time signature has those two.

4/4:

- Down Only: D D D D, a downstroke on each beat.
- All Down-Up: D U D U D U D U, down on each beat and up on each and.
- Old Faithful: D - D U - U D U, the most common strum of all, also called the Island Strum.
- Boom-Chicka: D - D U D - D U, country and folk.
- Eighth-Note Downs: D D D D D D D D, driving rock and punk.
- Three-Three-Two: >D D D >D D D >D D, eighth-note downs accented on beat 1, the and of 2, and beat 4.
- Backbeat Chuck: D - x U - U x U, Old Faithful with chucks on beats 2 and 4.
- Reggae Offbeat: - U - U - U - U, upstrokes on the ands only.

3/4:

- Down Only: D D D.
- All Down-Up: D U D U D U.
- Waltz Strum: D - D U D U, down, down-up, down-up.
- Oom-Pah-Pah: >D D D, the first beat strong.
- Down Down Down-Up: D - D - D U.

6/8, six eighth-note beats felt in two:

- Down Only: D D D D D D.
- All Down-Up: D U D U D U.
- On the Pulse: D - - D - -, downs on 1 and 4.
- Accented Downs: >D D D >D D D.
- Rolling Six: D U D D U D.
- Ballad Six: D - U D - U.

2/4:

- Down Only: D D.
- All Down-Up: D U D U.
- Down, Down-Up: D - D U, polkas and marches.

12/8, four beats of three eighths:

- Down Only: twelve downs.
- All Down-Up: down and up in turn on the eighths.
- On the Pulse: D - - D - - D - - D - -.
- Slow Blues: every eighth down, strong on each beat.

### Feel

Played straight, the and falls halfway between two beats.
With a feel, the notes go in pairs, long then short, or short then long.
Every place you choose a strumming pattern has a Feel list after it: the Chord Practice dialog, a progression's Playback Settings, the progression editor and the Strumming Patterns item.
The Metronome has the same list.

- **Straight,** the default.
- **Triplet eighths (swing):** each and comes two thirds of the way through the beat, so each beat is a long stroke and a short one.
  This is the feel Song Summary calls "triplet eighths (swung)", and it's also called a shuffle.
  It was a checkbox, Swing, until unstrung had a list of feels.
- **Dotted eighths:** each and comes three quarters of the way through the beat.
- **Scottish eighths:** each and comes a quarter of the way through, short then long.
- **Triplet sixteenths,** **dotted sixteenths** and **Scottish sixteenths** do the same to each pair of sixteenths, within each half of the beat.

Only the second of each pair moves; the strokes on the beat stay where they are, and so does the metronome.
A chord that starts on an and, such as C@2.5, is still written that way, and is played late with the rest.
A chord that starts on a quarter of a beat, such as C@2.25, can leave the and beside it played straight; the rest of the measure keeps the feel.

An eighth feel has no effect on a pattern in sixteenths, or in a time signature counted in eighths such as 6/8 or 12/8, which is in threes already.
A sixteenth feel has no effect on a pattern with no sixteenths, and none of the patterns that come with unstrung has any; make one of your own to hear one.
The list then says so in its description, such as "This feel has no effect in 6/8."

A progression is saved with its feel, so it's played the same way when the file is opened as a track.

### The Strumming Patterns Item

Choose Strumming Patterns from the menu.
It opens as an item in the list of open items, with you on the Time signature list, under the Patterns heading.

The Pattern list after it has that time signature's patterns, the ones that come with unstrung first and yours after them, each of yours ending in "yours".
After them, a line says what the chosen pattern is and reads its strokes out in words, such as "1 down, and miss, 2 down, and up".
After that is the Feel list.
It's for hearing a pattern with a feel when you press Play, and isn't part of the pattern.
It stays as you set it until unstrung is closed.

The buttons after it:

- **Play** plays the pattern on G, C, D and F, two measures each, with the metronome on the beats, round and round until you press it again.
  While playing, it reads Pause.
- **New Pattern** opens the New Strumming Pattern dialog.
- **Copy to My Patterns** opens the same dialog with the chosen pattern's strokes, to make one of your own from it.
- **Edit** changes one of yours.
- **Delete** removes one of yours.

Play plays the pattern as a saved song would, so a written accent is louder, every other stroke is even, an upstroke catches the four highest strings, and a chuck stops the chord.
Choosing another pattern while it plays switches to that one, and so does choosing another feel.
It stops when you show another item, unless the setting to collapse expanded sections and pause playback is off; see Settings.

The patterns that come with unstrung can't be changed, so a name always means the same strokes.
Copy one instead.

### Your Own Strumming Patterns

The New Strumming Pattern dialog asks for a name, the time signature and the strokes.
The strokes are typed as described under Writing a Strumming Pattern.
The line after the field reads them back in words as you type, or says what's wrong.
For a pattern longer than one measure it says "measure 2" where the second measure starts, and counts its beats from 1 again.
Play plays them the same way, with the feel chosen in the Strumming Patterns item, until you press Pause or close the dialog.
Save Pattern keeps the pattern.
A name has to be new in its time signature, and so do the strokes: strokes that are already a pattern are refused, with that pattern's name.
When a sixteenth note gets the beat, as in 6/16, a pattern can have at most two strokes a beat.

Your patterns are listed in the Chord Practice dialog, the progression editor and a progression's Playback Settings, after the ones that come with unstrung.
They're kept with your settings.

Under the Export and Import heading:

- **Export My Patterns** saves all of yours to one text file, to back up or pass on.
- **Import Patterns** adds the patterns in such a file to yours.

In the exported file, each line is one pattern, written as its time signature, a comma, its name, a colon and its strokes, such as 4/4, Busy Folk: D - D U D U D U.
A pattern longer than one measure keeps its bar lines there, such as 4/4, Folk Eight: D - D U - U D U | D - D U D U D U.
On import, one you already have is skipped.
One with a name you already use but other strokes is added with "(imported)" after its name.
Any line that couldn't be added is listed with the reason.

## Metronome

A metronome clicks a steady beat to play along with.
Choose Metronome from the menu.
It opens as an item in the list of open items, with you on the Time signature list.

### The Clicks

The clicks follow a strumming pattern: one click wherever the pattern strikes the strings, and none where it passes without strumming.
The click follows the stroke, wherever it falls.

- A downstroke is a low, round click.
- An upstroke is a much higher, shorter tick, and quieter.
- A muted strum is a short burst of noise, like a chuck.

So eight downs in a measure are eight of the same click, and down-up eighths alternate the two.
The first stroke of the measure is higher, so you can hear where the measure starts.
That's beat 1 in most patterns, and the and of 1 in a pattern with nothing on beat 1, such as Reggae Offbeat.
It's also louder, and a down there is hit harder, with a sharp attack.
A pattern with accents of its own, such as Three-Three-Two, makes its accents louder, and its downs hit harder, at their own pitch.
Its first stroke is still the higher one, so beat 1 stands out from the other accents.
A pattern longer than one measure clicks its measures in turn, and each measure's first stroke is the higher one.

### Metronome Settings

Under the Settings heading:

- **Time signature** and **Strumming pattern,** the same patterns as in the Strumming Patterns item, the ones that come with unstrung and yours.
- **Feel,** Straight by default, then the six feels: triplet, dotted and Scottish, each at eighths and at sixteenths.
- **Tempo,** from 15 to 300 beats per minute, and 60 by default.
- **Volume,** from 1 to 5, and 3 by default.

After the pattern, a line says where the clicks fall, such as "Clicks on 1 high strong down, 2 down, 2 and up, 3 and up, 4 down, 4 and up".
For a pattern longer than one measure it says "measure 2" where the second measure starts.
Changing to another pattern keeps your place in the measure, and starts the new pattern from its first measure.

A feel plays the clicks in pairs, long then short, or short then long for Scottish, as described under Feel, in Strumming Patterns.
An eighth feel has no effect on a pattern in sixteenths or in 6/8, and a sixteenth feel none on a pattern with no sixteenths.
The list then says so in its description, such as "This feel has no effect in 6/8."
The feel stays as you set it until unstrung is closed.

The tempo you type into the Tempo field is the default tempo.

### Metronome Controls

Under the Controls heading:

- **Start** starts the metronome, and reads Stop while it plays.
  It's a toggle button, pressed while the metronome plays.
- **Slower** and **Faster** change the tempo by 5 beats per minute.
- **Default Tempo** goes back to the tempo last typed into the Tempo field.
  Slower and Faster don't change it.
- **Quieter** and **Louder** change the volume by one.

Changing the tempo, the volume, the pattern or the feel while it plays carries on without starting the measure again.
Each button says what it did, such as "85 BPM" or "Volume 4", and says so when the tempo or volume is already as far as it goes.
The metronome keeps playing while you look at another open item.
Starting anything else that makes sound, or the tuner, stops it, as described under One Activity at a Time.
Closing the item stops it, and opening it again keeps your settings until unstrung is closed.

### Metronome Keys

While focus is in the metronome and your screen reader is in focus mode, these keys do what the buttons do.
The same list is in the item, under the Keyboard Control heading.

- spaceBar: start and stop.
- f: faster.
- s: slower.
- d: back to the default tempo.
- upArrow: louder.
- downArrow: quieter.

On a button, spaceBar starts and stops rather than pressing the button; enter still presses it.
In the Tempo and Volume fields, digits and the arrows change the field, while the letters still work.
In the Time signature and Strumming pattern lists, f, s and d still change the tempo, so you can change it while trying one pattern after another.
The arrows and the other keys move through the list.

## Tuner

Choose Tuner from the menu.
It opens as an item in the list of open items, with you on the Start button.
The tuner listens to your guitar through a microphone or an audio interface, and answers with a sound that follows the string as you turn the tuning machine.
Once the string settles after each pluck, it also says the note and how far off it is, such as "E2, 5 cents flat".

This is a first version.
Some of its settings are there so the different sounds can be compared, and some will go once one way is settled on.
The settings stay as you set them until unstrung is closed.

### The Reading

After the Tuner heading comes the reading, such as "E2, 8 cents flat" or "E2, in tune", or "Stopped" before you start.
It says "Opening the input" while the tuner waits for the microphone or audio interface, for example while a browser asks whether to allow it.
Flat means lower than the note, and sharp means higher.
A cent is a hundredth of a semitone, the distance from one fret to the next.
In words, within 3 cents either side of the note counts as in tune.
The chime and the feedback tone are stricter and count within 2 cents.
The reading changes several times a second as the string rings, so Say Reading, or r, says it whenever you ask.

### Input

Under the Input heading:

- **Input:** the microphones and audio interfaces your computer has, with the system default chosen at first.
- **Input channel,** which appears only after you start the tuner, and only if the input has two channels.
- **Filter the input for a microphone,** on by default, which cuts the input above 1,000 Hz before the tuner reads it.
- **Echo cancellation,** off by default, which asks the computer to take its own sound out of the microphone.

The Input list changes when you plug something in or take it out.
In a browser the names may only appear after you start the tuner and allow the microphone.

An audio interface such as the Scarlett Solo has two inputs, the guitar in the first and a microphone in the second.
Input channel's Louder of the two, the default, listens to whichever is louder, and First and Second choose one.
Most USB microphones and phones have one channel, and then there's nothing to choose.
Some laptop microphones report two, with the same sound in both, and Louder of the two is right for them.

The open strings are all well below 1,000 Hz, and the tuner's own high sound is well above it, so the filter keeps a microphone from confusing the tuner's sound with your guitar.
Echo cancellation is built for speech and may change how a held string sounds to the tuner.

With a guitar plugged into an interface, the tuner's sound never reaches the input, so none of this matters.
With a microphone, headphones keep the tuner's sound away from it altogether.
Either way, check **I'm using headphones or a plugged-in guitar** under the Feedback heading, and the tuner uses a gentler tone.

On Windows, the desktop app needs permission to use the microphone.
In Windows Settings, under Privacy and security, Microphone, turn on letting desktop apps use the microphone.
The tuner says so if it can't open the input.

### Mode

- **Chromatic,** the default, names the nearest note, whatever the tuning.
  A string more than a quarter of a tone, 50 cents, off reads as the next note, so a very slack low E reads as D sharp.
- **String** measures against the nearest string of the tuning chosen in the **Tuning** list, such as "string 6, E2, 130 cents flat", however far off the string is.
  The tunings are the ones Frets to Chord knows: standard, drop D, DADGAD, open G, open D, open E, half step down and drop C.

### Feedback

- **Feedback sound,** a group of four choices.
  - **Rising and falling tone** is one tone whose pitch follows the string, six times as far, so 10 cents flat is 60 cents below the tone's center.
    In tune, it rests on the center.
  - **Pulses that slow down** is a tone a whole step below the center when the string is flat and a whole step above when it's sharp, pulsing faster the further off it is, like the beating between two strings that are nearly in tune.
    In tune, it stops pulsing and sits on the center.
  - **Both,** the default, is the moving tone, pulsing.
  - **None** is no tone, so you hear only the spoken readings, and the chime if it's on.
- **I'm using headphones or a plugged-in guitar, so the tuner's sounds can't reach its input,** off by default.
- **Chime when in tune,** on by default: two short rising notes once the string has stayed within 2 cents for a third of a second.
- **Speak the note and how far off once it settles,** on by default, which speaks through your screen reader.

With I'm using headphones or a plugged-in guitar unchecked, the tuner expects a microphone and speakers in the same device, such as a laptop or a phone.
It keeps its tone around 2,000 Hz, well above the guitar, so the microphone doesn't mistake the tone for the string.
Checked, the tone sits around 660 Hz, which is easier to listen to.

The sound fades a fifth of a second after the string stops sounding clearly.
Showing another open item, closing this one, or starting anything that makes sound stops the tuner and lets go of the input.

### When the Tuner Speaks

A plucked string doesn't hold one pitch.
It starts sharp, more so the harder you pluck, then slides flat for a second or so before it settles, a low E by 4 or 5 cents.
On some guitars it holds near the first pitch for half a second before the slide, which can sound like in tune when it isn't.
So the tuner waits until the string has settled, at least a second after you pluck and at most two, and says where it settled, such as "E2, 5 cents flat".

It says one thing for each pluck, and nothing more while that pluck rings, even if you turn the tuning machine.
Pluck again to hear where the string is now.
The same reading is said again if nothing has changed.

If you turn the string so far that another note is nearer, the tuner names that note once it settles.
In String mode the string comes first, as in "string 6, E2, 10 cents flat".
The tuner tells a new pluck by the string suddenly getting louder.
It also starts over when the string stops sounding.

With a microphone and speakers, the tuner may also hear your screen reader's voice, which is in the same range as a guitar.
Headphones avoid that.

### Tuner Controls

The buttons are under the Controls heading, in a region of their own, so in browse mode d and shift+d move to it.

- **Start** starts listening, and reads Stop while it listens.
  It's a toggle button, pressed while the tuner listens.
- **Say Reading** says the reading.
- **Say Input Level** says the loudest the input has been in the last second, in decibels below the most it can take, such as "Input peak -18 dB".
  It warns when the input is clipping, too loud for the input to take cleanly, so you can turn the gain down on an interface.
- **Quieter** and **Louder** change the volume of the tuner's sound, from 1 to 10, and 5 by default.

The spoken readings come from just after these buttons.

### Tuner Keys

While focus is in the tuner and your screen reader is in focus mode, these keys do what the buttons do.
The same list is in the item, under the Keyboard Control heading.

- spaceBar: start and stop.
- r: say the reading.
- l: say the input level.
- upArrow: louder.
- downArrow: quieter.

In a group of radio buttons, the arrows move through the group as usual, and in a list they move through the list.

## Settings

Choose Settings from the menu.
The Settings dialog has three tabs: General, Files and Screen Reader.

### General

Under the Chord Voices heading:

- **Voice for spoken chord names:** Zira or David.
- **Spoken chord volume (percent),** relative to the guitar, and 50 by default.

Names are spoken in words: B flat 7 sharp eleventh, C 7 flat fifth, G sus 4 add 6.
The voice and volume are used everywhere names are spoken, the Chord Library as well as chord progressions and songs, from the moment unstrung starts.
A change to either is taken up at once by a track or progression that's already open.
If one is playing, it carries on from where it is, and the next names are in the new voice.

Under the Instruments heading is **Guitar,** the guitar that plays songs, progressions, exercises and the chords in the Chord Library.
It's Green Gretsch electric or Steel-string acoustic, and Green Gretsch electric by default.
Bass tracks play the bass either way.
Changing it while something plays carries on from the same place on the other guitar, after a moment to load its samples if it hasn't played them before.
g, one of the playback keys, changes it too.

Under the Strumming heading is **Time between strings in a strum, in milliseconds,** from 0 to 50, and 20 by default.
A strum sounds its strings one after another, as a pick crosses them, and this is the time from one string to the next.
0 sounds every string at once, and higher numbers make a slower, looser strum.
It's used by every strum: a song's tracks, a progression, the strumming pattern preview and the Chord Library's Play Selected Chords.
Where a song file gives its own strum speed, the file's is used instead.
Changing it while something plays carries on from the same place with the new spacing.

Under the Saved Progressions heading is **Folder for saved chord progressions,** with a Browse button to choose it and a Use Default Folder button.

### Files

- **Default folder for Open File dialog,** with a Browse button, in the desktop app only.
- **Clear All Recent Files.**
- **Remove Stale Files from Recents,** which takes out files that no longer exist.

### Screen Reader

- **Shorter beat descriptions,** off by default.
  A beat that strums a chord unstrung can name is described by the chord name and the stroke direction only.
- **Collapse expanded sections and pause playback when switching to another open item,** on by default.

Coming back to an item with its measures still expanded can leave a screen reader unresponsive for several seconds while it takes in every beat again.
That's why the second setting is on.
It also stops whatever is playing except the metronome, as described under One Activity at a Time.
Turn it off to keep a progression playing while you look something up in another item, such as a fingering in the Chord Library.

## Help

The Help submenu opens each help document as an item in the list of open items: Introduction, What Is unstrung?, Screen Reader Users, Features (this document), Release History, Resources and Third Party Components.
A link in one document to another opens it the same way, and a link to a section moves you to that section's heading.
After the documents is Listen to Guitar Samples.
The last entry, About unstrung, opens a dialog with the version, the file formats unstrung reads, and where its source code is.

### Listen to Guitar Samples

Every note unstrung plays is a real recording, called a sample.
Some were slightly out of tune as they were recorded, so unstrung corrects them.
Listen to Guitar Samples, in the Help submenu, opens the Guitar Samples dialog, which plays them in order from lowest to highest.

You can choose:

- **Instrument:** the green Gretsch guitar or the steel-string acoustic guitar, both from B1 to D6, or the bass guitar, from B0 to G4.
  Settings has the choice of which guitar your songs, progressions and chords play.
  Notes lower than E2, the open sixth string in standard tuning, are for guitars tuned lower.
- **String,** for the steel-string: one of its six strings, from a little lower than open to its highest recording, or all of them.
  All by string starts with string 6 open and plays each fret of that string, then string 5 from open, and so on to string 1.
  All by fret plays the open strings from 6 to 1, then fret 1 on each string from 6 to 1, then fret 2, and so on.
- **Technique:** normal notes, hammer-ons, pull-offs or staccato, and for the Gretsch, releases.
  A release is the short sound of a string being let go.
- **Velocity layer:** soft, medium or loud.
  Each was recorded separately and sounds different, not only quieter or louder.
  The Gretsch's hammer-ons, staccato notes and releases were recorded at one loudness, so there's nothing to choose for those.
- **Number of round robins to play per note,** for the Gretsch and the bass.
  Round robins are separate recordings of the same note, which is why a repeated note doesn't sound identical every time.
- **Time between notes,** in seconds.
- **Announce note names while playing.**
  With All by string, the first note of each string is announced with its string, such as "String 5, A2".
  With All by fret, the first note of each fret is announced with its fret, such as "Fret 1, F2".

A technique with no recordings of its own is made from normal notes, the way a song makes it.
Pull-offs are, on every instrument, and so are hammer-ons and staccato on the steel-string and the bass.
Hammer-ons and pull-offs made this way sound the same, a note without the sound of the pick.
Staccato notes stop after half the time between notes.
How a Track Sounds, under Playing a Track, says more about each.

Play Notes starts playing, and pressing it again stops.

## The Desktop App and the Web Version

The two work the same way, with these differences in the web version.

Recent Files and the folder of saved progressions need Chrome or Edge on a computer.
Firefox, Safari and every browser on an iPhone or iPad don't support the File System Access API they use.
In those browsers, Recent Files and the folder settings are there but unavailable, and:

- Open File and Open Saved Progression open one file at a time through the browser's upload picker, which on an iPhone or iPad is the Files app.
  To open a song or progression sent as an email attachment there, save it to Files first.
- Save Progression and Save Progression As download the progression as a file, named as unstrung suggests, wherever the browser keeps downloads.
  unstrung doesn't ask about unsaved changes, since a download is a copy.

In every browser:

- The guitar samples and spoken chord names are downloaded the first time each one is needed, and kept by the browser after that.
  The first time a song or progression plays, it may take a moment to start.
  If some samples can't be downloaded, unstrung says so, and pressing Play again tries just those.
- Files and folders are chosen through the browser, which shows only a folder's name, never its full path.
  Settings has a Choose Folder button for saved progressions in place of a typed path, and there's no default folder for Open File and no Open Folder button.
- On a later visit, the browser asks permission again before unstrung can use a file or folder chosen earlier, unless you chose to allow it on every visit.
  The question appears beside the address bar, and unstrung's status bar says when it's waiting for one.
- Settings and recent files are kept by the browser, separately for each browser profile.
- Reloading or leaving the page closes everything open in unstrung.
  The browser asks first while anything is open.
