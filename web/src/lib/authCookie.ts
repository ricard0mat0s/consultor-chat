import type { PublicUser } from './authApi';

export const ACCESS_TOKEN_COOKIE = 'consultor_access_token';
export const SESSION_META_COOKIE = 'consultor_auth_session';

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: PublicUser;
}

interface StoredSessionMeta {
  refreshToken: string;
  expiresAt: number;
  user: PublicUser;
}

function cookieAttributes(maxAgeSeconds: number): string {
  const attributes = [`Path=/`, `SameSite=Lax`, `Max-Age=${maxAgeSeconds}`];
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    attributes.push('Secure');
  }
  return attributes.join('; ');
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }

  const target = `${encodeURIComponent(name)}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      try {
        return decodeURIComponent(trimmed.slice(target.length));
      } catch {
        return null;
      }
    }
  }

  return null;
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; ${cookieAttributes(maxAgeSeconds)}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; ${cookieAttributes(0)}`;
}

function isValidUser(value: unknown): value is PublicUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as Partial<PublicUser>;
  return (
    typeof user.id === 'number' &&
    typeof user.username === 'string' &&
    typeof user.email === 'string' &&
    typeof user.createdAt === 'string'
  );
}

export function readStoredSession(): AuthSession | null {
  const accessToken = readCookie(ACCESS_TOKEN_COOKIE);
  const rawMeta = readCookie(SESSION_META_COOKIE);
  if (!accessToken || !rawMeta) return null;

  try {
    const parsed = JSON.parse(rawMeta) as Partial<StoredSessionMeta>;
    if (
      typeof parsed.refreshToken === 'string' &&
      typeof parsed.expiresAt === 'number' &&
      isValidUser(parsed.user)
    ) {
      return {
        accessToken,
        refreshToken: parsed.refreshToken,
        expiresAt: parsed.expiresAt,
        user: parsed.user,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: AuthSession | null): void {
  if (!session) {
    deleteCookie(ACCESS_TOKEN_COOKIE);
    deleteCookie(SESSION_META_COOKIE);
    return;
  }

  const meta: StoredSessionMeta = {
    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
    user: session.user,
  };

  writeCookie(ACCESS_TOKEN_COOKIE, session.accessToken, SESSION_MAX_AGE_SECONDS);
  writeCookie(SESSION_META_COOKIE, JSON.stringify(meta), SESSION_MAX_AGE_SECONDS);
}
