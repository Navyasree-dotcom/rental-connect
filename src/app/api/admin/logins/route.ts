import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

/**
 * GET /api/admin/logins — login history (all roles).
 * Query params: page, limit, role (tenant|owner|admin), search (name/email), from, to
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25')));
    const role = searchParams.get('role');
    const search = searchParams.get('search')?.trim();
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    const where: any = {};
    if (role && role !== 'all') where.role = role;
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
      };
    }
    if (search) {
      where.user = {
        OR: [{ name: { contains: search } }, { email: { contains: search } }],
      };
    }

    const [logins, total, roleCounts] = await Promise.all([
      db.loginEvent.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: { select: { id: true, name: true, email: true, role: true, status: true } },
        },
      }),
      db.loginEvent.count({ where }),
      db.loginEvent.groupBy({ by: ['role'], _count: { role: true } }),
    ]);

    const countsByRole: Record<string, number> = {};
    for (const rc of roleCounts) countsByRole[rc.role] = rc._count.role;

    return NextResponse.json({
      logins,
      countsByRole,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Admin logins error:', error);
    return NextResponse.json({ error: 'Failed to fetch login history' }, { status: 500 });
  }
}
