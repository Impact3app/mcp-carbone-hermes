import { ZodError } from "zod";

export class ServiceError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function formatUnknownError(error: unknown) {
  if (error instanceof ServiceError) {
    return error;
  }

  if (error instanceof ZodError) {
    return new ServiceError("INVALID_INPUT", error.issues.map((issue) => issue.message).join(" | "), 400);
  }

  if (error instanceof Error) {
    return new ServiceError("INTERNAL_ERROR", error.message, 500);
  }

  return new ServiceError("INTERNAL_ERROR", "Unknown error", 500);
}

export function buildHttpError(error: ServiceError) {
  return {
    status: error.status,
    body: {
      code: error.code,
      message: error.message
    }
  };
}
