import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getActingUser } from '@/lib/session-auth';

// GET /api/ratings?propertyId=xxx
export async function GET(req: NextRequest) {
  const propertyId = req.nextUrl.searchParams.get('propertyId');
  if (!propertyId) {
    return NextResponse.json({ error: 'propertyId is required' }, { status: 400 });
  }

  try {
    const ratings = await db.rating.findMany({
      where: { propertyId },
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { name: true } } },
    });

    const result = ratings.map(r => ({
      id: r.id,
      userId: r.userId,
      propertyId: r.propertyId,
      stars: r.stars,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      userName: r.user.name,
    }));

    const all = await db.rating.findMany({ where: { propertyId }, select: { stars: true } });
    const avgRating = all.length > 0 ? Number((all.reduce((s, r) => s + r.stars, 0) / all.length).toFixed(1)) : 0;

    return NextResponse.json({ ratings: result, avgRating, ratingCount: all.length });
  } catch {
    return NextResponse.json({ error: 'Failed to load ratings.' }, { status: 500 });
  }
}

// POST /api/ratings
export async function POST(req: NextRequest) {
  try {
    const acting = await getActingUser();
    if (!acting) {
      return NextResponse.json({ error: 'Please log in to rate properties.' }, { status: 401 });
    }
    if (acting.role !== 'tenant') {
      return NextResponse.json({ error: 'Only tenant accounts can rate properties.' }, { status: 403 });
    }

    const body = await req.json();
    const { propertyId, stars, comment } = body;
    const userId = acting.userId;

    if (typeof propertyId !== 'string' || !propertyId.trim()) {
      return NextResponse.json({ error: 'propertyId is required.' }, { status: 400 });
    }
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return NextResponse.json({ error: 'Rating must be an integer from 1 to 5 stars.' }, { status: 400 });
    }
    if (comment !== undefined && comment !== null && (typeof comment !== 'string' || comment.length > 2000)) {
      return NextResponse.json({ error: 'Comment must be 2000 characters or fewer.' }, { status: 400 });
    }

    // The rated user is always derived from the verified session.
    // Only tenants can rate (not the owner of the property)
    const property = await db.property.findUnique({ where: { id: propertyId } });
    if (!property) {
      return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    }
    if (property.ownerId === userId) {
      return NextResponse.json({ error: 'You cannot rate your own property.' }, { status: 400 });
    }

    const rating = await db.rating.upsert({
      where: { userId_propertyId: { userId, propertyId } },
      update: { stars, comment: comment || null },
      create: { userId, propertyId, stars, comment: comment || null },
      include: { user: { select: { name: true } } },
    });

    // Recalculate average
    const all = await db.rating.findMany({ where: { propertyId }, select: { stars: true } });
    const avgRating = Number((all.reduce((s, r) => s + r.stars, 0) / all.length).toFixed(1));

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
      id: rating.id,
      userId: rating.userId,
      propertyId: rating.propertyId,
      stars: rating.stars,
      comment: rating.comment,
      createdAt: rating.createdAt.toISOString(),
      userName: rating.user.name,
      avgRating,
      ratingCount: all.length,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to submit rating. Please try again.' }, { status: 500 });
  }
}
