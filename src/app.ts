import Fastify from "fastify";
import { registerHealthRoute } from "./routes/health.js";
import { registerDebugRoute } from "./routes/debug.js";
import { registerEstimateMaterialRoute } from "./routes/estimate-material-emission.js";
import { registerEstimateTransportRoute } from "./routes/estimate-transport-emission.js";
import { registerEstimateEnergyRoute } from "./routes/estimate-energy-emission.js";
import { registerEstimateFullProductRoute } from "./routes/estimate-full-product-emission.js";

export function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? "info"
    }
  });

  registerHealthRoute(app);
  registerDebugRoute(app);
  registerEstimateMaterialRoute(app);
  registerEstimateTransportRoute(app);
  registerEstimateEnergyRoute(app);
  registerEstimateFullProductRoute(app);

  return app;
}
