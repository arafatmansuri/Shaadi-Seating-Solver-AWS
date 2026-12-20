import { create } from 'zustand';
import type { AuthUser } from '@/types';
import { APP_CONFIG, isBackendMode } from '@/config/env';
import { configureApiClient } from '@/services/api/apiClient';
import { authApi } from '@/services/api/awsServices';
import { cognitoClient, isCognitoConfigured } from '@/services/auth/cognitoClient';
import { mapUserProfileToAuthUser, type BackendMembershipDto } from '@/services/api/mappers';

const AUTH_STORAGE_KEY = 'shaadisync_auth_session_v1';

export interface AuthAdapter {
  signIn(email: string, password: string): Promise<AuthUser>;
  signUp(payload: {
    fullName: string;
    organization: string;
    email: string;
    phone?: string;
    password: string;
  }): Promise<AuthUser>;
  requestPasswordReset(email: string): Promise<{ sent: boolean; message: string }>;
  signOut(): Promise<void>;
}

// Simulated local Cognito-compatible adapter (used only in demo mode)
export const localAuthAdapter: AuthAdapter = {
  async signIn(email: string, _password: string): Promise<AuthUser> {
    const cleanEmail = email.trim().toLowerCase();
    const namePart = cleanEmail.split('@')[0]?.replace(/[._-]/g, ' ') || 'Event Planner';
    const formattedName = namePart
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' ');
    return {
      id: 'usr-demo-planner',
      fullName: formattedName || 'Priya Kapoor',
      organization: 'ShaadiSync Events & Hospitality',
      email: cleanEmail,
      role: 'Lead Wedding Planner',
      isDemo: true,
    };
  },
  async signUp(payload): Promise<AuthUser> {
    return {
      id: `usr-${Date.now()}`,
      fullName: payload.fullName.trim(),
      organization: payload.organization.trim(),
      email: payload.email.trim().toLowerCase(),
      phone: payload.phone?.trim(),
      role: 'Lead Wedding Planner',
      isDemo: true,
    };
  },
  async requestPasswordReset(email: string) {
    return {
      sent: true,
      message: `Simulated recovery link prepared for ${email}. No external email was sent in demo mode.`,
    };
  },
  async signOut() {
    // Future Cognito signOut hook
  },
};

export const DEMO_USER: AuthUser = {
  id: 'usr-demo-planner',
  fullName: 'Ananya Deshpande',
  organization: 'Udaipur & Mumbai Royal Weddings Co.',
  email: 'planner@shaadisync.demo',
  phone: '+91 98200 11223',
  role: 'Senior Wedding Planner',
  isDemo: true,
};

interface StoredAuthSession {
  version: number;
  user: AuthUser;
  accessToken?: string;
  refreshToken?: string;
  memberships?: BackendMembershipDto[];
}

function loadInitialSession(): {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  memberships: BackendMembershipDto[];
} {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { user: null, accessToken: null, refreshToken: null, memberships: [] };
    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    if (parsed.version !== APP_CONFIG.storageVersion || !parsed.user?.email) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return { user: null, accessToken: null, refreshToken: null, memberships: [] };
    }
    if (isBackendMode() && !parsed.accessToken) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return { user: null, accessToken: null, refreshToken: null, memberships: [] };
    }
    return {
      user: parsed.user,
      accessToken: parsed.accessToken ?? null,
      refreshToken: parsed.refreshToken ?? null,
      memberships: parsed.memberships ?? [],
    };
  } catch {
    return { user: null, accessToken: null, refreshToken: null, memberships: [] };
  }
}

function saveSession(
  user: AuthUser,
  accessToken: string | null,
  memberships: BackendMembershipDto[] = [],
  refreshToken: string | null = null,
) {
  const payload: StoredAuthSession = {
    version: APP_CONFIG.storageVersion,
    user,
    ...(accessToken ? { accessToken } : {}),
    ...(refreshToken ? { refreshToken } : {}),
    memberships,
  };
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  memberships: BackendMembershipDto[];
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginAsDemo: () => void;
  signup: (payload: {
    fullName: string;
    organization: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<void>;
  confirmEmail: (email: string, code: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (
    updates: Partial<Pick<AuthUser, 'fullName' | 'organization' | 'email' | 'phone' | 'role'>>,
  ) => Promise<void> | void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => {
  const initial = loadInitialSession();

  return {
    user: initial.user,
    accessToken: initial.accessToken,
    refreshToken: initial.refreshToken,
    memberships: initial.memberships,
    isAuthenticated: Boolean(initial.user),

    login: async (email, password) => {
      if (!isBackendMode()) {
        const user = await localAuthAdapter.signIn(email, password);
        saveSession(user, null);
        set({ user, accessToken: null, refreshToken: null, memberships: [], isAuthenticated: true });
        return;
      }

      if (isCognitoConfigured()) {
        const tokens = await cognitoClient.signIn(email, password);
        set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken ?? null });
        const profile = await authApi.syncProfile();
        const user = mapUserProfileToAuthUser(profile);
        saveSession(user, tokens.accessToken, profile.memberships, tokens.refreshToken ?? null);
        set({
          user,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken ?? null,
          memberships: profile.memberships,
          isAuthenticated: true,
        });
        return;
      }

      // Local dev backend token exchange (strictly disabled in production backend).
      const tokenRes = await authApi.requestLocalDevToken({ email });
      set({ accessToken: tokenRes.accessToken, refreshToken: null });
      const profile = await authApi.syncProfile();
      const user = mapUserProfileToAuthUser(profile);
      saveSession(user, tokenRes.accessToken, profile.memberships);
      set({
        user,
        accessToken: tokenRes.accessToken,
        refreshToken: null,
        memberships: profile.memberships,
        isAuthenticated: true,
      });
    },

    loginAsDemo: () => {
      saveSession(DEMO_USER, null);
      set({ user: DEMO_USER, accessToken: null, refreshToken: null, memberships: [], isAuthenticated: true });
    },

    signup: async (payload) => {
      if (!isBackendMode()) {
        const user = await localAuthAdapter.signUp(payload);
        saveSession(user, null);
        set({ user, accessToken: null, refreshToken: null, memberships: [], isAuthenticated: true });
        return;
      }

      if (isCognitoConfigured()) {
        await cognitoClient.signUp(payload.email, payload.password, payload.fullName);
        return;
      }

      const tokenRes = await authApi.requestLocalDevToken({
        email: payload.email,
        fullName: payload.fullName,
      });
      set({ accessToken: tokenRes.accessToken, refreshToken: null });
      const profile = await authApi.syncProfile();
      const user = mapUserProfileToAuthUser(profile);
      saveSession(user, tokenRes.accessToken, profile.memberships);
      set({
        user,
        accessToken: tokenRes.accessToken,
        refreshToken: null,
        memberships: profile.memberships,
        isAuthenticated: true,
      });
    },

    confirmEmail: async (email, code) => {
      await cognitoClient.confirmSignUp(email, code);
    },

    forgotPassword: async (email) => {
      if (isBackendMode() && isCognitoConfigured()) {
        await cognitoClient.forgotPassword(email);
        return;
      }
      await localAuthAdapter.requestPasswordReset(email);
    },

    resetPassword: async (email, code, newPassword) => {
      await cognitoClient.confirmForgotPassword(email, code, newPassword);
    },

    refreshProfile: async () => {
      if (!isBackendMode() || !get().accessToken) return;
      const profile = await authApi.getMe();
      const user = mapUserProfileToAuthUser(profile);
      saveSession(user, get().accessToken, profile.memberships);
      set({ user, memberships: profile.memberships });
    },

    updateProfile: async (updates) => {
      const curr = get().user;
      if (!curr) return;

      if (isBackendMode() && get().accessToken) {
        if (!updates.fullName?.trim()) return;
        const profile = await authApi.updateMe(updates.fullName.trim());
        const nextUser = mapUserProfileToAuthUser(profile);
        saveSession(nextUser, get().accessToken, profile.memberships);
        set({ user: nextUser, memberships: profile.memberships });
        return;
      }

      const next = { ...curr, ...updates };
      saveSession(next, null);
      set({ user: next });
    },

    logout: () => {
      const token = get().accessToken;
      if (isBackendMode() && isCognitoConfigured() && token) {
        void cognitoClient.signOut(token);
      }
      void localAuthAdapter.signOut();
      localStorage.removeItem(AUTH_STORAGE_KEY);
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        memberships: [],
        isAuthenticated: false,
      });
    },
  };
});

// Wire centralized API client to live auth store token, single-flight refresh, & expiry handler.
configureApiClient({
  getAccessToken: () => useAuthStore.getState().accessToken,
  refreshAccessToken: async () => {
    const refreshToken = useAuthStore.getState().refreshToken;
    const user = useAuthStore.getState().user;
    if (!isBackendMode() || !isCognitoConfigured() || !refreshToken || !user) {
      return null;
    }
    try {
      const tokens = await cognitoClient.refresh(refreshToken);
      const memberships = useAuthStore.getState().memberships;
      const nextRefresh = tokens.refreshToken ?? refreshToken;
      saveSession(user, tokens.accessToken, memberships, nextRefresh);
      useAuthStore.setState({ accessToken: tokens.accessToken, refreshToken: nextRefresh });
      return tokens.accessToken;
    } catch {
      return null;
    }
  },
  onUnauthorized: () => {
    if (isBackendMode() && useAuthStore.getState().isAuthenticated) {
      useAuthStore.getState().logout();
    }
  },
});

export function useActiveEventRole(eventId: string): 'ADMIN' | 'HOST' | 'STAFF' | null {
  const memberships = useAuthStore((s) => s.memberships);
  if (!isBackendMode()) return 'ADMIN';
  const matched = memberships.find((m) => m.event.id === eventId);
  return matched?.role ?? null;
}
