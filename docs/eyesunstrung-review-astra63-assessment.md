# Assessment of Astra's review of eyesunstrung.vip

ChatGPT's Astra reviewed eyesunstrung.vip on 2026-12-23: the articles, unstrung's documentation and
the web app at 0.12.3. Its report is `eyesunstrung-review-astra63-20261223.html`. Joel asked for it
to be checked and sorted into three lists on 2026-12-24.

Astra used no screen reader, microphone, guitar or desktop build. Its main claims were checked here
against the code, the articles and the documentation, not by running the app. Its facts held up
almost everywhere. Items marked "found while checking" are not in its report.

Status on 2026-12-24: all seven Definitely fix items are fixed. Items 2, 3 and 4, Might fix 5 and 7
and the article link in Might fix 6 are in the eyesunstrung repository and reach the site when its main
branch is pushed; the rest reaches it with the next unstrung release. All seven Might fix items
are decided and done.

## Definitely fix

1. **Level 3 played the wrong F.** `user-docs/features.md` and `built-in-practice-progressions.md`
   said the small F on four strings. The app played the six-string barre, the library's default, and
   always had. 18 of Level 3's 36 sections use F. **Fixed 2026-12-24:** see
   `chord-voicings-in-progressions.md`.
2. **Two articles leave the metronome running.** Your First Chord Progression starts the Metronome
   and goes on to a progression with its own clicks without saying to press Stop. Beat and Rhythm
   does the same before Hearing Note Lengths in unstrung (found while checking). **Fixed
   2026-12-24:** both say to press Stop, and so does Learning a New Pattern in Beat and Rhythm, which
   had the same clash. Might fix 1 has since made the metronome stop by itself. The articles still
   say to press Stop, which is right in 0.12.3 and does no harm after it.
3. **Your First Chord Progression's save loses the third stage.** It changes the pattern to All
   Down-Up in Playback Settings, then says to save. Playback Settings are not saved, by design, so
   the file keeps Down Only. The article should use Edit Progression. **Fixed 2026-12-24:** it does,
   and says that a pattern chosen in Playback Settings isn't saved.
4. **The same article gives spaceBar, s and f without mentioning focus mode.** Beat and Rhythm and
   Tuning the Guitar both do. **Fixed 2026-12-24.**
5. **The empty screen only suggests opening a song file.** The Metronome, Tuner, Chord Library and
   practice progressions need none. It also calls the unstrung menu button "the Menu". **Fixed
   2026-12-24:** it names those four first, then Open File.
6. **The tuner says "Stopped." while waiting for the microphone,** after Start has become Stop
   (found while checking). **Fixed 2026-12-24:** the reading is "Opening the input.", and Say Reading
   and Say Input Level say it too, where they said the tuner was stopped. It isn't announced by
   itself, since "Listening." usually follows at once.
7. **`docs/README.md` is out of date** (found while checking): practice progressions "15 to 17
   minutes", now 21 to 22, and `one-player.md` "Nothing built yet", built 2026-11-12. **Fixed
   2026-12-24,** with `web-deployment-and-guitar-input.md`, listed as "Not built" though the web
   version and the tuner are.

## Might fix, and how

1. **The metronome plays on when another item is opened.** Deliberate and documented, but songs,
   progressions and pattern previews all stop. Suggested: keep it playing while browsing, and stop
   it, saying so, when a song, progression or pattern starts. The tuner should be decided the same way.
   **Decided and built 2026-12-24,** then widened by Joel the same day to every activity that makes
   sound: starting one stops the one before it, and the status bar says so. The metronome goes on
   when it is only left; the tuner stops. See `one-activity-at-a-time.md`.
2. **Nothing near Save says that playback changes are not saved.** Decided 2026-12-08 that they are
   not. Suggested: fix the article first, and add a line only if it still catches people. **Decided
   and built 2026-12-24:** a line after the Playback Settings heading, in Joel's words, spoken once at
   the first change to a setting. See `playback-time-signature.md`.
3. **Add measure can shrink the selection** to a measure already in it. Documented and announced.
   Suggested: leave it, since button names that change would be noisy on a long score. **Decided and
   built 2026-12-24:** it still shrinks, and says "Selection started over." before what the selection
   is now.
4. **No built-in progression changes from A to E,** which Introducing Chords lists among the changes
   to practice first. Suggested: a Key of A progression in Level 1. Joel removed the A ones on
   2026-12-05 to keep to single keys. **Decided and built 2026-12-24:** Level 1 has a Key of A
   progression of five three-chord sections, three of them with A and E. See Key of A added, in
   `built-in-practice-progressions.md`.
5. **The tuner's chime needs 2 cents and the words "in tune" need 3,** so the words can come without
   the chime. Documented. Suggested: a sentence in Tuning the Guitar. **Decided and done 2026-12-24:**
   the article says so after "If it says in tune, move on to the next string." The app is unchanged.
6. **Getting Started assumes a song file,** saying .gp files are "all over the web", while Resources
   says Songsterr needs a subscription. Joel's own writing, so his call. Your First Chord
   Progression could link to the web app directly, as Tuning the Guitar does. **Decided and done
   2026-12-24:** Getting Started suggests generating a progression first, which needs no file, then
   opening a .gp file "if you have" one, with a link to Resources. The article links to the web app.
7. **G and A show a different fingering from the articles'.** Chords Used shows the library's first,
   and the articles teach the second. The frets are the same and only the fingers differ, so
   choosing a voicing does not settle it. See Fingers are not in the file, in
   `chord-voicings-in-progressions.md`. **Decided and done 2026-12-24:** Joel chose to explain it in
   the article over making the article's fingerings option 1 in the library. Introducing Chords says,
   for G and for A, which voicing option each fingering is and that Chords Used shows option 1.

## Suggestions for engaging a blind player

### Closer to a resource

- Listen, then play: the app plays a measure, then leaves the same time silent. Nearly the call and
  response in `blues-improvisation-tools.md`.
- Short built-in exercises: a one-string tune and a two-chord change, with no file needed.
- Practice two chords: choose any pair and play just that change.
- A one-minute way into a practice progression.
- A chord played string by string, slowly.
- A measure in plain words while stopped: "String five, open twice, fret three, open."
- Starting points by goal, such as "I want to play something today".
- Help by problem, such as "I cannot find Play".
- Links from an article to its exercise in the app.
- Articles on a first unfamiliar tab, and on making a simplified version of a song.
- Short recordings in articles, such as a full chord and one with a string missed.

### In between

- Checking playing through the microphone: timing first, then single strings. Astra advises against
  grading whole chords.

### Closer to a service

- Resuming where you left off.
- A kit for teachers and peers, with a shared collection of exercises.
- Testing with four to six blind guitarists, and asking for feedback after exercises.

Only these last three make it a service: they involve keeping track of people or running something
for them. Astra also puts off accounts, streaks and a large lesson library. The test in
`blues-improvisation-tools.md` sorts the rest: does it put the guitar in his hands for longer? Short
exercises, practicing two chords, and listen then play pass it best.

## Order of work

1. Voicings in progressions, chosen first by Joel on 2026-12-24. Built that day.
2. The rest of the two fix lists, one at a time. Definitely fix 2 to 7 were done on 2026-12-24. The
   Might fix items were decided and done the same day.
3. Service or resource, and how the site and app should change, to be discussed after the fixes.

## Where each fix goes

Paths starting `../eyesunstrung/` are in the eyesunstrung repository. Pushing its main branch
publishes the site. Read `../eyesunstrung/docs/article-instructions.md` before changing an article.
Search for the words in quotes, since line numbers move.

- Definitely fix 2, 3 and 4: `../eyesunstrung/content/articles/your-first-chord-progression.md`. The
  metronome steps are under "A Metronome for the First Stage", the keys are at "spaceBar pauses it",
  and the save is at "For the third stage" and "To keep the progression".
- Definitely fix 2 again: `../eyesunstrung/content/articles/beat-and-rhythm.md`, before "Hearing Note
  Lengths in unstrung". Its section The unstrung Metronome has the focus mode wording to reuse.
- Definitely fix 5: `empty-state` in `src/renderer/index.html`.
- Definitely fix 6: `setTunerReadout('Stopped.')` and the readout's starting text in
  `src/renderer/renderer.js`.
- Definitely fix 7: `docs/README.md`, at "15 to 17 minutes" and "Nothing built yet".
- Might fix 6: `user-docs/what-is-unstrung.md`, at "all over the web".

## Left from voicings

None of these is agreed. See `chord-voicings-in-progressions.md`.

- A choice is for one measure. There is no way to set every F at once.
- Fingers are not kept, which is Might fix 7.
- tab from the chord field still announces "Measure 1 is F." as focus reaches the Voicing list, which
  says much the same. Joel has been told, and has not said whether to drop it.
