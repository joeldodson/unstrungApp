// How large a file unstrung opens again, and so how large a file it saves.
//
// In one place since 2026-12-24. The desktop app and the web version each refused to open a
// progression over 1 MB, and neither checked as it saved, so one with very long instructions could
// be saved and then not opened. Finding 3 of docs/unstrungApp-code-review-astra63.html.

export const MAX_PROGRESSION_FILE_BYTES = 1024 * 1024;
export const MAX_PATTERN_FILE_BYTES = 1024 * 1024;

/** The size of a text once written to a file, in bytes. */
export function fileBytes(text) {
    return new TextEncoder().encode(String(text)).length;
}

/**
 * Why a text is too large to save, or null where it is not: the size it would be and the size
 * allowed. The size it would be is rounded up, so it never reads as within the limit.
 */
export function tooLargeToSave(text, limit) {
    const bytes = fileBytes(text);
    if (bytes <= limit) return null;
    return `the file would be ${Math.ceil(bytes / 1024)} KB, and unstrung opens files of up to ${Math.floor(limit / 1024)} KB`;
}
