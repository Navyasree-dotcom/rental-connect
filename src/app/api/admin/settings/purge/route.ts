import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

/**
 * POST /api/admin/settings/purge — privacy retention control.
 * Deletes property-view records (and their related property_view activity events)
 * older than the configured retention window. Audited in the activity log.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const setting = await db.setting.findUnique({ where: { key: 'view_retention_days' } });
    const days = Number(body.days) || (setting ? parseInt(setting.value) : 180);
    if (!Number.isFinite(days) || days < 1) {
      return NextResponse.json({ error: 'Invalid retention window' }, { status: 400 });
    }

    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [viewsDeleted, eventsDeleted] = await Promise.all([
      db.propertyView.deleteMany({ where: { createdAt: { lt: cutoff } } }),
      db.activityEvent.deleteMany({
        where: { type: 'property_view', createdAt: { lt: cutoff } },
      }),
    ]);

    await db.activityEvent.create({
      data: {
        type: 'admin_data_purge',
        userId: session.userId,
        metadata: JSON.stringify({
          adminAction: true,
          adminEmail: session.email,
          retentionDays: days,
          viewsDeleted: viewsDeleted.count,
          eventsDeleted: eventsDeleted.count,
        }),
      },
    });

    return NextResponse.json({
      purged: true,
      cutoff: cutoff.toISOString(),
      viewsDeleted: viewsDeleted.count,
      eventsDeleted: eventsDeleted.count,
    });
  } catch (error) {
    console.error('Admin purge error:', error);
    return NextResponse.json({ error: 'Failed to purge old records' }, { status: 500 });
  }
}
