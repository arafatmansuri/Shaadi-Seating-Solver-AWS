import { APP_CONFIG } from '@/config/env';

export interface BackendSuccessEnvelope<T> {
  success: true;
  data: T;
  message: string;
}

export interface BackendErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

type TokenProvider = () => string | null;
type TokenRefresher = () => Promise<string | null>;
type UnauthorizedHandler = (error: ApiClientError) => void;

let accessTokenProvider: TokenProvider = () => null;
let tokenRefresher: TokenRefresher | null = null;
let unauthorizedHandler: UnauthorizedHandler | null = null;
let activeRefreshPromise: Promise<string | null> | null = null;

const inFlightGetRequests = new Map<string, Promise<unknown>>();

export function configureApiClient(options: {
  getAccessToken?: TokenProvider;
  refreshAccessToken?: TokenRefresher;
  onUnauthorized?: UnauthorizedHandler;
}) {
  if (options.getAccessToken) {
    accessTokenProvider = options.getAccessToken;
  }
  if (options.refreshAccessToken) {
    tokenRefresher = options.refreshAccessToken;
  }
  if (options.onUnauthorized) {
    unauthorizedHandler = options.onUnauthorized;
  }
}

async function runSingleFlightRefresh(): Promise<string | null> {
  if (!tokenRefresher) return null;
  if (!activeRefreshPromise) {
    activeRefreshPromise = tokenRefresher().finally(() => {
      activeRefreshPromise = null;
    });
  }
  return activeRefreshPromise;
}

function normalizePath(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (clean.startsWith('/api/v1/') || clean === '/api/v1') {
    return clean;
  }
  return `/api/v1${clean}`;
}

function buildUrl(path: string): string {
  if (!APP_CONFIG.apiBaseUrl) {
    throw new ApiClientError(
      0,
      'API_BASE_URL_MISSING',
      'VITE_API_BASE_URL is not configured. Set VITE_APP_MODE=demo or configure the backend URL.',
    );
  }
  return `${APP_CONFIG.apiBaseUrl}${normalizePath(path)}`;
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  timeoutMs?: number;
  requiresAuth?: boolean;
  skipDedupe?: boolean;
  _retriedAfterRefresh?: boolean;
}

async function executeRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    body,
    timeoutMs = APP_CONFIG.requestTimeoutMs,
    requiresAuth = true,
    signal: externalSignal,
    headers: customHeaders,
    method = 'GET',
    ...rest
  } = options;

  const url = buildUrl(path);
  const headers = new Headers(customHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (requiresAuth) {
    const token = accessTokenProvider();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort('REQUEST_TIMEOUT'), timeoutMs);

  const forwardAbort = () => controller.abort(externalSignal?.reason ?? 'ABORTED');
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new ApiClientError(0, 'REQUEST_ABORTED', 'Request was cancelled.');
    }
    externalSignal.addEventListener('abort', forwardAbort, { once: true });
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', forwardAbort);
    }
    if (controller.signal.aborted) {
      const isTimeout = controller.signal.reason === 'REQUEST_TIMEOUT';
      throw new ApiClientError(
        0,
        isTimeout ? 'REQUEST_TIMEOUT' : 'REQUEST_ABORTED',
        isTimeout
          ? `Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`
          : 'Request was cancelled.',
      );
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      err instanceof Error ? err.message : 'Unable to reach the server. Check your connection.',
    );
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', forwardAbort);
    }
  }

  let json: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      json = await response.json();
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const envelope = json as Partial<BackendErrorEnvelope> | null;
    const errorCode = envelope?.error?.code ?? `HTTP_${response.status}`;
    const errorMessage =
      envelope?.error?.message ?? `Request failed (${response.status}): ${response.statusText}`;
    const apiError = new ApiClientError(
      response.status,
      errorCode,
      errorMessage,
      envelope?.error?.details,
    );
    if (
      response.status === 401 &&
      requiresAuth &&
      (errorCode === 'TOKEN_EXPIRED' || errorCode === 'INVALID_TOKEN' || errorCode === 'AUTHENTICATION_REQUIRED')
    ) {
      if (errorCode === 'TOKEN_EXPIRED' && !options._retriedAfterRefresh && tokenRefresher) {
        const refreshedToken = await runSingleFlightRefresh();
        if (refreshedToken) {
          return executeRequest<T>(path, { ...options, _retriedAfterRefresh: true });
        }
      }
      unauthorizedHandler?.(apiError);
    }
    throw apiError;
  }

  if (json && typeof json === 'object' && 'success' in json && (json as { success: unknown }).success === true) {
    return (json as BackendSuccessEnvelope<T>).data;
  }

  return json as T;
}

export function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const canDedupe = method === 'GET' && !options.skipDedupe && !options.signal;

  if (!canDedupe) {
    return executeRequest<T>(path, { ...options, method });
  }

  const token = options.requiresAuth === false ? 'public' : (accessTokenProvider() ?? 'anon');
  const key = `${method}:${normalizePath(path)}:${token}`;
  const existing = inFlightGetRequests.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = executeRequest<T>(path, { ...options, method }).finally(() => {
    inFlightGetRequests.delete(key);
  });
  inFlightGetRequests.set(key, promise);
  return promise;
}
