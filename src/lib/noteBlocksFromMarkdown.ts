import { BlockNoteEditor } from '@blocknote/core';
import type { NoteDocument } from '../store/types';

/** Parse markdown into BlockNote blocks safe to persist in `noteDocuments`. */
export function noteBlocksFromMarkdown(markdown: string): NoteDocument | null {
  if (!markdown.trim()) return null;
  const editor = BlockNoteEditor.create();
  const blocks = editor.tryParseMarkdownToBlocks(markdown);
  if (!blocks.length) return null;
  return JSON.parse(JSON.stringify(blocks)) as NoteDocument;
}
