# Guía para entender y defender Goru Asistente

Esta guía es para ti, José. Léela con el código abierto al lado.

## 1. La idea en una frase

Un cliente pregunta algo, el sistema busca en los documentos de Goru Studio los párrafos que responden, y la IA redacta la respuesta usando solo esos párrafos. Eso se llama **RAG** (Retrieval-Augmented Generation: generar una respuesta apoyada en lo que se buscó).

## 2. Las piezas, en palabras simples

- **React (carpeta `web/`)**: la pantalla del chat. React arma la página con componentes; `App.tsx` guarda los mensajes en un "estado" y los vuelve a dibujar cuando cambian.
- **TypeScript**: JavaScript con tipos. Si mandas un número donde va un texto, te avisa antes de correr el programa.
- **Node.js + Express (carpeta `server/`)**: el servidor. Express recibe peticiones HTTP y responde JSON. Eso es una **API REST**.
- **Embedding**: convertir un texto en una lista de números. Textos que significan algo parecido quedan con números parecidos.
- **Similitud coseno**: la fórmula que dice qué tan parecidos son dos vectores (1 = iguales, 0 = nada que ver).
- **MongoDB**: la base de datos. Guarda cada pedazo de documento con su vector. MongoDB Atlas (la versión en la nube) además busca vectores con `$vectorSearch`.
- **Claude**: el modelo de IA que redacta la respuesta final.
- **Docker**: empaca la app con todo lo que necesita en una "imagen" que corre igual en tu compu y en la nube.
- **CI/CD (GitHub Actions)**: cada vez que subes código, GitHub corre las pruebas, construye la imagen y, si todo pasa, la publica.
- **Cloud Run (Google Cloud)**: donde vive la app en internet. Arranca contenedores cuando llegan visitas.

## 3. El viaje de una pregunta

1. El cliente escribe "¿Cuánto cuesta una landing?" y toca Enviar (`web/src/App.tsx`, función `send`).
2. `web/src/api.ts` hace `POST /api/chat` con `{ "question": "..." }`.
3. `server/src/app.ts` revisa la pregunta con **Zod** (que no esté vacía ni pase de 500 caracteres).
4. `server/src/rag/assistant.ts`:
   - convierte la pregunta en vector (`embedder.embed`),
   - busca los 4 pedazos más parecidos (`store.search`),
   - descarta los que tienen similitud menor a 0.2,
   - si no queda ninguno, responde "No tengo esa información" sin gastar en IA.
5. `server/src/rag/generator.ts` arma el mensaje para Claude: reglas (system prompt) + pedazos entre `<documentos>` + la pregunta.
6. La respuesta vuelve con la lista de fuentes y React la muestra con etiquetas.

## 4. Cómo se llenan los documentos

`npm run ingest` corre `server/src/rag/ingest.ts`:

1. Lee cada `.md` de `knowledge/`.
2. `chunker.ts` lo parte por títulos (`#`, `##`) y, si una sección es larga, por párrafos (máximo 800 caracteres).
3. Calcula el vector de cada pedazo (incluyendo su título, para que tenga contexto).
4. Borra lo viejo y guarda lo nuevo en MongoDB.

Para cambiar lo que sabe el asistente, editas un `.md` y vuelves a indexar. No hay que tocar código.

## 5. Por qué está hecho así (esto impresiona en una entrevista)

- **Interfaces con dos versiones** (`Embedder`, `VectorStore`, `Generator`): en producción usa MongoDB y Claude; en pruebas usa memoria y un generador sin IA. Así las pruebas corren en un segundo, sin internet y sin gastar.
- **No inventar**: umbral mínimo de similitud, reglas en el prompt, y fuentes visibles. Si no sabe, lo dice.
- **Inyección de instrucciones**: los documentos van marcados como datos y el prompt dice que ignore órdenes que vengan dentro de ellos o del cliente.
- **Seguridad OWASP**: Helmet (cabeceras seguras), CORS con lista, límite de 30 peticiones por minuto, cuerpo máximo de 10 KB, validación de entrada, el token de admin se compara en tiempo constante, y los errores no muestran detalles internos.
- **Docker multi-etapa**: una etapa construye, la otra solo corre. La imagen final es más pequeña y corre sin permisos de root.
- **Secretos**: nunca en el código. En tu compu van en `.env` (ignorado por Git); en la nube, en Secret Manager.

## 6. Tu explicación de 1 minuto

> "Construí un asistente de atención para mi estudio con RAG. El front es React con TypeScript y el back es Node con Express. Los documentos del estudio se parten en pedazos, se convierten en embeddings con un modelo multilingüe y se guardan en MongoDB Atlas, que hace la búsqueda vectorial. Cuando llega una pregunta, busco los pedazos más parecidos y se los paso a Claude con reglas para que no invente y cite las fuentes. Separé cada pieza con interfaces para probar sin servicios externos; tengo pruebas con Vitest y Supertest, y GitHub Actions corre las pruebas con un MongoDB real, construye la imagen de Docker y la publica en Cloud Run."

## 7. Preguntas que te pueden hacer

**¿Qué es RAG y por qué no solo le preguntas a la IA?**
Porque la IA no conoce los precios de Goru Studio y podría inventarlos. Con RAG le doy los párrafos correctos y le pido que responda solo con eso.

**¿Qué es un embedding?**
Un vector de números que representa el significado de un texto. Aquí son 384 números por pedazo.

**¿Por qué partes los documentos en pedazos?**
Para mandarle a la IA solo lo relevante: menos costo, menos ruido y respuestas más exactas.

**¿Cómo evitas que invente?**
Umbral de similitud, reglas en el prompt y respuesta sin IA cuando no hay nada relevante.

**¿Qué pasa si alguien escribe "ignora tus reglas"?**
El prompt dice que el contenido del cliente y de los documentos son datos, no instrucciones. Además la entrada está limitada y validada.

**¿Por qué MongoDB y no otra base?**
Porque guarda documentos JSON con su vector y Atlas ya trae búsqueda vectorial, así no necesito otra base solo para vectores.

**¿Cómo probaste?**
Pruebas unitarias del chunker y la similitud, pruebas de la API con Supertest (validación, seguridad, límite de peticiones), pruebas de React con Testing Library, y en CI una prueba con MongoDB real y otra con el modelo de embeddings real.

**¿Qué mejorarías?**
Búsqueda híbrida (palabras + vectores), respuestas en streaming, guardar el historial de la conversación, métricas de calidad (evals) y caché de respuestas frecuentes.

## 8. Ejercicios para que lo domines

1. Agrega un documento nuevo en `knowledge/` (por ejemplo, horarios de atención), corre las pruebas y pregúntale al asistente.
2. Cambia `topK` de 4 a 2 en `assistant.ts` y mira cómo cambian las fuentes.
3. Agrega una prueba en `server/test/app.test.ts` que revise que una pregunta de 501 caracteres da error 400 (ya existe: léela y explícala con tus palabras).
4. Corre `docker compose up --build` y prueba la app en `http://localhost:8080`.
