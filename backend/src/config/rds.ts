import { Signer } from '@aws-sdk/rds-signer';

export function rdsConnection(url: URL, region: string) {
  if (!url.hostname.endsWith(`.${region}.rds.amazonaws.com`) || url.password) {
    throw new Error('IAM requires a password-free RDS endpoint matching DATABASE_IAM_REGION');
  }
  const host = url.hostname;
  const port = Number(url.port || 5432);
  const user = decodeURIComponent(url.username);
  const signer = new Signer({ hostname: host, port, username: user, region });
  return {
    host,
    port,
    user,
    database: decodeURIComponent(url.pathname.slice(1)),
    ssl: { rejectUnauthorized: true },
    // pg calls this for every new physical connection, including after token expiry.
    password: () => signer.getAuthToken(),
  };
}
