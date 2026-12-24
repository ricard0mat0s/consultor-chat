import {
  createContext,
  useCallback,
  useContext,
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
import {
  readStoredSession,
  writeStoredSession,
  type AuthSession,
} from '../lib/authCookie';

export type { AuthSession };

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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => readStoredSession());

  const persistSession = useCallback((next: AuthSession | null) => {
    setSession(next);
    writeStoredSession(next);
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
