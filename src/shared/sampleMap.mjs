/**
 * The recordings in the sample packs, by name, each with its takes in round-robin order, read from the
 * packs' .sfz maps. The names are recordingChoice.mjs's.
 *
 * Read once, by scripts/build-web-audio.mjs, which ships the result as JSON for the desktop app and
 * the web version to play from. Text in, plain objects out: no file access here.
 */

import { ANY_LOUDNESS, recordingName } from './recordingChoice.mjs';

/**
 * Parses the <region> blocks of an .sfz map, honoring opcodes set on an enclosing <group> header
 * (some .sfz files set lokey/pitch_keycenter/trigger once per group rather than repeating it on
 * every region).
 */
export function parseSfzRegions(text) {
    const parts = text.split(/<(region|group)>/);

    const regions = [];
    let group = {};
    for (let i = 1; i < parts.length; i += 2) {
        const headerType = parts[i];
        const body = parts[i + 1] ?? '';
        const getOpcode = key => {
            const match = body.match(new RegExp(`${key}=([^\\s]+)`));
            return match ? match[1] : undefined;
        };

        if (headerType === 'group') {
            group = {
                lokey: getOpcode('lokey'),
                pitch_keycenter: getOpcode('pitch_keycenter'),
                trigger: getOpcode('trigger')
            };
            continue;
        }

        const sample = getOpcode('sample');
        if (!sample || sample.startsWith('*')) continue;
        const key = Number(getOpcode('pitch_keycenter') ?? group.pitch_keycenter ?? getOpcode('lokey') ?? group.lokey);
        if (!Number.isFinite(key)) continue;
        regions.push({
            key,
            sample,
            trigger: getOpcode('trigger') ?? group.trigger,
            hivel: Number(getOpcode('hivel') ?? 127),
            // Round-robin ordering as the sample pack itself specifies it. A region with no
            // seq_position is the first step in the cycle.
            seqPosition: Number(getOpcode('seq_position') ?? 1),
            seqLength: Number(getOpcode('seq_length') ?? 1)
        });
    }
    return regions;
}

// Velocity tiers, confirmed directly against the sample filenames of both packs, which agree on
// the <note>_<p|mf|f>_rr<N>.wav shape. On the guitar "p" always has 2 round-robins while "mf" and
// "f" have 4 for most notes and 2 for the ten highest; the bass has 4 throughout. The bass also
// records an "mp" tier, which nothing here can ask for and which is therefore not bundled.
const NORMAL_SAMPLE = /_(p|mf|f)_rr\d+\.wav$/i;
// The Gretsch's hammer-ons, staccato and releases are at one loudness: hammer_a3_rr1.wav.
const TECHNIQUE_SAMPLE = /_rr\d+\.wav$/i;

/**
 * Groups the regions of one or more maps by the recording each is a take of, each list in the
 * round-robin order the pack specifies.
 *
 * `sources` is a list of { instrument, technique, regions, base }: `instrument` is the one the pack
 * recorded, `technique` how its notes were played, left out where they were picked, and `base` is
 * whatever a region's sample path resolves against, carried on each entry so two packs keep their own
 * layouts and neither is rewritten.
 * Note that a cycle can revisit the same file: several notes alternate two recordings across four
 * sequence positions, so a "4 round robin" note does not necessarily have four distinct takes.
 *
 * Returns a Map of recording name to an array of { ...region, base }.
 */
export function buildSampleMap(sources) {
    const byName = new Map();
    for (const { instrument, technique, regions, base } of sources) {
        for (const region of regions) {
            const match = region.sample.match(technique ? TECHNIQUE_SAMPLE : NORMAL_SAMPLE);
            if (!match) continue;
            const name = recordingName({
                instrument, technique, midi: region.key, velocity: technique ? ANY_LOUDNESS : match[1].toLowerCase()
            });
            if (!byName.has(name)) byName.set(name, []);
            byName.get(name).push({ ...region, base });
        }
    }
    for (const takes of byName.values()) takes.sort((a, b) => a.seqPosition - b.seqPosition);
    return byName;
}
