import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { askAssistant } from "../src/api";

describe("App", () => {
  it("envía la pregunta y muestra la respuesta con fuentes", async () => {
    const ask = vi.fn().mockResolvedValue({
      answer: "La landing page empieza en 150 USD.",
      sources: [{ source: "02.md", heading: "Paquetes > Nivel 1", score: 0.8 }],
    });
    render(<App ask={ask} />);
    fireEvent.change(screen.getByLabelText("Su pregunta"), { target: { value: "precio landing" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("La landing page empieza en 150 USD.")).toBeTruthy();
    expect(screen.getByText("Paquetes > Nivel 1")).toBeTruthy();
    expect(ask).toHaveBeenCalledWith("precio landing");
  });

  it("muestra el error si la API falla", async () => {
    const ask = vi.fn().mockRejectedValue(new Error("La pregunta es muy corta"));
    render(<App ask={ask} />);
    fireEvent.click(screen.getByRole("button", { name: "¿Cuánto cuesta una landing page?" }));
    expect(await screen.findByText("La pregunta es muy corta")).toBeTruthy();
  });
});

describe("askAssistant", () => {
  it("lanza el mensaje de error del servidor", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "No autorizado" }), { status: 401 }));
    await expect(askAssistant("hola", fetcher)).rejects.toThrow("No autorizado");
  });
});
