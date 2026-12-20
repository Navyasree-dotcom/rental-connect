import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getActingUser } from '@/lib/session-auth';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: propertyId } = await params;
    const body = await req.json();
    const { stars, comment } = body;

    // Authorization: ratings are a tenant-only action and the rated user is
    // always taken from the signed session — never from the request body.
    const acting = await getActingUser();
    if (!acting) {
      return NextResponse.json(
        { error: 'Please log in as a tenant to rate properties.' },
        { status: 401 }
      );
    }
    if (acting.role !== 'tenant') {
      return NextResponse.json(
        { error: 'Only tenant accounts can rate properties.' },
        { status: 403 }
      );
    }
    const userId = acting.userId;

    if (!stars) {
      return NextResponse.json({ error: 'Stars are required.' }, { status: 400 });
    }
    if (stars < 1 || stars > 5) {
      return NextResponse.json({ error: 'Rating must be between 1 and 5.' }, { status: 400 });
    }

    const property = await db.property.findUnique({ where: { id: propertyId } });
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });

    // Owners cannot rate their own property
    if (property.ownerId === userId) {
      return NextResponse.json({ error: 'You cannot rate your own property.' }, { status: 403 });
    }

    const rating = await db.rating.upsert({
      where: { userId_propertyId: { userId, propertyId } },
      update: { stars, comment: comment || null },
      create: { userId, propertyId, stars, comment: comment || null },
    });

    // Return updated aggregate
    const agg = await db.rating.aggregate({
      where: { propertyId },
      _avg: { stars: true },
      _count: { stars: true },
    });

    // Create ActivityEvent for rating
    await db.activityEvent.create({
      data: {
        type: 'rating_added',
        userId,
        propertyId,
        metadata: JSON.stringify({ stars, comment: comment || null }),
      },
    });

    return NextResponse.json({
      rating,
      avgRating: agg._avg.stars ? Number(agg._avg.stars.toFixed(1)) : 0,
      ratingCount: agg._count.stars,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to submit rating.' }, { status: 500 });
  }
}
