import type { Chunk } from "./types.js";

// Partimos cada documento Markdown por secciones (títulos con #) y, si una
// sección es muy larga, la partimos por párrafos sin pasar de maxChars.
export function chunkMarkdown(source: string, markdown: string, maxChars = 800): Chunk[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: { heading: string; body: string[] }[] = [];
  let docTitle = "";
  let current = { heading: "", body: [] as string[] };

  for (const line of lines) {
    const match = /^(#{1,6})\s+(.*)$/.exec(line);
    if (match) {
      if (current.body.join("").trim()) sections.push(current);
      const title = match[2].trim();
      if (match[1].length === 1) docTitle = title;
      current = { heading: match[1].length === 1 ? title : `${docTitle} > ${title}`, body: [] };
    } else {
      current.body.push(line);
    }
  }
  if (current.body.join("").trim()) sections.push(current);

  const chunks: Chunk[] = [];
  for (const section of sections) {
    const paragraphs = section.body.join("\n").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    let buffer = "";
    const flush = () => {
      if (!buffer) return;
      chunks.push({ id: `${source}#${chunks.length}`, source, heading: section.heading, text: buffer });
      buffer = "";
    };
    for (const paragraph of paragraphs) {
      if (buffer && buffer.length + paragraph.length + 2 > maxChars) flush();
      buffer = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
    }
    flush();
  }
  return chunks;
}
