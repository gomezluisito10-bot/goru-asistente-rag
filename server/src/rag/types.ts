// Un "chunk" es un pedazo pequeño de un documento. La IA busca entre chunks,
// no entre documentos enteros, para encontrar el párrafo exacto que responde.
export interface Chunk {
  id: string; // archivo + número de pedazo, por ejemplo "02-paquetes-landing.md#1"
  source: string; // nombre del archivo
  heading: string; // título de la sección donde está el pedazo
  text: string;
}

export interface StoredChunk extends Chunk {
  embedding: number[];
}

export interface SearchResult extends Chunk {
  score: number; // qué tan parecido es a la pregunta (1 = idéntico)
}
