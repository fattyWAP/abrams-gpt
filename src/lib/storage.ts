import type {
  Chat,
  Folder,
  HighlightTag,
  MessageHighlight,
  MessageStickyNote,
  NoteHighlight,
  PinnedChatMessage,
  PersistedState,
  Prompt,
} from '../store/types';

const STORAGE_KEY = 'abram-gpt-state';

function isMessageHighlight(x: unknown): x is MessageHighlight {
  return (
    typeof x === 'object' &&
    x !== null &&
    'id' in x &&
    'messageId' in x &&
    'chatId' in x &&
    typeof (x as MessageHighlight).startOffset === 'number' &&
    typeof (x as MessageHighlight).endOffset === 'number'
  );
}

function isHighlightTag(x: unknown): x is HighlightTag {
  return (
    typeof x === 'object' &&
    x !== null &&
    'id' in x &&
    'chatId' in x &&
    'label' in x &&
    typeof (x as HighlightTag).id === 'string' &&
    typeof (x as HighlightTag).chatId === 'string' &&
    typeof (x as HighlightTag).label === 'string'
  );
}

function isNoteHighlight(x: unknown): x is NoteHighlight {
  return (
    typeof x === 'object' &&
    x !== null &&
    'id' in x &&
    'noteId' in x &&
    'blockId' in x &&
    typeof (x as NoteHighlight).startOffset === 'number' &&
    typeof (x as NoteHighlight).endOffset === 'number'
  );
}

function isMessageStickyNote(x: unknown): x is MessageStickyNote {
  return (
    typeof x === 'object' &&
    x !== null &&
    'id' in x &&
    'messageId' in x &&
    'chatId' in x &&
    typeof (x as MessageStickyNote).startOffset === 'number' &&
    typeof (x as MessageStickyNote).endOffset === 'number' &&
    typeof (x as MessageStickyNote).body === 'string'
  );
}

function isPinnedChatMessage(x: unknown): x is PinnedChatMessage {
  return (
    typeof x === 'object' &&
    x !== null &&
    'messageId' in x &&
    'chatId' in x &&
    typeof (x as PinnedChatMessage).messageId === 'string' &&
    typeof (x as PinnedChatMessage).chatId === 'string'
  );
}

function isPrompt(x: unknown): x is Prompt {
  return (
    typeof x === 'object' &&
    x !== null &&
    'id' in x &&
    'title' in x &&
    'body' in x &&
    typeof (x as Prompt).id === 'string' &&
    typeof (x as Prompt).title === 'string' &&
    typeof (x as Prompt).body === 'string'
  );
}

function normalizePrompt(raw: unknown): Prompt | null {
  if (!isPrompt(raw)) return null;
  const o = raw as Record<string, unknown>;
  const tags = Array.isArray(o.tags) ? o.tags.filter((t): t is string => typeof t === 'string') : [];
  return {
    id: o.id as string,
    title: o.title as string,
    body: o.body as string,
    description: typeof o.description === 'string' ? o.description : undefined,
    tags,
    language: typeof o.language === 'string' ? o.language : undefined,
    folderId:
      o.folderId === undefined || o.folderId === null
        ? null
        : typeof o.folderId === 'string'
          ? o.folderId
          : null,
    favorite: o.favorite === true,
    isPublic: o.isPublic === true,
    updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : new Date().toISOString(),
    stepCount: typeof o.stepCount === 'number' && o.stepCount >= 1 ? o.stepCount : undefined,
  };
}

function normalizeFolder(raw: unknown): Folder {
  if (typeof raw !== 'object' || raw === null || !('id' in raw) || !('name' in raw)) {
    return { id: '', name: 'Folder', parentId: null };
  }
  const o = raw as Record<string, unknown>;
  return {
    id: typeof o.id === 'string' ? o.id : '',
    name: typeof o.name === 'string' ? o.name : 'Folder',
    parentId:
      o.parentId === undefined || o.parentId === null
        ? null
        : typeof o.parentId === 'string'
          ? o.parentId
          : undefined,
    color: typeof o.color === 'string' ? o.color : undefined,
    description: typeof o.description === 'string' ? o.description : undefined,
  };
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as PersistedState;
    const folders = Array.isArray(parsed.folders)
      ? parsed.folders.map(normalizeFolder)
      : [];
    const noteFolders = Array.isArray(parsed.noteFolders)
      ? parsed.noteFolders.map(normalizeFolder)
      : [];
    const promptFolders = Array.isArray((parsed as PersistedState).promptFolders)
      ? (parsed as PersistedState).promptFolders!.map(normalizeFolder)
      : [];
    const promptsRaw = Array.isArray((parsed as PersistedState).prompts)
      ? (parsed as PersistedState).prompts!
      : [];
    const prompts: Prompt[] = promptsRaw
      .map(normalizePrompt)
      .filter((p): p is Prompt => p !== null);
    const chats = Array.isArray(parsed.chats)
      ? parsed.chats.map((c: Chat) => ({
          ...c,
          color: typeof c.color === 'string' ? c.color : undefined,
        }))
      : [];
    return {
      chats,
      folders,
      noteFolders,
      activeChatId:
        typeof parsed.activeChatId === 'string' ? parsed.activeChatId : null,
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      noteDocuments:
        parsed.noteDocuments && typeof parsed.noteDocuments === 'object'
          ? parsed.noteDocuments
          : {},
      highlightsInMessages: Array.isArray(parsed.highlightsInMessages)
        ? parsed.highlightsInMessages.filter(isMessageHighlight)
        : [],
      highlightsInNotes: Array.isArray(parsed.highlightsInNotes)
        ? parsed.highlightsInNotes.filter(isNoteHighlight)
        : [],
      highlightTags: Array.isArray((parsed as PersistedState).highlightTags)
        ? (parsed as PersistedState).highlightTags.filter(isHighlightTag)
        : [],
      stickyNotesInMessages: Array.isArray((parsed as PersistedState).stickyNotesInMessages)
        ? (parsed as PersistedState).stickyNotesInMessages.filter(isMessageStickyNote)
        : [],
      pinnedChatMessages: Array.isArray((parsed as PersistedState).pinnedChatMessages)
        ? (parsed as PersistedState).pinnedChatMessages.filter(isPinnedChatMessage)
        : [],
      stickyAnchorsVisible:
        typeof (parsed as PersistedState).stickyAnchorsVisible === 'boolean'
          ? (parsed as PersistedState).stickyAnchorsVisible!
          : true,
      prompts,
      promptFolders,
    };
  } catch {
    return getDefaultState();
  }
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function getDefaultState(): PersistedState {
  return {
    chats: [],
    folders: [],
    noteFolders: [],
    activeChatId: null,
    notes: [],
    noteDocuments: {},
    highlightsInMessages: [],
    highlightsInNotes: [],
    highlightTags: [],
    stickyNotesInMessages: [],
    pinnedChatMessages: [],
    stickyAnchorsVisible: true,
    prompts: [],
    promptFolders: [],
  };
}
