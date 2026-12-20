import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: propertyId } = await params;
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    const ratings = await db.rating.findMany({
      where: { propertyId },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = ratings.map(r => ({
      id: r.id,
      userId: r.userId,
      propertyId: r.propertyId,
      stars: r.stars,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      userName: r.user.name,
    }));

    // Find current user's rating if provided
    let userRating: { stars: number; comment: string | null } | null = null;
    if (userId) {
      const existing = ratings.find(r => r.userId === userId);
      if (existing) {
        userRating = { stars: existing.stars, comment: existing.comment };
      }
    }

    return NextResponse.json({ ratings: formatted, userRating });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch ratings.' }, { status: 500 });
  }
}