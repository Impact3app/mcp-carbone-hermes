import type { FastifyInstance } from "fastify";
import { fullProductSchema } from "../schemas/carbon.schemas.js";
import { ensureApiKey } from "../services/auth-service.js";
import { buildHttpError, formatUnknownError } from "../services/error-service.js";
import { estimateFullProductEmission } from "../services/carbon-service.js";

export function registerEstimateFullProductRoute(app: FastifyInstance) {
  app.post("/estimate_full_product_emission", async (request, reply) => {
    try {
      ensureApiKey(request.headers.authorization);
      const payload = fullProductSchema.parse(request.body);
      return reply.send(await estimateFullProductEmission(payload));
    } catch (error) {
      const response = buildHttpError(formatUnknownError(error));
      return reply.status(response.status).send(response.body);
    }
  });
}
