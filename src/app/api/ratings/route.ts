import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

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
    const body = await req.json();
    const { userId, propertyId, stars, comment } = body;

    if (!userId || !propertyId || !stars) {
      return NextResponse.json({ error: 'userId, propertyId, and stars are required.' }, { status: 400 });
    }
    if (stars < 1 || stars > 5) {
      return NextResponse.json({ error: 'Rating must be between 1 and 5 stars.' }, { status: 400 });
    }

    // Verify user exists
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) {
      return NextResponse.json({ error: 'User not found. Please log in again.' }, { status: 400 });
    }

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
