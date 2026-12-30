# Design notes

Records of design discussions and investigations, kept so the reasoning survives. Nothing here is
user documentation; that is `user-docs/`, which is the in-app Help and the documentation on
eyesunstrung.vip.

- `saved-progressions-design.md` -- saving, opening, editing and creating chord progressions, and
  why the seed was removed. Built in 0.5.0.
- `screen-reader-findings.md` -- how NVDA reads parts of Unstrung, and the fixes that came from it.
  Records that unstrung is tuned for NVDA, at Narrator's expense, by Joel's choice.
- `web-deployment-and-guitar-input.md` -- running Unstrung in a browser, sample size and
  compression, SoundFonts, and a plan for a tuner, timing feedback and chord checking. The web
  version and the tuner have been built since; timing feedback and chord checking have not.
- `browser-parity-layout.md` -- replacing tabs and the native menu with a left column of open
  items and a page menu, so the desktop app and a browser version work the same way. Built in
  0.6.0.
- `eyesunstrung-site-and-web-app.md` -- rebuilding eyesunstrung.vip with Eleventy and serving the
  web version of Unstrung from it at `/unstrung/app/`, and the documentation pages built from
  `user-docs/`.
- `release-notes-history.md` -- the notes for every release, newest first, including those whose
  GitHub releases were deleted. A copy of each new release's notes is added at the top.
- `js-synthesizer-investigation.md` -- FluidSynth in WebAssembly as an audio engine. Studied and set
  aside.
- `media-session-experiment.md` -- headphone, lock-screen and media-key control of playback through
  the Media Session API, above all AirPods on iOS. Built in 0.7.2 to 0.7.5, with the phone tests
  that shaped it.
- `held-chords.md` -- where generated progressions hold a chord over, and the option, on by
  default, for a change of chord on every measure.
- `strumming-patterns-and-metronome.md` -- a slot grid shared by strumming patterns and a
  configurable metronome, and alphaTab's score, saved as alphaTex, as the model for songs and
  chord progressions. Partly built: alphaTex files, built-in and your own strumming patterns
  (0.8.0), and the Metronome item, clicking in the rhythm of a pattern. Patterns on some
  sections and measures, and patterns up to four measures long, decided and built 2026-11-29.
- `progression-sections.md` -- sections such as verse and chorus in chord progressions, read as
  headings in the Progression list, each able to have its own strumming pattern. Decided and
  built 2026-11-29. A play order of sections by name, each written once in the editor and written
  out in play order in the file, designed and built 2026-11-30, with a number of times to play
  each entry, saved as repeat signs, added the same day.
- `progression-instructions.md` -- notes and instructions on a progression, in Markdown, saved as alphaTex's
  `\notices` and `\instructions`, and why not comments or beat text. Built 2026-11-29 and 2026-11-30.
- `built-in-practice-progressions.md` -- BiPPs: practice progressions shipped with unstrung, in
  numbered levels, each 21 to 22 minutes of sections of three or four chords, every change both
  ways, played with times to play at 50 beats a minute. The chord list, the dialog of disclosures,
  and a catalog of 26 in `src/shared/practiceProgressions.mjs`. Decided and built 2026-12-05.
- `speak-the-notes.md` -- speaking each note or chord just before it sounds, so a song can be
  learned by ear, and why pitching the speech needs platform code. Built on a branch, measured and
  set aside; the branch was deleted 2026-10-19.
- `chord-forms-in-scores.md` -- chords in measure headings. Since 2026-10-26 only the chords the
  file prints, a beat named as a chord only at three different notes or more, and a Chord Symbols
  list with the file's own diagrams. Since 2026-11-10 playback plays exactly the notes written,
  never filling a chord in from its name. Before that, from 2026-10-20: chord forms, the shape the left
  hand holds, worked out from the notes with exceptions and anomalies, and why it was dropped.
  Also listing only guitar and bass tracks.
- `chord-forms-workflow.md` -- retired 2026-10-26 with chord forms: how songs were checked
  against the record of every song while the rules were changing.

- `measure-practice.md` -- one region per track for the measures and playback, with Play and Add
  buttons on each measure, so a song can be learned a measure at a time; and the Chord Symbols in
  the track's details. Decided and built 2026-10-27, with the assumptions made while building.
- `chords-within-a-measure.md` -- more than one chord in a measure of a progression, typed as
  `G D C@4`; progressions kept to chords rather than grown into song editing; speaking the next
  measure, with "repeat". Decided and built 2026-10-30.
- `note-timing.md` -- why notes sounded behind the metronome's clicks (the pick noise at the start
  of every recording), measured for every recording, and starting each note early by its attack.
  Built 2026-10-22.
- `chord-voicings-in-progressions.md` -- choosing a chord's voicing in the progression editor, kept as
  the frets in the file with nothing added to the format; the small F in the practice progressions;
  why fingers are not kept. Built 2026-12-24.
- `your-own-chords.md` -- adding fingerings and new chords of your own to the chord library, why
  not to send them to chords-db, and carrying them in .atex progressions with alphaTex's `lf`
  finger marks so a reader can add them. Proposed 2026-11-01, not built.
- `steel-string-guitar.md` -- the plan for unstrung's recordings: compressing the desktop app's; the
  whole bass, for bass tracks only, so nothing changes instrument at E2; low notes for lowered guitar
  tunings; the Gretsch's hammer-ons, staccato and releases; and Meta's CC0 steel-string acoustic as a
  second guitar, played string by string. Steps and sizes. Planned, and its questions
  settled, 2026-12-26; built on the branch `steelStringGuitar` by 2026-12-27, with a list of what was
  assumed and what is to be judged by ear.
- `chord-library-maintenance.md` -- chords-db copied into unstrung's own source file and dropped as
  a dependency, then the library re-seeded from the tabsy-gr/chords-db fork with no thumb
  fingerings and our earlier shapes held for review (built 2026-11-02); what the check rejects, a
  shape checked against the name it is given, two other sources looked at and not taken, and,
  proposed, a maintainer tool for adding shipped fingerings and how your own items are handled
  when a release ships the same thing.
- `scarlett-solo-and-archtop.md` -- what every control on the Scarlett Solo 4th Gen and the
  Eastman AR905CE does and how to set them for a guitar, gain by ear without the halo, why the
  Solo's gain is analogue, Focusrite Control 2's MIDI control and mobile remote, what an
  Electron-only feature could reach, and announcing the input level from the audio. Notes from
  2026-11-08 and 2026-11-09, nothing built.
- `guitar-tuner.md` -- the tuner: chromatic and string modes, a continuous sound instead of speech,
  keeping that sound out of the microphone, and the testing options Joel is trying. First version
  built 2026-11-23; which options stay is not decided.
- `project-review-2026-11.md` -- a full review of 0.10.2 by Fable 5.2 on 2026-11-10: nineteen
  findings by severity, then architecture, security, build and code quality, nothing changed.
- `project-review-2026-11-assessment.md` -- each of those findings checked against the code and
  the song files the same day: all accurate, two with their intent or effect overstated, and one
  related gap in reading second voices.
- `eyesunstrung-review-astra63-assessment.md` -- ChatGPT Astra's review of eyesunstrung.vip and the web
  app, checked on 2026-12-24 and sorted: what to fix, what might be fixed, and its suggestions for
  engaging blind players. The running list of what is done.
- `unstrungApp-code-review-astra63-assessment.md` -- Astra's code review of 0.13.0, checked against the
  code on 2026-12-24: which of its 21 findings were fixed, which were not and why, and what Joel
  decided. The review itself is `unstrungApp-code-review-astra63.html`.
- `test-songs.md` -- the made-up songs in `scripts/test-songs/` that the checks open in place of licensed
  ones: why nothing in them may come from a real song, what each is for, how to add a case, and what they
  do not cover. Built 2026-12-24 and 2026-12-25.
- `removing-musicfiles.md` -- doing without the ignored `musicfiles` folder: what was planned, what was
  built instead, and the thirteen investigation scripts deleted along with it. Finished 2026-12-25.
- `checks.md` -- `npm test` and `npm run test:songs`, which run the Node checks, and the app and
  browser drivers they leave out. Added 2026-11-11.
- `one-player.md` -- moving chord practice onto the audio track player, decided 2026-10-14 and
  never done; why there are two players, the twenty differences between them, and how each was
  decided on 2026-11-12. Built the same day.
- `one-activity-at-a-time.md` -- the rule that everything that makes sound, and the tuner, is done on
  its own: what starting or leaving one stops, why the metronome goes on when it is left, and how a
  new feature joins. Decided and built 2026-12-24.
- `playback-time-signature.md` -- playing a progression of one chord per measure in another time
  signature from Playback Settings, without editing or saving it; how a progression's measures
  differ from a song's bar lines. Decided and built 2026-12-08.
- `blues-improvisation-tools.md` -- tools for learning to jam and improvise in the blues: backing
  tracks, a lick library and call and response, an article to go with them, and a backing of
  bass line and riffs rather than strummed chords, limited by the bass recordings stopping below
  E2. Discussed 2026-12-11, nothing built; a scales article on eyesunstrung comes first.
- `exercises-and-chord-recall.md` -- exercises answered on the guitar: a cue, a silent turn, then the
  answer. Chord Recall, the first, built 2026-12-25 for ear training: what was decided, how the
  chords are dealt, the player's own list of chords (2026-12-29), how it is built, and the other exercises suggested.

Older findings live next to the scripts they came from: `scripts/sampleNotes.md`,
`scripts/gp-experiment/gpParsingFindings.md` and `scripts/gp-experiment/songsterrCorpusReview.md`.
