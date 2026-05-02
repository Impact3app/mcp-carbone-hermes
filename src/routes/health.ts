import type { FastifyInstance } from "fastify";

export function registerHealthRoute(app: FastifyInstance) {
  app.get("/health", async () => ({
    status: "ok",
    service: "mcp-carbone",
    dataset: process.env.ADEME_DATASET ?? "base-carboner"
  }));
}
