import { create } from 'zustand';
import type { AuthUser } from '@/types';
import { APP_CONFIG } from '@/config/env';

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

// Simulated local Cognito-compatible adapter (never stores passwords in LocalStorage)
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

function loadInitialUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; user?: AuthUser };
    if (parsed.version !== APP_CONFIG.storageVersion || !parsed.user?.email) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return parsed.user;
  } catch {
    return null;
  }
}

interface AuthState {
  user: AuthUser | null;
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
  updateProfile: (updates: Partial<Pick<AuthUser, 'fullName' | 'organization' | 'email' | 'phone' | 'role'>>) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => {
  const initialUser = loadInitialUser();
  return {
    user: initialUser,
    isAuthenticated: Boolean(initialUser),
    login: async (email, password) => {
      const user = await localAuthAdapter.signIn(email, password);
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ version: APP_CONFIG.storageVersion, user }),
      );
      set({ user, isAuthenticated: true });
    },
    loginAsDemo: () => {
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ version: APP_CONFIG.storageVersion, user: DEMO_USER }),
      );
      set({ user: DEMO_USER, isAuthenticated: true });
    },
    signup: async (payload) => {
      const user = await localAuthAdapter.signUp(payload);
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ version: APP_CONFIG.storageVersion, user }),
      );
      set({ user, isAuthenticated: true });
    },
    updateProfile: (updates) => {
      const curr = get().user;
      if (!curr) return;
      const next = { ...curr, ...updates };
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ version: APP_CONFIG.storageVersion, user: next }),
      );
      set({ user: next });
    },
    logout: () => {
      void localAuthAdapter.signOut();
      localStorage.removeItem(AUTH_STORAGE_KEY);
      set({ user: null, isAuthenticated: false });
    },
  };
});
