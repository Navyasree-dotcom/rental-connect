import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

/**
 * GET /api/admin/owners — property owner management list.
 * Query params: page, limit, search, status (active|deactivated), sort (recent|properties|logins)
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20')));
    const search = searchParams.get('search')?.trim();
    const status = searchParams.get('status');
    const sort = searchParams.get('sort') || 'recent';

    const where: any = { role: 'owner' };
    if (status && status !== 'all') where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
      ];
    }

    const orderBy: any =
      sort === 'logins' ? { loginCount: 'desc' } : { createdAt: 'desc' };

    const [owners, total] = await Promise.all([
      db.user.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          loginCount: true,
          lastLoginAt: true,
          createdAt: true,
          _count: {
            select: { properties: true, contactQueries: true, favorites: true },
          },
        },
      }),
      db.user.count({ where }),
    ]);

    // Sort by property count when requested (Prisma can't order by relation count in SQLite)
    let result = owners;
    if (sort === 'properties') {
      result = [...owners].sort(
        (a, b) => b._count.properties - a._count.properties
      );
    }

    return NextResponse.json({
      owners: result,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Admin owners error:', error);
    return NextResponse.json({ error: 'Failed to fetch owners' }, { status: 500 });
  }
}
