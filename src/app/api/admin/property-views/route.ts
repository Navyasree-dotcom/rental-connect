import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

/**
 * GET /api/admin/property-views — property browsing analytics with filters.
 *
 * Query params:
 *   mode=properties (default) — aggregate per property: total views, unique tenants, owner
 *   mode=recent               — individual recent view events (who viewed what)
 *   mode=tenants              — aggregate per tenant: how many views each tenant made
 *   propertyId, userId (tenant), ownerId, from, to, search, page, limit
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode') || 'properties';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20')));
    const propertyId = searchParams.get('propertyId');
    const userId = searchParams.get('userId');
    const ownerId = searchParams.get('ownerId');
    const search = searchParams.get('search')?.trim();
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const dateFilter: any = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(`${to}T23:59:59.999Z`);
    const hasDate = from || to;

    // Resolve owner filter -> property ids owned by that owner
    let ownerPropertyIds: string[] | null = null;
    if (ownerId) {
      const props = await db.property.findMany({
        where: { ownerId },
        select: { id: true },
      });
      ownerPropertyIds = props.map((p) => p.id);
    }

    // Resolve search -> matching property ids
    let searchPropertyIds: string[] | null = null;
    if (search) {
      const props = await db.property.findMany({
        where: {
          OR: [
            { title: { contains: search } },
            { city: { contains: search } },
            { area: { contains: search } },
          ],
        },
        select: { id: true },
      });
      searchPropertyIds = props.map((p) => p.id);
    }

    const viewWhere: any = {};
    if (propertyId) viewWhere.propertyId = propertyId;
    if (userId) viewWhere.userId = userId;
    if (ownerPropertyIds) viewWhere.propertyId = { in: ownerPropertyIds };
    if (searchPropertyIds) {
      viewWhere.propertyId = viewWhere.propertyId
        ? { in: [...new Set([...(Array.isArray(viewWhere.propertyId.in) ? viewWhere.propertyId.in : [viewWhere.propertyId]), ...searchPropertyIds])] }
        : { in: searchPropertyIds };
    }
    if (hasDate) viewWhere.createdAt = dateFilter;

    if (mode === 'recent') {
      const [views, total] = await Promise.all([
        db.propertyView.findMany({
          where: viewWhere,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: {
            property: {
              select: {
                id: true,
                title: true,
                city: true,
                images: true,
                owner: { select: { id: true, name: true, email: true } },
              },
            },
            user: { select: { id: true, name: true, email: true } },
          },
        }),
        db.propertyView.count({ where: viewWhere }),
      ]);
      return NextResponse.json({
        views,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    }

    if (mode === 'tenants') {
      // Aggregate views per tenant (registered users only)
      const tenantWhere: any = { ...viewWhere, userId: userId || undefined, NOT: { userId: null } };
      const groups = await db.propertyView.groupBy({
        by: ['userId'],
        where: tenantWhere,
        _count: { userId: true },
        _max: { createdAt: true },
        orderBy: { _count: { userId: 'desc' } },
        skip: (page - 1) * limit,
        take: limit,
      });
      const totalGroups = await db.propertyView.groupBy({
        by: ['userId'],
        where: tenantWhere,
        _count: { userId: true },
      });
      const users = await db.user.findMany({
        where: { id: { in: groups.map((g) => g.userId as string) } },
        select: { id: true, name: true, email: true, status: true },
      });
      const tenants = groups.map((g) => {
        const u = users.find((x) => x.id === g.userId) || null;
        return {
          userId: g.userId,
          viewCount: g._count.userId,
          lastViewedAt: g._max.createdAt,
          user: u,
        };
      });
      return NextResponse.json({
        tenants,
        pagination: { page, limit, total: totalGroups.length, totalPages: Math.ceil(totalGroups.length / limit) },
      });
    }

    // mode === 'properties' — aggregate per property
    const propertyFilter: any = {};
    if (propertyId) propertyFilter.id = propertyId;
    if (ownerId) propertyFilter.ownerId = ownerId;
    if (searchPropertyIds) propertyFilter.id = { in: searchPropertyIds };
    if (search && !searchPropertyIds) propertyFilter.id = { in: [] };

    const [properties, total] = await Promise.all([
      db.property.findMany({
        where: propertyFilter,
        orderBy: { views: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          title: true,
          city: true,
          area: true,
          images: true,
          status: true,
          views: true,
          createdAt: true,
          owner: { select: { id: true, name: true, email: true } },
        },
      }),
      db.property.count({ where: propertyFilter }),
    ]);

    // View statistics for these properties (respecting date filter)
    const ids = properties.map((p) => p.id);
    const stats = ids.length
      ? await db.propertyView.groupBy({
          by: ['propertyId'],
          where: { propertyId: { in: ids }, ...(hasDate ? { createdAt: dateFilter } : {}) },
          _count: { propertyId: true },
        })
      : [];

    // Unique registered viewers per property
    const uniqueViewers = ids.length
      ? await db.propertyView.findMany({
          where: {
            propertyId: { in: ids },
            userId: { not: null },
            ...(hasDate ? { createdAt: dateFilter } : {}),
          },
          select: { propertyId: true, userId: true },
          distinct: ['propertyId', 'userId'],
        })
      : [];

    const result = properties.map((p) => {
      const st = stats.find((s) => s.propertyId === p.id);
      const uniqueForProp = new Set(
        uniqueViewers.filter((v) => v.propertyId === p.id).map((v) => v.userId)
      );
      return {
        property: p,
        trackedViews: st?._count.propertyId || 0,
        uniqueViewers: uniqueForProp.size,
      };
    });

    // Anonymous (non-logged-in) view count for the same scope
    const anonymousViews = await db.propertyView.count({
      where: { ...viewWhere, userId: null },
    });

    // Summary numbers for the whole filtered scope
    const [summaryTotal, summaryUnique] = await Promise.all([
      db.propertyView.count({ where: viewWhere }),
      db.propertyView.findMany({
        where: { ...viewWhere, userId: { not: null } },
        select: { userId: true },
        distinct: ['userId'],
      }),
    ]);

    return NextResponse.json({
      properties: result,
      summary: {
        totalViews: summaryTotal,
        uniqueTenants: summaryUnique.filter((s) => s.userId).length,
        anonymousViews,
      },
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Admin property views error:', error);
    return NextResponse.json({ error: 'Failed to fetch property views' }, { status: 500 });
  }
}
