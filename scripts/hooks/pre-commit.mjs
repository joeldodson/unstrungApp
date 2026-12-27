// Runs before every commit, via scripts/hooks/pre-commit.
//
// Some files in this repository are committed but generated from other tracked files:
// help-content.json comes from user-docs/, and chord-library.json from the build script and its
// source dataset. Nothing stops the two being committed out of step, and that happened: a commit
// carried an edited README alongside a help snapshot built before the edit, so the app showed
// wording the README no longer used.
//
// So every generated file is rebuilt here and staged if it changed. That makes drift impossible
// rather than merely unlikely. This does not package anything -- no installer is built, and the
// renderer bundle is not touched, since it is not committed and `npm start` builds it anyway.
//
// They are built from the files as staged, copied to a temporary folder, not from the working
// folder. Until 2026-12-24 they were built from the working folder, so an edit to a document that was
// not staged went into the commit through the help built from it. Finding 20 of
// docs/unstrungApp-code-review-astra63.html.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const GENERATED = [
    { script: 'scripts/build-help.mjs', output: 'src/assets/help/help-content.json' },
    { script: 'scripts/build-chord-library.mjs', output: 'src/assets/chords/chord-library.json' }
];
// Everything the two scripts read, themselves included.
const INPUTS = ['user-docs', 'scripts', 'src/shared', 'package.json'];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

/**
 * Whether regenerating actually altered the file, meaning the working tree no longer matches what
 * is staged.
 *
 * `git status` is the wrong question here: it reports a file as changed while it is merely staged,
 * so asking it made the hook re-stage an untouched file on every run and claim it had regenerated
 * something. `git diff` compares the working tree against the index, which is exactly the
 * difference that needs staging.
 */
function differsFromIndex(file) {
    try {
        execFileSync('git', ['diff', '--quiet', '--', file], { stdio: 'pipe' });
        return false;
    } catch (error) {
        // 1 is git's answer that it differs. Anything else is git failing, which is not an answer.
        if (error.status === 1) return true;
        throw error;
    }
}

/**
 * A file's text with its line endings made alike, or null if there is no file.
 *
 * The scripts write LF, and Git on Windows checks files out with CRLF. Writing a file again when only
 * that differs changes its size, so Git takes it as edited and refuses to switch branches, though
 * there is nothing to commit. It happened on 2026-12-26.
 */
function textOf(file) {
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n') : null;
}

const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'unstrung-pre-commit-'));
process.on('exit', () => fs.rmSync(copy, { recursive: true, force: true }));
execFileSync('git', ['checkout-index', '-z', '--stdin', `--prefix=${copy.split(path.sep).join('/')}/`],
    { input: execFileSync('git', ['ls-files', '-z', '--', ...INPUTS]) });

const staged = [];
for (const { script, output } of GENERATED) {
    try {
        fs.mkdirSync(path.dirname(path.join(copy, output)), { recursive: true });
        execFileSync(process.execPath, [path.join(copy, script)], { cwd: copy, stdio: 'pipe' });
        if (textOf(path.join(copy, output)) !== textOf(output)) fs.copyFileSync(path.join(copy, output), output);
    } catch (error) {
        // Blocking is deliberate: letting the commit through would mean committing whatever stale
        // copy is on disk, which is the problem this hook exists to prevent.
        const detail = (error.stderr?.toString() || error.message || '').trim().split('\n').slice(-4).join('\n');
        process.stderr.write(`\npre-commit: could not run ${script}\n${detail}\n\n` +
            'If dependencies are missing, run npm install. To commit anyway, use --no-verify.\n');
        process.exit(1);
    }

    if (differsFromIndex(output)) {
        git('add', '--', output);
        staged.push(output);
    }
}

if (staged.length > 0) {
    process.stdout.write('pre-commit: regenerated and staged ' + staged.join(', ') + '\n');
}
