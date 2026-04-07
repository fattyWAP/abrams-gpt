/** Extract plain text from BlockNote-serialized block JSON (no editor instance). */

type InlinePiece = { type?: string; text?: string };

function inlineToText(content: unknown): string {
  if (!Array.isArray(content)) return '';
  let out = '';
  for (const piece of content as InlinePiece[]) {
    if (piece?.type === 'text' && typeof piece.text === 'string') {
      out += piece.text;
    }
  }
  return out;
}

function blockToText(block: unknown): string {
  if (!block || typeof block !== 'object') return '';
  const b = block as {
    content?: unknown;
    children?: unknown;
  };
  let out = inlineToText(b.content);
  if (Array.isArray(b.children)) {
    for (const child of b.children) {
      const t = blockToText(child);
      if (t) out += (out && !out.endsWith('\n') ? ' ' : '') + t;
    }
  }
  return out;
}

const DEFAULT_MAX = 160;

/**
 * Returns a one-line preview string for dashboard cards, or empty string if none.
 * Caller may treat empty as "Empty note".
 */
export function plainTextFromNoteDocument(doc: unknown, maxLen = DEFAULT_MAX): string {
  if (!Array.isArray(doc)) return '';
  const parts: string[] = [];
  for (const block of doc) {
    const t = blockToText(block).replace(/\s+/g, ' ').trim();
    if (t) parts.push(t);
  }
  const full = parts.join(' ').trim();
  if (!full) return '';
  if (full.length <= maxLen) return full;
  return `${full.slice(0, maxLen - 1)}…`;
}
