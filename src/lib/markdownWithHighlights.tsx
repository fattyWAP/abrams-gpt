import {
  useMemo,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import { visit } from 'unist-util-visit';
import { toHast, type Handlers, type State } from 'mdast-util-to-hast';
import { toJsxRuntime } from 'hast-util-to-jsx-runtime';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import type { Root, Text, Parent, PhrasingContent } from 'mdast';
import type { Element as HastElement, Properties } from 'hast';
import type { MessageHighlight, MessageStickyNote } from '../store/types';

export const DEFAULT_MESSAGE_HIGHLIGHT_COLOR = '#fef08a';

interface LocalHighlight {
  id: string;
  start: number;
  end: number;
  color?: string;
}

interface MessageHighlightMdast extends Parent {
  type: 'messageHighlight';
  highlightId: string;
  highlightColor?: string;
  children: PhrasingContent[];
}

interface LocalSticky {
  id: string;
  start: number;
  end: number;
}

interface MessageStickyNoteMdast extends Parent {
  type: 'messageStickyNote';
  stickyId: string;
  children: PhrasingContent[];
}

function valueIndexToSourceOffset(ts: number, te: number, valLen: number, vi: number): number {
  const srcLen = te - ts;
  if (valLen <= 0) return ts;
  if (srcLen === valLen) return ts + vi;
  return ts + Math.min(srcLen, Math.floor((vi * srcLen) / valLen));
}

function addCutsForIntervals(
  cuts: Set<number>,
  valLen: number,
  ts: number,
  te: number,
  intervals: { start: number; end: number }[]
): void {
  for (const iv of intervals) {
    const hs = Math.max(iv.start, ts);
    const he = Math.min(iv.end, te);
    if (hs >= he) continue;
    const denom = Math.max(1, te - ts);
    const a = Math.max(0, Math.min(valLen, Math.round(((hs - ts) * valLen) / denom)));
    const b = Math.max(0, Math.min(valLen, Math.round(((he - ts) * valLen) / denom)));
    cuts.add(a);
    cuts.add(b);
  }
}

function splitTextNodeAnnotated(
  node: Text,
  parent: Parent,
  index: number,
  highlights: LocalHighlight[],
  stickies: LocalSticky[]
): void {
  if (!node.position) return;
  const ts = node.position.start.offset;
  const te = node.position.end.offset;
  if (ts === undefined || te === undefined) return;
  const overlappingH = highlights.filter((h) => h.start < te && h.end > ts);
  const overlappingS = stickies.filter((s) => s.start < te && s.end > ts);
  if (overlappingH.length === 0 && overlappingS.length === 0) return;

  const value = node.value;
  const valLen = value.length;
  if (valLen === 0) return;

  const cuts = new Set<number>([0, valLen]);
  addCutsForIntervals(cuts, valLen, ts, te, overlappingH);
  addCutsForIntervals(cuts, valLen, ts, te, overlappingS);
  const sorted = [...cuts].sort((x, y) => x - y);

  const parts: PhrasingContent[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    if (a >= b) continue;
    const textSlice = value.slice(a, b);
    if (!textSlice) continue;

    const spanStart = valueIndexToSourceOffset(ts, te, valLen, a);
    const spanEnd = valueIndexToSourceOffset(ts, te, valLen, b);
    const mid = (spanStart + spanEnd) / 2;
    const activeH = overlappingH.find((h) => mid >= h.start && mid < h.end);
    const activeS = overlappingS.find((s) => mid >= s.start && mid < s.end);

    let inner: PhrasingContent = { type: 'text', value: textSlice };
    if (activeH) {
      const wrap: MessageHighlightMdast = {
        type: 'messageHighlight',
        highlightId: activeH.id,
        highlightColor: activeH.color,
        children: [inner],
      };
      inner = wrap as unknown as PhrasingContent;
    }
    if (activeS) {
      const wrap: MessageStickyNoteMdast = {
        type: 'messageStickyNote',
        stickyId: activeS.id,
        children: [inner],
      };
      inner = wrap as unknown as PhrasingContent;
    }
    parts.push(inner);
  }

  if (parts.length === 0) return;
  parent.children.splice(index, 1, ...parts);
}

function applyAnnotationsToMdast(
  root: Root,
  highlights: LocalHighlight[],
  stickies: LocalSticky[]
): void {
  const items: { node: Text; parent: Parent }[] = [];
  visit(root, 'text', (node, _i, parent) => {
    if (!parent) return;
    const ptype = parent.type as string;
    if (ptype !== 'messageHighlight' && ptype !== 'messageStickyNote') {
      items.push({ node: node as Text, parent });
    }
  });
  items.sort((a, b) => (b.node.position?.end.offset ?? 0) - (a.node.position?.end.offset ?? 0));

  for (const { node, parent } of items) {
    const idx = parent.children.indexOf(node);
    if (idx < 0) continue;
    splitTextNodeAnnotated(node, parent, idx, highlights, stickies);
  }
}

function globalHighlightsToLocal(
  highlights: MessageHighlight[],
  base: number,
  chunkEnd: number
): LocalHighlight[] {
  return highlights
    .map((h) => ({
      id: h.id,
      color: h.color,
      start: Math.max(base, h.startOffset) - base,
      end: Math.min(chunkEnd, h.endOffset) - base,
    }))
    .filter((h) => h.start < h.end);
}

function globalStickiesToLocal(
  notes: MessageStickyNote[],
  base: number,
  chunkEnd: number
): LocalSticky[] {
  return notes
    .map((n) => ({
      id: n.id,
      start: Math.max(base, n.startOffset) - base,
      end: Math.min(chunkEnd, n.endOffset) - base,
    }))
    .filter((s) => s.start < s.end);
}

function messageHighlightHandler(state: State, node: MessageHighlightMdast): HastElement {
  const color = node.highlightColor || DEFAULT_MESSAGE_HIGHLIGHT_COLOR;
  const properties: Properties = {
    'data-highlight-id': node.highlightId,
    style: `background-color: ${color}; border-radius: 2px; padding: 0 2px; cursor: pointer;`,
    className: ['message-md-highlight'],
  };
  return {
    type: 'element',
    tagName: 'mark',
    properties,
    children: state.all(node as unknown as Parameters<State['all']>[0]),
  };
}

function messageStickyNoteHandler(state: State, node: MessageStickyNoteMdast): HastElement {
  const properties: Properties = {
    'data-sticky-id': node.stickyId,
    className: ['message-md-sticky-note'],
  };
  return {
    type: 'element',
    tagName: 'span',
    properties,
    children: state.all(node as unknown as Parameters<State['all']>[0]),
  };
}

function assistantMarkdownComponents(
  compactParagraphs: boolean,
  activeHighlightId: string | null | undefined,
  onHighlightMarkClick?: (highlightId: string) => void,
  activeStickyNoteId?: string | null,
  onStickyNoteMarkClick?: (stickyId: string, e: SyntheticEvent<HTMLElement>) => void,
  stickyAnchorsOutlineVisible = true
): Record<string, unknown> {
  const pClass = compactParagraphs
    ? 'mb-1.5 last:mb-0 text-[15px] leading-[1.55]'
    : 'mb-3 last:mb-0 text-[15px] leading-[1.55]';

  return {
    p: (props: { children?: ReactNode }) => <p className={pClass}>{props.children}</p>,
    ul: (props: { children?: ReactNode }) => (
      <ul className="mb-3 ml-4 list-disc space-y-1 text-[15px] leading-[1.55]">{props.children}</ul>
    ),
    ol: (props: { children?: ReactNode }) => (
      <ol className="mb-3 ml-4 list-decimal space-y-1 text-[15px] leading-[1.55]">
        {props.children}
      </ol>
    ),
    li: (props: { children?: ReactNode }) => <li className="pl-1">{props.children}</li>,
    strong: (props: { children?: ReactNode }) => (
      <strong className="font-semibold">{props.children}</strong>
    ),
    em: (props: { children?: ReactNode }) => <em className="italic">{props.children}</em>,
    code: (props: { className?: string; children?: ReactNode }) => {
      const isBlock = Boolean(props.className);
      if (isBlock) {
        return (
          <pre className="my-3 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2.5 text-[13px] leading-[1.5]">
            <code className="font-mono">{props.children}</code>
          </pre>
        );
      }
      return (
        <code className="rounded bg-[var(--bg-base)] px-1.5 py-0.5 font-mono text-[14px]">
          {props.children}
        </code>
      );
    },
    pre: (props: { children?: ReactNode }) => <>{props.children}</>,
    h1: (props: { children?: ReactNode }) => (
      <h1 className="mb-2 mt-4 text-lg font-semibold first:mt-0">{props.children}</h1>
    ),
    h2: (props: { children?: ReactNode }) => (
      <h2 className="mb-2 mt-3 text-base font-semibold first:mt-0">{props.children}</h2>
    ),
    h3: (props: { children?: ReactNode }) => (
      <h3 className="mb-1.5 mt-2 text-[15px] font-semibold first:mt-0">{props.children}</h3>
    ),
    blockquote: (props: { children?: ReactNode }) => (
      <blockquote className="mb-3 border-l-2 border-[var(--border-subtle)] pl-3 text-[var(--text-secondary)]">
        {props.children}
      </blockquote>
    ),
    a: (props: { href?: string; children?: ReactNode }) => (
      <a
        href={props.href}
        className="text-[var(--accent)] underline-offset-2 hover:underline"
        target="_blank"
        rel="noreferrer"
      >
        {props.children}
      </a>
    ),
    table: (props: { children?: ReactNode }) => (
      <div className="mb-3 overflow-x-auto">
        <table className="w-full border-collapse text-left text-[15px] leading-[1.55]">
          {props.children}
        </table>
      </div>
    ),
    thead: (props: { children?: ReactNode }) => <thead>{props.children}</thead>,
    tbody: (props: { children?: ReactNode }) => <tbody>{props.children}</tbody>,
    tr: (props: { children?: ReactNode }) => (
      <tr className="border-b border-[var(--border-subtle)]">{props.children}</tr>
    ),
    th: (props: { children?: ReactNode }) => (
      <th className="border border-[var(--border-subtle)] px-2 py-1.5 font-semibold">{props.children}</th>
    ),
    td: (props: { children?: ReactNode }) => (
      <td className="border border-[var(--border-subtle)] px-2 py-1.5">{props.children}</td>
    ),
    mark: (props: {
      children?: ReactNode;
      className?: string;
      style?: CSSProperties;
      [key: string]: unknown;
    }) => {
      const { children, className, style, ...rest } = props;
      const id =
        (rest.dataHighlightId as string | undefined) ||
        (rest['data-highlight-id'] as string | undefined);
      const isActive = Boolean(id && activeHighlightId && id === activeHighlightId);
      return (
        <mark
          style={style}
          className={`${className ?? ''} ${isActive ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-elevated)]' : ''}`.trim()}
          data-highlight-id={id}
          onClick={(e) => {
            e.stopPropagation();
            if (id) onHighlightMarkClick?.(id);
          }}
          onMouseDown={(e) => {
            e.preventDefault();
          }}
        >
          {children}
        </mark>
      );
    },
    span: (props: { children?: ReactNode; className?: string; [key: string]: unknown }) => {
      const { children, className, ...rest } = props;
      const stickyId =
        (rest.dataStickyId as string | undefined) ||
        (rest['data-sticky-id'] as string | undefined);
      if (stickyId) {
        const isActive = Boolean(activeStickyNoteId && stickyId === activeStickyNoteId);
        const outlineClass = stickyAnchorsOutlineVisible ? '' : 'message-md-sticky-note--no-outline';
        return (
          <span
            className={`message-md-sticky-note ${outlineClass} ${className ?? ''} ${isActive ? 'message-md-sticky-note--active' : ''}`.trim()}
            data-sticky-id={stickyId}
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onStickyNoteMarkClick?.(stickyId, e);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStickyNoteMarkClick?.(stickyId, e);
              }
            }}
            onMouseDown={(e) => {
              e.preventDefault();
            }}
          >
            {children}
          </span>
        );
      }
      return <span className={className}>{children}</span>;
    },
  };
}

export interface MarkdownWithHighlightsProps {
  markdown: string;
  highlights: MessageHighlight[];
  stickyNotes?: MessageStickyNote[];
  sourceOffsetBase: number;
  sourceOffsetEnd: number;
  compactParagraphs?: boolean;
  activeHighlightId?: string | null;
  onHighlightMarkClick?: (highlightId: string) => void;
  activeStickyNoteId?: string | null;
  onStickyNoteMarkClick?: (stickyId: string, e: SyntheticEvent<HTMLElement>) => void;
  /** When false, hide blue border on sticky-linked spans (still clickable). */
  stickyAnchorsOutlineVisible?: boolean;
}

export function MarkdownWithHighlights({
  markdown,
  highlights,
  stickyNotes = [],
  sourceOffsetBase,
  sourceOffsetEnd,
  compactParagraphs = false,
  activeHighlightId = null,
  onHighlightMarkClick,
  activeStickyNoteId = null,
  onStickyNoteMarkClick,
  stickyAnchorsOutlineVisible = true,
}: MarkdownWithHighlightsProps) {
  const jsxTree = useMemo(() => {
    if (!markdown.trim()) return null;

    const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown) as Root;
    const localH = globalHighlightsToLocal(highlights, sourceOffsetBase, sourceOffsetEnd);
    const localS = globalStickiesToLocal(stickyNotes, sourceOffsetBase, sourceOffsetEnd);
    if (localH.length > 0 || localS.length > 0) {
      applyAnnotationsToMdast(tree, localH, localS);
    }

    const customHandlers = {
      messageHighlight: (state: State, node: unknown) =>
        messageHighlightHandler(state, node as MessageHighlightMdast),
      messageStickyNote: (state: State, node: unknown) =>
        messageStickyNoteHandler(state, node as MessageStickyNoteMdast),
    } as Handlers;

    const hast = toHast(tree, {
      handlers: customHandlers,
    });

    if (!hast) return null;

    const components = assistantMarkdownComponents(
      compactParagraphs,
      activeHighlightId,
      onHighlightMarkClick,
      activeStickyNoteId,
      onStickyNoteMarkClick,
      stickyAnchorsOutlineVisible
    );

    return toJsxRuntime(hast, {
      Fragment,
      jsx,
      jsxs,
      elementAttributeNameCase: 'react',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- hast tag map is wider than intrinsic elements
      components: components as any,
    });
  }, [
    markdown,
    highlights,
    stickyNotes,
    sourceOffsetBase,
    sourceOffsetEnd,
    compactParagraphs,
    activeHighlightId,
    onHighlightMarkClick,
    activeStickyNoteId,
    onStickyNoteMarkClick,
    stickyAnchorsOutlineVisible,
  ]);

  return jsxTree;
}
