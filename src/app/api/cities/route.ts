import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// Always read live counts from the database (never prerender at build time).
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cities = await db.property.groupBy({
      by: ['city'],
      where: { status: 'available', listingStatus: { not: 'rejected' } },
      _count: { city: true },
      orderBy: { _count: { city: 'desc' } },
    });
    return NextResponse.json(cities.map(c => ({ name: c.city, count: c._count.city })));
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}
