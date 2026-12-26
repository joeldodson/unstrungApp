// Turns the project's own Markdown into semantic HTML.
//
// This is deliberately not a general Markdown implementation. It handles the constructs the
// documents in user-docs/ actually use, and anything it does not recognise is emitted as ordinary paragraph text rather
// than dropped, so an unfamiliar construct degrades to readable prose instead of vanishing.
//
// Supported:
//   # ## ###          headings, mapped one level deeper so a document embedded in a tab does not
//                     introduce a second <h1>
//   blank-line        paragraph break; consecutive lines join into one paragraph, which is what
//                     Markdown means even though user-docs writes one sentence per line
//   1. item           ordered list (Markdown renumbers these, so every item may be written "1.")
//   * item            unordered list, including indented under an ordered item
//   **text**          strong, on one line
//   [text](url)       link
//   ```code```        inline code
//
// Everything is HTML-escaped before markup is added: correctness here means "&" and "<" in prose
// survive intact, which matters for text like ".gp*" and "Help-> About". It is also what keeps a
// progression's notes and instructions safe: since 2026-11-30 they are rendered with this
// and come from files anyone can share: no raw HTML gets through, and a link is made only from an
// http or https address.

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(text) {
    return text.replace(/[&<>"']/g, character => HTML_ESCAPES[character]);
}

/**
 * Escapes, then applies the inline constructs. Code spans are found first and left as they are, so
 * bold and links inside them stay literal: until 2026-11-30 a link written in backticks became a
 * link inside the code.
 */
function renderInline(text) {
    return escapeHtml(text)
        .split(/(```[^`]+```|`[^`]+`)/g)
        .map((piece, index) => {
            // The split's odd pieces are the code spans it matched.
            if (index % 2 === 1) return `<code>${piece.replace(/^`+|`+$/g, '')}</code>`;
            return piece
                .replace(/\*\*([^*]+)\*\*/g, (_match, bold) => `<strong>${bold}</strong>`)
                .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_match, label, url) => `<a href="${url}">${label}</a>`);
        })
        .join('');
}

const HEADING = /^(#{1,6})\s+(.*)$/;
const ORDERED_ITEM = /^\s*\d+\.\s+(.*)$/;
const UNORDERED_ITEM = /^\s*[*-]\s+(.*)$/;

/**
 * A list's opening tag. A bulleted list carries role="list": the app shows these lists without
 * bullets, and WebKit drops a list's semantics when its bullets are taken away. Harmless where the
 * bullets show.
 */
function listOpeningTag(tag) {
    return tag === 'ul' ? '<ul role="list">' : `<${tag}>`;
}

/** How deeply a list item is indented, used to nest a bulleted list inside a numbered one. */
function indentOf(line) {
    return (/^(\s*)/.exec(line)[1] ?? '').replace(/\t/g, '    ').length;
}

const HTML_UNESCAPES = Object.fromEntries(Object.entries(HTML_ESCAPES).map(([character, entity]) => [entity, character]));

/**
 * The id a heading has on eyesunstrung.vip, made from its text: lowercase, accents and apostrophes
 * dropped, "&" as "and", and every other run of spaces or punctuation one hyphen. The rule is under
 * Heading ids in the eyesunstrung repository's docs/article-instructions.md.
 */
export function headingId(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/['\u2019]/g, '').replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
}

/**
 * @param markdown  the document source
 * @param headingOffset  levels to push headings down by. The default of 1 turns the source's
 *   single "#" into an h2, so the document sits under the tab's own heading structure rather
 *   than competing with it.
 * @param minLevel  the shallowest heading allowed; any above it is written at this level. A
 *   progression's notes and instructions sit under an h4, so theirs start at 5.
 * @param markHeadings  gives each heading a data-heading-id, its id on eyesunstrung.vip, so a link
 *   to a heading can find it. Not a real id, which could match one of the app's own, or one in
 *   another document open at the same time.
 */
export function markdownToHtml(markdown, { headingOffset = 1, minLevel = 1, markHeadings = false } = {}) {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const out = [];

    let paragraph = [];
    // A stack, so a bulleted list nested under a numbered item closes in the right order.
    const listStack = [];

    // The second heading with the same text gets -2 after its id, the third -3, as on the site.
    const usedIds = new Set();
    const headingMark = html => {
        if (!markHeadings) return '';
        const base = headingId(html.replace(/<[^>]+>/g, '').replace(/&(?:amp|lt|gt|quot|#39);/g, entity => HTML_UNESCAPES[entity]));
        let id = base;
        for (let n = 2; usedIds.has(id); n++) id = `${base}-${n}`;
        usedIds.add(id);
        return ` data-heading-id="${id}"`;
    };

    const flushParagraph = () => {
        if (paragraph.length === 0) return;
        out.push(`<p>${paragraph.map(renderInline).join(' ')}</p>`);
        paragraph = [];
    };
    const closeListsTo = depth => {
        while (listStack.length > depth) {
            const closing = listStack.pop();
            out.push(closing.itemOpen ? `</li></${closing.tag}>` : `</${closing.tag}>`);
        }
    };
    const closeEverything = () => {
        flushParagraph();
        closeListsTo(0);
    };

    for (const line of lines) {
        if (line.trim() === '') {
            // A blank line ends a paragraph but not a list: Markdown allows loose lists, and
            // the documents separate nothing else with blanks inside a list.
            flushParagraph();
            continue;
        }

        const heading = HEADING.exec(line);
        if (heading) {
            closeEverything();
            const level = Math.max(minLevel, Math.min(heading[1].length + headingOffset, 6));
            const html = renderInline(heading[2].trim());
            out.push(`<h${level}${headingMark(html)}>${html}</h${level}>`);
            continue;
        }

        const ordered = ORDERED_ITEM.exec(line);
        const unordered = ordered ? null : UNORDERED_ITEM.exec(line);
        if (ordered || unordered) {
            flushParagraph();
            const tag = ordered ? 'ol' : 'ul';
            const indent = indentOf(line);

            // Anything indented further than the open list starts a nested one; anything level
            // with or outside it closes back down to the matching depth.
            while (listStack.length > 0 && indent < listStack[listStack.length - 1].indent) {
                closeListsTo(listStack.length - 1);
            }
            const current = listStack[listStack.length - 1];
            if (!current || indent > current.indent) {
                if (current && current.itemOpen) out.push('');
                listStack.push({ tag, indent, itemOpen: false });
                out.push(listOpeningTag(tag));
            } else if (current.tag !== tag) {
                closeListsTo(listStack.length - 1);
                listStack.push({ tag, indent, itemOpen: false });
                out.push(listOpeningTag(tag));
            }

            const open = listStack[listStack.length - 1];
            if (open.itemOpen) out.push('</li>');
            out.push(`<li>${renderInline((ordered ? ordered[1] : unordered[1]).trim())}`);
            open.itemOpen = true;
            continue;
        }

        // A plain line inside a list item continues that item rather than starting a paragraph,
        // which is how Markdown treats a wrapped list item.
        const openList = listStack[listStack.length - 1];
        if (openList && openList.itemOpen && indentOf(line) > openList.indent) {
            out.push(` ${renderInline(line.trim())}`);
            continue;
        }

        closeListsTo(0);
        paragraph.push(line.trim());
    }

    closeEverything();
    return out.join('\n');
}

/**
 * Renders a document that is going to be displayed under a heading of its own, such as a dialog
 * whose title already names it.
 *
 * The source's own opening heading is dropped, because the surrounding heading says the same
 * thing -- for a single section that means literally the same word twice over. What is left is
 * then shifted so its shallowest heading lands at `startLevel`, which keeps the levels contiguous
 * beneath the surrounding one instead of skipping a level and leaving a gap.
 *
 * @param options.startLevel  the level the outermost remaining heading should become. A dialog
 *   titled with an h2 wants 3; a panel titled with an h1 wants 2.
 * @param options.markHeadings  as for markdownToHtml.
 */
export function markdownBodyToHtml(markdown, { startLevel = 2, markHeadings = false } = {}) {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');

    let start = 0;
    while (start < lines.length && lines[start].trim() === '') start++;
    if (start < lines.length && HEADING.test(lines[start])) start++;

    const body = lines.slice(start);
    const levels = body.map(line => HEADING.exec(line)).filter(Boolean).map(match => match[1].length);
    const shallowest = levels.length > 0 ? Math.min(...levels) : startLevel;

    return markdownToHtml(body.join('\n').trim(), { headingOffset: startLevel - shallowest, markHeadings });
}
