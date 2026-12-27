# Third Party Components

This is a list of the most important third party components in unstrung.
Most of them depend on other third parties in turn, so not everything is listed here.
Tools like Visual Studio Code and Claude (which I actually pay for) are not listed either.
I consider those tools for building, not components.
By components, I mean the pieces that make up the unstrung application and ship with it.

## Electron

The desktop app is built on [Electron](https://www.electronjs.org/).
Electron packages the Chromium browser together with Node.js, so a web page can be installed and run as a desktop application.
That is why the desktop app and the web version can share almost all of their code.
Electron is released under the MIT License.
The web version does not use it.

## alphaTab

[alphaTab](https://alphatab.net) reads the song files.
It turns a Guitar Pro, MusicXML or alphaTex file into tracks, measures, beats and notes, and unstrung builds its text and headings from those.
alphaTab can also draw a score and play it, but unstrung uses only the part that reads files.
alphaTab is released under the Mozilla Public License 2.0.

## chords-db

The fingerings in the chord library come from [tabsy-gr/chords-db](https://github.com/tabsy-gr/chords-db), which corrects and extends [chords-db](https://github.com/tombatossals/chords-db), a community collection of guitar chord shapes.
unstrung still checks every shape against the notes its chord should have and leaves out any that are wrong.
It leaves out fingerings that use the thumb, and adds chords the collection lacks, such as power chords.
A few shapes keep the fingering the original chords-db gave them, where the fork's is less usual.
Both are released under the MIT License.

Every chord unstrung uses is in one file, which anyone may download and use: [the unstrung chord library, chord-library.json (opens in new tab)](https://eyesunstrung.vip/unstrung/app/chord-library.json).
For each chord it gives every fingering, with the fret and finger on each string, the barres, and the notes it sounds.
It is the library of the latest release of unstrung.
It is written in JSON, for programs to read rather than people.

### License of chords-db

The chord library includes work from both projects, so their copyright notices and their license are repeated here, as that license requires.
The file itself carries them too.

* chords-db: Copyright (c) 2016 David Rubert
* tabsy-gr/chords-db: Copyright (c) 2016 David Rubert and the tombatossals/chords-db contributors
* tabsy-gr/chords-db: Copyright (c) 2026 Tabsy contributors

Both projects are released under this license, the MIT License:

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Audio Samples

I didn't like the sound of simple MIDI, a very basic synthesizer sound.
I looked into generating more realistic sounds by passing MIDI through various tools.
That would have added more complicated dependencies, which could affect cross-platform support.
So instead, I found real recordings of guitar notes online.

The samples come from three free libraries, two by Karoryfer Lecolds and one from Meta.
All are released under CC0, so there's nothing to license and nothing to pay.

The first guitar is from [Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars), recorded by Brian Wood.
unstrung uses the samples of the green Gretsch Anniversary.
The normal picking samples are 430 recordings covering E2 up to D6.
There are 470 more of the same notes played as hammer-ons, staccato notes and releases, a release being the sound of a string let go.
unstrung makes the five notes from D#2 down to B1, for guitars tuned lower, by slowing down the recordings of E2.
Each note was recorded at three volumes, soft, medium and loud, with up to four separate recordings of the same note at the same volume.
Playing the same note twice in a row uses a different recording each time, which is why repeated notes sound like someone playing rather than a sound being replayed.

The second guitar is a steel-string acoustic, from [Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound).
It's 375 recordings, every note of each string from open to fret 20 but one, at the same three volumes.
Each was recorded once, so a repeated note sounds the same.
But E4 on string 2 and E4 on string 1 are different recordings, and a tab says which one to play.
unstrung makes the notes lower than each open string, for other tunings, by slowing down the open string.
It makes C#6 and D6, the two highest notes, by speeding up the recordings of C6.
The medium recording of G on string 6 starts with a knock that sounded like a click in every G chord, so unstrung makes that one from the G# next to it.

The bass is from [Black And Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses), by Karoryfer Lecolds too.
unstrung uses its "dark black" bass, 504 recordings covering B0 up to E4, with the same three volumes and four takes each.
It makes F4, F#4 and G4, the top three frets of a 24-fret bass, by speeding up the recordings of E4.

A guitar track plays the guitar you choose in Settings, and a bass track plays the bass.
Only a note past the end of what its own instrument covers goes to the other, such as a note below B1 on a guitar.
Together they cover every semitone from B0 to D6.

Nothing is being modeled or approximated, so it sounds like a guitar without any further work.
It also needs no plugins and no synthesizer.

Some of the samples were slightly out of tune as they were recorded.
unstrung corrects each one, so notes and chords are in tune with each other and with your guitar when it's in tune.
The samples are also compressed to about a tenth of their original size.

The desktop app ships with every sample, which is part of the reason its installer is large.
The web version downloads each sample the first time it is needed, from eyesunstrung.vip, and the browser keeps it after that.

Nothing above D6 or below B0 exists in these samples.
When a track goes outside that range, unstrung tells you which measures it could not play instead of quietly leaving them out.

## Font

unstrung uses [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/), a typeface the Braille Institute designed for low vision readers.
It is the same font as the [eyesunstrung website](https://eyesunstrung.vip).
It is released under the SIL Open Font License 1.1, and its license ships with the app.
