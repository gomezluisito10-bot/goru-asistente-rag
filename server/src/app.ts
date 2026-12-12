import { timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { z } from "zod";
import type { Assistant } from "./rag/assistant.js";

export interface AppDeps {
  assistant: Assistant;
  reindex: () => Promise<{ files: number; chunks: number }>;
  countChunks: () => Promise<number>;
  adminToken: string;
  corsOrigins: string[];
  staticDir?: string;
}

const ChatBody = z.object({
  question: z.string().trim().min(2, "La pregunta es muy corta").max(500, "La pregunta es muy larga (máximo 500 caracteres)"),
});

function safeEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function createApp(deps: AppDeps) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Cloud Run está detrás de un proxy: así el límite usa la IP real.

  // Seguridad básica (OWASP): cabeceras seguras, orígenes permitidos,
  // tamaño máximo del cuerpo y límite de peticiones por IP.
  app.use(helmet());
  app.use(cors({ origin: deps.corsOrigins }));
  app.use(express.json({ limit: "10kb" }));
  app.use("/api/", rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false }));

  app.get("/api/health", async (_req, res) => {
    res.json({ status: "ok", chunks: await deps.countChunks() });
  });

  app.post("/api/chat", async (req, res, next) => {
    const parsed = ChatBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Petición inválida" });
      return;
    }
    try {
      res.json(await deps.assistant.ask(parsed.data.question));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/ingest", async (req, res, next) => {
    const header = req.get("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!deps.adminToken || !safeEqual(token, deps.adminToken)) {
      res.status(401).json({ error: "No autorizado" });
      return;
    }
    try {
      res.json(await deps.reindex());
    } catch (error) {
      next(error);
    }
  });

  // En producción el mismo servidor entrega la página de React ya construida.
  if (deps.staticDir && existsSync(deps.staticDir)) {
    app.use(express.static(deps.staticDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(deps.staticDir!, "index.html")));
  }

  app.use("/api", (_req, res) => res.status(404).json({ error: "No encontrado" }));

  // Nunca devolvemos detalles internos del error al cliente.
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(error);
    res.status(500).json({ error: "Ocurrió un error. Intente de nuevo en un momento." });
  });

  return app;
}
