// Fetches the Gretsch's hammer-ons, staccato notes and releases, with their maps.
//
// They are from the pack its normal notes came from, Black And Green Guitars by Karoryfer Lecolds, CC0,
// and go into the pack's own folders beside them. They were left out in July 2026 to save space, before
// the recordings that ship were compressed: see docs/steel-string-guitar.md.
//
// Run: npm run fetch:gretsch-techniques
// It is idempotent: files already present are not downloaded again. All of it is committed.

import fs from 'node:fs/promises';
import path from 'node:path';
import { parseSfzRegions } from '../src/shared/sampleMap.mjs';
import { download, fetchMissing } from './lib/download.mjs';

const RAW = 'https://raw.githubusercontent.com/sfzinstruments/karoryfer.black-and-green-guitars/main';
const ROOT = path.join(import.meta.dirname, '..', 'src', 'assets', 'samples', 'green-gretsch');

// The maps of the pack's that list each set, at sounding pitch. The releases have two, alike but for
// how a sampler fades them, and a player that schedules its own fades needs neither.
const MAPS = ['hammer', 'stac', 'rel_nodecay_tp'];

for (const name of MAPS) {
    const map = `Programs/modules/maps_green/${name}.sfz`;
    const text = await download(`${RAW}/${map}`);
    await fs.writeFile(path.join(ROOT, map), text);
    // A region's path is relative to the Programs folder.
    const files = [...new Set(parseSfzRegions(text.toString('latin1'))
        .map(region => path.posix.join('Programs', region.sample.replaceAll('\\', '/'))))];
    console.log(`${name}: ${files.length} recordings`);
    for (const folder of new Set(files.map(file => path.dirname(file)))) await fs.mkdir(path.join(ROOT, folder), { recursive: true });
    await fetchMissing(files.map(file => ({ url: `${RAW}/${file}`, target: path.join(ROOT, file) })));
}
