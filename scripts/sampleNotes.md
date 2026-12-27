# Notes on the audio samples

Things worth remembering about how the sample set is built and checked.
The README covers what the samples are and why they were chosen;
this file covers the mechanics that only matter when changing them.

## The bass library is written an octave high

`scripts/fetch-bass-samples.mjs` fetched the bass samples,
and exists mostly for one reason.
The sfz files shipped with
[Black And Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses)
place its recordings an octave above where they actually sound,
because they are written for bass notation,
which sounds an octave below what is written.
The guitar library,
[Black And Green Guitars](https://github.com/sfzinstruments/karoryfer.black-and-green-guitars),
does not do that.

Trusting both libraries' own key numbers would have put every bass note an octave too high,
and nothing would have failed visibly — the notes would simply have been wrong.
The fetch script corrects the octave when it writes the map unstrung reads.

If the sample set is ever extended with another library,
check its sfz key numbers against the sound before trusting them.

## Verifying the pitch of what shipped

`scripts/progressions/verify-sample-range.mjs` measures the recordings themselves
to confirm each key in the map sounds at the pitch it claims.
Run it after any change to the sample map, the tuning or the fetch script.
It is the only check that would catch an octave error like the one above.
With `--packaged` it checks the packaged app in `release/win-unpacked` instead of the source.

## Tuning

The recordings are up to 25 cents out of tune as they were made.
`npm run measure:tuning` measures each one and writes `src/assets/samples/tuning.json`,
and `scripts/build-web-audio.mjs` corrects each as it encodes it.
The WAVs are never changed.
Run it when recordings are added or changed, and look at what it lists before committing the file.
`docs/steel-string-guitar.md` has the reasoning.

## Which instrument plays

A guitar track plays the guitar chosen in Settings, B1 to D6, and a bass track the bass, B0 to G4.
Only a note past the end of its own instrument goes to the other.
The choice is made in `src/shared/recordingChoice.mjs`, which names every recording.
Until 2026-12-27 pitch alone decided, the bass below E2 and the guitar from there up,
so a bass line crossing E2 changed instrument.

## The Gretsch's hammer-ons, staccato and releases

`npm run fetch:gretsch-techniques` fetched them from the same pack, with their maps.
Each is at one loudness, so their names end in "any",
and how loud each plays for a dynamic is set in `src/shared/audioTrack.mjs`.
Hammer-ons and releases begin in the middle of a sound, and click unless they are faded in.
Staccato notes are too short for the usual reading of their tuning, and releases have no note in them;
the top of `scripts/audio/measure-tuning.mjs` says what is done instead.

## The steel-string

`npm run fetch:steel-guitar` fetched Meta Steel Guitar 1.0.1 and checked it against its published checksums.
It is a download of 661 MB, all in one archive.
The WAVs are stereo and as they came, in `src/assets/samples/meta-steel-guitar`, and the build mixes them to mono.
`recordings.json` beside them says what each is of, since the pack's own map chooses strings by a MIDI controller.

It is recorded string by string, so its names have the string in them, as in `steel-string/normal/string-2/64/p`.
Which string plays a note is worked out by `steelString` in `src/shared/recordingChoice.mjs`.
The ranges written there must agree with the recordings there are,
which `scripts/audio/check-recording-choice.mjs` checks.

## Notes no pack has

`npm run make:recordings` makes them from the nearest note there is, played slower or faster:
the guitar's D#2 down to B1 from its E2, for each technique, the bass's F4 to G4 from its E4,
and the steel-string's lowered open strings and its C#6 and D6.
It also makes the steel-string's medium G on string 6 from fret 4, in place of the pack's own, which starts with a knock.
A made note is played rather than a pack's note of the same name.
They are WAVs in a `made` folder beside the ones they come from,
named in `src/assets/samples/made.json`, and committed.
Measure the tuning again after running it.
