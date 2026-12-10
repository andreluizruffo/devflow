import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

// Validates and normalizes req.body with a Zod schema before the controller runs.
// Invalid data throws a ZodError, which the error handler turns into a 400 response.
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    req.body = schema.parse(req.body);
    next();
  };
}

// Validates URL parameters (e.g. an id must be a UUID). Nothing is reassigned: Express 5
// rebuilds req.params for each route, and our params are plain strings anyway.
export function validateParams(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    schema.parse(req.params);
    next();
  };
}
