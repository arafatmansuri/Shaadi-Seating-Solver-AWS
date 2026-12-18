import type { Response } from 'express';
import type { SuccessResponse } from '../types/api-response.js';

export function sendSuccess<T>(
  response: Response,
  data: T,
  message = 'Operation successful',
  statusCode = 200,
): void {
  const body: SuccessResponse<T> = { success: true, data, message };
  response.status(statusCode).json(body);
}
