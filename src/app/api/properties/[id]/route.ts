import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getActingUser } from '@/lib/session-auth';
import {
  MAX_IMAGES_PER_PROPERTY,
  isAcceptableImageRef,
  extractImageIds,
  stampImageOwnership,
  deleteUnreferencedImages,
} from '@/lib/image-storage';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const property = await db.property.findUnique({ where: { id }, include: { owner: true } });
    if (!property) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Only approved listings are public. Non-approved listings are visible
    // only to their owner and administrators.
    if (property.listingStatus !== 'approved') {
      const acting = await getActingUser();
      const allowed =
        acting?.role === 'admin' ||
        (acting?.role === 'owner' && acting.userId === property.ownerId);
      if (!allowed) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
    }

    // Note: view counting is handled by POST /api/property-views

    // Attach rating summary
    const agg = await db.rating.aggregate({
      where: { propertyId: id },
      _avg: { stars: true },
      _count: { stars: true },
    });

    // Strip the owner's password hash — never expose credentials
    const { owner, ...rest } = property;
    const safeOwner = owner ? { ...owner, password: undefined } : undefined;

    return NextResponse.json({
      ...rest,
      owner: safeOwner,
      avgRating: agg._avg.stars ? Number(agg._avg.stars.toFixed(1)) : 0,
      ratingCount: agg._count.stars,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch property' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();

    const existing = await db.property.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Authorization: administrators and the property's owner only
    const user = await getActingUser();
    const isAdmin = user?.role === 'admin';
    const isOwner = !!user && user.userId === existing.ownerId;
    if (!user || (!isAdmin && !isOwner)) {
      return NextResponse.json(
        { error: 'Not authorized to edit this property' },
        { status: 403 }
      );
    }

    // Image update validation + orphan cleanup: dropped uploads are removed
    // from storage only when no other property references them.
    let droppedIds: string[] = [];
    if (body.images !== undefined) {
      let newImages: string[] = [];
      try {
        const parsed = typeof body.images === 'string' ? JSON.parse(body.images) : body.images;
        if (Array.isArray(parsed)) newImages = parsed.map((s: unknown) => String(s).trim()).filter(Boolean);
      } catch {
        return NextResponse.json({ error: 'Invalid image data. Please re-select your images.' }, { status: 400 });
      }
      if (newImages.length > MAX_IMAGES_PER_PROPERTY) {
        return NextResponse.json(
          { error: `A property can have at most ${MAX_IMAGES_PER_PROPERTY} images.` },
          { status: 400 }
        );
      }
      if (newImages.some(u => !isAcceptableImageRef(u))) {
        return NextResponse.json({ error: 'Invalid image reference detected. Please re-select your images.' }, { status: 400 });
      }
      body.images = JSON.stringify(newImages);

      let previousIds: string[] = [];
      try {
        const prev = JSON.parse(existing.images);
        if (Array.isArray(prev)) previousIds = extractImageIds(prev);
      } catch { /* keep empty */ }
      const newIds = extractImageIds(newImages);
      droppedIds = previousIds.filter(pid => !newIds.includes(pid));
    }

    const property = await db.property.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.ownerName !== undefined && { ownerName: body.ownerName }),
        ...(body.phone !== undefined && { phone: body.phone }),
        ...(body.whatsapp !== undefined && { whatsapp: body.whatsapp || null }),
        ...(body.email !== undefined && { email: body.email }),
        ...(body.city !== undefined && { city: body.city }),
        ...(body.area !== undefined && { area: body.area }),
        ...(body.address !== undefined && { address: body.address }),
        ...(body.rent !== undefined && { rent: body.rent }),
        ...(body.deposit !== undefined && { deposit: body.deposit || null }),
        ...(body.propertyType !== undefined && { propertyType: body.propertyType }),
        ...(body.bhkType !== undefined && { bhkType: body.bhkType || null }),
        ...(body.bathrooms !== undefined && { bathrooms: body.bathrooms }),
        ...(body.furnishing !== undefined && { furnishing: body.furnishing }),
        ...(body.parking !== undefined && { parking: body.parking }),
        ...(body.description !== undefined && { description: body.description || null }),
        ...(body.availableFrom !== undefined && { availableFrom: body.availableFrom || null }),
        ...(body.images !== undefined && { images: body.images }),
        ...(body.status !== undefined && { status: body.status }),
      },
    });

    // Associate newly referenced uploads with this property, then remove
    // storage rows that are no longer referenced by ANY property.
    if (body.images !== undefined) {
      await stampImageOwnership(extractImageIds(JSON.parse(property.images)), id);
      await deleteUnreferencedImages(droppedIds);
    }

    // Create ActivityEvent for property update
    await db.activityEvent.create({
      data: {
        type: 'property_updated',
        userId: user.userId,
        propertyId: id,
        metadata: JSON.stringify({ updatedFields: Object.keys(body) }),
      },
    });

    return NextResponse.json(property);
  } catch (e: any) {
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    const existing = await db.property.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Authorization: administrators and the property's owner only
    const user = await getActingUser();
    const isAdmin = user?.role === 'admin';
    const isOwner = !!user && user.userId === existing.ownerId;
    if (!user || (!isAdmin && !isOwner)) {
      return NextResponse.json(
        { error: 'Not authorized to delete this property' },
        { status: 403 }
      );
    }

    // Cascade: required relations must be cleaned up before the property row
    // (optional relations like ActivityEvent / ContactQuery are set to NULL)
    await db.favorite.deleteMany({ where: { propertyId: id } });
    await db.rating.deleteMany({ where: { propertyId: id } });
    await db.propertyView.deleteMany({ where: { propertyId: id } });
    await db.property.delete({ where: { id } });

    // Free image storage: the deleted property's uploads are removed from
    // the database unless another property still references them.
    try {
      const prev = JSON.parse(existing.images);
      if (Array.isArray(prev)) await deleteUnreferencedImages(extractImageIds(prev));
    } catch { /* nothing to clean */ }

    await db.activityEvent.create({
      data: {
        type: 'property_deleted',
        userId: user.userId,
        propertyId: null,
        metadata: JSON.stringify({ title: existing.title, city: existing.city }),
      },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 });
  }
}
