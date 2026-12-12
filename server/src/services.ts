import type { Config } from "./config.js";
import { Assistant } from "./rag/assistant.js";
import { createEmbedder } from "./rag/embeddings.js";
import { ClaudeGenerator, ExtractiveGenerator } from "./rag/generator.js";
import { ingestDirectory } from "./rag/ingest.js";
import { MemoryVectorStore, MongoVectorStore, type VectorStore } from "./rag/store.js";

// Arma todas las piezas según la configuración. Así el resto del código no
// sabe si usamos MongoDB o memoria, Claude o el modo sin IA.
export async function buildServices(config: Config) {
  const embedder = createEmbedder(config.EMBEDDINGS_PROVIDER);
  const store: VectorStore = config.MONGODB_URI
    ? await MongoVectorStore.connect(config.MONGODB_URI, config.MONGODB_DB, config.VECTOR_SEARCH)
    : new MemoryVectorStore();
  const generator = config.ANTHROPIC_API_KEY
    ? new ClaudeGenerator(config.ANTHROPIC_API_KEY, config.CLAUDE_MODEL)
    : new ExtractiveGenerator();
  const assistant = new Assistant(embedder, store, generator);
  const reindex = () => ingestDirectory(config.KNOWLEDGE_DIR, embedder, store);
  return { embedder, store, generator, assistant, reindex };
}
