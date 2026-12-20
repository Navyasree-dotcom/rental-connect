import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getActingUser } from '@/lib/session-auth';

/**
 * Favorites are always scoped to the SIGNED SESSION user. The userId sent from
 * the browser is never trusted — a tenant can only ever read or modify their
 * own favorites, and only tenant accounts may modify them at all.
 */

export async function GET(req: NextRequest) {
  try {
    const acting = await getActingUser();
    if (!acting) {
      return NextResponse.json(
        { error: 'Please log in to view your favorites.' },
        { status: 401 }
      );
    }

    const favorites = await db.favorite.findMany({
      where: { userId: acting.userId },
      include: { property: true },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(favorites.map(f => f.property));
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const acting = await getActingUser();
    if (!acting) {
      return NextResponse.json(
        { error: 'Please log in to save favorites.' },
        { status: 401 }
      );
    }
    if (acting.role !== 'tenant') {
      return NextResponse.json(
        { error: 'Only tenant accounts can save favorites.' },
        { status: 403 }
      );
    }

    const { propertyId } = await req.json();
    if (!propertyId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

    // userId is taken from the session — matching any client-supplied value is
    // deliberately not required because it is simply ignored.
    const userId = acting.userId;

    const existing = await db.favorite.findUnique({ where: { userId_propertyId: { userId, propertyId } } });
    if (existing) {
      await db.favorite.delete({ where: { id: existing.id } });
      return NextResponse.json({ favorited: false });
    }

    await db.favorite.create({ data: { userId, propertyId } });

    // Create ActivityEvent for favorite added
    await db.activityEvent.create({
      data: {
        type: 'favorite_added',
        userId,
        propertyId,
        metadata: JSON.stringify({ action: 'add' }),
      },
    });

    return NextResponse.json({ favorited: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const acting = await getActingUser();
    if (!acting) {
      return NextResponse.json(
        { error: 'Please log in to manage favorites.' },
        { status: 401 }
      );
    }
    if (acting.role !== 'tenant') {
      return NextResponse.json(
        { error: 'Only tenant accounts can manage favorites.' },
        { status: 403 }
      );
    }

    const { propertyId } = await req.json();
    if (!propertyId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

    await db.favorite.deleteMany({ where: { userId: acting.userId, propertyId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
