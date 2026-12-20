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
    const search = searchParams.get('search')?.trim();
    const type = searchParams.get('type');
    const city = searchParams.get('city');
    const status = searchParams.get('status');
    const minRent = searchParams.get('minRent');
    const maxRent = searchParams.get('maxRent');
    const sort = searchParams.get('sort') || 'newest';

    const where: Prisma.PropertyWhereInput = {};
    if (type) where.propertyType = type;
    if (city) where.city = city;
    if (status) where.status = status;
    if (minRent || maxRent) {
      where.rent = {
        ...(minRent ? { gte: Number(minRent) } : {}),
        ...(maxRent ? { lte: Number(maxRent) } : {}),
      };
    }
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { ownerName: { contains: search } },
        { city: { contains: search } },
      ];
    }

    const orderBy: Prisma.PropertyOrderByWithRelationInput = sort === 'oldest'
      ? { createdAt: 'asc' }
      : sort === 'rent_low'
      ? { rent: 'asc' }
      : sort === 'rent_high'
      ? { rent: 'desc' }
      : sort === 'views'
      ? { views: 'desc' }
      : { createdAt: 'desc' };

    const [properties, total] = await Promise.all([
      db.property.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          owner: { select: { id: true, name: true, email: true, phone: true } },
          _count: { select: { propertyViews: true } },
        },
      }),
      db.property.count({ where }),
    ]);

    const result = properties.map((p) => ({
      ...p,
      viewCount: p._count.propertyViews,
    }));

    return NextResponse.json({
      properties: result,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Admin properties error:', error);
    return NextResponse.json({ error: 'Failed to fetch properties' }, { status: 500 });
  }
}
