export interface Source {
  source: string;
  heading: string;
  score: number;
}

export interface ChatReply {
  answer: string;
  sources: Source[];
}

// Llama a nuestra API. Si el servidor responde con error, mostramos su
// mensaje (ya viene en español y sin detalles internos).
export async function askAssistant(question: string, fetcher: typeof fetch = fetch): Promise<ChatReply> {
  const res = await fetcher("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "No pudimos conectar con el asistente.");
  return data as ChatReply;
}
