import { APP_CONFIG } from '@/config/env';

/**
 * Zero-dependency Amazon Cognito Identity Provider JSON-RPC client.
 * Requires a public SPA app client (NO client secret) with USER_PASSWORD_AUTH enabled.
 * Activated when VITE_COGNITO_USER_POOL_ID and VITE_COGNITO_CLIENT_ID are configured.
 */

export interface CognitoTokens {
  accessToken: string;
  idToken?: string;
  refreshToken?: string;
  expiresIn: number;
}

export function isCognitoConfigured(): boolean {
  return Boolean(
    APP_CONFIG.awsRegion &&
      APP_CONFIG.cognitoUserPoolId &&
      APP_CONFIG.cognitoClientId &&
      !APP_CONFIG.cognitoUserPoolId.includes('example') &&
      !APP_CONFIG.cognitoClientId.includes('example'),
  );
}

async function cognitoCall<T>(target: string, payload: Record<string, unknown>): Promise<T> {
  if (!isCognitoConfigured()) {
    throw new Error(
      'Amazon Cognito is not configured. Set VITE_AWS_REGION, VITE_COGNITO_USER_POOL_ID, and VITE_COGNITO_CLIENT_ID.',
    );
  }
  const endpoint = `https://cognito-idp.${APP_CONFIG.awsRegion}.amazonaws.com/`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg =
      typeof data['message'] === 'string'
        ? data['message']
        : `Cognito ${target} failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

interface InitiateAuthResponse {
  AuthenticationResult?: {
    AccessToken?: string;
    IdToken?: string;
    RefreshToken?: string;
    ExpiresIn?: number;
  };
}

export const cognitoClient = {
  async signIn(email: string, password: string): Promise<CognitoTokens> {
    const res = await cognitoCall<InitiateAuthResponse>('InitiateAuth', {
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: APP_CONFIG.cognitoClientId,
      AuthParameters: { USERNAME: email.trim().toLowerCase(), PASSWORD: password },
    });
    const auth = res.AuthenticationResult;
    if (!auth?.AccessToken) {
      throw new Error('Cognito did not return an access token (verify email or MFA challenge).');
    }
    return {
      accessToken: auth.AccessToken,
      idToken: auth.IdToken,
      refreshToken: auth.RefreshToken,
      expiresIn: auth.ExpiresIn ?? 3600,
    };
  },

  async refresh(refreshToken: string): Promise<CognitoTokens> {
    const res = await cognitoCall<InitiateAuthResponse>('InitiateAuth', {
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: APP_CONFIG.cognitoClientId,
      AuthParameters: { REFRESH_TOKEN: refreshToken },
    });
    const auth = res.AuthenticationResult;
    if (!auth?.AccessToken) {
      throw new Error('Session refresh failed; please sign in again.');
    }
    return {
      accessToken: auth.AccessToken,
      idToken: auth.IdToken,
      refreshToken,
      expiresIn: auth.ExpiresIn ?? 3600,
    };
  },

  async signUp(email: string, password: string, fullName: string): Promise<void> {
    await cognitoCall('SignUp', {
      ClientId: APP_CONFIG.cognitoClientId,
      Username: email.trim().toLowerCase(),
      Password: password,
      UserAttributes: [
        { Name: 'email', Value: email.trim().toLowerCase() },
        { Name: 'name', Value: fullName.trim() },
      ],
    });
  },

  async confirmSignUp(email: string, code: string): Promise<void> {
    await cognitoCall('ConfirmSignUp', {
      ClientId: APP_CONFIG.cognitoClientId,
      Username: email.trim().toLowerCase(),
      ConfirmationCode: code.trim(),
    });
  },

  async forgotPassword(email: string): Promise<void> {
    await cognitoCall('ForgotPassword', {
      ClientId: APP_CONFIG.cognitoClientId,
      Username: email.trim().toLowerCase(),
    });
  },

  async confirmForgotPassword(email: string, code: string, newPassword: string): Promise<void> {
    await cognitoCall('ConfirmForgotPassword', {
      ClientId: APP_CONFIG.cognitoClientId,
      Username: email.trim().toLowerCase(),
      ConfirmationCode: code.trim(),
      Password: newPassword,
    });
  },

  async signOut(accessToken: string): Promise<void> {
    await cognitoCall('GlobalSignOut', { AccessToken: accessToken }).catch(() => undefined);
  },
};
