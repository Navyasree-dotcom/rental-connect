import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getActingUser } from '@/lib/session-auth';

/**
 * GET /api/auth/me — returns the role verified from the signed session cookie
 * (or admin cookie) cross-checked against the database. Used by the client on
 * load/refresh to re-validate the persisted login state, so a stale or
 * tampered client session can never keep privileged dashboards accessible.
 */
export async function GET() {
  try {
    const acting = await getActingUser();
    if (!acting) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    // Re-check the account in the database: the session is revoked if the user
    // was deleted or deactivated by an administrator.
    const user = await db.user.findUnique({
      where: { id: acting.userId },
      select: { id: true, role: true, status: true },
    });

    if (!user || user.status === 'deactivated') {
      return NextResponse.json(
        { authenticated: false, reason: 'account-unavailable' },
        { status: 401 }
      );
    }

    return NextResponse.json({
      authenticated: true,
      userId: user.id,
      role: user.role,
    });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}
