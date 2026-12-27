// Fetching recordings from the sample packs' repositories, for the scripts/fetch-*.mjs scripts.

import fs from 'node:fs/promises';

export async function download(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
    return Buffer.from(await response.arrayBuffer());
}

/**
 * Downloads each { url, target } whose target file is not there yet, a few at a time. A file is written
 * under another name and renamed once whole, so a run that is stopped leaves none taken for finished.
 */
export async function fetchMissing(files) {
    const waiting = [...files];
    let fetched = 0, present = 0;
    const work = async () => {
        while (waiting.length > 0) {
            const { url, target } = waiting.shift();
            try {
                await fs.access(target);
                present++;
                continue;
            } catch (error) {
                if (error.code !== 'ENOENT') throw error;
            }
            await fs.writeFile(`${target}.partial`, await download(url));
            await fs.rename(`${target}.partial`, target);
            fetched++;
            if (fetched % 50 === 0) console.log(`  ${fetched} downloaded`);
        }
    };
    await Promise.all(Array.from({ length: 6 }, work));
    console.log(`downloaded ${fetched}, already present ${present}`);
}
