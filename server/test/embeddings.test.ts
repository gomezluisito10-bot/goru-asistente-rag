import { describe, expect, it } from "vitest";
import { cosineSimilarity, HashEmbedder, tokenize } from "../src/rag/embeddings.js";

describe("embeddings", () => {
  it("la similitud de un vector consigo mismo es 1", () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  it("quita tildes y palabras cortas al tokenizar", () => {
    expect(tokenize("¿Cuánto cuesta la página?")).toEqual(["cuesta", "pagina"]);
  });

  it("textos con palabras en común quedan más cerca", async () => {
    const embedder = new HashEmbedder();
    const [pregunta, precios, proceso] = await embedder.embed([
      "precio de la landing page",
      "La landing page cuesta 150 USD, precio fijo",
      "Primero hacemos el brief y luego la propuesta",
    ]);
    expect(cosineSimilarity(pregunta, precios)).toBeGreaterThan(cosineSimilarity(pregunta, proceso));
  });
});
