import type { FastifyInstance } from "fastify";
import { materialSchema } from "../schemas/carbon.schemas.js";
import { ensureApiKey } from "../services/auth-service.js";
import { buildHttpError, formatUnknownError } from "../services/error-service.js";
import { estimateMaterialEmission } from "../services/carbon-service.js";

export function registerEstimateMaterialRoute(app: FastifyInstance) {
  app.post("/estimate_material_emission", async (request, reply) => {
    try {
      ensureApiKey(request.headers.authorization);
      const payload = materialSchema.parse(request.body);
      return reply.send(await estimateMaterialEmission(payload));
    } catch (error) {
      const response = buildHttpError(formatUnknownError(error));
      return reply.status(response.status).send(response.body);
    }
  });
}
