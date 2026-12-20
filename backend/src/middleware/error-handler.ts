import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../errors/api-error.js';
import type { ErrorResponse } from '../types/api-response.js';

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new ApiError(404, 'NOT_FOUND', 'The requested resource was not found'));
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  void _next;

  if (error instanceof ApiError) {
    const body: ErrorResponse = {
      success: false,
      error: { code: error.code, message: error.message },
    };
    response.status(error.statusCode).json(body);
    return;
  }

  if (error instanceof ZodError) {
    const fieldMessage = error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
      .join('; ');
    const body: ErrorResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: fieldMessage ? `Invalid input (${fieldMessage})` : 'Invalid input',
      },
    };
    response.status(400).json(body);
    return;
  }

  if (isMalformedJsonError(error)) {
    const body: ErrorResponse = {
      success: false,
      error: { code: 'INVALID_JSON', message: 'Request body must contain valid JSON' },
    };
    response.status(400).json(body);
    return;
  }

  console.error('Unhandled API error', error);
  const body: ErrorResponse = {
    success: false,
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' },
  };
  response.status(500).json(body);
};

function isMalformedJsonError(error: unknown): error is SyntaxError & { status: number } {
  return (
    error instanceof SyntaxError &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status === 400
  );
}
