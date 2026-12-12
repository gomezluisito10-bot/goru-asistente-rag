import { MongoClient, type Collection } from "mongodb";
import { cosineSimilarity } from "./embeddings.js";
import type { SearchResult, StoredChunk } from "./types.js";

// La "tienda de vectores" guarda los pedazos con su embedding y busca los más
// parecidos a una pregunta. Hay dos versiones con la misma interfaz:
// una en memoria (pruebas) y otra en MongoDB (producción).
export interface VectorStore {
  replaceAll(chunks: StoredChunk[]): Promise<void>;
  search(queryEmbedding: number[], limit: number): Promise<SearchResult[]>;
  count(): Promise<number>;
  close(): Promise<void>;
}

function topK(chunks: StoredChunk[], query: number[], limit: number): SearchResult[] {
  return chunks
    .map(({ embedding, ...chunk }) => ({ ...chunk, score: cosineSimilarity(embedding, query) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export class MemoryVectorStore implements VectorStore {
  private chunks: StoredChunk[] = [];
  async replaceAll(chunks: StoredChunk[]) {
    this.chunks = [...chunks];
  }
  async search(query: number[], limit: number) {
    return topK(this.chunks, query, limit);
  }
  async count() {
    return this.chunks.length;
  }
  async close() {}
}

export const VECTOR_INDEX_NAME = "chunks_vector_index";

export class MongoVectorStore implements VectorStore {
  private constructor(
    private readonly client: MongoClient,
    private readonly collection: Collection<StoredChunk & { _id: string }>,
    private readonly mode: "atlas" | "app",
  ) {}

  static async connect(uri: string, dbName: string, mode: "atlas" | "app") {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
    await client.connect();
    const collection = client.db(dbName).collection<StoredChunk & { _id: string }>("chunks");
    return new MongoVectorStore(client, collection, mode);
  }

  async replaceAll(chunks: StoredChunk[]) {
    // Volver a indexar reemplaza todo: así nunca quedan pedazos viejos.
    await this.collection.deleteMany({});
    if (chunks.length) {
      await this.collection.insertMany(chunks.map((c) => ({ _id: c.id, ...c })));
    }
  }

  async search(query: number[], limit: number): Promise<SearchResult[]> {
    if (this.mode === "atlas") {
      // Búsqueda vectorial nativa de MongoDB Atlas. Necesita el índice
      // descrito en docs/atlas-vector-index.json.
      const docs = await this.collection
        .aggregate<SearchResult>([
          {
            $vectorSearch: {
              index: VECTOR_INDEX_NAME,
              path: "embedding",
              queryVector: query,
              numCandidates: Math.max(50, limit * 10),
              limit,
            },
          },
          { $project: { _id: 0, id: 1, source: 1, heading: 1, text: 1, score: { $meta: "vectorSearchScore" } } },
        ])
        .toArray();
      return docs;
    }
    // Modo "app": traemos todo y calculamos la similitud en Node.
    // Funciona con cualquier MongoDB y alcanza para pocos miles de pedazos.
    const all = await this.collection.find({}, { projection: { _id: 0 } }).toArray();
    return topK(all, query, limit);
  }

  async count() {
    return this.collection.countDocuments();
  }

  async close() {
    await this.client.close();
  }
}
