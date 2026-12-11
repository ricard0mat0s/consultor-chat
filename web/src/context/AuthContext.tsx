import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  authApi,
  type LoginPayload,
  type PublicUser,
  type RegisterPayload,
} from '../lib/authApi';

const STORAGE_KEY = 'nocorp.auth.session';

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: PublicUser;
}

interface AuthContextValue {
  session: AuthSession | null;
  user: PublicUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  registerAndLogin: (payload: RegisterPayload) => Promise<void>;
  refreshSession: () => Promise<string | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.accessToken === 'string' &&
      typeof parsed.refreshToken === 'string' &&
      typeof parsed.expiresAt === 'number' &&
      parsed.user &&
      typeof parsed.user.id === 'number' &&
      typeof parsed.user.email === 'string'
    ) {
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: AuthSession | null): void {
  try {
    if (session) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => readStoredSession());

  const persistSession = useCallback((next: AuthSession | null) => {
    setSession(next);
    writeStoredSession(next);
  }, []);

  // Keep auth state synchronized across open tabs
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setSession(readStoredSession());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const result = await authApi.login({
        email: payload.email.trim(),
        password: payload.password,
      });
      persistSession({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresAt: Date.now() + result.expiresIn * 1000,
        user: result.user,
      });
    },
    [persistSession],
  );

  const registerAndLogin = useCallback(
    async (payload: RegisterPayload) => {
      const normalized = {
        username: payload.username.trim(),
        email: payload.email.trim(),
        password: payload.password,
      };
      await authApi.register(normalized);
      const result = await authApi.login({
        email: normalized.email,
        password: normalized.password,
      });
      persistSession({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresAt: Date.now() + result.expiresIn * 1000,
        user: result.user,
      });
    },
    [persistSession],
  );

  const refreshSession = useCallback(async (): Promise<string | null> => {
    const current = session ?? readStoredSession();
    if (!current) return null;
    try {
      const tokens = await authApi.refresh(current.refreshToken);
      persistSession({
        ...current,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: Date.now() + tokens.expiresIn * 1000,
      });
      return tokens.accessToken;
    } catch (error) {
      persistSession(null);
      throw error;
    }
  }, [persistSession, session]);

  const logout = useCallback(async () => {
    const current = session;
    persistSession(null);
    if (!current) return;
    try {
      await authApi.logout(current.accessToken, current.refreshToken);
    } catch {
      // Local session is already cleared even if token was already expired/revoked
    }
  }, [persistSession, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      accessToken: session?.accessToken ?? null,
      isAuthenticated: Boolean(session?.accessToken),
      login,
      registerAndLogin,
      refreshSession,
      logout,
    }),
    [login, logout, refreshSession, registerAndLogin, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return ctx;
}
