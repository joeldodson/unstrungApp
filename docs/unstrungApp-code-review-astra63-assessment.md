# Assessment of Astra's code review

ChatGPT's Astra reviewed the unstrungApp code at 0.13.0. Its report is
`unstrungApp-code-review-astra63.html`. Joel asked on 2026-12-24 for it to be checked, for anything
clearly wrong to be fixed, and to be asked about what is opinion.

Each finding was checked by reading the code. All 21 describe what the code did. The weakest part is the
advice on structure and testing at the end, which is sound in general but not tied to a fault.

## Fixed on 2026-12-24

The numbers are Astra's.

1. **The editor closed on a progression that could not be written,** such as one in 4/3, and it was lost.
   The note value that gets a beat is now a list of 1, 2, 4, 8 and 16 in all three dialogs that ask for
   it, chosen by Joel over a number field that refuses other values.
   The editor also tries writing the progression before it closes, and stays open with the reason and
   focus on what to change. See `progressionProblem` in `src/shared/songScore.mjs`.
2. **A strumming pattern was said to be saved when it was not.** A failed save, delete or import now says
   so, and the dialog stays open. The desktop app had the same fault and is fixed too.
3. **A progression over 1 MB was saved and could not be opened.** It is refused, with its size.
   The limits for saving and opening are now the same numbers, in `src/shared/fileLimits.mjs`.
4. **Apply ignored a refused section name.** It stops, on the field.
5. **Two saves of one file could share a temporary file.** Saves to one file now wait for each other, and
   each has its own temporary file.
6. **A progression waiting for samples could take over from the metronome.** It now joins the rule in
   `one-activity-at-a-time.md` while it waits.
7. **A pattern changed while paused could play without its low notes.** Play now checks for samples it
   lacks every time.
8. **One lost download blocked a track for good.** Play tries the lost samples again. The message no
   longer says the notes are out of range when the connection failed.
9. **A browser cache that would not open stopped all sound.** The samples are downloaded instead.
10. **A tuner that failed to start could keep the microphone open.** It lets go of it.
11. **Start, Stop, Start could keep the first request for the microphone.** Only the last counts.
12. **A folder that could not be read was described as empty.** Open Saved Progression says that
    permission was refused, the folder is missing, or files could not be read, and what to do.
13. **On a narrow screen a submenu opened off the page,** and a Windows contrast theme hid which menu item
    had focus. Both are fixed.
16. **Closing a song kept its calculated notes in memory.** They now go with the song.
17. **Finding the tempo at each beat was slow in long songs.** A plain score of 2,048 measures went
    from 59 ms to 6 ms. Over 40 song files the result is the same to the last digit.
20. **An edit not yet staged could get into a commit through the Help built from it.** The hook,
    `scripts/hooks/pre-commit.mjs`, now builds from the staged files.
21. **A web build could reuse half-written or outdated audio.** `scripts/build-web-audio.mjs` writes each
    file under another name first, and encodes again when its settings change.

Part of 19 is fixed: a folder listed only down to the depth limit now says it is incomplete.

### Found while checking

- A chord that starts on a miss after a muted stroke came back from its saved file later than it was
  written: with Backbeat Chuck, F on beat 2.25 became 2.5. The new checks caught it.
- A name typed in the desktop Save dialog with another extension gets `.atex` added after Windows has
  asked about replacing. It now asks again if that file exists.
- Strum spacing of only spaces was read as 0.

## Decided by Joel on 2026-12-24

- **14. Which notes decide that a chord is outside the key.** The notes of the fingering played, which is
  also Astra's advice. Until then the library's first fingering answered for every fingering of a
  chord. In C major it changes the answer for D11, Em11, Fmaj13, B7sus4, Bm11 and Bm7, and only where
  a fingering other than the default is chosen. Where one progression plays a chord in the key and
  outside it, Chords Used says so under the fingering it applies to. Built the same day: `areFretsInKey`
  in `src/shared/keyChords.mjs`.
- **15. An all-upstroke pattern can forget a chosen F shape** when a progression is saved and opened,
  because only its top strings are ever written. Left as it is: rare, documented in
  `chord-voicings-in-progressions.md`, and not heard with the pattern it was saved in.

## Not done, and why

- **18, limiting the work in each scheduling step,** and the rest of **19, folder loading.** Both were found by
  inspection, with no delay measured. Worth measuring if either is ever noticed.
- **Splitting `src/renderer/renderer.js` into modules, and removing repeated code.** By Astra's own
  count exact copies are 0.31% of the code. Better done a piece at a time, when a piece is being
  changed anyway.
- **Coverage targets and automatic test runs on GitHub.** The faults it found were in what happens when
  something fails, which the new checks now cover directly.

## Checks added

- `scripts/progressions/check-time-signatures.mjs` and `scripts/audio/check-sound-helpers.mjs`, in
  `npm test`.
- `scripts/progressions/verify-save-failures.mjs`, in the desktop app.
- `scripts/web/verify-failures.mjs`, in the web version. Against 0.13.0 it fails 26 checks.

None of them needs a song file.
