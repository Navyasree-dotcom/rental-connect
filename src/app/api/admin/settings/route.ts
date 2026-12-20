import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

const VIEW_RETENTION_KEY = 'view_retention_days';
const DEFAULT_RETENTION = 180;

/** GET /api/admin/settings — platform settings + usage summary. */
export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const [setting, viewCount, oldestView, activityCount] = await Promise.all([
      db.setting.findUnique({ where: { key: VIEW_RETENTION_KEY } }),
      db.propertyView.count(),
      db.propertyView.findFirst({ orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
      db.activityEvent.count(),
    ]);

    return NextResponse.json({
      settings: {
        viewRetentionDays: setting ? parseInt(setting.value) : DEFAULT_RETENTION,
      },
      usage: {
        totalViewRecords: viewCount,
        oldestViewRecord: oldestView?.createdAt || null,
        totalActivityRecords: activityCount,
      },
    });
  } catch (error) {
    console.error('Admin settings GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

/** PATCH /api/admin/settings — update retention settings (audited). */
export async function PATCH(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const days = Number(body.viewRetentionDays);
    if (!Number.isFinite(days) || days < 7 || days > 3650) {
      return NextResponse.json(
        { error: 'viewRetentionDays must be between 7 and 3650' },
        { status: 400 }
      );
    }

    await db.setting.upsert({
      where: { key: VIEW_RETENTION_KEY },
      update: { value: String(Math.round(days)) },
      create: { key: VIEW_RETENTION_KEY, value: String(Math.round(days)) },
    });

    await db.activityEvent.create({
      data: {
        type: 'admin_settings_updated',
        userId: session.userId,
        metadata: JSON.stringify({
          adminAction: true,
          adminEmail: session.email,
          changes: { viewRetentionDays: Math.round(days) },
        }),
      },
    });

    return NextResponse.json({ settings: { viewRetentionDays: Math.round(days) } });
  } catch (error) {
    console.error('Admin settings PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
