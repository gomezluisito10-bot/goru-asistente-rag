import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chunkMarkdown } from "./chunker.js";
import type { Embedder } from "./embeddings.js";
import type { VectorStore } from "./store.js";
import type { StoredChunk } from "./types.js";

// Indexar = leer los documentos, partirlos, calcular sus embeddings y guardarlos.
export async function ingestDirectory(dir: string, embedder: Embedder, store: VectorStore) {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".md")).sort();
  const chunks = [];
  for (const file of files) {
    const markdown = await readFile(path.join(dir, file), "utf8");
    chunks.push(...chunkMarkdown(file, markdown));
  }
  const stored: StoredChunk[] = [];
  const batchSize = 32;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    // Incluimos el título para que el pedazo tenga contexto al buscarlo.
    const vectors = await embedder.embed(batch.map((c) => `${c.heading}\n${c.text}`));
    batch.forEach((chunk, j) => stored.push({ ...chunk, embedding: vectors[j] }));
  }
  await store.replaceAll(stored);
  return { files: files.length, chunks: stored.length };
}
