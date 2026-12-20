import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const [
      totalUsers,
      totalProperties,
      activeProperties,
      rentedProperties,
      totalViewsAgg,
      cities,
      totalContactQueries,
      newQueries,
      unresolvedQueries,
      totalPropertyViews,
      totalActivityEvents,
    ] = await Promise.all([
      db.user.count(),
      db.property.count(),
      db.property.count({ where: { status: 'available' } }),
      db.property.count({ where: { status: 'rented' } }),
      db.property.aggregate({ _sum: { views: true } }),
      db.property.findMany({ select: { city: true }, distinct: ['city'] }),
      db.contactQuery.count(),
      db.contactQuery.count({ where: { status: 'new' } }),
      db.contactQuery.count({ where: { status: { in: ['new', 'in_progress'] } } }),
      db.propertyView.count(),
      db.activityEvent.count(),
    ]);

    return NextResponse.json({
      totalUsers,
      totalProperties,
      totalCities: cities.length,
      activeProperties,
      rentedProperties,
      totalViews: totalViewsAgg._sum.views || 0,
      totalContactQueries,
      newQueries,
      unresolvedQueries,
      totalPropertyViews,
      totalActivityEvents,
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
