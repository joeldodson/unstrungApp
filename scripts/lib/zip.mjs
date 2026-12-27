// Reads the files in a .zip archive held in memory, so a fetch script needs nothing installed.
//
// Enough for archives of ordinary files under 4 GB: no encryption, no zip64.

import zlib from 'node:zlib';

const END_OF_DIRECTORY = 0x06054b50, DIRECTORY_ENTRY = 0x02014b50, LOCAL_ENTRY = 0x04034b50;
const STORED = 0, DEFLATED = 8;

/** Each file in the archive as { name, read }, where `read` gives its contents. Folders are left out. */
export function zipEntries(archive) {
    // The directory is at the end of the archive, found from a record after it that may carry a comment.
    let end = archive.length - 22;
    while (end >= 0 && archive.readUInt32LE(end) !== END_OF_DIRECTORY) end--;
    if (end < 0) throw new Error('This is not a whole zip archive');

    const entries = [];
    let at = archive.readUInt32LE(end + 16);
    for (let left = archive.readUInt16LE(end + 10); left > 0; left--) {
        if (archive.readUInt32LE(at) !== DIRECTORY_ENTRY) throw new Error('The archive\'s directory is damaged');
        const method = archive.readUInt16LE(at + 10);
        const compressedSize = archive.readUInt32LE(at + 20);
        const nameLength = archive.readUInt16LE(at + 28);
        const name = archive.toString('utf8', at + 46, at + 46 + nameLength);
        const local = archive.readUInt32LE(at + 42);
        at += 46 + nameLength + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32);
        if (name.endsWith('/')) continue;
        entries.push({
            name,
            read: () => {
                if (archive.readUInt32LE(local) !== LOCAL_ENTRY) throw new Error(`${name} is damaged in the archive`);
                const from = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
                const data = archive.subarray(from, from + compressedSize);
                if (method === STORED) return data;
                if (method === DEFLATED) return zlib.inflateRawSync(data);
                throw new Error(`${name} is compressed in a way this does not read (method ${method})`);
            }
        });
    }
    return entries;
}
