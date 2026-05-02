import type { FastifyInstance } from "fastify";
import { transportSchema } from "../schemas/carbon.schemas.js";
import { ensureApiKey } from "../services/auth-service.js";
import { buildHttpError, formatUnknownError } from "../services/error-service.js";
import { estimateTransportEmission } from "../services/carbon-service.js";

export function registerEstimateTransportRoute(app: FastifyInstance) {
  app.post("/estimate_transport_emission", async (request, reply) => {
    try {
      ensureApiKey(request.headers.authorization);
      const payload = transportSchema.parse(request.body);
      return reply.send(await estimateTransportEmission(payload));
    } catch (error) {
      const response = buildHttpError(formatUnknownError(error));
      return reply.status(response.status).send(response.body);
    }
  });
}
