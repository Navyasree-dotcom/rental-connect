import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

/**
 * GET /api/admin/owners/[id] — full owner profile with ALL their properties.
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
    const owner = await db.user.findUnique({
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
        _count: {
          select: {
            properties: true,
            contactQueries: true,
            favorites: true,
            loginEvents: true,
          },
        },
      },
    });
    if (!owner) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Complete list of properties added by this owner
    const properties = await db.property.findMany({
      where: { ownerId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { propertyViews: true, contactQueries: true, favorites: true } },
      },
    });

    // Recent login history for this owner
    const recentLogins = await db.loginEvent.findMany({
      where: { userId: id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, createdAt: true, ip: true, userAgent: true },
    });

    return NextResponse.json({ owner, properties, recentLogins });
  } catch (error) {
    console.error('Admin owner detail error:', error);
    return NextResponse.json({ error: 'Failed to fetch owner details' }, { status: 500 });
  }
}
