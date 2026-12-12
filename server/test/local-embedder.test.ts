import { describe, expect, it } from "vitest";
import { cosineSimilarity, LocalEmbedder } from "../src/rag/embeddings.js";

// Descarga el modelo real (unos 120 MB), por eso solo corre en GitHub Actions
// o cuando pones TEST_LOCAL_EMBEDDINGS=1.
describe.skipIf(!process.env.TEST_LOCAL_EMBEDDINGS)("LocalEmbedder (modelo real)", () => {
  it("entiende significado, no solo palabras iguales", async () => {
    const embedder = new LocalEmbedder();
    const [pregunta, precio, proceso] = await embedder.embed([
      "¿Cuánto me sale una página web?",
      "La landing page cuesta 150 dólares",
      "Primero hacemos el brief y luego la propuesta",
    ]);
    expect(pregunta).toHaveLength(384);
    expect(cosineSimilarity(pregunta, precio)).toBeGreaterThan(cosineSimilarity(pregunta, proceso));
  }, 120_000);
});
