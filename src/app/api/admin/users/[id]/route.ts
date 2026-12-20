import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

const VALID_ROLES = ['tenant', 'owner', 'admin'];
const VALID_STATUSES = ['active', 'deactivated'];

/**
 * GET /api/admin/users/[id] — full user details with activity counts.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const user = await db.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        loginCount: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            properties: true,
            favorites: true,
            ratings: true,
            contactQueries: true,
            propertyViews: true,
            loginEvents: true,
          },
        },
      },
    });
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Their most recent properties (for owners)
    const recentProperties = await db.property.findMany({
      where: { ownerId: id },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, title: true, city: true, rent: true, status: true, createdAt: true },
    });

    return NextResponse.json({ user, recentProperties });
  } catch (error) {
    console.error('Admin user detail error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/users/[id] — authorized user management:
 * change role, activate / deactivate account. Audited in ActivityEvent.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();

    if (
      !body.role &&
      !body.status
    ) {
      return NextResponse.json({ error: 'Nothing to update: provide role or status' }, { status: 400 });
    }
    if (body.role && !VALID_ROLES.includes(body.role)) {
      return NextResponse.json(
        { error: `Role must be one of: ${VALID_ROLES.join(', ')}` },
        { status: 400 }
      );
    }
    if (body.status && !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: `Status must be one of: ${VALID_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const existing = await db.user.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Safety: an admin cannot demote or deactivate themselves (would lock them out of the panel)
    if (session.userId === id) {
      if (body.role && body.role !== 'admin') {
        return NextResponse.json(
          { error: 'You cannot change your own admin role while logged in.' },
          { status: 400 }
        );
      }
      if (body.status === 'deactivated') {
        return NextResponse.json(
          { error: 'You cannot deactivate your own admin account while logged in.' },
          { status: 400 }
        );
      }
    }

    const data: Record<string, string> = {};
    if (body.role) data.role = body.role;
    if (body.status) data.status = body.status;

    const updated = await db.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, role: true, status: true },
    });

    // Audit the administrative action
    await db.activityEvent.create({
      data: {
        type: 'admin_user_updated',
        userId: session.userId,
        metadata: JSON.stringify({
          adminAction: true,
          adminEmail: session.email,
          targetUserId: id,
          targetUserName: existing.name,
          targetEmail: existing.email,
          changes: data,
        }),
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Admin user update error:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
