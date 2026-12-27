# Two guitars and a bass: the plan for unstrung's recordings

A plan, written 2026-12-26, and built on the branch `steelStringGuitar` from that day on. Each part under
Steps has a section after it, such as Part 1, as built, that says what was made and measured. What was
assumed along the way, and what Joel decided about it, is under Assumptions and things to check. The plan:

- compressing the desktop app's recordings, as the web version's are;
- playing bass tracks on the bass and guitar tracks on a guitar, whatever the pitch, so neither
  changes instrument at E2;
- making the guitar's notes below E2, for lowered tunings, from its own recordings;
- correcting the tuning of every recording;
- adding the Gretsch recordings left out in July: hammer-ons, staccato and releases;
- playing songs, progressions and chords on Meta's steel-string acoustic guitar, each note from the
  string and fret the music gives.

Joel decided on 2026-12-26 to have both guitars, the Gretsch and the steel-string. A setting chooses,
and the Gretsch is the default. The open questions were settled the same day: see Settled questions.
Development is on the branch `steelStringGuitar`, and since 2026-12-27 these notes are too.

## How this came about

Joel reopened the question of sound fonts on 2026-12-26 (`js-synthesizer-investigation.md`). Five
short pieces were made on each of four guitars, outside the repository, at one loudness: single
notes, soft to loud, repeated notes, chords, and a blues phrase with a bend.

- **Green Gretsch,** what unstrung plays now. Joel likes how clean it is.
- **FreePats electric guitar, jazz version,** a CC0 sound font. Its chords sounded better to him than
  the Gretsch's, but it sounded too much like an electric guitar.
- **Meta Steel Guitar and Meta Nylon Guitar,** CC0. Joel chose the steel-string.

He also found General MIDI sound fonts (GeneralUser GS and FluidR3) poor. Commercial libraries were
ruled out: none was found whose published terms allow the recordings inside an app, and this
repository is public.

The Gretsch looked expensive to keep beside the steel-string, 279 MB against 35 MB, until it was
noticed that one figure was uncompressed and the other compressed. Compressed, the Gretsch is 27 MB
with every take. That removed the reason to drop it, and the reason its other recordings were left
out.

Two things learned on the way:

- **Songs do not use round robins.** `loadFullSample` in `src/renderer/renderer.js` loads one
  recording for each pitch and loudness and every repeat of the note uses it. Only the Guitar
  Samples dialog steps through the takes.
- **alphaTab's own player skips stereo sound fonts.** It loads mono samples only and logs a warning
  for the rest.

## The steel-string recordings

- Source: https://github.com/facebookincubator/Meta-open-sound, `systems/instruments/meta-steel-guitar`,
  release `meta-steel-guitar-v1.0.1`. CC0.
- 375 recordings: 125 string and fret positions at three loudnesses, soft, medium and hard. They
  match the `p`, `mf` and `f` that `velocityLayerFor` in `src/shared/audioTrack.mjs` already gives.
- Every string from open to fret 20, E2 to C6. One is missing: B2 on string 6, fret 7.
- One take of each. There are no round robins.
- 48.7 minutes in all, 48 kHz, 24-bit, stereo, though the two channels are nearly the same: mixed to one
  they lose 0.03 dB. The full-quality download is 661 MB. The test pieces used the 25 MB mono Ogg version.

## The Gretsch recordings left out

From the pack the Gretsch came from,
https://github.com/sfzinstruments/karoryfer.black-and-green-guitars, CC0. They were dropped on
2026-07-25 to save space. Each set covers every note from E2 to D6, at one loudness.

| Set | Recordings | Takes of each note | WAV | Typical length |
| --- | --- | --- | --- | --- |
| Hammer-on | 94 | 2 | 46.1 MB | 3.7 s |
| Staccato | 188 | 4 | 15.2 MB | 0.6 s |
| Release, the sound of a string let go | 188 | 4 | 11.8 MB | 0.5 s |

That is 73 MB of WAV, and about 7 MB as Opus, going by the ratio of the recordings we have. They have
not been downloaded: the lengths are worked out from the file sizes, taking them to be mono, 24-bit
and 44.1 kHz like the rest of the pack.

How often songs would use them, counted over 38 different files in Joel's own collection, guitar
tracks only, 90,298 notes:

| Marked in the file | Notes | Files |
| --- | --- | --- |
| Hammer-on | 418 | 29 |
| Pull-off | 352 | 24 |
| Staccato | 696 | 6 |
| Dead note, x in a tab | 1,386 | 14 |
| Palm mute | 1,175 | 3 |
| Slide out of a note | 428 | 23 |
| Bend | 148 | 14 |

The pack has nothing for pull-offs or palm mutes. Bends and slides need no recordings: see Left for
later.

## The bass recordings left out

The bass is the "dark black" one of
https://github.com/sfzinstruments/karoryfer.black-and-blue-basses, CC0, plain "reg" articulation. The
pack has every note from B0 to E4, 42 of them. unstrung has only the 17 below E2, chosen on 2026-08-17
to keep one recording for each pitch and save space.

| Set | Recordings | WAV |
| --- | --- | --- |
| Normal notes, E2 to E4, at the three loudnesses unstrung uses | 300 | 199 MB |
| Staccato, B0 to E4 | 168 | 30 MB |
| Ghost notes, two loudnesses, B0 to E4 | 336 | 72 MB |
| Releases, B0 to E4 | 168 | 26 MB |

The first is the one that ends the change at E2: about 19 MB as Opus. The pack also has a fourth
loudness, which unstrung cannot ask for, and strings struck behind the bridge. It has no hammer-ons.

In Joel's 38 files there are 15 bass tracks. They play 7,814 notes, and 2,221 of them, 28 percent, are
E2 or higher and sound on the Gretsch today. None is above E4, so the pack covers them all. The other
sets matter less: 97 staccato notes, 30 dead ones and 6 ghost notes.

## What unstrung has already

- Every note of a tab carries `string` and `fret`, from `buildAudioTrack`. So does every note of a
  chord in the Chords item, from `buildStrokePlan`.
- A note already rings until its own string is struck again, or damped by a dead note.
- alphaTab marks the note a hammer-on or pull-off lands on, with `hammerPullOrigin`, and staccato
  notes with `isStaccato`. unstrung describes both in a measure but plays them as any other note. A
  dead note sounds nothing.
- unstrung lists a track for its General MIDI program: 24 to 31 are guitars, 32 to 39 basses
  (`isGuitarOrBass` in `src/shared/scoreMetadata.mjs`). The player does not look at it.
- What ignores the string is the choice of recording: the sample map, the cache keys
  (`midi:velocity`) and `getGuitarSampleAudio(key, velocity)` all go by pitch and loudness alone.
- `npm run build:web-audio` encodes every recording as Opus, and `npm run start:web-audio` runs the
  desktop app on the result.

## Choosing the steel-string recording

One rule, in `src/shared`, with no knowledge of files or the platform:

1. **The string.** On a six-string track, the note's own string. Otherwise the string whose open pitch is
   nearest the note's, which sounds at `midi - fret`, and on a tie the higher string. A capo counts as
   part of the string.
2. **The pitch is recorded on that string:** that recording plays. In standard tuning this is always
   the written string and fret, but for the one missing.
3. **The pitch is below that string's own open note,** because the string is tuned down: its open
   recording plays, lowered. See Lowered strings.
4. **Neither,** as for the missing B2 on string 6: of the strings with this pitch recorded, the one whose
   open pitch is nearest, and on a tie the lower. B2 comes from string 5, fret 2.
5. **No string or fret,** in a file without tab: the lowest string that reaches the note at fret 4 or
   below, and string 1 from E4 up. That is Meta's own default.

### Outside its range

- **Below E2:** see Lower tunings.
- **C#6 and D6:** the Gretsch has them and the steel-string does not. They are made from the C6
  recording, one and two semitones up, so no song that plays today stops playing.

## A bass track plays the bass, a guitar track the guitar

Today the pitch alone decides: bass below E2, Gretsch from E2 up. Instead the track decides, once, for
all its notes:

- **A bass track** plays the bass, B0 to E4. Up to three semitones above E4, which reaches the 24th
  fret of a bass, the note is made from the E4 recording. Anything higher goes to the guitar, as now.
- **A guitar track,** a progression, a chord and an exercise play the chosen guitar.
- **A tablature part that names no instrument,** which MusicXML allows, is a bass where it has four or
  five strings and the lowest is tuned below E2, and otherwise a guitar.

The bass is the same whichever guitar is chosen. A backing track with a bass line, in
`blues-improvisation-tools.md`, was limited by this change of instrument and no longer would be.

## How recordings are kept

Joel's rule of 2026-12-26, the same for every recording, old or new:

1. **The repository keeps the WAVs,** as they were pulled from GitHub. The notes unstrung makes for
   itself, such as the low ones, are WAVs beside them.
2. **The build makes the compressed copies,** tuned, from the WAVs.
3. **The app and the web version play those.** Nobody downloads the WAVs with the app.

Storing only the compressed copies, storing FLAC and forking the packs were all considered, to save
space on GitHub, and turned down as too complicated for what they save.

## Tuning every recording

Some recordings are out of tune, and unstrung plays them that way today. All 1,009 were measured on
2026-12-26 with the tuner's own `detectPitch`, as the note settles, 0.8 to 1.6 seconds in:

| Set | Typical | Middle 80 percent | More than 10 cents off |
| --- | --- | --- | --- |
| Gretsch | 6 cents sharp | 7 flat to 11 sharp | 72 of 413 |
| Bass, the 17 notes we have | in tune | 3 flat to 5 sharp | 3 of 204 |
| Steel-string | 2 cents sharp | 5 flat to 7 sharp | 14 of 367 |

- The Gretsch's worst note is F#2, about 20 cents sharp in every take, then F2 at 14, both on the low
  string. The packs' maps have no tuning corrections to read.
- 25 recordings, 17 Gretsch and 8 steel-string, had died away too far to be read at that point.
- A string also starts sharp and settles. On hard-picked notes that is typically 3 cents on the
  Gretsch, 7 on the steel-string and 9 on the bass. A real guitar does it too, so it is left alone.

**Decided 2026-12-26: correct the files, not the playing.** The first idea was for the player to start
each recording slightly slower or faster. Joel asked why the files are not simply corrected, and that is
better: the Opus copies are made from the WAVs anyway, the correction is done once and well, and the
player has nothing to know about it.

- A script measures every recording once and writes its error in cents to a small file in the
  repository. High notes die away sooner and are measured earlier. A reading that disagrees with the
  other takes of its note is looked at rather than trusted: one soft F5 read 37 cents sharp as it faded.
- The build reads that file and corrects each recording as it encodes it, by the same slight change of
  speed, at most about 1 percent.
- The WAVs are left as they were pulled. Overwriting them would store another copy of each in the
  repository's history, and a wrong measurement could not be put right by building again.

Tried outside the repository on six recordings 12 to 23 cents out, four of the Gretsch's and two of the
steel-string's. After correcting and encoding, all six measured within 0.1 cents, and the files were the
same size.

## Lower tunings

### How low a guitar goes

- Every tuning unstrung knows, `TUNINGS` in `src/shared/musicTheory.mjs`, stops at C2, four semitones
  below E2: half step down at D#2, drop D, DADGAD, open G and open D at D2, and drop C at C2.
- In Joel's files, 2 of the 62 guitar tracks go below E2, 802 notes of 88,912, all on string 6. The
  lowest is C#2, three semitones down.
- A seven-string guitar's lowest string is B1, five semitones down. Joel asked for B1 on 2026-12-26.

So five notes, D#2, D2, C#2, C2 and B1, cover it. They can be made from the guitar's own E2, open
string 6.

### Ways to make them

1. **Slow the E2 recording down.** The pitch and the speed drop together, 11 percent for D2, 21
   percent for C2 and 25 percent for B1. It can be done as the app plays, or ahead of time.
   Samplers do it routinely, and it is how the bends in the test pieces were made. The drawback is
   that everything drops, the body of the guitar as well as the string: a slightly bigger, duller
   guitar, with a softer attack.
2. **Lower only the string, ahead of time.** A pitch shifter can lower the note and leave the body's
   resonance and the timing where they are, which is nearer to what happens when a real guitar is tuned
   down. ffmpeg, which the build uses already, has one: `rubberband`, with `formant=preserved`. It
   would be run once and the results kept as ordinary recordings: 15 for the steel-string, five notes at
   three loudnesses, about 3 MB. It can smear a pick attack, which is what to listen for.
   Tried on 2026-12-26, that option alone did little on notes this low: C2 came out nearly as dull as
   E2 slowed down. The test pieces add a filter that gives the lowered note the tone measured from the
   real E2, and the build would have to do the same.
3. **Recordings of a guitar tuned down.** The real thing. No free set was found of an acoustic guitar
   or an acoustic baritone going below E2. Joel could record his own, but one or two notes from another
   guitar, room and microphone would stand out, as the bass does now.
4. **The bass,** as now. An awkward match for the steel-string: an electric bass under an acoustic
   guitar.

**Decided 2026-12-26: slow the E2 recording down, to B1.** Joel compared the two ways and the bass, in
drop D and drop C on both guitars. He found it hard to hear a real difference, and asked for whichever
lands closest to the right notes, since a musician might hear what he does not.

Both land equally close once E2's own tuning error is allowed for. From D#2 down to B1, at all three
loudnesses and on both guitars, slowed notes settled within 3.2 cents and shifted ones within 2.2, and
the overtones stayed within 3 cents of where E2 has them. Slowing won for the rest:

- Every note behaves like the one it was made from. With the shifter, how sharp a note starts varied
  from one to the next, by up to 5 cents more than slowing gave.
- It cannot smear a pick attack, and it has no settings to choose.

A script makes these notes once, as WAVs in the format of the pack they come from, and they are committed
with the rest. From there they are like any other recording: measured, then tuned as they are encoded.
The few notes added above a range, C#6 and D6 for the steel-string and F4 to G4 for the bass, are made
the same way.

The test pieces Joel heard had no tuning correction in them. If the low notes ever sound too dull, the
tone filter made for the second way works on a slowed note as well.

Below B1 stays on the bass, as now. The same applies to the Gretsch, whose lowest note is E2 too, and to
its hammer-ons, staccato and releases.

### Lowered strings

In DADGAD, string 1 open is D4. The steel-string has D4 recorded on string 2, fret 3, but **Joel decided
on 2026-12-26 that the open string plays its own recording, lowered,** which keeps the ring of an open
string. The same goes for a first fret that is still below the string's own open note.

- This is for the steel-string only. The Gretsch has one set of recordings for each pitch, not for each
  string.
- In every tuning in `TUNINGS`, strings 1 to 5 go down by two semitones at most. So each needs two notes
  made from its open recording, one and two semitones down, at three loudnesses: 30 files, about 114 MB
  as WAV and 5 MB as shipped. String 6 has its notes down to B1 already.
- A string tuned down further than that takes the pitch from another string, by point 4 of the rule.

## How the Gretsch sets would play

The file always wins, as in the rules at the top of `src/shared/audioTrack.mjs`: a recording from
these sets plays only where the file marks the technique. Progressions and chords made in unstrung
mark none, so they sound as they do now.

- **Hammer-on.** The note it lands on, on a higher fret than the note it came from, plays the
  hammer-on recording. The note before it ends there, as now.
- **Pull-off.** There is no recording. The normal recording of the note it lands on plays, started just
  after its pick attack and faded in over a few thousandths of a second, so there is no fresh pluck.
  Joel chose this on 2026-12-26 over using the hammer-on recording. The pack's releases are not
  pull-offs: they are a note ending, about half a second long, with no lower note ringing on.
- **Staccato.** The staccato recording plays, whatever length is written. On a bass track, and on the
  steel-string, the normal recording is ended early instead, at half its written length. That is what
  alphaTab's own player does.
- **Release.** Where a dead note damps a ringing string, the release recording of the note it stops
  plays at that moment. Where the string was already quiet, as in a run of muted strums, the release
  of the dead note's own pitch plays. This is a stand-in, not a recording of a muted strum, and may
  not sound right. If so, dead notes stay silent.
- **Loudness.** With one loudness to each set, the note's dynamic sets the level instead of choosing
  the recording. The pack plays hammer-ons and staccato at the same level as picked notes, and
  releases roughly 18 to 24 dB lower. Start there, and Joel sets them by ear.

**The steel-string and the bass** have no hammer-on recordings, and a Gretsch hammer-on in a steel-string
line would probably stand out. They play pull-offs the Gretsch's way, and hammer-ons too.

`scheduleGuitarNote` in `src/renderer/renderer.js` can already start a recording past its attack, with
`into`. What it lacks is the short fade in, without which the start would click. No new files are needed.

## Repeated notes

In a song or a progression, a repeated note plays the same take every time. Decided 2026-12-26:

- **The Gretsch and the bass step through their takes,** in the pack's order, for each pitch and
  loudness. The Gretsch has two or four, the bass four. Which take a note plays is settled when the
  track is built, so a passage sounds the same each time it is played.
- **The steel-string repeats its one take.** The test pieces tried borrowing the notes a fret above and
  below, retuned. It can be looked at again later.

This makes true what `user-docs/third-parties.md` says already, that a repeated note uses a different
recording each time, except on the steel-string, which it will have to say.

## Steps

Five parts, in order. Each part can be released by itself, and each step checked before the next.

### Part 1: compress and tune the recordings

1. **Ship the Opus copies.** `npm run dist` runs `scripts/build-web-audio.mjs` first and packages its
   output in place of the WAVs under `src/assets/samples` and `src/assets/speech`. The same script
   does the guitar, the bass and the spoken chord names, so all three change together.
2. **One way of reading.** `src/main/main.js` always reads the Opus copies, when run from source too,
   so what Joel tests is what ships. `npm start` builds them first: about 40 seconds the first time,
   quick after that. A flag plays the WAVs, for comparing, in place of `--web-audio` now.
   `sliceWavToDuration`, which cuts a recording to length, goes: Opus cannot be cut by bytes.
3. **Tune them as they are encoded,** as in Tuning every recording. The web version uses the same files,
   so both are corrected. This is the part of the plan heard first, in every song.
4. **The WAVs stay in the repository** as the masters. Opus is lossy, so any change of bitrate, format
   or tuning starts again from them.
5. **Checks.** `scripts/progressions/verify-sample-range.mjs` reads WAV bytes from the app and must
   decode Opus instead. It then measures every recording that ships, and fails on one more than 3 cents
   out once settled, leaving aside those listed as too short to read. The packaged app is run too, not
   only the source, since what is packaged is what changes.

### Part 1, as built

Built 2026-12-26. Joel listened to it on 2026-12-27 and it sounds fine.

- **Measuring.** `npm run measure:tuning` writes `src/assets/samples/tuning.json`, about 10 seconds. It is
  run only when recordings are added or changed, and the build stops on a recording with no entry.
- **How a recording is read** is in `scripts/lib/recording-pitch.mjs`. The tuner's detector decides
  wherever it can. On 13 high notes, most of them soft, it wavers or has nothing to read, and the fundamental
  alone is followed instead, by its phase. One soft E4 read 3 to 18 cents sharp by the detector as it
  faded, and 5.2 throughout by its fundamental. Below middle C the fundamental never decides: on low
  strings it reads up to 8 cents flat of the overtones.
- **No recording is too short to read,** as the plan expected 25 to be. One of the 634 wavers too much, a
  soft F#2, `twang_gb3_p_rr2`. It is given the middle of its note's other takes, 21.5 cents, and
  `tuning.json` lists it under `borrowed`. Its fundamental alone says about 14.
- **The bass is sharper the harder it is played,** by 5 to 10 cents between soft and loud on some notes, in
  all four takes. That was the string, and correcting each recording takes it out.
- **The result,** measured in the app after decoding: typically 0.05 cents out, at most 1.6, against 5.4 and
  25 before.
- **`npm start`** encodes only what has changed, tuning included: 50 seconds the first time and
  under 2 after that.
- **The app reads `sample-map.json` and the voice manifests the build writes,** as the web version does,
  from `dist-web/audio`, which is packaged under the same path. It no longer reads the `.sfz` maps.
- **`npm run start:wav-audio`** plays the WAVs, neither compressed nor tuned, for comparing. It works from
  source only.
- **The Guitar Samples dialog** now loads whole recordings, as the web version always has.
- **The installer** goes from 419 MB to 144 MB. The recordings and spoken chord names are 41 MB of it.

### Part 2: choose a recording by more than its pitch

Everything after this needs it, and it changes nothing anyone hears.

6. **A name for each recording.** A shared function in `src/shared` takes a note, the kind of track and
   the chosen guitar and says which recording plays it: instrument, technique, string where the
   instrument has them, pitch and loudness. `getGuitarSampleAudio` takes that name, in both
   `src/main/main.js` and `src/web/platform.js`.
7. **Loading by recording.** The renderer keeps, loads and reports failures by that name instead of by
   pitch: `loadFullSample`, `sampleUnloaded`, `loadAudioTrackSamples`, `unplayableSelectionNotes`,
   the track player and the Chords item.

### Part 2, as built

Built 2026-12-26. It changes nothing anyone hears.

- **The names** are made in `src/shared/recordingChoice.mjs`, and read like
  `green-gretsch/normal/52/mf` or `bass/normal/28/f`: instrument, technique, pitch as a MIDI number and
  loudness. An instrument recorded string by string has `string-2` before the pitch. The takes of a
  recording share its name.
- **The choice is made once,** when the track is built. `buildAudioTrack` puts `recording` on each note, and
  the Chords item and the Guitar Samples dialog ask for theirs the same way. Loading, keeping, playing and
  reporting then only compare names.
- **The kind of track,** guitar or bass, is worked out by `trackKind` in the same file, by the rule in A
  bass track plays the bass, and given to `recordingFor`. It changes nothing yet: the bass still plays
  below E2 and the guitar from there up. Part 3 changes that in `recordingFor` alone.
- **`sample-map.json`** lists the files under each name, 192 of them. `getGuitarSampleNames` replaces
  `getGuitarSampleNotes`, and both platforms look a name up without knowing what is in it.
- **For part 5:** a player keeps the timelines it has built by tempo and strum spacing, in
  `deriveAudioTrack`. The chosen guitar has to be added to that, or a changed setting plays the old one.
- **Checked** by writing down every note the app schedules, before and after: every track of the test songs,
  chords, a progression, a track that goes out of range and the Guitar Samples dialog. All 1,426 had the
  same recording, start, length and level. `scripts/audio/check-recording-choice.mjs`, new, is one of the
  checks `npm test` runs.

### Part 3: a whole bass, low notes for the guitar, and varied repeats

The first two go together: once a guitar track stops borrowing the bass, it needs low notes of its own.

8. **The bass's normal notes from E2 to E4.** `scripts/fetch-bass-samples.mjs` takes only the notes
   below E2 and is changed to take them all. It already corrects the octave the pack's maps are out by.
9. **The track chooses the instrument,** and the guitar plays down to B1, on notes made
   from its E2.
10. **Repeated notes** step through the takes of the Gretsch and the bass, as in Repeated notes. Measure
    how much more a long song loads, and how long that takes on a phone: up to four times as many
    recordings.
11. **Checks.** The pitch of every new recording, the bass's octave above all. A bass line and a drop D
    riff that cross E2, each on one instrument throughout. The range covered stays B0 to D6, so every
    song that plays today still plays.

### Part 3, as built

Built 2026-12-27.

- **The bass** is all there: 504 recordings of 42 notes, B0 to E4, from 204 of 17.
- **The made notes** are 86 recordings, 67 MB: the guitar's B1 to D#2 and the bass's F4 to G4. The first are
  from the open E2, the others from E4. `npm run make:recordings` makes them, from a table in
  `scripts/make-recordings.mjs`. They are in a `made` folder beside the recordings they come from, and
  `src/assets/samples/made.json` names them. A made note is out of tune by what its source is, up to 21
  cents, and is measured and corrected like any other.
- **The track chooses,** in `recordingFor`. A guitar track plays the guitar from B1 up and the bass below
  that. A bass track plays the bass up to G4 and the guitar above that.
- **Repeated notes.** `buildAudioTrack` counts how often each recording has been asked for and puts the count
  on the note, as `take`. The Chords item does the same for what it plays. The app gives the page the list
  of files by name, `getGuitarRecordings`, and `takeOf` picks the file. So the page asks for files, and
  nothing in `src/main/main.js` or `src/web/platform.js` keeps count.
- **Loading.** A long song asks for up to four times as many recordings. A track of 4,920 notes on 16
  pitches takes 64 recordings, 5.0 MB, where it took 16 and 1.3 MB. Decoded they are 75 MB, from 19. In
  Edge slowed to a quarter speed, the time from the first Play to the first note:

  | Connection | Before | After |
  | --- | --- | --- |
  | 20 Mbps | 1.0 s | 2.6 s |
  | 5 Mbps | 2.7 s | 8.6 s |

  That is the first time only: after it the browser has them. `scripts/audio/report-sample-loading.mjs`
  gives the counts and sizes for any song.
- **Memory.** Decoded recordings used to be kept until the app closed. Now, past 300 MB, the ones used
  longest ago are let go, never any the present track needs. Each Play loads what it lacks.
- **Checked:** every recording loads, is in its own octave, and is within 1.6 cents. A bass line from E1 to
  E3 is on the bass throughout, and a drop D riff on the guitar. The range is still B0 to D6.

### Part 4: the Gretsch's other recordings

All three sets are added. Joel decided on 2026-12-26 not to have a listening test first: any that sounds
wrong in the app is adjusted or taken out.

12. **Add the recordings.** A script copies the sets and their maps into
    `src/assets/samples/green-gretsch`, in the pack's own folders, as the rest are. `buildSampleMap`
    reads only names such as `twang_a3_mf_rr1.wav`. These have no loudness in theirs, so it has to
    learn the technique.
13. **Hammer-ons and pull-offs, then staccato, then releases,** one at a time.
    `buildAudioTrack` puts the technique on each note. A staccato note also ends its string early, in
    `ringLengthsInRange`. The rules at the top of `audioTrack.mjs` gain one for each. Attacks are
    measured first: a hammer-on has no pick, so the point that belongs on the beat may be harder to find.
14. **Checks.** The made-up songs in `scripts/test-songs` have all these techniques already. New
    checks: the recording each note asks for, a hammer-on across the end of a loop, and the pitch of
    every hammer-on and staccato recording.

### Part 4, as built

Built 2026-12-27, and heard by Joel the same day. All the levels and times are set in `src/shared/audioTrack.mjs`,
after rule 7, and are meant to be changed by ear.

- **The recordings.** `npm run fetch:gretsch-techniques` fetched the 470, 73 MB, with their maps. Another 50
  were made, B1 to D#2 from the open E2, 15 MB. As Opus the three sets are 8.4 MB.
- **Their names** end in `any`, for the one loudness: `green-gretsch/hammer-on/62/any`. A note asks for its
  technique, and an instrument without recordings of it plays its normal ones.
- **How loud.** The recordings are not levelled against each other. Going by the middle of each set over
  its first quarter of a second, a hammer-on is as loud as a medium picked note and a staccato one as a
  loud note. So each is raised or lowered to be as loud as a picked note of the same dynamic:

  | | Soft | Medium | Loud |
  | --- | --- | --- | --- |
  | Hammer-on | 15 dB down | 1 dB down | 6 dB up |
  | Staccato | 21 dB down | 8 dB down | as recorded |
  | Release | 31 dB down | 18 dB down | 10 dB down |

  A release comes out 20 dB below the picked note.
- **Hammer-ons** have no pick noise: their attack is in the first 9 ms, where a picked note's is 20 to 33 ms
  in. They begin in the middle of a sound, as releases do, and would click. The pack fades them in over 10
  ms, and releases over 30, and so does unstrung.
- **Pull-offs** enter the normal recording 30 ms past its attack, at the note's full level, and are faded in
  over 5 ms. A hammer-on on the bass does the same.
- **Staccato** on the bass ends at half its written length. So does a hammer-on or pull-off marked staccato,
  on either.
- **Dead notes.** A string counts as ringing for 4 seconds after it was struck. Its release is then of the
  note it was ringing; otherwise it is at the dead note's own fret.
- **Progressions were left as they were,** until later the same day: see Changed, under Assumptions and
  things to check. The plan says they mark no techniques, but a muted stroke, x in a
  strumming pattern, is written as dead notes, and Chord Recall uses one to silence a chord. So releases play
  only in songs, and not in progressions, Chord Recall or the pattern preview. A progression saved and opened as a song has them.
- **Tuning.** A staccato note is corrected by its pitch as it is struck, in the middle of its takes, because
  that is all that is heard. Where its takes disagree by more than 6 cents, and for every release, the
  normal recordings of the same pitch decide. So do they for four hammer-ons whose takes disagree or have
  faded into the noise.
- **The Guitar Samples dialog** has a Technique choice for the Gretsch, and its button is now Play Notes.
- **Checked:** which recording each technique asks for and how it is shaped, in Node and in the app; a
  selection that begins on a hammer-on, repeating; and the pitch of every hammer-on and staccato note.

### Part 5: the steel-string

15. **Recordings.** A script downloads the full-quality release, checks it against Meta's checksums and
    puts the WAVs in `src/assets/samples`. They are committed, and the build encodes and tunes them with
    the rest. The script also writes a small JSON map of string, pitch and loudness to file: the names in
    Meta's set do not fit `parseSfzRegions`, and its SFZ map picks strings by a MIDI controller. The low
    notes are made from its E2, as the Gretsch's were, and the lowered notes of strings 1 to 5 from their
    open recordings.
16. **The rule** for choosing its recording, with a Node check: standard tuning, every other tuning in
    `TUNINGS`, a capo, a seven-string guitar, notes with no string, the missing B2 and the two notes
    above C6.
17. **Level and timing.** One gain for the whole guitar, so it is as loud as the Gretsch against the
    metronome, the bass and spoken chords. Attacks are measured as they load, and need no change: in
    the 40 recordings used for the test pieces they came 8 to 48 ms in, where the Gretsch's are 20 to
    33 ms. Measure all 375, and the pitch of each.
18. **The setting.** Guitar, in the Settings dialog: green Gretsch or steel-string, for everything
    that plays guitar. The Gretsch is the default, so nobody's sound changes when they update.

### Part 5, as built

Built 2026-12-27, and heard by Joel the same day.

- **The recordings.** `npm run fetch:steel-guitar` downloads the release, checks it and each file against
  Meta's checksums, and writes the 375 WAVs unchanged, with their license and `recordings.json`, which
  names them. 845 MB. Another 51 were made, 102 MB: string 6 down to B1, strings 1 to 5 two semitones
  down, and C#6 and D6. Made notes are written in mono, half the size, since that is how they are played.
- **The rule** is `steelString` in `src/shared/recordingChoice.mjs`, its points numbered as under Choosing
  the steel-string recording. Two things the plan left open: a note past fret 20 of its own string, or
  on string 6 at fret 7, goes by point 4 to another string that was recorded playing it, before one whose
  note was made; and "nearest" in point 4 is to the pitch the note's own string is tuned to.
- **Checked against** every tuning in `TUNINGS`, every string and fret from B1 to D6, a capo, a
  seven-string, no string, the missing B2, and the test songs, where 11,405 notes of 11,914 are on the
  string written. The rest are 396 notes of bass tracks, and 113 on the seventh string of a seven-string,
  which play on string 6.
- **Level.** The medium recordings are 5.6 dB above the Gretsch's and the loud ones 4.5, pitch for pitch,
  over their first quarter of a second. The whole guitar plays 5 dB down. Its soft recordings are 15 dB
  above the Gretsch's soft ones, so a soft passage is about 10 dB louder on it: it goes from soft to loud
  over 7 dB, and the Gretsch over 21. One gain cannot change that.
- **Timing.** All 375 attacks are between 2 and 55 ms in, typically 28, and are measured as they load, as
  the others are.
- **Tuning.** 2 cents sharp by the middle, from 14 flat to 13 sharp, before correcting. One could not be
  read, a soft G3 on string 4, and was given the middle of its note's others.
- **Techniques.** It has no recordings of them. Hammer-ons and pull-offs enter the picked recording past
  its attack, staccato ends at half length, and a muted note stops the string and is otherwise silent.
- **The setting** is Guitar, under a new Instruments heading on the General tab. It is kept with the
  others, in the app and in the browser. Changing it while something plays loads the other guitar's
  recordings and carries on from the same place. The pattern preview does too.
- **Loading.** With one take of each note a long song takes fewer recordings than on the Gretsch: the track
  of 4,920 notes takes 16, 2.1 MB, against 64 and 5.0.
- **The Guitar Samples dialog** has the steel-string, with a String choice, and hides Technique and round
  robins for it.

**The whole of it was checked** once part 5 was in: all 38 Node checks; all 69 scripts that drive the app and
the web version; and, in the packaged app, that all 1,966 recordings load, sound in their own octave, and are
within 3 cents of their notes wherever they can be read, typically 0.05. In the browser the setting is kept
across a reload, and a progression asks only for the steel-string's recordings.

### For judging the sounds

Joel had listened to some progressions, Ripple and the Guitar Samples dialog by 2026-12-27. Before going over
the open questions he asked for easier ways to compare. Built the same day:

- **g, a playback key,** goes round the guitars in `GUITARS`, in a song, a progression or an exercise, playing
  or not, and says the one it came to. It changes Guitar in Settings, so everything open follows and it is
  kept. On a bass track it says there is only one bass and changes nothing. A third guitar joins by being
  added to `GUITARS`; a second bass would need a list and a setting of its own. It is the one playback key
  with no button or field in the item: on a phone, use Settings.
- **Listen to Guitar Samples** is in the Help submenu. It has little to do with chords.
- **All by string** and **All by fret,** String choices for the steel-string. The first plays string 6 from open
  to its last fret, then string 5 from open, and so on. The second plays the open strings from 6 to 1, then
  fret 1 of each, and so on, for comparing the strings with each other. The notes made below each open string
  are left out; choosing one string has them. Fret 7 of string 6 is passed over, as the pack has no recording
  of it, and frets 21 and 22 are on string 1 alone, made from its fret 20.
- **Techniques on every instrument.** Hammer-ons and staccato on the steel-string and the bass, and
  pull-offs on all three, are made from normal notes by `techniqueShape` in `src/shared/audioTrack.mjs`,
  which songs use too, so a time changed there is heard in both. A staccato note's written length is taken
  to be the time between notes. Releases are offered for the Gretsch alone, since nothing stands in for
  them: a muted note on the others is silent.
- **The Gretsch's own technique recordings play as recorded** in the dialog, not at the levels
  `TECHNIQUE_LEVEL` gives them in songs. So the dialog is for how they sound, and a song for how loud they are.

With these he listened again, and after the change under The click in G chords said that all of it sounds
okay. He then went over what is under Assumptions and things to check.

### The click in G chords

On 2026-12-27 Joel heard something like a metronome click under the G chords of a progression on the
steel-string, and not in C, D or Am. He suspected string 6. It was the medium recording of G2, string 6
fret 3. That note is now made from the G#2 at fret 4, a semitone lower, by `npm run make:recordings`. The pack's
own is kept in the repository and not used. Its soft and loud recordings are used as they were.

- **The recording has no fault in it:** no jump, clipping or stray sound. It starts with a knock, the part of
  its sound from 150 to 500 Hz being about 10 dB louder in its first tenth of a second than open low E's,
  and with 2 to 7 dB more pick noise than fret 4.
- **How it was found.** Joel compared clips of the same two measures. The click went with string 6 left out,
  and stayed with the strings lined up by their picks. Of four ways to change the low G, made from fret 4,
  its soft recording, 6 dB down, and cut off more gently, he chose the first.
- **Lining up by the pick was a wrong turn,** though what it showed is true. A note is lined up by where it
  gets loud, and on some notes the pick comes well before that: 12 ms on G2, and 38 and 32 ms on string 3 fret
  3 and string 4 fret 6, where 2 is typical. Left alone.
- **If another note clicks,** these are the ones to suspect. F#2, string 6 fret 2, starts with much the same
  knock at medium loudness. The medium open D3 on string 4 has a tick 734 ms after its attack, and so do the two
  notes made from it, a little later. At 120 beats a minute the string is struck again before then, and at
  slower tempos the rest of a G chord covers it.

### In every part

- **The Guitar Samples dialog.** It plays one run of notes from B0 to D6, changing from bass to guitar
  at E2. Part 3 makes the bass and the guitar a choice. Part 4 adds a choice of technique; loudness
  then applies only to normal notes. Part 5 adds the steel-string, with a choice of string and no
  round robins.
- **Documents.** `user-docs/features.md`, `user-docs/third-parties.md` and the dialog's own text in
  `src/renderer/index.html`. They describe the change from bass to guitar at E2, and
  `third-parties.md` says the installer is large because of the samples, and that only the normal
  picking samples are used.
- **Other checks to bring up to date:** `scripts/audio/verify-chord-sample-cache.mjs`,
  `scripts/audio/verify-note-timing.mjs` and `scripts/web/verify-failed-fetch-retry.mjs`.
- **Joel listens** to songs, progressions and spoken chord names he knows before each release.

## What it costs

Guitar, bass and spoken chord names together, measured as each part was built, but for the first line:

| | Desktop | Web |
| --- | --- | --- |
| Before | 415 MB | 39 MB |
| After part 1 | 39 MB | 39 MB |
| After part 3 | 65 MB | 65 MB |
| After part 4 | 74 MB | 74 MB |
| After part 5 | 113 MB | 113 MB |

The Gretsch alone goes from 279 MB to 27 MB, and to about 34 MB with all three sets. The
installer was 419 MB at 0.14.0, 144 MB after part 1, and is 220 MB after part 5. The web version's archive
goes from 42 MB to 118.

- **The repository grows,** for good, and part 1 does not shrink it. The new WAVs come to about 1.3 GB:

  | Recordings | WAV |
  | --- | --- |
  | Bass, E2 to E4 | 199 MB |
  | Bass, F4 to G4, made from E4, and Gretsch, low notes made from E2 | 67 MB |
  | Gretsch, hammer-ons, staccato and releases, and their low notes | 88 MB |
  | Steel-string | 845 MB |
  | Steel-string, low notes, lowered strings and C#6 and D6 | 102 MB |

  Git compresses them somewhat, to 1.06 GB, so the repository goes from about 430 MB to about 1.5 GB. GitHub
  prefers less than 1 GB and strongly recommends less than 5 GB. It refuses a push of more than 2 GB, or
  any file over 100 MB, and neither would happen. Joel is not concerned about the space.
- **Quality.** Joel compared Opus at this rate with the WAVs in October, every note and 20 strummed
  chords, and heard no difference (`web-deployment-and-guitar-input.md`). That note put off
  compressing the desktop app until a web version was built, and one has been.
- **Memory and loading.** Opus changes nothing in memory, where recordings are held decoded. A song
  loads more of them on the steel-string, since the same pitch on two strings is two recordings, and
  they are longer. All 375 decoded would be about 560 MB, though no song uses them all. The Gretsch's
  430 would be about 370 MB. Worth measuring on a long song, and on a phone.

## Assumptions and things to check

Parts 3 to 5 were built on 2026-12-27 without stopping for questions, at Joel's asking. He went over what was
decided on the way, a question at a time, later the same day. Pushing and one check on his phone are left.

### Settled by ear

Joel had listened to all of it and kept these four as built:

| What | As built | Where it is set |
| --- | --- | --- |
| How far past its attack a pull-off starts | 30 ms, faded in over 5 ms, at the note's full level | `UNPICKED_SKIP_SECONDS`, `UNPICKED_FADE_IN_SECONDS` |
| How loud hammer-ons and staccato notes are | As loud as a picked note of the same dynamic | `TECHNIQUE_LEVEL` |
| How loud a release is, and that it stands for a dead note | 20 dB below the picked note | `TECHNIQUE_LEVEL` |
| The steel-string against the Gretsch and the bass | 5 dB below its recordings | `INSTRUMENT_LEVEL` |

The last is in `src/shared/recordingChoice.mjs` and the others in `src/shared/audioTrack.mjs`. The made-up
song `scripts/test-songs/Techniques.gp` has all of them.

### Changed

Built 2026-12-27, and not yet heard by Joel:

- **Muted strokes in progressions** and in the pattern preview are heard as they are in songs: the release on
  the Gretsch, nothing on the steel-string. Until then a progression was silent there, and the same one opened
  as a song was not. Chord Recall ends each chord with a muted stroke and is still silent, being the one player
  that passes `releases` as false.
- **A slur to the same fret** plays as a pull-off does, past its attack and at the note's full level. It was
  played as picked.
- **The setting's choices** are Green Gretsch electric and Steel-string acoustic, so that someone new knows what
  both are. g says the same names. The first was Green Gretsch. The setting is still called Guitar, under
  Instruments.

### Kept as built

- **The steel-string's soft notes** are left as recorded, about 10 dB louder than the Gretsch's, to keep the
  guitar's own balance. Turning them down by 5 or 10 dB was the alternative.
- **Repeated notes** step through their takes in the pack's order, counted from the start of the track, so a
  passage is the same each time it is played.
- **A string counts as ringing** for 4 seconds after it is struck, for choosing a dead note's release.
- **A hammer-on or pull-off that is also staccato** plays as a hammer-on or pull-off and ends at half length.
- **Decoded recordings** are kept up to 300 MB.
- **Staccato and releases are tuned** by the normal recordings of the same pitch where they cannot be read.
- **The steel-string's made notes** are mono, and its recordings are kept in stereo as they came.
- **Two tuner checks** allowed a fixed number of odd recordings, 3 and 5. With the steel-string there are 9 and
  8 among 1,232, so they now allow 1 in 100. `guitar-tuner.md` says what those are.

### Still to do

- **The first Play on a phone.** It takes longer than it did, since a track asks for up to four times as many
  recordings. After that the browser has them. The wait has not been measured. Joel judges it when he tests
  the next release from the site, and it is changed if it is too long. Starting with one take of each note,
  the others joining as they arrive, was the alternative.
- **Pushing.** The new recordings come to 1.06 GB on this branch, compressed. GitHub refuses a single push of more
  than 2 GB, and this is under it, but it will be a long upload.

## Left for later

- **Repeated notes on the steel-string,** by borrowing the notes a fret either side.
- **Palm mutes.** Neither guitar has recordings. A filter and an early end might come close.
- **The bass's staccato, ghost notes and releases.** Few songs in Joel's files would use them. If the
  Gretsch's prove worth having, these are added the same way. The ghost notes may suit a bass's dead
  notes.
- **Bends, slides and vibrato.** Bends and vibrato were made in the test pieces by changing the
  playback speed, and slides could be. It would work with any guitar, and is a separate piece of work.
- **The classical guitar** has nearly the same layout as the steel-string, so it could be added the
  same way.

## Settled questions

Joel went through the open questions on 2026-12-26:

| Question | Answer |
| --- | --- |
| Which guitar is the default | The Gretsch |
| An open string tuned down, on the steel-string | Its own open recording, lowered |
| Which of the three Gretsch sets to add | All three, without a listening test first |
| What a pull-off plays | The normal recording with its attack softened, on the Gretsch, and on the steel-string and the bass as needed |
| Whether repeated notes vary | On the Gretsch and the bass, by stepping through their takes. Not on the steel-string |

What was left to be set by ear was settled on 2026-12-27: see Settled by ear, under Assumptions and things to
check.
