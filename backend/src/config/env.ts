import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    DATABASE_IAM_REGION: z.string().optional(),
    DATABASE_URL: z.string().url(),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    AWS_REGION: z.string().min(1).optional(),
    COGNITO_USER_POOL_ID: z.string().min(1).optional(),
    COGNITO_CLIENT_ID: z.string().min(1).optional(),
    COGNITO_REQUIRED_SCOPES: z.string().default(''),
    JOIN_CODE_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    ENABLE_LOCAL_TEST_AUTH: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    LOCAL_TEST_AUTH_SECRET: z.string().optional(),
  })
  .superRefine((config, context) => {
    if (config.ENABLE_LOCAL_TEST_AUTH) {
      if (config.NODE_ENV !== 'development') {
        context.addIssue({
          code: 'custom',
          path: ['ENABLE_LOCAL_TEST_AUTH'],
          message: 'Local test authentication is allowed only in development',
        });
      }

      if (!config.LOCAL_TEST_AUTH_SECRET || config.LOCAL_TEST_AUTH_SECRET.length < 32) {
        context.addIssue({
          code: 'custom',
          path: ['LOCAL_TEST_AUTH_SECRET'],
          message: 'Must contain at least 32 characters when local test authentication is enabled',
        });
      }
    }

    if (
      config.NODE_ENV === 'production' &&
      (!config.AWS_REGION || !config.COGNITO_USER_POOL_ID || !config.COGNITO_CLIENT_ID)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['COGNITO_USER_POOL_ID'],
        message:
          'AWS_REGION, COGNITO_USER_POOL_ID, and COGNITO_CLIENT_ID are required in production',
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${issues}`);
}

export const env = parsedEnv.data;
export const corsOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
