import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { propertyId, userId, sessionId } = body;

    if (!propertyId) {
      return NextResponse.json({ error: 'propertyId is required' }, { status: 400 });
    }

    // Verify property exists
    const property = await db.property.findUnique({ where: { id: propertyId } });
    if (!property) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 });
    }

    // Deduplicate: don't record if same propertyId + (userId or sessionId) within last 30 minutes
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    let existingView;

    if (userId) {
      existingView = await db.propertyView.findFirst({
        where: {
          propertyId,
          userId,
          createdAt: { gte: thirtyMinutesAgo },
        },
      });
    } else if (sessionId) {
      existingView = await db.propertyView.findFirst({
        where: {
          propertyId,
          sessionId,
          createdAt: { gte: thirtyMinutesAgo },
        },
      });
    }

    if (existingView) {
      // Already viewed recently, skip creating new record
      return NextResponse.json({ recorded: false, reason: 'duplicate' });
    }

    // Create PropertyView record and increment property views count
    const [view] = await Promise.all([
      db.propertyView.create({
        data: {
          propertyId,
          userId: userId || null,
          sessionId: sessionId || null,
        },
      }),
      db.property.update({
        where: { id: propertyId },
        data: { views: { increment: 1 } },
      }),
    ]);

    // Create ActivityEvent
    await db.activityEvent.create({
      data: {
        type: 'property_view',
        userId: userId || null,
        propertyId,
        metadata: JSON.stringify({ viewId: view.id }),
      },
    });

    return NextResponse.json({ recorded: true, viewId: view.id }, { status: 201 });
  } catch (error) {
    console.error('Property view error:', error);
    return NextResponse.json({ error: 'Failed to record view' }, { status: 500 });
  }
}
