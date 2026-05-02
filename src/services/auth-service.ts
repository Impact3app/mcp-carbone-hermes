import { ServiceError } from "./error-service.js";

export function ensureApiKey(authorizationHeader?: string) {
  const expectedKey = process.env.MCP_CARBONE_API_KEY;

  if (!expectedKey) {
    return;
  }

  const header = authorizationHeader?.trim();
  const expectedHeader = `Bearer ${expectedKey}`;

  if (header !== expectedHeader) {
    throw new ServiceError("UNAUTHORIZED", "Missing or invalid API key.", 401);
  }
}
