import { z } from "zod";

// Leemos y validamos las variables de entorno una sola vez al arrancar.
// Si falta algo obligatorio, el servidor no arranca y dice qué falta.
const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  MONGODB_URI: z.string().optional().default(""),
  MONGODB_DB: z.string().default("goru"),
  VECTOR_SEARCH: z.enum(["atlas", "app"]).default("app"),
  EMBEDDINGS_PROVIDER: z.enum(["local", "hash"]).default("local"),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  CLAUDE_MODEL: z.string().default("claude-opus-5-5"),
  ADMIN_TOKEN: z.string().optional().default(""),
  KNOWLEDGE_DIR: z.string().default("../knowledge"),
});

export type Config = z.infer<typeof EnvSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(`Configuración inválida:\n${problems.join("\n")}`);
  }
  const config = parsed.data;
  if (config.NODE_ENV === "production" && config.ADMIN_TOKEN.length < 24) {
    throw new Error("En producción ADMIN_TOKEN debe tener al menos 24 caracteres.");
  }
  return config;
}
