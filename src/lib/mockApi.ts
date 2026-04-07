const OLLAMA_BASE = '/api/ollama';
const DEFAULT_MODEL = 'gemma3:1b';

export interface ContextMessage {
  role: string;
  content: string;
}

export async function getAssistantResponse(
  userContent: string,
  options?: { contextMessages?: ContextMessage[] }
): Promise<string> {
  const contextMessages = options?.contextMessages ?? [];
  const messages = [
    ...contextMessages,
    { role: 'user' as const, content: userContent },
  ];
  const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      messages,
      stream: false,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Ollama error: ${res.status} ${err}`);
  }
  const data = await res.json();
  return data.message?.content ?? '';
}
