import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Assistant } from "../src/rag/assistant.js";
import { HashEmbedder } from "../src/rag/embeddings.js";
import { ExtractiveGenerator } from "../src/rag/generator.js";
import { MemoryVectorStore } from "../src/rag/store.js";

async function makeApp() {
  const embedder = new HashEmbedder();
  const store = new MemoryVectorStore();
  const [vector] = await embedder.embed(["Landing page 150 USD"]);
  await store.replaceAll([{ id: "x#0", source: "x.md", heading: "Precios", text: "Landing page 150 USD", embedding: vector }]);
  let reindexed = 0;
  const app = createApp({
    assistant: new Assistant(embedder, store, new ExtractiveGenerator()),
    reindex: async () => {
      reindexed++;
      return { files: 1, chunks: 1 };
    },
    countChunks: () => store.count(),
    adminToken: "token-secreto-de-prueba-123456",
    corsOrigins: ["http://localhost:5173"],
  });
  return { app, reindexed: () => reindexed };
}

describe("API", () => {
  it("GET /api/health responde ok", async () => {
    const { app } = await makeApp();
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", chunks: 1 });
  });

  it("POST /api/chat responde con fuentes", async () => {
    const { app } = await makeApp();
    const res = await request(app).post("/api/chat").send({ question: "precio landing page" });
    expect(res.status).toBe(200);
    expect(res.body.answer).toContain("150 USD");
    expect(res.body.sources[0].source).toBe("x.md");
  });

  it("rechaza preguntas vacías o muy largas", async () => {
    const { app } = await makeApp();
    expect((await request(app).post("/api/chat").send({ question: "" })).status).toBe(400);
    expect((await request(app).post("/api/chat").send({ question: "a".repeat(501) })).status).toBe(400);
    expect((await request(app).post("/api/chat").send({})).status).toBe(400);
  });

  it("/api/ingest exige el token de administrador", async () => {
    const { app, reindexed } = await makeApp();
    expect((await request(app).post("/api/ingest")).status).toBe(401);
    expect((await request(app).post("/api/ingest").set("Authorization", "Bearer malo")).status).toBe(401);
    const ok = await request(app).post("/api/ingest").set("Authorization", "Bearer token-secreto-de-prueba-123456");
    expect(ok.status).toBe(200);
    expect(reindexed()).toBe(1);
  });

  it("pone cabeceras de seguridad y oculta Express", async () => {
    const { app } = await makeApp();
    const res = await request(app).get("/api/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("limita a 30 peticiones por minuto por IP", async () => {
    const { app } = await makeApp();
    for (let i = 0; i < 30; i++) await request(app).get("/api/health");
    expect((await request(app).get("/api/health")).status).toBe(429);
  });
});
