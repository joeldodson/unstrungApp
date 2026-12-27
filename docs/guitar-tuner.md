# Guitar tuner

Discussed with Joel on 2026-11-23 and built the same day as a first version with testing options.
The plan it grew from is the tuner part of `web-deployment-and-guitar-input.md`. Which options stay
is not decided: Joel tries them with the guitar first. This record will be revised once that is
settled.

## What Joel asked for

- A tuner as a top-level item in the unstrung menu.
- Input from the built-in microphone, or a choice of every usable input with the system default
  chosen, since that is no more work.
- Feedback that is fast and continuous, like a needle a sighted player watches move. Joel uses
  Talking Tuner on his iPhone, which can take several seconds to say anything.
- Two questions: does the tuner need to be told the tuning, and does sound from the computer feed
  back into the microphone so that the tuner has to wait and speak instead?

## Answers settled in the discussion

### No tuning has to be chosen

Chromatic mode names the nearest equal-tempered note, A4 = 440 Hz, and how many cents off it the
string is. It works for any tuning. Its weakness is a string more than half a semitone off, which
reads as the neighbouring note: a slack low E reads as D sharp, and could be tuned to D sharp.

String mode measures against the nearest string of a chosen tuning, from `TUNINGS` in
`musicTheory.mjs`, however far off the string is. Both are built, as an option to try.

### Speed

Talking Tuner probably waits for a steady reading and then speaks it. This tuner never waits on
speech. It reads the input about every 15 milliseconds, smooths a few readings, and changes a
continuous sound. From pluck to sound should be roughly 100 to 150 milliseconds: Windows's input
buffering, a window of 2,048 or 4,096 samples, the smoothing, and output.

### Feedback into the microphone

With the Scarlett Solo and the guitar's pickup there is none: sound from the speakers never reaches
the instrument input, so the tone can play all the time.

With a microphone the tone does reach it, and the danger is a loop: the tuner hears its own tone.
Waiting for silence is not needed. Instead the feedback and the guitar are kept in different parts
of the spectrum:

- The feedback tone can sit around 2,000 Hz, the High register option.
- A low-pass filter at 1,000 Hz, two stages, cuts the input before analysis. Open strings run from
  82 to 330 Hz, so tuning loses nothing.
- Readings above 1,100 Hz are ignored.
- Pulses are a few a second, far below any note, so they cannot be read as a pitch.
- Chromium's echo cancellation removes a page's own output from the microphone. It is built for
  speech and may distort a held string, so it is an option, off by default.
- Speech is the remaining risk, since a speaking voice is in guitar range. NVDA's speech cannot be
  timed by the page. The first version kept it short and rare, the note name when it changed; the
  spoken readings Joel asked for on 2026-11-24 say more, so with a microphone and speakers the
  tuner may hear NVDA. Not yet tried.
- Headphones avoid the problem altogether.

## How it is built

### Pieces

- `src/shared/pitchDetection.mjs`: the McLeod pitch method over a `Float32Array`, with the
  autocorrelation done by FFT so it is cheap enough to run sixty times a second; conversion between
  frequency, note and cents; the nearest note and the nearest string of a tuning; and the wording
  of a reading. Pure functions, checked under Node by `scripts/tuner/check-pitch-detection.mjs`.
- The Tuner item in `src/renderer/renderer.js`, opened from the unstrung menu after Metronome.
- Its own `AudioContext`, made on Start and closed on Stop, so it never interferes with the shared
  one that playback uses and replaces when its clock goes wrong.

### Analysis on a timer, not in an AudioWorklet

The earlier plan put analysis in an AudioWorklet. This first version polls an `AnalyserNode` on a
15 millisecond timer instead. A worklet module has to be loaded from its own file, and the desktop
app loads its page from `file://`, where module loading is likely to be refused, or would need the
content security policy widened to `blob:` scripts. The analyser gives the same samples with none
of that. The cost is that analysis runs on the page's own thread; with the FFT it is small. A
background tab's timers are slowed, which does not matter for a tuner nobody is listening to.

### Platform

`getUserMedia`, `enumerateDevices` and Web Audio are the same in Electron and in a browser, so the
renderer uses them directly, as it already does Web Audio. Nothing goes through `window.unstrung`,
and nothing is Electron-only.

- Electron grants media permission itself when no permission handler is set, which is the case.
- Windows has to let desktop apps use the microphone: Settings, Privacy and security, Microphone.
  The tuner says so when the input cannot be opened.
- In a browser the page asks permission once, and input names appear only after it is granted.
  The list is filled again after Start for that reason.
- The input is opened with noise suppression and automatic gain off, and echo cancellation as the
  option sets it.

### Which channel

The Scarlett Solo gives two channels: the guitar on input 1 and the microphone socket on input 2.
Mixed together the guitar would be mixed with hiss. The input is opened asking for two channels and
split; the Input channel option picks the louder channel, the first or the second.

Since 2026-11-24 the Input channel group is hidden until an input is opened, and shown only if the
track's `getSettings().channelCount` is more than one, or not given. Joel asked for it: most people
will use a built-in or USB microphone, with one channel and nothing to choose. With one channel the
first is used whatever the group says, since the splitter's second output is silent. Laptop
microphone arrays may report two channels carrying the same sound; the group then shows, and its
default is right for them. Chromium's fake input always reports two, so `verify-tuner.mjs` makes
the track say one to check the hidden case.

## Testing options

Joel asked for radio buttons where options exclude each other and checkboxes where they combine.
They last until unstrung is closed and are not saved. On 2026-11-24 he trimmed the ones he had
decided; see The trim. What is left:

Radio groups:

- **Mode**: Chromatic (default), or String in a tuning, with a list of tunings.
- **Feedback sound**:
  - Rising and falling tone: one tone whose pitch follows the string, exaggerated six times, so
    50 cents flat is a minor third below the centre. In tune it rests on the centre. The default
    until 2026-12-03.
  - Pulses that slow down: a tone a whole tone below the centre when flat and above when sharp,
    pulsing faster the further off it is, steady when in tune. Like the beating between two
    strings nearly in tune.
  - Both (default since 2026-12-03, Joel's choice): the moving tone, pulsing.
  - None, added 2026-11-24: no tone, so the spoken readings can be tried on their own. The chime
    still plays if it is on.
- **Input channel**: Louder of the two (default), First, Second. Shown only for an input with two
  channels; see Which channel.

Checkboxes, the first three under the Feedback heading:

- **I'm using headphones or a plugged-in guitar, so the tuner's sounds can't reach its input**
  ("I'm using" added 2026-12-03 at Joel's request, to make clear what checking it says): off, the tone
  and chime sit around 2,000 Hz, out of a microphone's way; checked, around 660 Hz. Off.
- **Chime when in tune**: a short rising pair of notes once the string has been within 2 cents for
  a third of a second. On.
- **Speak the note and how far off once it settles**: the spoken readings, in a live region. On.
- **Filter the input for a microphone**: the 1,000 Hz low-pass. On.
- **Echo cancellation**: reopens the input. Off.

## Spoken readings

Asked for by Joel on 2026-11-24, after trying the first version. He saw why Talking Tuner speaks
the number of cents: for someone new to tuning, a sound alone does not make it clear whether the
string is above or below the note. The rules he gave:

1. When a sound is first heard, name the nearest note, how far off and which way: "E2, 10 cents
   flat".
2. While it carries on and changes, say only the number: "7", "4", "2".
3. When it crosses to the other side of the note, say the direction again: "3 cents sharp".
4. When it goes so far that another note is nearer, name that note in full, as in rule 1.
5. When the sound stops, or drops and then quickly rises again because the string was plucked
   again, start over with rule 1.

He asked to keep the sounds, so the speech can be tried with the tone, the pulses or both, and for
a None sound so it can be tried alone. Speech is a checkbox of its own.

Rules 2 and 3 were dropped the same day: the tuner now says one thing per pluck, once the string
settles. Rules 1, 4 and 5 stand. The rest of this section describes the first version; see
Speaking once it settles and The trim.

### How the rules are applied

`src/shared/tunerSpeech.mjs` holds them, free of the page, and is checked under Node by
`scripts/tuner/check-tuner-speech.mjs`. The tuner hands it every smoothed reading.

- In tune is said as "in tune", as the reading and the chime already have it: within 2 cents. So
  Joel's example "7, 4, 2, 3 cents sharp" comes out as "7, 4, in tune, 3 cents sharp". The In
  tune for speech option widens it to 3 cents for speech.
- Leaving in tune needs three quarters of a cent more than the range, 2.75 cents for 2, so a
  string resting at the edge is not said to be in and out of tune over and over. Past 2.75 it
  rounds to 3, so "3 cents sharp" after "in tune" is heard. The chime uses the same margin; it was
  3.5 cents before.
- Changing any speech option starts the speech over, so the next thing said is the full reading.
- A new number is said once the reading is three quarters of a cent from the last one said, so a
  reading sitting between two numbers does not alternate.
- A note is named only once it has held a fifth of a second, so the first instant of a pluck,
  which can read as a neighbouring note, is not named.
- A silence is the existing one: a fifth of a second with no clear reading.

### Pace

NVDA says a live region's new text after whatever it is saying; it does not drop what has not been
said. Readings faster than NVDA can speak them pile up and fall further and further behind the
string. So nothing is said within a set time of the last thing said, and when that time is up the
latest reading is said, not the ones in between. How long suits Joel's voice rate is for him to
find: the Time between spoken readings option offers 0.4, 0.7 and 1 second.

The recorded chord names that practice mode plays were considered instead, since their length is
known exactly and they could be cut off. They are only chord names, numbers would need recording,
and they would go through the same speakers as NVDA. Not pursued unless the live region proves too
slow.

### A new pluck

A string only gets quieter once plucked, so a level that jumps up is a new pluck. Each reading
takes the level of the last 1,024 samples, about 21 ms, rather than the whole analysis window, so
the jump shows at once. A pluck is a level more than twice, 6 dB above, the quietest of the four
readings before it, and above the tuner's input floor. While the level is still rising, and for
four readings after it peaks, nothing else counts as a pluck: some recordings take more than 60 ms
to reach their loudest and were counted twice before this was added.

Across the 448 guitar and bass recordings from C2 to A5, 445 are one pluck each. The other three
are the softest high Gretsch notes, which never reach the input floor and are not read at all. Each
recording started again a second into itself is a second pluck, every time.

With the whole bass, the low guitar notes and the steel-string added on 2026-12-27, 1,224 of 1,232 are
one pluck each. The new ones that are not are five steel-string notes on strings 3 and 4 that swell a
second time. The steel-string also showed something the Gretsch does not: a note from D5 up, picked very
softly, begins under the sound of the guitar's body, at about 100 Hz, and is read as that for its first
fifth of a second. The tuner waits for a reading to settle, and no open string does it.

On a pluck, or a silence, the reading starts over: the smoother is cleared, the note is named in
full again, and the chime can play again.

## Speaking once it settles

### What Joel heard

On 2026-11-24 Joel tried the every-change speech on his guitar, through the laptop microphone and
through the Focusrite, with the Steady response and a second between readings. On the low E he
heard "E2, in tune, 4 cents flat, 5", run together with almost no pause. He asked whether the
problem is inherently hard or the algorithm can be tuned, and remembered that an analog tuner's
needle moved too, but he ignored it as long as it was stable enough near the middle.

### What the string does

The tuner's own detector was run over the ten low E recordings in the Green Gretsch pack, a
reading every 15 ms:

- A pluck starts sharp. The first readings were 4 to 16 cents sharp of where the string settled,
  further for a harder pluck. A hard pluck stretches the string, raising its tension.
- It then slides flat, fast at first and slower later, for about two seconds: 6 to 13 cents in
  all. Between 0.6 and 1.6 seconds after the pluck each recording moved over about 5 cents.
- The Steady response gave the same figures. The string's pitch is moving, not the measurement.
- On the A to high E strings the middle of the note moved about 1.5 cents.

So what Joel heard was the tuner reporting the string faithfully: named a fifth of a second in,
while still sharp, as in tune, then sliding to 4 and 5 flat. The tuner reported every cent of a
slide a needle would show but an eye would ignore. The run-together sound: the second between
readings is counted from when the words go to NVDA, not from when NVDA finishes, so with "E2, in
tune" taking half a second, only half a second of quiet was left.

### The rules

The only way the tuner speaks since The trim:

- Wait until the reading moves less than 3 cents a second, judged over the last half second: the
  middle of its last third against the middle of its first third. At least a second after the
  pluck, at most two seconds.
- Say the middle, the median, of the last half second of readings, in full, in tune within 3
  cents.
- Say nothing more for that sound. A pluck or a silence starts over, and the same words are said
  again if nothing changed. Another note that settles is named in full.

How it got there: at first this was an option beside Every change, and after the first reading it
spoke again on a real change, more than 4 cents from what was said or to the other side of the
note, held 0.3 seconds. The wait was at least half a second and the test 4 cents a second over
0.3 seconds until Joel's first logs, described in the next section. The trim dropped the second
reading.

A fixed wait of half a second was tried first. Two thirds of the low E recordings were still
sliding then and were said twice, first sharp and then in tune. Waiting for the slide to slow
does better, but not perfectly: across the 60 open-string recordings, low E to high E, the first
rules said one thing for 44 and two for the rest, 72 things in all against 184 for the every style.
The ones said twice were low E recordings that keep sliding 5 to 7 cents for two seconds. The rules
were not fitted any closer to these recordings, since Joel's guitar is the one that matters: the
log is for that.

The numbers are `SETTLE` at the top of `src/shared/tunerSpeech.mjs`.

Talking Tuner's wait of several seconds is likely the same problem solved by waiting for the
string to stop sliding.

### Joel's first logs

Joel recorded two logs on 2026-11-24 through the laptop microphone, one tuning the low E, one the B,
G and high E strings, with the settings right: Once it settles, within 2 cents, Steady, 0.7 seconds.
He still heard "E2, in tune", then "4 cents flat" about 0.7 seconds later, on most low E plucks.

The readings show why. His low E reads about 1 cent sharp for the first 0.2 seconds, then holds
near 0 to 1 cent flat from 0.4 to 0.6 seconds, then slides on to 4 or 5 cents flat by 1.25
seconds, where it stays. The half second of holding still passed the old test, so the tuner said
in tune, then flat once the slide went past 2.75 cents. His B string moves about a cent and is
still by 0.6 seconds, like the sample packs.

`scripts/tuner/replay-tuner-log.mjs`, removed with the log and never committed, replayed a log's
readings through the spoken readings, and could change the `SETTLE` numbers from the command line. Replaying the low E log with the old numbers
said exactly the 37 things the log records, so it is a faithful model. Three changes were tried:

| Numbers | Low E log | B, G, high E log |
|---|---|---|
| As logged | 37 things | 31 things |
| At least 1.2 seconds | 27 | 28 |
| At least 1 second, 3 cents a second over half a second | 27 | 24 |
| At least 1.25 seconds, 3 cents a second over half a second | 26 | 25 |

The second of those was chosen. The plucks that said "E2, in tune", "4 cents flat" now say
"E2, 4 cents flat" once, about 1.5 seconds after the pluck. Where two things are still said, the
reading really moved 5 cents or more, mostly while the peg was turned, which is what Joel wants to
hear. The B string is said about half a second later than before.

Across the sample packs' open strings, 52 of 60 are now said once, 62 things in all. Three soft
twangs on the B and high E strings die out in under a second and say nothing. A real tuning pluck
rings longer, but should a short note need saying, the reading could be said when the sound
ends, if nothing was said for it.

The logs also show many plucks counted in silence, before playing and after, from the laptop
microphone's noise rising and falling just over the floor of 0.0018. They cost nothing while no
note is heard, since nothing has been said to start over.


### Joel's second log

Joel recorded a third log on 2026-11-24 with the one-second wait, tuning all six strings through the
laptop microphone, within 3 cents. He found it a little better, but heard nothing when he plucked a
string again after a silence without turning the peg enough to change the reading. He took it for
the "only on a real change" part of the settled style, and asked that the settled style always speak
once it has found where most of the note sits: a string that passes through in tune for half a
second and then sits at 5 cents flat for 1.2 seconds is 5 cents flat.

The log shows the second part is what the one-second wait already does. The low E plucks that pass
through in tune and settle 5 cents flat were said as "E2, 6 cents flat" or "E2, 4 cents flat".

It also shows the tuner did speak on those repeated plucks. Every pluck that rang for a second or
more was named in full, including the same words four times running: "G3, 5 cents sharp" at 107,
110, 113 and 116 seconds, "E2, 4 cents flat" at 11, 15, 17 and 20, "D3, 9 cents sharp" three
times. "Only on a real change" applies within one pluck; a pluck or a silence always starts over.
The sounds that said nothing were under a second long. Nearly all were the end of a ringing string,
where the second harmonic takes over, the clarity drops under 0.9, and the reading comes and goes.
One was a real G pluck stopped after 0.7 seconds.

So the words reached the page, and were lost on the way to NVDA. First the tuner was given two
live regions taking turns, so a repeat arrived as new text in a new place. Joel then heard every
reading, but found two regions odd, and pointed out that clearing a single region works elsewhere
in unstrung: perhaps it was not really being cleared.

That fits. `announceLiveRegion()` empties the region and refills it on the next tick. In chord
practice that follows a key press, and Chromium seems to send its accessibility tree at once after
a key press but in batches otherwise. While tuning nobody presses a key, so the emptying and the
refill went out in one batch, as no change. The tuner is back to one region, and a pluck or a
silence now empties it. A pluck comes at least a second before its reading, so the region has long
been empty when the same words come again. `verify-tuner.mjs` checks that the region empties at the
second pluck, a second before the reading. Joel confirmed with NVDA the same day that the one
region now speaks every repeat. The batching is inferred from what Joel heard, not read in Chromium's source.

### The trim

Asked for by Joel on 2026-11-24, after the third log, to tidy the item now the experiments had
answers:

- **Once it settles, without the real-change part**: he found the second reading confusing. He
  had heard "in tune" and then "4 cents flat" on a few more low E plucks, where the string drifted
  slowly after the first reading. When to speak is gone; settled is the only way.
- **Pan** is gone: not useful.
- **Tone register** became a checkbox, Headphones or a plugged-in guitar, so the tuner's sounds
  can't reach its input. Unchecked, the tuner assumes a microphone and speakers in one device, a
  laptop or a phone, and keeps the tone around 2,000 Hz; checked, around 660 Hz.
- **Response** is gone: always Steady, nine readings over a 4,096-sample window, the sound easing
  30% of the way to each reading.
- **Spoken Readings** lost its heading. Its checkbox moved under Feedback, after the chime.
- **In tune for speech** is gone: words, spoken or written, say in tune within 3 cents either side;
  the chime and the tone keep 2. `SAID_IN_TUNE_CENTS` and `IN_TUNE_CENTS` in
  `src/shared/pitchDetection.mjs`.
- **Time between spoken readings** is gone. Joel asked whether it still mattered, since speech now
  waits for the string to settle. It does not: one reading per sound, at least a second after the
  sound begins, is never closer than that to the one before, and a restart forgets the last one
  anyway. The gap is no longer in `src/shared/tunerSpeech.mjs` at all.

Replayed through the new rules, the third log says 37 things where 45 were said, one per pluck,
each the same first reading as before.

Later the same day Joel asked for the buttons to move from after the reading to the end, under a
Controls heading before Keyboard Control, in a `section` labelled by that heading so NVDA lists it
as a region landmark. The live region went with them, after the buttons. Focus still starts on
Start when the item opens.

## The log

Removed on 2026-11-24, before the tuner's first release, once the spoken readings were settled.
Joel had asked for it as a debugging tool only. The UI, `src/shared/tunerLog.mjs`, its check, the
`tuner:save-log` handler and the replay script went; the description stays as a record. The
version first committed, in 546b812, can be brought back from git if logs are wanted again. Joel's
logs are still in `logs/` on his machine, out of git.

Asked for by Joel on 2026-11-24, to record the settings, what is spoken, and the guitar as he plays,
so the tuner can be tuned from his own strings rather than the sample packs.

It is a development tool, not a feature for people using unstrung. Joel said the same day that it
will not be in production and only ever needs to work in Electron. The Log section appears only in
the desktop app, the web build has no way to save it, and `user-docs/` does not describe it. Take
it out, or hide it from packaged builds, before the tuner is settled.

- **Record a log**, a checkbox under the Log heading, off to begin with. While it is checked the
  tuner keeps a log across Stop and Start, up to five minutes of audio, about 58 MB in memory.
  Unchecking it pauses the log; checking it again carries on.
- **Save Log** stops the tuner and saves. A save dialog names the WAV, and the other two files go
  beside it under the same name. Once saved, the log is gone, and the next Start begins a new one.
- **Where**: the dialog starts in `logs/` in the repository, made if it is not there. `.gitignore`
  already leaves `logs` out, so the WAVs stay out of git. An installed copy, which has no
  repository, and the verify scripts' scratch profiles start in `Documents\unstrung\logs`.
- **Names**: tuner-<date>-<time>.wav, as tuner-2026-11-24-153005.wav, from when the log began,
  to the second. Each log has its own name without an epoch time added, and the date and time
  read better. Should two names ever match, the dialog asks before replacing the file.
- **The WAV**: both input channels, 16-bit, at the audio context's rate. Recorded by a
  ScriptProcessorNode, which is deprecated but, unlike an AudioWorklet, loads no module from a
  file.
- **The text log**: a header with the version and when it began, then one line per event, each
  timed in seconds into the audio: every setting whenever one changes, everything said, Pluck,
  Nothing heard for 0.2 seconds, Stopped, Saved. Readable with NVDA.
- **The CSV**: one row per reading, about 66 a second while listening: seconds, the channel read,
  the level used for plucks, the detected frequency and its clarity (blank when nothing was
  detected), the note and the smoothed cents (blank unless the reading was clear), and whether it
  was a pluck.
- Times come from the number of samples recorded, so they line up with the WAV to within about a
  tenth of a second: the recorder hands over audio in blocks of 4,096 samples.
- `src/shared/tunerLog.mjs` makes the files, checked by `scripts/tuner/check-tuner-log.mjs`, and
  `tuner:save-log` in `src/main/main.js` saves them.

## The A string read an octave high

Joel reported on 2026-12-03 that the tuner, in the desktop app and in Chrome, named the open A
string A3, and the low E string held at the fifth fret A3 too. Both are A2, 110 Hz.

His logs from 2026-11-24, all through the laptop microphone, had recorded it: every pluck of the
A string was said as "A3", in all five logs. The readings show why. For the first fifth of a
second after the pluck the detector reads about 220 Hz, the octave above, with a clarity of 0.91
to 0.95. From then on it reads 110 Hz, with a clarity near 0.99. The detector was right; the
smoother was not.

The smoother folded any reading an octave from its current note onto that note, up or down. That
was meant for a string dying away, where the octave above outlasts the fundamental and the
detector reads high: the high readings are folded down. But on the A string the high readings come
first, so the current note was A3, and every correct A2 reading after it was folded up to A3 for
the rest of the sound. No other string did this in the logs.

Since 2026-12-03 folding goes down only. A reading an octave or more below the current note is
folded up while it is alone, but three in a row, about 45 ms, move the note down to them, with the
readings before them. One alone is still folded, because the detector does very occasionally read
an octave low for an instant: once in the logs, on the B string, at a clarity of 0.91.

Replayed through the new smoother, every A string sound in the five logs reads A2 from about a
third of a second after the pluck, and nothing else in them changes. Speech waits at least a second
for the string to settle, so it says A2. The readout says A3 for that first third of a second.
`OCTAVE_DOWN_READINGS` in `src/shared/pitchDetection.mjs` holds the three; two and four did the
same on the logs.

Why the laptop microphone hears the A string's attack an octave high is not known. The sample
packs, recorded from the instrument directly, never do it.

## Keys

While focus is in the Tuner item and NVDA is in focus mode: spaceBar starts and stops, r says the
reading, l says the input level, upArrow and downArrow change the volume of the feedback. The
radio groups keep their arrows.

## Testing without listening

- `scripts/tuner/check-pitch-detection.mjs`: synthetic tones at known detuning, with harmonics
  and noise, and every Green Gretsch sample, read against the pitch in its file name. Since
  2026-12-03 also the smoother on Joel's A string: readings starting an octave high and then
  holding at A2 end on A2, and a single reading an octave low is folded up.
- `scripts/tuner/check-tuner-speech.mjs`: the spoken readings, fed by hand with their times,
  including Joel's case of a string that passes through in tune and settles 5 cents flat; the
  pluck detector on made-up levels and on every recording in the sample packs; and every
  open-string recording read the way the tuner reads it, through to the words: one thing for 57
  of the 60, nothing for three soft twangs that die out within a second, never two.
- `scripts/tuner/verify-tuner.mjs`: drives the app with Chromium's fake input device playing a
  generated WAV, and checks the item's structure, labels, the reading, and that the feedback
  sound follows it. Since 2026-11-24 also a string gliding from 15 cents flat to 6 sharp, said
  once, at two seconds, and not again; a string plucked again while ringing, named in full both
  times, with the live region emptied at the second pluck; the headphones checkbox moving the
  tone; that None silences the tone; the Controls region; and the Input channel group, hidden
  for an input with one channel.

What only Joel can judge: how each sound feels, whether it is fast enough, how the built-in
microphone behaves with the speakers on, and whether speaking once it settles says the right
amount on his own strings.
