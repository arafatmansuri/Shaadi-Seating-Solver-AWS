import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { corsOrigins } from './config/env.js';
import { checkDatabaseConnection } from './config/database.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createHealthRouter, type DatabaseCheck } from './routes/health-routes.js';
import { createAuthRouter } from './routes/auth-routes.js';
import { createEventRouter } from './routes/event-routes.js';
import { createEventGuestRouter } from './routes/guest-routes.js';
import { createEventSeatingRouter } from './routes/seating-routes.js';
import { createPublicRouter } from './routes/public-routes.js';
import { createUserRouter } from './routes/user-routes.js';
import { sendSuccess } from './utils/api-response.js';

export function createApp(databaseCheck: DatabaseCheck = checkDatabaseConnection): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.get('/', (_request, response) => {
    sendSuccess(response, { status: 'ok' }, 'Server is running!');
  });
  app.use('/api/v1/health', createHealthRouter(databaseCheck));
  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/public', createPublicRouter());
  app.use('/api/v1/events', createEventRouter());
  app.use('/api/v1/events/:eventId', createEventGuestRouter());
  app.use('/api/v1/events/:eventId', createEventSeatingRouter());
  app.use('/api/v1/users', createUserRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
