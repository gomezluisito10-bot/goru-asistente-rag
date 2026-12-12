// Un "embedding" convierte un texto en una lista de números (un vector).
// Textos con significado parecido quedan con vectores parecidos, y así
// podemos buscar por significado y no solo por palabras exactas.
export interface Embedder {
  readonly name: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

export function normalize(vector: number[]): number[] {
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  return norm === 0 ? vector : vector.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) throw new Error("Los vectores deben tener el mismo tamaño");
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return normA === 0 || normB === 0 ? 0 : dot / Math.sqrt(normA * normB);
}

// Embedder de pruebas: no entiende significado, solo palabras compartidas.
// Sirve para correr las pruebas sin internet ni modelos.
export class HashEmbedder implements Embedder {
  readonly name = "hash";
  constructor(readonly dimensions = 256) {}

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vector = new Array<number>(this.dimensions).fill(0);
      for (const word of tokenize(text)) {
        vector[fnv1a(word) % this.dimensions] += 1;
      }
      return normalize(vector);
    });
  }
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
    // Raíz simple: "automatizar" y "automatizacion" cuentan como la misma palabra.
    .map((w) => w.slice(0, 6));
}

const STOPWORDS = new Set(["que", "con", "los", "las", "del", "una", "uno", "por", "para", "como", "mas", "sus", "esta", "este", "quiero", "cuanto", "tiene", "hay", "the", "and"]);

function fnv1a(word: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) {
    hash ^= word.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// Embedder real y gratis: un modelo multilingüe pequeño que corre dentro de
// Node con transformers.js. La primera vez descarga el modelo (unos 120 MB).
export class LocalEmbedder implements Embedder {
  readonly name = "local";
  readonly dimensions = 384;
  private extractor: Promise<(texts: string[], options: object) => Promise<{ tolist(): number[][] }>> | null = null;

  constructor(private readonly model = "Xenova/paraphrase-multilingual-MiniLM-L12-v2") {}

  async embed(texts: string[]): Promise<number[][]> {
    if (!this.extractor) {
      this.extractor = import("@huggingface/transformers").then(({ env, pipeline }) => {
        // Carpeta donde se guarda el modelo descargado (en Docker: /app/models).
        if (process.env.MODEL_CACHE_DIR) env.cacheDir = process.env.MODEL_CACHE_DIR;
        return pipeline("feature-extraction", this.model) as never;
      });
    }
    const extractor = await this.extractor;
    const output = await extractor(texts, { pooling: "mean", normalize: true });
    return output.tolist();
  }
}

export function createEmbedder(provider: "local" | "hash"): Embedder {
  return provider === "local" ? new LocalEmbedder() : new HashEmbedder();
}
