import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Fetch all dashboard data in parallel
    const [
      totalUsers,
      totalOwners,
      totalSeekers,
      totalAdmins,
      activeUsers,
      deactivatedUsers,
      totalProperties,
      activeProperties,
      rentedProperties,
      pendingProperties,
      rejectedProperties,
      totalViewsAgg,
      totalContactQueries,
      newQueries,
      unreadQueries,
      unresolvedQueries,
      totalPropertyViews,
      totalActivityEvents,
      totalLogins,
      tenantLogins,
      ownerLogins,
      recentQueries,
      recentProperties,
      recentActivity,
      recentUsers,
    ] = await Promise.all([
      db.user.count(),
      db.user.count({ where: { role: 'owner' } }),
      db.user.count({ where: { role: 'tenant' } }),
      db.user.count({ where: { role: 'admin' } }),
      db.user.count({ where: { status: 'active' } }),
      db.user.count({ where: { status: 'deactivated' } }),
      db.property.count(),
      db.property.count({ where: { status: 'available' } }),
      db.property.count({ where: { status: 'rented' } }),
      db.property.count({ where: { listingStatus: 'pending' } }),
      db.property.count({ where: { listingStatus: 'rejected' } }),
      db.property.aggregate({ _sum: { views: true } }),
      db.contactQuery.count(),
      db.contactQuery.count({ where: { status: 'new' } }),
      db.contactQuery.count({ where: { isRead: false } }),
      db.contactQuery.count({ where: { status: { in: ['new', 'in_progress'] } } }),
      db.propertyView.count(),
      db.activityEvent.count(),
      db.loginEvent.count(),
      db.loginEvent.count({ where: { role: 'tenant' } }),
      db.loginEvent.count({ where: { role: 'owner' } }),
      // Recent queries
      db.contactQuery.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          property: { select: { id: true, title: true, city: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      // Recent properties (property addition tracking)
      db.property.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          owner: { select: { id: true, name: true, email: true } },
        },
      }),
      // Recent activity
      db.activityEvent.findMany({
        take: 12,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          property: { select: { id: true, title: true, city: true } },
        },
      }),
      // Recent user registrations
      db.user.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
      }),
    ]);

    // Most viewed properties
    const mostViewedProperties = await db.property.findMany({
      take: 5,
      orderBy: { views: 'desc' },
      select: { id: true, title: true, city: true, views: true, status: true },
    });

    const stats = {
      totalUsers,
      totalOwners,
      totalSeekers,
      totalAdmins,
      activeUsers,
      deactivatedUsers,
      totalProperties,
      activeProperties,
      rentedProperties,
      pendingProperties,
      rejectedProperties,
      totalViews: totalViewsAgg._sum.views || 0,
      totalContactQueries,
      newQueries,
      unreadQueries,
      unresolvedQueries,
      totalPropertyViews,
      totalActivityEvents,
      totalLogins,
      tenantLogins,
      ownerLogins,
    };

    return NextResponse.json({
      stats,
      recentQueries,
      recentProperties,
      mostViewedProperties,
      recentActivity,
      recentUsers,
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 });
  }
}
