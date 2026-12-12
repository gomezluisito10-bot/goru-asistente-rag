import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { buildServices } from "./services.js";

const config = loadConfig();
const services = await buildServices(config);

// Con memoria no hay nada guardado: indexamos los documentos al arrancar.
if ((await services.store.count()) === 0) {
  const result = await services.reindex();
  console.log(`Indexados ${result.chunks} pedazos de ${result.files} documentos`);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const app = createApp({
  assistant: services.assistant,
  reindex: services.reindex,
  countChunks: () => services.store.count(),
  adminToken: config.ADMIN_TOKEN,
  corsOrigins: config.CORS_ORIGINS.split(",").map((o) => o.trim()),
  staticDir: path.resolve(here, "../../web/dist"),
});

const server = app.listen(config.PORT, () => {
  console.log(`Goru Asistente en el puerto ${config.PORT} (embeddings: ${services.embedder.name}, IA: ${services.generator.name})`);
});

// Cargamos el modelo de embeddings apenas arranca, para que la primera
// pregunta no tenga que esperar la descarga.
void services.embedder.embed(["hola"]).catch((error) => console.error("No se pudo cargar el modelo", error));

// Cloud Run manda SIGTERM antes de apagar: cerramos limpio.
process.on("SIGTERM", () => {
  server.close(() => void services.store.close().then(() => process.exit(0)));
});
