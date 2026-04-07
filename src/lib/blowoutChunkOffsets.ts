import { sentencesForBlowout } from './sentencesForBlowout';

export interface BlowoutChunkWithOffsets {
  markdown: string;
  globalStart: number;
  globalEnd: number;
}

/**
 * Maps each blowout chunk to its byte range in the full assistant `message.content`.
 * Scans forward so repeated substrings resolve in document order.
 */
export function blowoutChunksWithGlobalOffsets(fullMarkdown: string): BlowoutChunkWithOffsets[] {
  const chunks = sentencesForBlowout(fullMarkdown);
  let cursor = 0;
  const out: BlowoutChunkWithOffsets[] = [];

  for (const markdown of chunks) {
    if (!markdown) continue;
    let idx = fullMarkdown.indexOf(markdown, cursor);
    if (idx === -1) {
      const t = markdown.trim();
      idx = t ? fullMarkdown.indexOf(t, cursor) : -1;
    }
    if (idx === -1) {
      idx = cursor;
    }
    const globalStart = idx;
    const globalEnd = idx + markdown.length;
    cursor = globalEnd;
    out.push({ markdown, globalStart, globalEnd });
  }

  return out;
}
