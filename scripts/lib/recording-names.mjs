// Which recording a sound in the app is, for the checks that drive it.
//
// The app holds decoded audio, which does not say what it was decoded from. This decodes every recording
// as the app does and remembers each by its length and a sum over its samples. Afterwards
// window.__recordingOf(buffer) in the page gives { name, file }, or null for anything else, such as a
// metronome click or a spoken chord name. Takes of one recording have the same name.

/** `wanted` narrows it to names that start with one of these, which is quicker: 'green-gretsch/normal/'. */
export async function nameRecordings(page, wanted = ['']) {
    return page.evaluate(async wanted => {
        const keyOf = buffer => {
            const samples = buffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < samples.length; i += 7) sum += samples[i] * (1 + i % 13);
            return `${buffer.length}:${sum.toFixed(4)}`;
        };
        // The rate the app decodes at, since decoding changes a recording to its context's.
        const probe = new AudioContext();
        const context = new OfflineAudioContext(1, 1, probe.sampleRate);
        await probe.close();
        const files = Object.entries(await window.unstrung.getGuitarRecordings())
            .filter(([name]) => wanted.some(start => name.startsWith(start)))
            .flatMap(([name, takes]) => [...new Set(takes)].map(file => ({ name, file })));
        const known = new Map();
        const waiting = [...files];
        await Promise.all(Array.from({ length: 6 }, async () => {
            while (waiting.length > 0) {
                const recording = waiting.shift();
                const bytes = await window.unstrung.getGuitarSampleAudio(recording.file);
                known.set(keyOf(await context.decodeAudioData(
                    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))), recording);
            }
        }));
        const seen = new WeakMap();
        window.__recordingOf = buffer => {
            if (!buffer) return null;
            if (!seen.has(buffer)) seen.set(buffer, known.get(keyOf(buffer)) ?? null);
            return seen.get(buffer);
        };
        // Fewer known than files would mean two could not be told apart.
        return { files: files.length, known: known.size };
    }, wanted);
}
