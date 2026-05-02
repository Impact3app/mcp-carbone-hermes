import type { FastifyInstance } from "fastify";

export function registerDebugRoute(app: FastifyInstance) {
  app.get("/debug", async () => ({
    service: "mcp-carbone",
    env: process.env.NODE_ENV ?? "development",
    hasApiKey: Boolean(process.env.MCP_CARBONE_API_KEY),
    dataset: process.env.ADEME_DATASET ?? "base-carboner",
    baseUrl: process.env.ADEME_BASE_URL ?? "https://data.ademe.fr/api/records/1.0/search/"
  }));
}
