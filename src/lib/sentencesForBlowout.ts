/**
 * Split assistant markdown into blowout sections: sentences when safe,
 * otherwise whole blocks (lists line-by-line, fenced code, headings, rich markdown intact).
 */

const LIST_LINE = /^\s*([-+*]|\d+\.)\s+/;

function maskFencedCode(source: string): { masked: string; fences: string[] } {
  const fences: string[] = [];
  let i = 0;
  const masked = source.replace(/```[\s\S]*?```/g, (match) => {
    fences.push(match);
    return `\n§§F${i++}§§\n`;
  });
  return { masked, fences };
}

function unmaskFenced(s: string, fences: string[]): string {
  return s.replace(/§§F(\d+)§§/g, (_, d) => fences[Number(d)] ?? '');
}

function splitIntoSentences(text: string): string[] {
  const t = text.trim();
  if (!t) return [];
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'sentence' });
    return [...seg.segment(t)]
      .map((x) => x.segment.trim())
      .filter(Boolean);
  }
  return t
    .split(/(?<=[.!?]["'”)]?)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function blockSegments(markdown: string): string[] {
  const parts = markdown
    .split(/\n\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const result: string[] = [];
  for (const p of parts) {
    const lines = p.split('\n').map((l) => l.trimEnd());
    const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
    if (nonEmpty.length >= 2 && nonEmpty.every((l) => LIST_LINE.test(l))) {
      result.push(...nonEmpty);
      continue;
    }
    result.push(p);
  }
  return result;
}

function hasHeavyMarkdown(s: string): boolean {
  if (s.includes('```')) return true;
  if (/^#{1,6}\s/m.test(s)) return true;
  if (/\]\([^)]+\)/.test(s)) return true;
  if (/^\|.*\|\s*$/m.test(s)) return true;
  if (/\*\*|__|`/.test(s)) return true;
  return false;
}

export function sentencesForBlowout(markdown: string): string[] {
  const raw = markdown.trim();
  if (!raw) return [];

  const out: string[] = [];
  for (const block of blockSegments(raw)) {
    if (hasHeavyMarkdown(block)) {
      out.push(block);
      continue;
    }
    const { masked, fences } = maskFencedCode(block);
    const pieces = splitIntoSentences(masked).map((p) => unmaskFenced(p, fences).trim()).filter(Boolean);
    if (pieces.length === 0) out.push(block);
    else out.push(...pieces);
  }
  return out;
}
