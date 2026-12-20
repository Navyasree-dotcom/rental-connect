import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';
import { Prisma } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20')));
    const status = searchParams.get('status');
    const read = searchParams.get('read');
    const search = searchParams.get('search')?.trim();
    const sort = searchParams.get('sort') || 'newest';

    const where: Prisma.ContactQueryWhereInput = {};
    if (status && status !== 'all') where.status = status;
    if (read === 'read') where.isRead = true;
    else if (read === 'unread') where.isRead = false;

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { subject: { contains: search } },
        { id: { contains: search } },
      ];
    }

    const orderBy: Prisma.ContactQueryOrderByWithRelationInput = sort === 'oldest'
      ? { createdAt: 'asc' }
      : { createdAt: 'desc' };

    const [queries, total, unreadTotal] = await Promise.all([
      db.contactQuery.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          property: { select: { id: true, title: true, city: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      db.contactQuery.count({ where }),
      db.contactQuery.count({ where: { isRead: false } }),
    ]);

    return NextResponse.json({
      queries,
      unreadTotal,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Admin contact queries error:', error);
    return NextResponse.json({ error: 'Failed to fetch queries' }, { status: 500 });
  }
}
