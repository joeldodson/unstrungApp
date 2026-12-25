# One activity at a time

Decided by Joel and built on 2026-12-24. It began as Might fix 1 in
`eyesunstrung-review-astra63-assessment.md`, about the metronome playing on over a progression, and
he widened it to a rule: features like these are done on their own, and overlapping them is not
supported.

## The rule

The activities are playing a song's track, playing a progression, playing an exercise (Chord Recall,
since 2026-12-25), trying a strumming pattern (from its item or its dialog), Play Selected Chords in the Chord Library, Listen to Guitar Samples, the
metronome and the tuner.

- **Starting one stops the one before it,** and the status bar says what stopped: "The metronome
  stopped.", "The progression stopped at measure 5." A track or progression keeps its place. One
  that was still loading its samples does not start afterwards.
- **Showing another open item stops what was going,** and says so. Songs, progressions and patterns
  already stopped, without a word. The setting to collapse sections and pause playback on switching
  still turns this off.
- **The metronome goes on when its item is only left.** The one reason found for two things at once:
  reading a song's measures and playing them to the clicks. Joel chose to keep it.
- **The tuner always stops when its item is left,** whatever the setting, and lets go of the input.
- **Stopping something yourself,** with its button or key, or by closing its item or collapsing its
  section, is not announced in the status bar. The rule is for what stops as a result of something
  else.

A song's or progression's own metronome, count-in and spoken chords are part of playing it, not
activities of their own.

## How it is built

`activitiesGoing` in `src/renderer/renderer.js` lists what is going. `stopOtherActivities` is called
by everything that starts, and `stopOnLeaving` by `showItem`. Before this, players were in groups,
'music' and 'preview', and only stopped others in their group; the groups are gone.

The status bar is used because an activity's own live region is hidden with its item. A message the
status bar gets in the same moment, such as that a progression was created, is kept after it.

A new feature that makes sound is added to `activitiesGoing` and calls `stopOtherActivities`.
`scripts/metronome/verify-one-at-a-time.mjs` starts every activity over every other.
