import { Router } from 'express';
import { ApiError } from '../errors/api-error.js';
import { sendSuccess } from '../utils/api-response.js';

export type DatabaseCheck = () => Promise<void>;

export function createHealthRouter(checkDatabase: DatabaseCheck): Router {
  const router = Router();

  router.get('/', (_request, response) => {
    sendSuccess(response, { status: 'ok' }, 'Application is healthy');
  });

  router.get('/database', async (_request, response) => {
    try {
      await checkDatabase();
    } catch (cause) {
      console.error('Database health check failed', cause);
      throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Database connection is unavailable', {
        cause,
      });
    }

    sendSuccess(response, { status: 'ok', database: 'connected' }, 'Database is healthy');
  });

  return router;
}
