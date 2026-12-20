import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';
import { db } from '@/lib/db';

const COOKIE_NAME = 'rc-admin-session';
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

export interface AdminPayload {
  userId: string;
  email: string;
  role: string;
}

export async function signAdminToken(payload: AdminPayload): Promise<string> {
  const secret = new TextEncoder().encode(getSecret());
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuedAt()
    .setExpirationTime(MAX_AGE)
    .sign(secret);
}

export async function verifyAdminToken(token: string): Promise<AdminPayload | null> {
  try {
    const secret = new TextEncoder().encode(getSecret());
    const { payload } = await jwtVerify(token, secret, { algorithms: [ALGORITHM] });
    // Admin tokens are only ever signed for administrator accounts
    if (payload.role !== 'admin') return null;
    return payload as unknown as AdminPayload;
  } catch {
    return null;
  }
}

/**
 * Resolves the admin session from the httpOnly admin cookie, falling back to
 * an "Authorization: Bearer <adminToken>" header for embedded/iframe contexts
 * where browsers block third-party cookie storage.
 */
export async function getAdminSession(): Promise<AdminPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    const payload = await verifyAdminToken(token);
    if (payload) {
      const user = await db.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, email: true, role: true, status: true },
      });
      if (user && user.status === 'active' && user.role === 'admin') {
        return { userId: user.id, email: user.email, role: user.role };
      }
    }
  }

  const headerStore = await headers();
  const authorization = headerStore.get('authorization');
  if (authorization?.startsWith('Bearer ')) {
    const payload = await verifyAdminToken(authorization.slice(7).trim());
    if (!payload) return null;

    const user = await db.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, role: true, status: true },
    });
    if (!user || user.status !== 'active' || user.role !== 'admin') return null;
    return { userId: user.id, email: user.email, role: user.role };
  }
  return null;
}

/** Cookie attributes: Partitioned+None over HTTPS, Lax otherwise (see session-auth). */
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

export function createAdminCookie(token: string, secure: boolean) {
  return {
    name: COOKIE_NAME,
    value: token,
    ...baseCookieAttrs(secure),
    maxAge: 60 * 60 * 24 * 7, // 7 days
  };
}

export function deleteAdminCookie(secure: boolean) {
  return {
    name: COOKIE_NAME,
    value: '',
    ...baseCookieAttrs(secure),
    maxAge: 0,
  };
}
