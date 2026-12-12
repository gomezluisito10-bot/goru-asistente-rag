/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // En desarrollo, las llamadas a /api van al servidor de Node.
  server: { proxy: { "/api": "http://localhost:8080" } },
  test: { environment: "jsdom" },
});
