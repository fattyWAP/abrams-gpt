import type { Folder, Prompt } from '../store/types';
import { getDescendantFolderIds } from './folderTree';

export function cardDescription(p: Prompt): string {
  if (p.description?.trim()) return p.description.trim();
  const line = p.body.split('\n')[0]?.trim() ?? '';
  return line.length > 120 ? `${line.slice(0, 120)}…` : line;
}

export function effectiveStepCount(p: Prompt): number {
  if (p.stepCount !== undefined && p.stepCount >= 1) return p.stepCount;
  const lines = p.body.split(/\n/).filter((l) => l.trim().length > 0);
  return Math.max(1, lines.length);
}

export function countPromptsInSubtree(
  prompts: Prompt[],
  folders: Folder[],
  folderId: string
): number {
  const ids = getDescendantFolderIds(folders, folderId);
  return prompts.filter((p) => p.folderId !== null && ids.has(p.folderId)).length;
}

export function childFolderCount(folders: Folder[], parentId: string | null): number {
  return folders.filter((f) => (f.parentId ?? null) === parentId).length;
}
