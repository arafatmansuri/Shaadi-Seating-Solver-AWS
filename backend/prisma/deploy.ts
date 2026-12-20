import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { rdsConnection } from '../src/config/rds.js';

const region = process.env['DATABASE_IAM_REGION'];
if (region) {
  const url = new URL(process.env['DATABASE_URL'] ?? '');
  url.password = encodeURIComponent(await rdsConnection(url, region).password());
  url.searchParams.set('sslmode', 'require');
  url.searchParams.set('sslaccept', 'strict');
  url.searchParams.set('connect_timeout', '60');
  process.env['DATABASE_URL'] = url.href;
}

const result = spawnSync(
  process.execPath,
  [
    fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url)),
    'migrate',
    'deploy',
  ],
  { stdio: 'inherit' },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
