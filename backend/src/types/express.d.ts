import type { EventRole } from '@prisma/client';
import type { AuthenticatedIdentity } from '../auth/auth-provider.js';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedIdentity;
      user?: {
        id: string;
        cognitoSub: string;
        fullName: string | null;
        email: string | null;
      };
      eventMembership?: {
        eventId: string;
        userId: string;
        role: EventRole;
      };
    }
  }
}

export {};
