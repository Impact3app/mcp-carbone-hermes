import type { FastifyInstance } from "fastify";
import { energySchema } from "../schemas/carbon.schemas.js";
import { ensureApiKey } from "../services/auth-service.js";
import { buildHttpError, formatUnknownError } from "../services/error-service.js";
import { estimateEnergyEmission } from "../services/carbon-service.js";

export function registerEstimateEnergyRoute(app: FastifyInstance) {
  app.post("/estimate_energy_emission", async (request, reply) => {
    try {
      ensureApiKey(request.headers.authorization);
      const payload = energySchema.parse(request.body);
      return reply.send(await estimateEnergyEmission(payload));
    } catch (error) {
      const response = buildHttpError(formatUnknownError(error));
      return reply.status(response.status).send(response.body);
    }
  });
}
