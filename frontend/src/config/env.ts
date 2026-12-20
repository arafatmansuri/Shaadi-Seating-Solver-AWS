const rawMode = (import.meta.env.VITE_APP_MODE as string | undefined)?.trim().toLowerCase();
const rawApiBaseUrl = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').trim();

export const APP_CONFIG = {
  appMode: (rawMode === 'aws' ? 'aws' : 'demo') as 'demo' | 'aws',
  apiBaseUrl: rawApiBaseUrl.replace(/\/+$/, ''),
  awsRegion: ((import.meta.env.VITE_AWS_REGION as string | undefined) || 'ap-south-1').trim(),
  cognitoUserPoolId: ((import.meta.env.VITE_COGNITO_USER_POOL_ID as string | undefined) || '').trim(),
  cognitoClientId: ((import.meta.env.VITE_COGNITO_CLIENT_ID as string | undefined) || '').trim(),
  storageVersion: 1,
  storageKey: 'shaadisync_demo_state_v1',
  requestTimeoutMs: 15_000,
};

export function isBackendMode(): boolean {
  return APP_CONFIG.appMode === 'aws' && Boolean(APP_CONFIG.apiBaseUrl);
}
