import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { publicLookupHandler } from '../controllers/seating-controller.js';

const lookupRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'LOOKUP_RATE_LIMITED',
        message: 'Too many table lookup requests; please wait a moment and try again.',
      },
    });
  },
});

export function createPublicRouter(): Router {
  const router = Router();
  router.get('/events/:eventId/lookup', lookupRateLimit, publicLookupHandler);
  return router;
}
