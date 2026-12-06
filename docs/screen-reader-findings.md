# Screen reader findings

Things learned about how NVDA reads Unstrung that apply beyond the feature where they came up.
Each was reported by Joel in real use; the explanations are what the fixes were based on.

## Tuned for NVDA, at Narrator's expense

Decided 2026-11-22. Joel makes these choices on purpose, and mostly informed: where NVDA and
another screen reader pull different ways, unstrung is tuned for clarity and less verbosity in
NVDA, even when that makes it less clear in Narrator. Do not undo such a choice to suit Narrator
without asking him.

The case that settled it was the menu button and its navigation landmark, the record of which is
in `browser-parity-layout.md`. The landmark lost its label and the button lost `aria-haspopup`, so
NVDA says "unstrung menu button collapsed" instead of "unstrung menu menu button collapsed
submenu". Joel then tried Narrator, which comes with Windows:

- Moving by landmark, d, Narrator names the landmark but does not read the element after it,
  its first child, and does not move focus there.
- Pressing Enter on the landmark does nothing; Narrator says there is no item to act on.

Whether the landmark's old label would have helped Narrator was not tried. NVDA lands on the
button and reads it, and NVDA is what Joel uses.

## Buttons sharing a paragraph are read as one line

Found 2026-09-19 in the chord practice tab: Ctrl+Down from the last chord onto the Edit, Save and
Save As buttons read all three labels, and the same happened under "Move around the progression".

- The buttons were not in a form, fieldset or group. They were plain buttons inside one `<p>`.
- In browse mode NVDA lays the page out as lines, and Ctrl+Down reads to the next block boundary.
  Buttons are inline, so buttons in one paragraph are one line.
- Changing `<p>` to `<div>` alone would not help: NVDA does not treat them differently here.
- **Fix:** a `div.button-row` with `display: flex`. CSS blockifies the children of a flex
  container, so Chromium reports each button as a block and NVDA gives each its own line, while on
  screen they stay side by side. Stacking them vertically would also have worked, but Joel wants
  sighted users served too, and stacking wastes space.
- In code, `createButtonRow()` in `renderer.js` makes one; in markup, use the class.
  `scripts/progressions/verify-button-rows.mjs` checks that no two buttons share a line. Since
  2026-10-09 it opens a song and its audio track, a progression, the chord library, a Help document
  and every dialog first, and works out each button's line from computed display, so a button
  nested deeper than a row's direct children is caught too. `.field-row` uses the same idea for a
  field and something beside it.

## A description on a control is read every time it is reached

Found 2026-09-19 in the progression editor: the measures list's keyboard notes were attached with
`aria-describedby`, so they were read on every Tab into the list. Useful once, tiring after that.
**Fix:** move notes like this into a collapsed `<details>`, placed before the control they explain.
The Settings dialog already did this for "About spoken chord volume".

## A list box with option groups is hard to use

Found 2026-10-15 in the Strumming Patterns item: every pattern in one native list box, a
`<select size="12">` with an `<optgroup>` for each time signature. In browse mode NVDA read it as a
run of "list clickable" items, said a group's name only on its first item, and after Enter, in
focus mode, the arrow keys did not move through it. Joel could not find the other time signatures.
**Fix:** two ordinary dropdowns, as the Chord Practice dialog has: a Time signature select, then a
Pattern select listing that time signature's patterns. Plain `<select>` elements behave well
everywhere else in unstrung; avoid `size` and `<optgroup>`.

## A status line that keeps its text is read again later

Found 2026-09-19 in the progression editor: a live region announcing "Measure 3 is F." kept that
text, so reading down the dialog later met a message that was out of date.
**Fix:** the editor's status line empties itself four seconds after each message. It is heard
when it is set; an empty paragraph is skipped when reading.
Also: when focus moves to something that already says the result -- returning to a measure that
now reads its new chord -- make no announcement at all, or it is said twice.

## A status line said as focus lands is talked over

Found 2026-11-02. View in Chord Library, from Frets to Chord, put focus in the Chord Library's
search field and set the status line, a polite live region, to "Showing C/G in the Chord Library,
voicing option 3 checked." NVDA read the search field and the status line was not heard. Focus now
lands on what the message would have said: the checked voicing, with its list opened, or the
Search Results heading.

When focus moves as the result of an action, put it on the result rather than announcing the result
from somewhere else.

In the same dialog, the Identified Chord heading was passed over when tabbing from the strings to
View in Chord Library. Joel asked for it to be a tab stop, and it is.

## A combo box that expands as you type: not a bug

Reported 2026-09-23 and then withdrawn. Typing F into the progression editor's chord field said
only "expanded", not F. The fix tried was to stop typing from opening the list and open it on Down
instead, in that field and in the chord library search.

The cause was Joel's NVDA setting: it echoes whole words, not single characters, so a lone letter
is never spoken whatever the page does. The change was reverted the same day. Lists that open as
you type are also more useful to sighted users, which matters to Joel too.

Before treating missing speech as a bug, check the screen reader's echo settings.

## A live region cleared and refilled in one step says nothing

Found earlier, in the chord practice transport: pressing B twice on the same measure spoke once.
Clearing a live region and setting the same text in one task is coalesced into no change.
`announceLiveRegion()` clears it, then sets the text on the next tick.

On 2026-11-24 that was not enough in the tuner. Its log showed "G3, 5 cents sharp" put in the
region four times running, a few seconds apart, and Joel heard nothing for the repeats. The likely
reason: Chromium seems to send the accessibility tree at once after a key press and in batches
otherwise, so with no key pressed the emptying and the refill go out together as no change. Two
regions taking turns worked but were odd to read. The tuner now empties its one region on a pluck
or a silence, a second or more before the next reading. Joel confirmed with NVDA that this speaks
every repeat; see `docs/guitar-tuner.md`, Joel's second log. Anything else that repeats a message
without a key press may need the same.

## A list without bullets needs role="list"

Found 2026-12-06, in the Built-in Practice Progressions dialog. Two separate things:

- **The bullet is in the way in Chromium.** With bullets, Chromium puts a list marker first in each
  list item in the accessibility tree, and NVDA's i moved to the bullet rather than to the button
  or summary that followed it. Without bullets, the item holds only its content. Chromium keeps the
  list semantics either way, so NVDA still says the list and how many items it has.
- **WebKit drops the list without bullets.** In Safari, and so for VoiceOver on an iPhone, a `<ul>`
  with `list-style: none` is no longer exposed as a list unless it has `role="list"`. The web
  version runs there.

So every bulleted list shown without bullets has `role="list"`, which the app's bulleted lists
mostly are: `#item-panels ul` in `src/renderer/styles.css` takes the bullets off every list in
the main area. Lists built in `src/renderer/renderer.js` set it as they are made, the ones in
`src/renderer/index.html` carry it, and `markdownToHtml` in `src/shared/markdown.mjs` writes it on
every bulleted list, help documents and notes included, which is harmless where bullets show.
Lists with a role of their own, menus, list boxes and the tree in Open Saved Progression, keep it.
`scripts/accessibility/verify-list-roles.mjs` opens the places that build lists and fails on any
list without bullets and without a role. A new list made without bullets needs the role too.
