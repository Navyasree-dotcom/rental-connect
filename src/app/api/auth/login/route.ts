import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { compare } from 'bcryptjs';
import { signAdminToken, createAdminCookie } from '@/lib/admin-auth';
import { signSessionToken, createSessionCookie, isSecureRequest } from '@/lib/session-auth';

/* ------------------------------------------------------------------ */
/*  Simple in-memory rate limiter (per email+IP)                       */
/*  5 failed attempts per 10 minutes. Counter resets on success.       */
/*  Best-effort on serverless (per instance) — still blocks bursts.    */
/* ------------------------------------------------------------------ */
const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;

function rateLimitKey(req: NextRequest, email: string) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';
  return `${email.toLowerCase()}::${ip}`;
}

function isRateLimited(key: string): boolean {
  const entry = attempts.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    attempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(key: string) {
  const entry = attempts.get(key);
  if (!entry || Date.now() > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(key: string) {
  attempts.delete(key);
}

export async function POST(req: NextRequest) {
  try {
    const { email, password, expectedRole } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    // Backend role validation: every login must declare which portal it comes
    // from (tenant / owner / admin). The declared role is cross-checked against
    // the role stored in the database — a valid password alone is NOT enough.
    if (
      expectedRole !== 'tenant' &&
      expectedRole !== 'owner' &&
      expectedRole !== 'admin'
    ) {
      return NextResponse.json(
        { error: 'Login type not specified. Please use one of the login pages.' },
        { status: 400 }
      );
    }

    const emailNorm = String(email).trim().toLowerCase();
    const rlKey = rateLimitKey(req, emailNorm);
    if (isRateLimited(rlKey)) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please try again in 10 minutes.' },
        { status: 429 }
      );
    }

    const user = await db.user.findUnique({ where: { email: emailNorm } });
    if (!user) {
      recordFailure(rlKey);
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    // Support both bcrypt-hashed and legacy plaintext passwords during migration
    const valid = user.password.startsWith('$2')
      ? await compare(password, user.password)
      : user.password === password;

    if (!valid) {
      recordFailure(rlKey);
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    // ---- Role-based access control (verified against the DATABASE role) ----
    // Credentials may be correct, but the account is only allowed through the
    // portal that matches its registered role.
    if (user.role !== expectedRole) {
      // Key format: "<registeredRole>><portalRole>" — e.g. a tenant (registered)
      // trying the admin portal is "tenant>admin".
      const ROLE_MESSAGES: Record<string, string> = {
        'tenant>owner':
          'This account is registered as a Tenant. Please use the Tenant Login page.',
        'owner>tenant':
          'This account is registered as a Property Owner. Please use the Property Owner Login page.',
        'admin>tenant':
          'This account is an Administrator account. Please use the Admin Login page.',
        'admin>owner':
          'This account is an Administrator account. Please use the Admin Login page.',
        'tenant>admin':
          'Access denied. This account does not have administrator privileges. Please use the regular login page.',
        'owner>admin':
          'Access denied. This account does not have administrator privileges. Please use the regular login page.',
      };
      const message =
        ROLE_MESSAGES[`${user.role}>${expectedRole}`] ||
        'This account is not registered under this login type. Please use the correct login page.';
      return NextResponse.json(
        { error: message, registeredAs: user.role },
        { status: 403 }
      );
    }

    // Deactivated accounts cannot log in (admin control feature)
    if (user.status === 'deactivated') {
      return NextResponse.json(
        { error: 'Your account has been deactivated. Please contact support.' },
        { status: 403 }
      );
    }

    clearAttempts(rlKey);

    // If legacy plaintext, upgrade to bcrypt on successful login
    if (!user.password.startsWith('$2')) {
      const { hash } = await import('bcryptjs');
      const hashed = await hash(password, 12);
      await db.user.update({ where: { id: user.id }, data: { password: hashed } });
    }

    // ---- Login tracking: LoginEvent + counters + activity feed ----
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      null;
    const userAgent = req.headers.get('user-agent')?.slice(0, 250) || null;

    await Promise.all([
      db.loginEvent.create({
        data: { userId: user.id, role: user.role, ip, userAgent },
      }),
      db.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date(), loginCount: { increment: 1 } },
      }),
      db.activityEvent.create({
        data: {
          type: 'user_login',
          userId: user.id,
          metadata: JSON.stringify({ role: user.role, email: user.email }),
        },
      }),
    ]);

    const { password: _, ...safeUser } = user;

    // Every user gets an httpOnly JWT session cookie (used for owner actions
    // like posting, editing and deleting their own properties)
    const sessionToken = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    // Admin users additionally get an admin session token/cookie so admin APIs
    // authorize them
    const adminToken = user.role === 'admin'
      ? await signAdminToken({ userId: user.id, email: user.email, role: user.role })
      : undefined;

    // The Bearer tokens are returned in the body because embedded preview
    // iframes may block cookie storage — the SPA keeps them in localStorage
    // and sends them as Authorization headers on authenticated API calls.
    const res = NextResponse.json({
      ...safeUser,
      sessionToken,
      ...(adminToken ? { adminToken } : {}),
    });

    const secure = await isSecureRequest();
    res.cookies.set(createSessionCookie(sessionToken, secure));
    if (adminToken) {
      res.cookies.set(createAdminCookie(adminToken, secure));
    }

    return res;
  } catch (e: any) {
    // Log server-side for diagnosability; never expose internals to the client
    console.error('[Login Error]', e?.message || e);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
