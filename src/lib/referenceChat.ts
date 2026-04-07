import type { Chat } from '../store/types';

/** Max characters for serialized reference transcript sent to the model. */
export const REFERENCE_CHAT_MAX_CHARS = 12000;

/**
 * Main-channel messages only, role-labeled, truncated for prompt injection.
 */
export function formatReferencedChatForPrompt(chat: Chat): string {
  const main = chat.messages.filter((m) => !m.parentMessageId);
  const lines: string[] = [
    `Referenced conversation: "${chat.title}"`,
    '---',
  ];
  for (const m of main) {
    const label = m.role === 'user' ? 'User' : 'Assistant';
    lines.push(`${label}: ${m.content}`);
  }
  let text = lines.join('\n');
  if (text.length > REFERENCE_CHAT_MAX_CHARS) {
    text = text.slice(0, REFERENCE_CHAT_MAX_CHARS) + '\n\n[truncated]';
  }
  return text;
}

export function buildPromptWithContext(
  content: string,
  selectionContext?: string,
  referenceBlock?: string
): string {
  const q = content;
  const sel = selectionContext?.trim();
  const ref = referenceBlock?.trim();
  if (!ref && !sel) return q;
  const parts: string[] = [];
  if (ref) parts.push(ref);
  if (sel) {
    if (ref) {
      parts.push(`Additional context from selection:\n\n${sel}`);
    } else {
      parts.push(sel);
    }
  }
  return `Context:\n\n${parts.join('\n\n')}\n\nQuestion: ${q}`;
}
