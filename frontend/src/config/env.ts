export const APP_CONFIG = {
  appMode: (import.meta.env.VITE_APP_MODE as 'demo' | 'aws') || 'demo',
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string) || '',
  awsRegion: (import.meta.env.VITE_AWS_REGION as string) || 'ap-south-1',
  storageVersion: 1,
  storageKey: 'shaadisync_demo_state_v1',
};
