# Notes and instructions for a progression

Instructions decided and built 2026-11-29; notes and Markdown added 2026-11-30.

## What Joel asked for

Freeform notes on a chord progression, saved in its file, without making the file something other
programs refuse. The case that prompted it: Three Little Birds, saved as a progression, has a
four-measure intro written as two downstrokes on "one and" and then nothing, because the intro is
a picked figure a progression cannot hold. The note says how to pick it.

On 2026-11-30 he asked for a second field, notes, beside the instructions, both written as Markdown,
mostly for lists and links, with bulleted lists shown without bullets.

## Where the text goes in the file

Progressions are saved only as alphaTex (`.atex`). unstrung reads Guitar Pro files but never writes
them, and Guitar Pro cannot open alphaTex, so the only other readers are programs built on alphaTab.
Three places were looked at in alphaTab 1.8.4:

- **`\instructions` and `\notices`.** Score-level metadata, like `\title`. alphaTab reads them into
  `Score.instructions` and `Score.notices`; its Guitar Pro importers fill the same fields, and its
  Guitar Pro 7 exporter writes them as Instructions and Notices. Every reader accepts them, and
  none prints them on the staff. One of each per file.
- **Comments,** `//` and `/* */`. Every alphaTex reader skips them, and they can sit before any
  measure. But alphaTab drops them from the `Score`, so unstrung would have to find them in the text
  itself, and they would not survive conversion to another format.
- **Beat text,** `txt`. Real, but printed above the staff by other programs, and unstrung's song
  reader already takes beat text as a possible section name (`structuralLabel` in
  `scoreMetadata.mjs`).

Joel chose to stay with fields alphaTab supports: `\instructions` for how to play the piece, and
`\notices`, shown as Notes, for anything else. The progression keeps them as `instructions` and
`notices`, alphaTab's names; only the app's text says Notes.

## How it is built

- **Saving.** `songFromProgression` carries `progression.notices` and `progression.instructions`,
  and `songToAlphaTex` writes `\notices "..."` and `\instructions "..."` after the title, each only
  when there is any. alphaTex strings take `\\`, `\"`, `\n`, `\t` and `\uXXXX`, so the text is kept
  exactly, line breaks written as `\n` to keep each on one line of the file. The older `quoted`
  helper, which turns quotes into apostrophes, is left for titles and chord names.
- **Cleaning.** `cleanScoreText` makes line endings `\n`, trims spaces from the end of each line,
  and drops blank lines at the start and end. Blank lines between are kept. Saving, reading and the
  editor all clean the same way, so an unchanged field is not a change.
- **Reading.** `readSongFromScore` reads `score.notices` and `score.instructions`, and
  `progressionFromSong` keeps them on the progression. A Guitar Pro file's are read the same way,
  though only alphaTex is opened as a progression.
- **Editor.** Two collapsed `details`, Notes and then Instructions, after Strumming for Some
  Measures, each holding a text area: "Notes on this progression" and "Instructions for playing
  this progression". Collapsed because most progressions have none, as with Sections; each expanded
  on opening when the progression has some. Both are part of the editor's snapshot, so a change is
  one Escape will not throw away, and on a new progression text in either field alone counts as a
  change. The Instructions section's note says which Markdown is understood.
- **The item.** A level 3 heading, Notes and Instructions, after the Metadata list and before Chords
  Used, when the progression has either. Under it an h4, Notes, then an h4, Instructions, each only
  when it has text, followed by a `div.progression-notes` holding the Markdown. Before the chords,
  because they say how to play them. Until 2026-11-30 this was an h3, Instructions, with each line a
  paragraph.

## Markdown

The text is rendered by `src/shared/markdown.mjs`, the converter already used for the Help
documents, rather than a library. It handles paragraphs, headings, bulleted and numbered lists
(nested too), bold, inline code and links, which covers what Joel asked for. It does not handle
italics, block quotes, images or tables; those are shown as typed.

- **Safety.** A shared `.atex` file can put anything in these fields, and the result goes into the
  page with `innerHTML`. The converter escapes all HTML before adding its own markup, and makes a
  link only from an `http` or `https` address, so `<script>`, an `onerror` attribute or a
  `javascript:` link comes out as text. The comment at the top of the converter now says so, since
  until now its input was only first-party.
- **Headings.** The whole text is Markdown, headings included, so Joel can write level 5 and 6
  headings. They sit under an h4, so `markdownToHtml` gained `minLevel`: rendered with
  `headingOffset: 0, minLevel: 5`, `#####` is h5, `######` is h6, and anything shallower is h5
  rather than an h1 to h4 that would break the item's outline. Help documents are unchanged, with the
  default `minLevel: 1`.
- **Paragraphs.** Lines without a blank line between them run together into one paragraph, as
  Markdown means and as `user-docs/` is written.
- **Lists.** `.progression-notes ul` has `list-style-type: none`, as Joel asked. Numbered lists keep
  their numbers. NVDA in Chromium still reads a list without markers as a list.
- **Links.** The document-wide click handler sends any `http` link to `window.unstrung.openExternalLink`.
  In the desktop app that reaches `shell:open-external` in `src/main/main.js`, which until now opened
  only the addresses on its list (the Help documents' links, the banner, the sample libraries) and
  silently ignored any other, so a link in the notes did nothing. Joel chose to have it ask: an
  address not on the list now brings up a native question, "Open this address in your web browser?",
  with the whole address as its detail and the buttons Open and Cancel, Cancel the default so Enter
  or Escape opens nothing. The reason is that a shared file's link text need not say where it goes.
  Addresses on the list still open without a question. The web version's `openExternalLink` already
  opened any link in a new tab, and was left as it is, as a browser treats any link on a page.

## Checks

- `scripts/progressions/check-progression-instructions.mjs`: cleaning; the round trip of both fields
  through alphaTex, alphaTab's own alphaTex exporter, and a Guitar Pro 7 file made by alphaTab, with
  quotes, a backslash, a tab and line breaks; and the Markdown as shown: a list with a link, heading
  levels, paragraphs, raw HTML and `javascript:` links escaped, and Help documents still starting at
  h2.
- `scripts/progressions/verify-progression-instructions.mjs`: both disclosures and fields, enter in
  a text area, Escape with and without changes, the headings, list, link and paragraphs in the item,
  the list marker, the lines in the saved file, opening it again, and taking the instructions away.
  For a link in the notes, it stands in for the main process's question and browser: the question
  names the address with Cancel the default, Cancel opens nothing, Open opens the address, and the
  banner's link, on the list, opens with no question.

## In Song Summary

Added 2026-11-30, at Joel's request. A song opened with Open File, a progression opened as a song
or a Guitar Pro file that carries them, shows its notes and instructions as the last rows of Song
Summary's list, after Tracks: Notes, then Instructions, each a `details` in its list item, collapsed,
holding a `div.progression-notes` with the Markdown. A row is there only when it has text.

- **Reading.** `extractScoreMetadata` in `scoreMetadata.mjs` carries `notices` and `instructions`,
  cleaned with `cleanScoreText`, '' for none.
- **Headings.** The rows sit under Song Summary's h2 with no heading of their own, so the text is
  rendered with `headingOffset: -2, minLevel: 3`: `#####`, an h5 in the progression's item, is an
  h3 here, `######` an h4, and anything shallower an h3. The same text keeps the same shape, one
  level under the heading it sits beneath, in both places.
- **Collapsed** because the text can run long, and every track's heading comes after it.

The check script tests the metadata, through alphaTex and a Guitar Pro 7 file, and the heading
levels; the verify script opens the saved file with Open File and reads the summary's rows, and a
copy without the two fields to see neither row.
