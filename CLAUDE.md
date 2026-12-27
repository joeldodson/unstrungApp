# Working with this user

The user is totally blind and uses a screen reader (NVDA) to operate this
app. Keep this in mind for every session on this project:

- **Do not take screenshots to verify UI work.** The user cannot see them,
  and generating/reviewing screenshots as an intermediate verification step
  wastes time and tokens. Screenshots only matter if the user explicitly
  asks for one (e.g. to share with a sighted collaborator).
- **Do not treat visual/screenshot inspection as the verification step for
  this app.** Verify behavior through other means: automated/driver
  scripts (e.g. Playwright driving the Electron app and asserting on DOM
  state, ARIA attributes, focus, and text content), unit-style checks of
  parsing logic, and reading the rendered accessibility tree/text rather
  than pixels.
- When a change is ready, the user will run the app themselves with their
  screen reader to confirm the actual experience (keyboard behavior,
  announcements, focus order, etc.). Don't claim screen-reader behavior is
  "verified" — only the user can confirm that; describe what you tested
  and be explicit about what still needs their hands-on check.
- Prioritize semantic HTML, correct ARIA roles/states, and keyboard
  operability over visual styling. Visual polish is a low priority for
  this project.

# When something fails

When a command, build or check fails, work out why before moving on:

- **An obvious problem, or a likely cause with a likely fix:** fix it, and
  say so.
- **An unexplained one-off:** don't try to fix something that isn't
  understood. Note it, in the reply and in `docs/` if it may happen
  again, so it can be recognized next time.
- **Never quietly work around a repeated failure,** such as rerunning a
  step in another shell and carrying on. That hides the problem.

For example, `npm run build:web` failed under Git Bash for several
releases, and each time it was rerun in PowerShell. The cause was
obvious: GNU tar read the `C:` of an absolute Windows path as a remote
host. It was fixed on 2026-12-01 by passing tar relative paths. Use
whichever shell suits the job; a tool that fails every time is a problem
to diagnose, not a reason to switch tools.

Two habits that caused failures and must not recur:

- **Look up a path; never guess it from a convention.** On 2026-12-05 a
  command searched `.husky/pre-commit` for the chord build step because
  many Node projects keep hooks there. This repository's hooks are in
  `scripts/hooks`, set by `git config core.hooksPath`. Find a file with
  Glob, `ls` or the git setting before using it. When a document names a
  file, write its path from the repository root, such as
  `scripts/hooks/pre-commit.mjs`, not "the pre-commit hook".
- **Never hide a command's errors.** The same command had `2>/dev/null`,
  so the wrong path showed only as exit code 2, and the reply did not
  mention it. Let errors print, and report every failure in the reply,
  including your own mistakes. The same session ran a regex through
  `node -e`, the shell ate the escaping, and the search reported tens of
  thousands of false matches; it was swapped for grep without a word. Put
  regex work in a `.mjs` file, and say so when a check gives a result
  that cannot be right.

# Keeping a web version possible

Unstrung may one day run in a browser as well as, or instead of, Electron.
Nearly all of it already could. Keep it that way:

- **Logic goes in `src/shared`**: parsing, music theory, generators, file
  formats, audio analysis. No DOM, no Node, no Electron there. Nothing in
  it references `document`, `window`, `require` or `node:` today.
- **The renderer reaches the platform only through `window.unstrung`**,
  the object `src/main/preload.js` exposes. A web build would supply a
  second implementation of it. Do not reach around it.
- **New features should not depend on Electron** unless there is no
  browser equivalent. Say so when one does.

The reasoning, the blockers (sample size, reserved browser shortcuts,
background-tab timers, folder access) and a plan for guitar input and
analysis are in `docs/web-deployment-and-guitar-input.md`.

# One activity at a time

Everything that makes sound, and the tuner, is done on its own: playing a
song or progression, trying a strumming pattern, playing chords, listening
to samples, the metronome, tuning. Starting one always stops the one
before it, and the status bar says what stopped. Never support two
together. Leaving an item also stops what it was doing, except the
metronome, which plays on so a song can be read to its clicks. A new
feature that makes sound joins the rule through `stopOtherActivities` in
`src/renderer/renderer.js`. Joel's rule of 2026-12-24; read
`docs/one-activity-at-a-time.md` before reopening it.

# Design notes

`docs/` holds records of design discussions and investigations; its
`README.md` lists them. Read the relevant one before reopening a topic it
covers, and add to it when a discussion settles something. Joel uses the
repository as a backup, so anything worth keeping belongs there rather
than only in memory or on this machine. `docs/screen-reader-findings.md`
in particular records how NVDA reads this app.

# Chords in scores

Measure headings name only the chords the file prints ("chord C",
"continues C, chord G at beat 3"), and a track's Chord Symbols list only
those, with the file's own diagram where it gives one. A beat is named as
a chord only when it sounds three different notes or more. Chords are
never worked out from a measure's notes: that was tried as "chord forms"
and dropped on 2026-10-26, because the printed chord is the harmony and
the notes need not spell it. Read `docs/chord-forms-in-scores.md` before
reopening any of it.

Playback plays exactly the notes a track writes. A printed chord never
fills a beat in: a G over string 6, fret 3 plays G2 alone, and the reader
has the printed chord to decide what the tab means. Decided 2026-11-10, in
the same document under Playing what is written.

# User documentation

`user-docs/` holds documentation for people using unstrung, as opposed to
the design notes in `docs/`. Every file there is shown in the app and on
eyesunstrung.vip:

- `scripts/help-documents.mjs` lists the documents in order. Each opens
  from the Help menu as an item in the list of open items, and is the
  page /unstrung/docs/<name>/ on the site. `about.md` fills the About
  unstrung dialog and is the /unstrung/docs/ page itself.
  `introduction.md` is also the /unstrung/ page.
- `scripts/build-help.mjs` builds them into the app
  (`npm run build:help`), and `npm run build:web` puts them in the web
  tarball, which is where the site gets them. So the site shows the
  documents as they stood at the last release.
- Each file starts with a level 1 heading, its title, and its sections
  start at level 2.

`README.md` is about the repository only and is not used for any of this.
Joel writes it himself and keeps it high level.

When a feature is added or changed, update `user-docs/features.md` in the
same change. How these files are written:

- One sentence per line, as Joel writes them. It shows when a sentence is
  getting too long.
- The app's name is "unstrung", lowercase, everywhere, the app's own text
  included.
- Keys are written lowercase and joined with plus: ctrl+o, alt+shift+a,
  f6. Multi-word key names are camel case, so the synthesizer says them as
  words: spaceBar, downArrow, nvdaKey+spaceBar.
- Links to eyesunstrung.vip may be relative (`/unstrung/docs/features/`)
  or full addresses. `scripts/build-help.mjs` makes relative ones full for
  the app. A link to a Help document, /unstrung/docs/<name>/, opens that
  document inside the app, as the Help menu would; on the site it is an
  ordinary link. A link that opens a new tab says so in its text:
  "(opens in new tab)", and in the app it goes to the browser.
- No links to the repositories except where a reader needs one (the
  installer download, the source code in About). The repos' own READMEs
  carry the rest. Feedback goes to the email in the site's footer.

Before writing or revising a file in `user-docs/`, read the article
instructions in the eyesunstrung repository,
`../eyesunstrung/docs/article-instructions.md`. They describe Joel's
writing style, and it applies to these documents too. Follow the
sections on readers, voice, spelling and punctuation, accessibility,
describing physical things, and working with Joel on a draft. Skip
what is about articles alone: the workflow for articles, file names,
front matter, Prompter's Notes, and the no-h1 rule. Edit
`user-docs/` files in place. Where the instructions and this section
differ, this section wins.

# Releases

Every release's notes are kept in `docs/release-notes-history.md`, newest
first, because GitHub releases can be deleted and the notes go with them.
When publishing a release, add a copy of its notes at the top of that
file, under a level 2 heading with the release's title and the date it
was published, its own sections moved down to level 3. Commit that with
the release.

`user-docs/release-history.md` is the short version for users, in the Help
menu and on the site. Update it before building the release's assets,
since they carry it:

- **Headings.** Major releases are level 2, "Release 0". Minor releases
  are level 3, newest first. Only the current minor release has patch
  headings, at level 4, the .0 patch included: "Release 0.14" at level 3,
  then "Release 0.14.0, 2026-12-25" at level 4. Dates are ISO 8601.
- **A new patch release** gets a level 4 heading above the earlier ones.
- **A new minor release** becomes the current one. Summarize the points of
  the one it replaces directly under that one's level 3 heading, remove
  its patch headings, and put the date of its .0 release on the level 3
  heading: "Release 0.13, 2026-12-24".
- **Points.** Say what was introduced and what it's for, and little more.
  A big idea and its first use are a point each, as Exercises and Chord
  Recall are in 0.14. Don't add detail to fill out a list; a light release
  can have one or two points. Seven is the most for an older release, ten
  if it really held a lot, and five for a patch release.

A release has three assets: `npm run dist` makes the installer and the
portable build in `release/`, and `npm run build:web` makes
`release/Unstrung-web-<version>.tar.gz`, the web version that
eyesunstrung.vip serves at `/unstrung/app/`. Attach all three. See
`docs/eyesunstrung-site-and-web-app.md`.

After every release is published on GitHub, update eyesunstrung.vip
unless Joel says not to for that release. Publishing a release does not
do it by itself. Run the site workflow on main:
`gh workflow run site.yml --ref main -R joeldodson/eyesunstrung`. It
fetches the latest release and deploys the site. Wait for the run to
finish, then check that https://eyesunstrung.vip/unstrung/app/ serves
the new version. Joel tests the release on his phone from the site.
