import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";

// Simple body validator using Zod
export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.body = schema.parse(req.body);
    next();
  };
}

