import { loadConfig } from "./config.js";
import { buildServices } from "./services.js";

// Uso: npm run ingest  (lee ../knowledge y lo guarda en la base de datos)
const config = loadConfig();
const services = await buildServices(config);
const result = await services.reindex();
console.log(`Listo: ${result.chunks} pedazos de ${result.files} documentos`);
await services.store.close();
