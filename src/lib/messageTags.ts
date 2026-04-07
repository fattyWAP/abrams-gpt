/** Single normalized tag label (lowercase, trimmed, no #). */
export function normalizeTag(raw: string): string | null {
  let s = raw.trim();
  if (s.startsWith('#')) s = s.slice(1).trim();
  s = s.replace(/\s+/g, ' ').toLowerCase();
  return s.length > 0 ? s : null;
}

/** Parse comma- or whitespace-separated tokens into normalized unique tags (order preserved). */
export function normalizeTagsFromInput(input: string): string[] {
  const parts = input.split(/[\s,]+/).filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const n = normalizeTag(p);
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/** Dedupe and normalize an array of tag strings for persistence. */
export function normalizeTagsArray(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const n = normalizeTag(t);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

export function mergeMessageTags(existing: string[] | undefined, added: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of [...(existing ?? []), ...added]) {
    const n = normalizeTag(t);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out;
}

const TAG_PILL_PALETTE: { bg: string; text: string; border: string }[] = [
  { bg: 'bg-sky-500/15', text: 'text-sky-300', border: 'border-sky-500/35' },
  { bg: 'bg-emerald-500/15', text: 'text-emerald-300', border: 'border-emerald-500/35' },
  { bg: 'bg-violet-500/15', text: 'text-violet-300', border: 'border-violet-500/35' },
  { bg: 'bg-amber-500/15', text: 'text-amber-200', border: 'border-amber-500/35' },
  { bg: 'bg-rose-500/15', text: 'text-rose-300', border: 'border-rose-500/35' },
  { bg: 'bg-cyan-500/15', text: 'text-cyan-300', border: 'border-cyan-500/35' },
  { bg: 'bg-fuchsia-500/15', text: 'text-fuchsia-300', border: 'border-fuchsia-500/35' },
  { bg: 'bg-lime-500/15', text: 'text-lime-200', border: 'border-lime-500/35' },
];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function tagPillColorClasses(tag: string): { bg: string; text: string; border: string } {
  const i = hashString(tag) % TAG_PILL_PALETTE.length;
  return TAG_PILL_PALETTE[i];
}
