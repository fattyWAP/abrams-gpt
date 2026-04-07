import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import type { Root, Text as MdastText, InlineCode, Code } from 'mdast';
import type { Node, Parent } from 'unist';

export interface PlainSegment {
  plainStart: number;
  plainEnd: number;
  sourceStart: number;
  sourceEnd: number;
}

function pushSegment(
  segments: PlainSegment[],
  plain: { value: string },
  value: string,
  sourceStart: number,
  sourceEnd: number
): void {
  if (value.length === 0) return;
  const plainStart = plain.value.length;
  plain.value += value;
  segments.push({
    plainStart,
    plainEnd: plain.value.length,
    sourceStart,
    sourceEnd,
  });
}

/** Map visible inline-code characters to the inner source span (without delimiters). */
function inlineCodeInnerOffsets(markdown: string, node: InlineCode): { start: number; end: number } | null {
  const p = node.position;
  if (!p) return null;
  const s = p.start.offset;
  const e = p.end.offset;
  const slice = markdown.slice(s, e);
  const v = node.value;
  const open = /^(`+)/.exec(slice);
  if (open) {
    const k = open[1]!.length;
    const tail = '`'.repeat(k);
    if (slice.length >= 2 * k && slice.endsWith(tail)) {
      const inner = slice.slice(k, -k);
      if (inner === v) {
        return { start: s + k, end: e - k };
      }
    }
  }
  const idx = slice.indexOf(v);
  if (idx >= 0) return { start: s + idx, end: s + idx + v.length };
  return null;
}

/** Map fenced / indented code body to source offsets for `node.value`. */
function codeValueSourceOffsets(markdown: string, node: Code): { start: number; end: number } | null {
  const p = node.position;
  if (!p) return null;
  const s = p.start.offset;
  const e = p.end.offset;
  const slice = markdown.slice(s, e);
  const v = node.value;

  const fenceOpen = /^(`{3,}|~{3,})(?:[^\n]*)\n/.exec(slice);
  if (fenceOpen) {
    const fence = fenceOpen[1]!;
    const afterOpen = s + fenceOpen[0].length;
    const rel = markdown.slice(afterOpen, e);
    const esc = fence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const closeRe = new RegExp(`\\n${esc}[ \\t]*$`);
    const closeMatch = closeRe.exec(rel);
    if (closeMatch) {
      const innerEnd = afterOpen + closeMatch.index;
      const innerSlice = markdown.slice(afterOpen, innerEnd);
      let idx = innerSlice.indexOf(v);
      if (idx < 0) {
        const normInner = innerSlice.replace(/\r\n/g, '\n');
        const normV = v.replace(/\r\n/g, '\n');
        idx = normInner.indexOf(normV);
      }
      if (idx >= 0) {
        return { start: afterOpen + idx, end: afterOpen + idx + v.length };
      }
      return { start: afterOpen, end: innerEnd };
    }
  }

  let idx = slice.indexOf(v);
  if (idx < 0) {
    const normSlice = slice.replace(/\r\n/g, '\n');
    const normV = v.replace(/\r\n/g, '\n');
    idx = normSlice.indexOf(normV);
  }
  if (idx >= 0) return { start: s + idx, end: s + idx + v.length };
  return { start: s, end: e };
}

/**
 * Walk mdast depth-first in render order and collect plain text segments that match DOM text nodes:
 * `text`, `inlineCode`, and fenced/indented `code` bodies.
 */
function buildPlainSegments(markdown: string): { plainText: string; segments: PlainSegment[] } {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown) as Root;
  const segments: PlainSegment[] = [];
  const plain = { value: '' };

  function walk(node: Node): void {
    if (node.type === 'text') {
      const n = node as MdastText;
      if (!n.position) return;
      const s = n.position.start.offset;
      const e = n.position.end.offset;
      if (s === undefined || e === undefined) return;
      pushSegment(segments, plain, n.value, s, e);
      return;
    }

    if (node.type === 'inlineCode') {
      const n = node as InlineCode;
      let inner = inlineCodeInnerOffsets(markdown, n);
      if (!inner && n.position) {
        const s = n.position.start.offset;
        const e = n.position.end.offset;
        const sl = markdown.slice(s, e);
        const open = /^(`+)/.exec(sl);
        const k = open ? open[1]!.length : 1;
        if (e - s >= 2 * k) inner = { start: s + k, end: e - k };
      }
      if (!inner) return;
      pushSegment(segments, plain, n.value, inner.start, inner.end);
      return;
    }

    if (node.type === 'code') {
      const n = node as Code;
      const inner = codeValueSourceOffsets(markdown, n);
      if (!inner) return;
      pushSegment(segments, plain, n.value, inner.start, inner.end);
      return;
    }

    const parent = node as Parent;
    if (!parent.children?.length) return;
    for (const child of parent.children) {
      walk(child);
    }
  }

  for (const child of tree.children) {
    walk(child);
  }

  return { plainText: plain.value, segments };
}

function plainIndexToSourceOffset(segments: PlainSegment[], plainIndex: number): number {
  for (const seg of segments) {
    if (plainIndex >= seg.plainStart && plainIndex < seg.plainEnd) {
      const local = plainIndex - seg.plainStart;
      const srcSpan = seg.sourceEnd - seg.sourceStart;
      const plainLen = seg.plainEnd - seg.plainStart;
      if (plainLen === 0) return seg.sourceStart;
      if (srcSpan === plainLen) return seg.sourceStart + local;
      return seg.sourceStart + Math.min(srcSpan - 1, Math.floor((local * srcSpan) / plainLen));
    }
  }
  const last = segments[segments.length - 1];
  if (last) return last.sourceEnd;
  return 0;
}

/**
 * Length of text (depth-first text nodes in DOM order) from the start of `root` up to
 * a boundary point. Using Range#toString() is wrong here: browsers insert newlines between
 * block elements, which does not match our markdown plain-text segments.
 */
function plainTextLengthBeforePoint(root: HTMLElement, container: Node, offset: number): number {
  const r = document.createRange();
  r.selectNodeContents(root);
  r.setEnd(container, offset);
  const frag = r.cloneContents();
  let len = 0;
  const w = document.createTreeWalker(frag, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = w.nextNode())) {
    len += (n as globalThis.Text).data.length;
  }
  return len;
}

/**
 * When the selection spans outside `root` (e.g. another message), clip to the intersection so
 * highlight/sticky still anchor to the visible portion inside this bubble.
 */
function clipRangeToRoot(root: HTMLElement, range: Range): Range | null {
  if (range.collapsed) return null;
  const outer = document.createRange();
  outer.selectNodeContents(root);
  // No overlap: selection is entirely before or after root contents
  if (range.compareBoundaryPoints(Range.END_TO_START, outer) <= 0) return null;
  if (range.compareBoundaryPoints(Range.START_TO_END, outer) >= 0) return null;

  const next = range.cloneRange();
  if (next.compareBoundaryPoints(Range.START_TO_START, outer) < 0) {
    next.setStart(outer.startContainer, outer.startOffset);
  }
  if (next.compareBoundaryPoints(Range.END_TO_END, outer) > 0) {
    next.setEnd(outer.endContainer, outer.endOffset);
  }
  if (next.collapsed) return null;
  return next;
}

function normalizeRangeForRoot(root: HTMLElement, range: Range): Range | null {
  if (range.collapsed) return null;
  if (!root.contains(range.commonAncestorContainer)) {
    return clipRangeToRoot(root, range);
  }
  return range;
}

/**
 * Map a DOM range to inclusive-exclusive offsets in a raw string (user bubble: rendered literally).
 */
export function getRangeSourceOffsetsPlainText(
  rawText: string,
  root: HTMLElement,
  range: Range
): { startOffset: number; endOffset: number } | null {
  if (range.collapsed) return null;
  const r = normalizeRangeForRoot(root, range);
  if (!r) return null;

  let startPlain = plainTextLengthBeforePoint(root, r.startContainer, r.startOffset);
  let endPlain = plainTextLengthBeforePoint(root, r.endContainer, r.endOffset);

  if (startPlain > endPlain) {
    const t = startPlain;
    startPlain = endPlain;
    endPlain = t;
  }

  const L = rawText.length;
  if (L === 0) return null;

  startPlain = Math.max(0, Math.min(startPlain, L));
  endPlain = Math.max(0, Math.min(endPlain, L));
  if (startPlain >= endPlain) return null;

  return { startOffset: startPlain, endOffset: endPlain };
}

/**
 * Map a DOM selection to inclusive-exclusive offsets in a raw string (user bubble).
 */
export function getSelectionSourceOffsetsPlainText(
  rawText: string,
  root: HTMLElement,
  selection: Selection
): { startOffset: number; endOffset: number } | null {
  if (selection.rangeCount === 0 || selection.isCollapsed) return null;
  return getRangeSourceOffsetsPlainText(rawText, root, selection.getRangeAt(0));
}

/**
 * Map a DOM range contained in `root` to inclusive-exclusive source offsets in `markdown`.
 * Use this with a cloned Range after the live selection may have been cleared (e.g. menu click).
 */
export function getRangeSourceOffsets(
  markdown: string,
  root: HTMLElement,
  range: Range
): { startOffset: number; endOffset: number } | null {
  if (range.collapsed) return null;
  const r = normalizeRangeForRoot(root, range);
  if (!r) return null;

  let startPlain = plainTextLengthBeforePoint(root, r.startContainer, r.startOffset);
  let endPlain = plainTextLengthBeforePoint(root, r.endContainer, r.endOffset);

  if (startPlain > endPlain) {
    const t = startPlain;
    startPlain = endPlain;
    endPlain = t;
  }

  const { plainText, segments } = buildPlainSegments(markdown);
  if (segments.length === 0 && plainText.length === 0) return null;

  const L = plainText.length;
  startPlain = Math.max(0, Math.min(startPlain, L));
  endPlain = Math.max(0, Math.min(endPlain, L));
  if (startPlain >= endPlain) return null;

  const startOffset = plainIndexToSourceOffset(segments, startPlain);
  const endOffset =
    endPlain >= L ? markdown.length : plainIndexToSourceOffset(segments, endPlain);

  if (endOffset <= startOffset) return null;
  return { startOffset, endOffset };
}

/**
 * Map a DOM selection contained in `root` to inclusive-exclusive source offsets in `markdown`.
 */
export function getSelectionSourceOffsets(
  markdown: string,
  root: HTMLElement,
  selection: Selection
): { startOffset: number; endOffset: number } | null {
  if (selection.rangeCount === 0 || selection.isCollapsed) return null;
  return getRangeSourceOffsets(markdown, root, selection.getRangeAt(0));
}
