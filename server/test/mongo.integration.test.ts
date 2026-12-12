import { afterAll, describe, expect, it } from "vitest";
import { HashEmbedder } from "../src/rag/embeddings.js";
import { MongoVectorStore } from "../src/rag/store.js";

// Corre solo si hay una base de datos real (en GitHub Actions usamos un
// contenedor de MongoDB). En la computadora se salta si no hay MONGODB_URI.
const uri = process.env.MONGODB_URI;

describe.skipIf(!uri)("MongoVectorStore (integración)", () => {
  let store: MongoVectorStore;
  afterAll(async () => store?.close());

  it("guarda pedazos y encuentra el más parecido", async () => {
    store = await MongoVectorStore.connect(uri!, "goru_test", "app");
    const embedder = new HashEmbedder();
    const texts = ["plan de mantenimiento mensual 79 USD", "proceso brief propuesta diseño"];
    const vectors = await embedder.embed(texts);
    await store.replaceAll(texts.map((text, i) => ({ id: `t#${i}`, source: "t.md", heading: "T", text, embedding: vectors[i] })));
    expect(await store.count()).toBe(2);
    const [query] = await embedder.embed(["¿cuánto cuesta el mantenimiento mensual?"]);
    const results = await store.search(query, 1);
    expect(results[0].id).toBe("t#0");
  });
});
