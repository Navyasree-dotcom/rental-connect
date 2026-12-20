import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';
import { db } from '@/lib/db';

const COOKIE_NAME = 'rc-session';
const ALGORITHM = 'HS256';

function getSecret() {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret || secret.length < 32) {
    // Fallback for development — never use in production
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ADMIN_JWT_SECRET must be set in production (min 32 chars)');
    }
    return 'dev-only-secret-key-do-not-use-in-production-32ch!';
  }
  return secret;
}

const MAX_AGE = '7d'; // 7 days

export interface SessionPayload {
  userId: string;
  email: string;
  role: string;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const secret = new TextEncoder().encode(getSecret());
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuedAt()
    .setExpirationTime(MAX_AGE)
    .sign(secret);
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const secret = new TextEncoder().encode(getSecret());
    const { payload } = await jwtVerify(token, secret, { algorithms: [ALGORITHM] });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

/**
 * Resolves the signed-in user from, in order:
 * 1. the httpOnly session cookie, then
 * 2. an "Authorization: Bearer <token>" header.
 *
 * The Bearer fallback exists because the preview UI can run embedded in an
 * iframe where browsers block third-party cookie storage — the login response
 * would succeed (the SPA then shows the user as signed in from localStorage)
 * while every cookie-authenticated API call would silently return 401.
 */
export async function getSessionUser(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    const payload = await verifySessionToken(token);
    if (payload) {
      const user = await db.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, email: true, role: true, status: true },
      });
      if (user && user.status === 'active') {
        return { userId: user.id, email: user.email, role: user.role };
      }
    }
  }

  // Bearer fallback (embedded/iframe contexts, cookie-blocked browsers)
  const headerStore = await headers();
  const authorization = headerStore.get('authorization');
  if (authorization?.startsWith('Bearer ')) {
    const payload = await verifySessionToken(authorization.slice(7).trim());
    if (!payload) return null;

    const user = await db.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, role: true, status: true },
    });
    if (!user || user.status !== 'active') return null;
    return { userId: user.id, email: user.email, role: user.role };
  }
  return null;
}

/**
 * Resolves the acting user for write operations:
 * 1. regular user session (cookie or Bearer)
 * 2. admin session cookie/token (administrators can manage anything)
 */
export async function getActingUser(): Promise<SessionPayload | null> {
  const session = await getSessionUser();
  if (session) return session;

  // Fall back to the admin session cookie
  const { getAdminSession } = await import('./admin-auth');
  const admin = await getAdminSession();
  if (admin && admin.role === 'admin') {
    return { userId: admin.userId, email: admin.email, role: 'admin' };
  }
  return null;
}

/**
 * Cookie attributes. When the request arrived over HTTPS (preview gateway,
 * Vercel, any reverse proxy) the cookie is issued as
 * `SameSite=None; Secure; Partitioned` so embedded preview iframes can store
 * it (CHIPS). Plain first-party/local usage keeps the classic Lax cookie.
 */
function baseCookieAttrs(secure: boolean) {
  if (secure) {
    return {
      httpOnly: true,
      secure: true,
      sameSite: 'none' as const,
      partitioned: true as const,
      path: '/',
    };
  }
  return {
    httpOnly: true,
    secure: false,
    sameSite: 'lax' as const,
    path: '/',
  };
}

/** True when the current request came through HTTPS (proxy or direct). */
export async function isSecureRequest(): Promise<boolean> {
  try {
    const headerStore = await headers();
    const proto =
      headerStore.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
      headerStore.get('x-forwarded-protocol') ||
      '';
    if (proto === 'https') return true;
    // Direct Next.js detection when no proxy headers exist
    const host = headerStore.get('host') || '';
    return host.startsWith('localhost') ? false : proto.length === 0 ? false : false;
  } catch {
    return false;
  }
}

export function createSessionCookie(token: string, secure: boolean) {
  return {
    name: COOKIE_NAME,
    value: token,
    ...baseCookieAttrs(secure),
    maxAge: 60 * 60 * 24 * 7, // 7 days
  };
}

export function deleteSessionCookie(secure: boolean) {
  return {
    name: COOKIE_NAME,
    value: '',
    ...baseCookieAttrs(secure),
    maxAge: 0,
  };
}
