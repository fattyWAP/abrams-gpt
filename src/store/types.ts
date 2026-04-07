export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  /** When set, this user message was "ask about this" with this selection as context. */
  contextUsed?: string;
  /** When set, this user message included another chat as reference context. */
  referencedChatId?: string;
  /** When set, this message is a reply in a thread under the message with this id. */
  parentMessageId?: string;
  /** User-defined tags on assistant messages (normalized labels, no # prefix in storage). */
  tags?: string[];
}

export interface Chat {
  id: string;
  title: string;
  folderId: string | null;
  messages: Message[];
  createdAt: string;
  pinned?: boolean;
  color?: string;
}

export interface Folder {
  id: string;
  name: string;
  parentId?: string | null;
  color?: string;
  description?: string;
}

/** Note (metadata). Document content stored separately in noteDocuments. */
export interface Note {
  id: string;
  title: string;
  folderId: string | null;
  createdAt: string;
  updatedAt: string;
  linkedMessageId?: string | null;
  linkedChatId?: string | null;
}

/** BlockNote document JSON (serializable). */
export type NoteDocument = unknown;

/** Reusable tag label for message highlights within one chat. */
export interface HighlightTag {
  id: string;
  chatId: string;
  label: string;
}

/** Highlight on a chat message (character offsets in plain message.content). */
export interface MessageHighlight {
  id: string;
  messageId: string;
  chatId: string;
  startOffset: number;
  endOffset: number;
  color?: string;
  /** Legacy free-text tag; use tagId when set from the tag catalog. */
  note?: string;
  /** Reference to HighlightTag in the same chat. */
  tagId?: string;
}

/** Pinned message reference (main channel only); order in array is pin order. */
export interface PinnedChatMessage {
  chatId: string;
  messageId: string;
}

/** Sticky note anchored to a text range in one chat message. */
export interface MessageStickyNote {
  id: string;
  messageId: string;
  chatId: string;
  startOffset: number;
  endOffset: number;
  body: string;
  createdAt: string;
}

/** Highlight inside a note (block + character range; optional annotation). */
export interface NoteHighlight {
  id: string;
  noteId: string;
  blockId: string;
  startOffset: number;
  endOffset: number;
  color?: string;
  note?: string;
}

/** Saved prompt template (separate folder list from chat/note folders). */
export interface Prompt {
  id: string;
  title: string;
  body: string;
  /** Card preview; if omitted at runtime, derive from body. */
  description?: string;
  tags: string[];
  language?: string;
  folderId: string | null;
  favorite: boolean;
  isPublic: boolean;
  updatedAt: string;
  stepCount?: number;
}

export interface PersistedState {
  chats: Chat[];
  folders: Folder[];
  noteFolders: Folder[];
  activeChatId: string | null;
  notes: Note[];
  noteDocuments: Record<string, NoteDocument>;
  highlightsInMessages: MessageHighlight[];
  highlightsInNotes: NoteHighlight[];
  highlightTags: HighlightTag[];
  stickyNotesInMessages: MessageStickyNote[];
  pinnedChatMessages: PinnedChatMessage[];
  /** When false, blue borders on sticky-linked text are hidden (default true if omitted). */
  stickyAnchorsVisible?: boolean;
  prompts: Prompt[];
  promptFolders: Folder[];
}
