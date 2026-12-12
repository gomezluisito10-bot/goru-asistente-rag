import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { Assistant } from "../src/rag/assistant.js";
import { HashEmbedder } from "../src/rag/embeddings.js";
import { buildContext, ExtractiveGenerator, NO_ANSWER } from "../src/rag/generator.js";
import { ingestDirectory } from "../src/rag/ingest.js";
import { MemoryVectorStore } from "../src/rag/store.js";

const knowledgeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../knowledge");

describe("Assistant con los documentos reales de Goru Studio", () => {
  const embedder = new HashEmbedder();
  const store = new MemoryVectorStore();
  const assistant = new Assistant(embedder, store, new ExtractiveGenerator());

  beforeAll(async () => {
    const result = await ingestDirectory(knowledgeDir, embedder, store);
    expect(result.files).toBeGreaterThanOrEqual(6);
  });

  it("encuentra el plan de mantenimiento", async () => {
    const reply = await assistant.ask("¿Cuánto cuesta el plan de mantenimiento mensual?");
    expect(reply.sources[0].source).toBe("05-extras-y-mantenimiento.md");
    expect(reply.answer).toContain("79 USD");
  });

  it("encuentra los paquetes de automatización", async () => {
    const reply = await assistant.ask("Quiero automatizar con Make y un escenario");
    expect(reply.sources[0].source).toBe("04-paquetes-automatizacion.md");
  });

  it("no inventa cuando la pregunta no tiene nada que ver", async () => {
    const reply = await assistant.ask("zzz qqq www");
    expect(reply.answer).toBe(NO_ANSWER);
    expect(reply.sources).toEqual([]);
  });
});

describe("buildContext", () => {
  it("marca los documentos como datos con su archivo", () => {
    const ctx = buildContext([{ id: "a#0", source: "a.md", heading: "A", text: "hola", score: 1 }]);
    expect(ctx).toContain('<documento archivo="a.md" seccion="A">');
    expect(ctx.startsWith("<documentos>")).toBe(true);
  });
});
