import type { Embedder } from "./embeddings.js";
import { NO_ANSWER, type Generator } from "./generator.js";
import type { VectorStore } from "./store.js";

export interface AssistantReply {
  answer: string;
  sources: { source: string; heading: string; score: number }[];
}

// El corazón del RAG:
// 1. Convertimos la pregunta en vector (embedding).
// 2. Buscamos los pedazos más parecidos (Retrieval).
// 3. Se los damos a la IA para que redacte la respuesta (Augmented Generation).
export class Assistant {
  constructor(
    private readonly embedder: Embedder,
    private readonly store: VectorStore,
    private readonly generator: Generator,
    private readonly options = { topK: 4, minScore: 0.2 },
  ) {}

  async ask(question: string): Promise<AssistantReply> {
    const [queryVector] = await this.embedder.embed([question]);
    const results = await this.store.search(queryVector, this.options.topK);
    const relevant = results.filter((r) => r.score >= this.options.minScore);
    if (relevant.length === 0) return { answer: NO_ANSWER, sources: [] };
    const answer = await this.generator.answer(question, relevant);
    return {
      answer,
      sources: relevant.map(({ source, heading, score }) => ({ source, heading, score: Number(score.toFixed(3)) })),
    };
  }
}
