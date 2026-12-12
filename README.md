# Goru Asistente: atención al cliente con RAG

Asistente de atención para **Goru Studio** (estudio de diseño web, automatizaciones e IA de San Salvador) que responde preguntas sobre paquetes, precios, plazos y proceso **usando solo los documentos del estudio**. Si la respuesta no está en los documentos, lo dice y ofrece WhatsApp en vez de inventar.

> Proyecto de portafolio. Los documentos de `knowledge/` resumen la información pública del sitio de Goru Studio; no hay datos de clientes.

**English summary:** Full-stack RAG customer-support assistant. React + TypeScript frontend, Node.js + Express + TypeScript REST API, MongoDB (Atlas Vector Search) for embeddings, Claude for grounded answers, Docker, GitHub Actions CI/CD and Google Cloud Run deployment, with OWASP-minded hardening and automated tests.

## Qué demuestra

| Requisito | Dónde está |
| --- | --- |
| React + TypeScript | `web/src/App.tsx`, `web/src/api.ts` |
| Node.js + API REST | `server/src/app.ts` (`/api/chat`, `/api/health`, `/api/ingest`) |
| MongoDB | `server/src/rag/store.ts` (Atlas `$vectorSearch` o similitud en la app) |
| RAG y embeddings | `server/src/rag/` (partir, vectorizar, buscar, responder) |
| IA (Claude) | `server/src/rag/generator.ts` |
| Docker | `Dockerfile` (multi-etapa, usuario sin root), `docker-compose.yml` |
| CI/CD | `.github/workflows/ci.yml` (tipos, pruebas con MongoDB real, build, auditoría, imagen Docker, deploy a Cloud Run) |
| Nube | Google Cloud Run + MongoDB Atlas |
| Seguridad (OWASP) | Helmet, CORS con lista, límite de peticiones, validación con Zod, cuerpo máximo de 10 KB, token de admin comparado en tiempo constante, errores sin detalles internos, secretos fuera del código, defensa contra inyección de instrucciones en el prompt |
| Pruebas | Vitest + Supertest + Testing Library (`server/test`, `web/test`) |

## Cómo funciona

```mermaid
flowchart LR
  U[Cliente] -->|pregunta| W[React]
  W -->|POST /api/chat| A[API Node/Express]
  A -->|1. embedding de la pregunta| E[Modelo de embeddings]
  A -->|2. buscar pedazos parecidos| M[(MongoDB Atlas\nVector Search)]
  A -->|3. pregunta + pedazos| C[Claude]
  C -->|respuesta con fuentes| A --> W
  K[knowledge/*.md] -->|npm run ingest| M
```

1. **Indexar** (`npm run ingest`): cada documento se parte por secciones, cada pedazo se convierte en un vector de 384 números y se guarda en MongoDB.
2. **Buscar**: la pregunta también se convierte en vector y se buscan los 4 pedazos más parecidos (similitud coseno). Si ninguno pasa el mínimo, no se llama a la IA.
3. **Responder**: Claude recibe la pregunta y esos pedazos, con reglas para no inventar y citar los archivos.

Cada pieza tiene una interfaz y dos versiones, para poder probar sin internet ni gastos:

| Pieza | Producción | Pruebas y desarrollo |
| --- | --- | --- |
| Embeddings | `LocalEmbedder` (modelo multilingüe gratis en Node) | `HashEmbedder` |
| Base de vectores | `MongoVectorStore` | `MemoryVectorStore` |
| Respuesta | `ClaudeGenerator` | `ExtractiveGenerator` (sin IA) |

## Correrlo

Requisitos: Node 22.

```bash
npm install
cp .env.example .env      # y llena los valores que quieras usar
npm run build -w web      # construye la página
npm run dev               # API en http://localhost:8080 (sirve también la página)
npm run dev -w web        # o la página en modo desarrollo en http://localhost:5173
```

Sin `MONGODB_URI` usa memoria, y sin `ANTHROPIC_API_KEY` responde citando el pedazo más relevante. Con Docker:

```bash
docker compose up --build   # app + MongoDB en http://localhost:8080
```

## Pruebas

```bash
npm test         # API y página
npm run typecheck
```

La prueba con MongoDB real y la del modelo de embeddings real corren en GitHub Actions (o localmente con `MONGODB_URI` y `TEST_LOCAL_EMBEDDINGS=1`).

## Publicar en Google Cloud Run

1. En MongoDB Atlas, crea un clúster gratis, un usuario de base de datos y el índice vectorial de `docs/atlas-vector-index.json` sobre la colección `goru.chunks`.
2. Indexa los documentos: `MONGODB_URI=... npm run ingest`.
3. En Google Cloud, guarda `mongodb-uri`, `anthropic-api-key` y `admin-token` en Secret Manager y configura en GitHub las variables `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WIF_PROVIDER` y `GCP_SERVICE_ACCOUNT` (Workload Identity Federation, sin llaves guardadas).
4. Cada push a `main` que pasa las pruebas se publica solo.

## Decisiones

- **Embeddings locales**: el modelo `paraphrase-multilingual-MiniLM-L12-v2` entiende español y no cuesta por uso.
- **Dos modos de búsqueda**: `atlas` usa el índice vectorial nativo; `app` calcula la similitud en Node y funciona con cualquier MongoDB.
- **Respaldo ante rechazos**: si el modelo principal rechaza una pregunta, la API de Claude la pasa a un modelo de respaldo en la misma llamada.
- **No inventar**: umbral mínimo de similitud, reglas en el prompt y fuentes visibles en cada respuesta.

## Autor

José Luis Gómez Ruano, Goru Studio. Desarrollado con apoyo de herramientas de IA (Claude Code).
