import type { Folder } from '../store/types';

export interface FolderTreeItem {
  folder: Folder;
  children: FolderTreeItem[];
}

/**
 * Builds a tree from a flat list of folders. Root folders have parentId null or undefined.
 */
export function getFolderTree(folders: Folder[]): FolderTreeItem[] {
  const byParent = new Map<string | null, Folder[]>();
  byParent.set(null, []);
  for (const f of folders) {
    const pid = f.parentId ?? null;
    if (!byParent.has(pid)) byParent.set(pid, []);
    byParent.get(pid)!.push(f);
  }

  function build(folder: Folder): FolderTreeItem {
    const children = (byParent.get(folder.id) ?? []).map(build);
    return { folder, children };
  }

  const roots = byParent.get(null) ?? [];
  return roots.map(build);
}

/**
 * Flattens the folder tree into a list with depth for indentation (e.g. "Move to folder" menu).
 */
/** Folder id plus all nested child folder ids (including `folderId`). */
export function getDescendantFolderIds(folders: Folder[], folderId: string): Set<string> {
  const ids = new Set<string>([folderId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of folders) {
      const parentId = f.parentId ?? null;
      if (parentId !== null && ids.has(parentId) && !ids.has(f.id)) {
        ids.add(f.id);
        added = true;
      }
    }
  }
  return ids;
}

export function flattenFolderTree(
  tree: FolderTreeItem[],
  depth = 0
): { folder: Folder; depth: number }[] {
  const result: { folder: Folder; depth: number }[] = [];
  for (const node of tree) {
    result.push({ folder: node.folder, depth });
    result.push(...flattenFolderTree(node.children, depth + 1));
  }
  return result;
}
