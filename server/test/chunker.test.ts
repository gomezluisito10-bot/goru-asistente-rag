import { describe, expect, it } from "vitest";
import { chunkMarkdown } from "../src/rag/chunker.js";

describe("chunkMarkdown", () => {
  it("parte por secciones y guarda el título", () => {
    const chunks = chunkMarkdown("doc.md", "# Paquetes\n\nIntro.\n\n## Nivel 1\n\n150 USD.\n\n## Nivel 2\n\n350 USD.");
    expect(chunks.map((c) => c.heading)).toEqual(["Paquetes", "Paquetes > Nivel 1", "Paquetes > Nivel 2"]);
    expect(chunks[1].text).toBe("150 USD.");
    expect(chunks[1].id).toBe("doc.md#1");
  });

  it("parte secciones largas sin pasar del máximo", () => {
    const parrafos = Array.from({ length: 10 }, (_, i) => `Párrafo ${i} ${"x".repeat(150)}`).join("\n\n");
    const chunks = chunkMarkdown("largo.md", `# Largo\n\n${parrafos}`, 400);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(400);
  });

  it("ignora secciones vacías", () => {
    expect(chunkMarkdown("v.md", "# Solo título\n\n")).toEqual([]);
  });
});
