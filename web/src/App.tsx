import { type FormEvent, useEffect, useRef, useState } from "react";
import { askAssistant, type Source } from "./api";

interface Message {
  role: "user" | "assistant";
  text: string;
  sources?: Source[];
  error?: boolean;
}

const SUGGESTIONS = [
  "¿Cuánto cuesta una landing page?",
  "¿Qué incluye el plan de mantenimiento?",
  "¿Cómo es el proceso de trabajo?",
];

const WELCOME: Message = {
  role: "assistant",
  text: "Hola, soy el asistente de Goru Studio. Pregúnteme por paquetes, precios, plazos o cómo trabajamos.",
};

export function App({ ask = askAssistant }: { ask?: typeof askAssistant }) {
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  async function send(question: string) {
    const text = question.trim();
    if (!text || loading) return;
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    setLoading(true);
    try {
      const reply = await ask(text);
      setMessages((m) => [...m, { role: "assistant", text: reply.answer, sources: reply.sources }]);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Ocurrió un error.";
      setMessages((m) => [...m, { role: "assistant", text: msg, error: true }]);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }

  return (
    <div className="page">
      <header className="top">
        <span className="logo" aria-hidden="true">G</span>
        <div>
          <h1>Goru Asistente</h1>
          <p>Responde con los documentos de Goru Studio</p>
        </div>
      </header>

      <main className="chat" aria-live="polite" aria-busy={loading}>
        {messages.map((m, i) => (
          <article key={i} className={`msg ${m.role}${m.error ? " error" : ""}`}>
            <p>{m.text}</p>
            {m.sources && m.sources.length > 0 && (
              <ul className="sources" aria-label="Fuentes">
                {m.sources.map((s) => (
                  <li key={`${s.source}-${s.heading}`} title={`Similitud ${s.score}`}>
                    {s.heading}
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
        {loading && (
          <article className="msg assistant typing" aria-label="El asistente está escribiendo">
            <span /><span /><span />
          </article>
        )}
        <div ref={endRef} />
      </main>

      {messages.length === 1 && (
        <div className="suggestions">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => void send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <form className="composer" onSubmit={onSubmit}>
        <label htmlFor="question" className="sr-only">Su pregunta</label>
        <input
          id="question"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escriba su pregunta"
          maxLength={500}
          autoComplete="off"
        />
        <button type="submit" disabled={loading || input.trim().length < 2}>
          Enviar
        </button>
      </form>
      <footer className="note">Proyecto de portafolio. Los precios vienen del sitio de Goru Studio.</footer>
    </div>
  );
}
