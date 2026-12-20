import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

/**
 * GET /api/admin/tenants/[id] — full tenant profile:
 * account info, login stats, properties browsed (with view counts) and enquiries.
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
    const tenant = await db.user.findUnique({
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
            propertyViews: true,
            contactQueries: true,
            favorites: true,
            ratings: true,
            loginEvents: true,
          },
        },
      },
    });
    if (!tenant) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Properties this tenant browsed, aggregated with view counts per property
    const viewGroups = await db.propertyView.groupBy({
      by: ['propertyId'],
      where: { userId: id },
      _count: { propertyId: true },
      _max: { createdAt: true },
      orderBy: { _count: { propertyId: 'desc' } },
    });

    const propertyIds = viewGroups.map((v) => v.propertyId);
    const browsedProperties = propertyIds.length
      ? await db.property.findMany({
          where: { id: { in: propertyIds } },
          select: {
            id: true,
            title: true,
            city: true,
            area: true,
            rent: true,
            images: true,
            status: true,
            owner: { select: { id: true, name: true, email: true } },
          },
        })
      : [];

    const browseList = viewGroups.map((v) => {
      const prop = browsedProperties.find((p) => p.id === v.propertyId) || null;
      return {
        propertyId: v.propertyId,
        viewCount: v._count.propertyId,
        lastViewedAt: v._max.createdAt,
        property: prop,
      };
    });

    // Enquiries submitted by this tenant
    const enquiries = await db.contactQuery.findMany({
      where: { userId: id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { property: { select: { id: true, title: true, city: true } } },
    });

    // Recent login history for this tenant
    const recentLogins = await db.loginEvent.findMany({
      where: { userId: id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, createdAt: true, ip: true, userAgent: true },
    });

    return NextResponse.json({ tenant, browsedProperties: browseList, enquiries, recentLogins });
  } catch (error) {
    console.error('Admin tenant detail error:', error);
    return NextResponse.json({ error: 'Failed to fetch tenant details' }, { status: 500 });
  }
}
