import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { env } from './env.js';
import { rdsConnection } from './rds.js';

function createClient() {
  if (!env.DATABASE_IAM_REGION) return new PrismaClient();
  const url = new URL(env.DATABASE_URL);
  const adapter = new PrismaPg(rdsConnection(url, env.DATABASE_IAM_REGION), {
    schema: url.searchParams.get('schema') ?? 'public',
  });
  return new PrismaClient({ adapter });
}

export const prisma = createClient();

export async function checkDatabaseConnection(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}
