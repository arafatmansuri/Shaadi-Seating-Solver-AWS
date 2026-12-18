import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  CognitoIdentityProviderClient,
  GetUserCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import type { JwtPayload } from 'aws-jwt-verify/jwt-model';
import { env } from '../config/env.js';
import { ApiError } from '../errors/api-error.js';

export interface AuthenticatedIdentity {
  subject: string;
  accessToken: string;
  email?: string;
  fullName?: string;
  localTest: boolean;
}

const scopesRequired = env.COGNITO_REQUIRED_SCOPES.split(/\s+/).filter(Boolean);
const cognitoVerifier =
  env.AWS_REGION && env.COGNITO_USER_POOL_ID && env.COGNITO_CLIENT_ID
    ? CognitoJwtVerifier.create({
        userPoolId: env.COGNITO_USER_POOL_ID,
        tokenUse: 'access',
        clientId: env.COGNITO_CLIENT_ID,
      })
    : undefined;
const cognitoClient = env.AWS_REGION
  ? new CognitoIdentityProviderClient({ region: env.AWS_REGION })
  : undefined;

export async function verifyAccessToken(token: string): Promise<AuthenticatedIdentity> {
  if (env.ENABLE_LOCAL_TEST_AUTH) {
    return verifyLocalTestToken(token);
  }

  if (!env.AWS_REGION || !env.COGNITO_USER_POOL_ID || !env.COGNITO_CLIENT_ID) {
    throw new ApiError(
      503,
      'AUTHENTICATION_UNAVAILABLE',
      'Cognito authentication is not configured',
    );
  }

  let claims: JwtPayload;
  try {
    if (!cognitoVerifier) {
      throw new ApiError(
        503,
        'AUTHENTICATION_UNAVAILABLE',
        'Cognito authentication is not configured',
      );
    }
    claims = await cognitoVerifier.verify(token);
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name.includes('Expired')) {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'The access token has expired', { cause: error });
    }

    throw new ApiError(401, 'INVALID_TOKEN', 'The access token is invalid', { cause: error });
  }

  const scope = typeof claims['scope'] === 'string' ? claims['scope'].split(/\s+/) : [];
  if (!scopesRequired.every((requiredScope) => scope.includes(requiredScope))) {
    throw new ApiError(403, 'INSUFFICIENT_SCOPE', 'The access token lacks a required scope');
  }

  const subject = claims['sub'];
  if (typeof subject !== 'string' || subject.length === 0) {
    throw new ApiError(401, 'INVALID_TOKEN', 'The access token does not contain a subject');
  }

  const email = typeof claims['email'] === 'string' ? claims['email'] : undefined;
  const fullName = claimFullName(claims);
  return {
    subject,
    accessToken: token,
    ...(email === undefined ? {} : { email }),
    ...(fullName === undefined ? {} : { fullName }),
    localTest: false,
  };
}

export async function getTrustedProfile(
  identity: AuthenticatedIdentity,
): Promise<{ email?: string; fullName?: string }> {
  if (identity.email && identity.fullName) {
    return { email: identity.email, fullName: identity.fullName };
  }
  if (identity.localTest) {
    return {
      ...(identity.email === undefined ? {} : { email: identity.email }),
      ...(identity.fullName === undefined ? {} : { fullName: identity.fullName }),
    };
  }
  if (!cognitoClient) {
    throw new ApiError(
      503,
      'AUTHENTICATION_UNAVAILABLE',
      'Cognito profile retrieval is not configured',
    );
  }

  try {
    const result = await cognitoClient.send(
      new GetUserCommand({ AccessToken: identity.accessToken }),
    );
    const attributes = new Map(
      (result.UserAttributes ?? []).flatMap((attribute) =>
        attribute.Name && attribute.Value ? [[attribute.Name, attribute.Value] as const] : [],
      ),
    );
    const email = identity.email ?? attributes.get('email');
    const fullName =
      identity.fullName ??
      attributes.get('name') ??
      [attributes.get('given_name'), attributes.get('family_name')].filter(Boolean).join(' ');

    return {
      ...(email ? { email } : {}),
      ...(fullName ? { fullName } : {}),
    };
  } catch (error) {
    throw new ApiError(
      502,
      'COGNITO_PROFILE_UNAVAILABLE',
      'Could not retrieve the authenticated Cognito profile',
      { cause: error },
    );
  }
}

export function createLocalTestToken(
  subject: string,
  profile: { email?: string; fullName?: string } = {},
  expiresInSeconds = 900,
): string {
  if (!env.ENABLE_LOCAL_TEST_AUTH || !env.LOCAL_TEST_AUTH_SECRET) {
    throw new Error('Local test token signing is disabled');
  }
  const now = Math.floor(Date.now() / 1000);
  const audience = env.COGNITO_CLIENT_ID ?? 'shaadisync-local';
  const header = encodeJson({ alg: 'HS256', typ: 'JWT' });
  const payload = encodeJson({
    iss: 'shaadisync-local-test',
    aud: audience,
    sub: subject,
    token_use: 'access',
    iat: now,
    exp: now + expiresInSeconds,
    ...profile,
  });
  const unsignedToken = `${header}.${payload}`;
  const signature = createHmac('sha256', env.LOCAL_TEST_AUTH_SECRET)
    .update(unsignedToken)
    .digest('base64url');
  return `${unsignedToken}.${signature}`;
}

function verifyLocalTestToken(token: string): AuthenticatedIdentity {
  const parts = token.split('.');
  if (parts.length !== 3 || !env.LOCAL_TEST_AUTH_SECRET) {
    throw new ApiError(401, 'INVALID_TOKEN', 'The access token is invalid');
  }
  const encodedHeader = parts[0];
  const encodedPayload = parts[1];
  const signature = parts[2];
  if (!encodedHeader || !encodedPayload || !signature) {
    throw new ApiError(401, 'INVALID_TOKEN', 'The access token is invalid');
  }

  try {
    const header = decodeJson(encodedHeader);
    const claims = decodeJson(encodedPayload);
    const unsignedToken = `${encodedHeader}.${encodedPayload}`;
    const expected = createHmac('sha256', env.LOCAL_TEST_AUTH_SECRET)
      .update(unsignedToken)
      .digest();
    const actual = Buffer.from(signature, 'base64url');

    if (
      header['alg'] !== 'HS256' ||
      expected.length !== actual.length ||
      !timingSafeEqual(expected, actual) ||
      claims['iss'] !== 'shaadisync-local-test' ||
      claims['aud'] !== (env.COGNITO_CLIENT_ID ?? 'shaadisync-local') ||
      claims['token_use'] !== 'access' ||
      typeof claims['sub'] !== 'string' ||
      claims['sub'].length === 0
    ) {
      throw new ApiError(401, 'INVALID_TOKEN', 'The access token is invalid');
    }
    if (typeof claims['exp'] !== 'number' || claims['exp'] <= Math.floor(Date.now() / 1000)) {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'The access token has expired');
    }

    const subject = claims['sub'];
    if (typeof subject !== 'string' || subject.length === 0) {
      throw new ApiError(401, 'INVALID_TOKEN', 'The access token is invalid');
    }

    const scope = typeof claims['scope'] === 'string' ? claims['scope'].split(/\s+/) : [];
    if (!scopesRequired.every((requiredScope) => scope.includes(requiredScope))) {
      throw new ApiError(403, 'INSUFFICIENT_SCOPE', 'The access token lacks a required scope');
    }
    const email = typeof claims['email'] === 'string' ? claims['email'] : undefined;
    const fullName = claimFullName(claims);
    return {
      subject,
      accessToken: token,
      ...(email === undefined ? {} : { email }),
      ...(fullName === undefined ? {} : { fullName }),
      localTest: true,
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(401, 'INVALID_TOKEN', 'The access token is invalid', { cause: error });
  }
}

function claimFullName(claims: Record<string, unknown>): string | undefined {
  if (typeof claims['name'] === 'string') {
    return claims['name'];
  }
  const names = [claims['given_name'], claims['family_name']].filter(
    (part): part is string => typeof part === 'string' && part.length > 0,
  );
  return names.length > 0 ? names.join(' ') : undefined;
}

function encodeJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decodeJson(value: string): Record<string, unknown> {
  const decoded: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
  if (typeof decoded !== 'object' || decoded === null || Array.isArray(decoded)) {
    throw new Error('JWT segment must contain a JSON object');
  }
  return decoded as Record<string, unknown>;
}
