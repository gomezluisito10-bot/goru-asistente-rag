# Etapa 1: instalar dependencias y construir la web (React) y la API (TypeScript)
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci
COPY tsconfig.base.json ./
COPY server server
COPY web web
RUN npm run build

# Etapa 2: imagen final pequeña, solo con lo necesario para correr
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --omit=dev -w server && npm cache clean --force
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/web/dist web/dist
COPY knowledge knowledge
RUN mkdir -p /app/models && chown node:node /app/models
# Nunca correr como root dentro del contenedor
USER node
WORKDIR /app/server
ENV PORT=8080 KNOWLEDGE_DIR=/app/knowledge MODEL_CACHE_DIR=/app/models
EXPOSE 8080
CMD ["node", "dist/index.js"]
