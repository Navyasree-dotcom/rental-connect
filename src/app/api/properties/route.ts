import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getActingUser } from '@/lib/session-auth';
import {
  MAX_IMAGES_PER_PROPERTY,
  isAcceptableImageRef,
  extractImageIds,
  stampImageOwnership,
} from '@/lib/image-storage';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const city = searchParams.get('city');
    const area = searchParams.get('area');
    const minRent = searchParams.get('minRent');
    const maxRent = searchParams.get('maxRent');
    const propertyType = searchParams.get('propertyType');
    const bhkType = searchParams.get('bhkType');
    const furnishing = searchParams.get('furnishing');
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const ownerId = searchParams.get('ownerId');
    const limit = searchParams.get('limit');
    const idsParam = searchParams.get('ids');

    const where: any = {};
    if (city) where.city = city;
    if (area) where.area = { contains: area };
    if (minRent) where.rent = { ...(where.rent || {}), gte: Number(minRent) };
    if (maxRent) where.rent = { ...(where.rent || {}), lte: Number(maxRent) };
    if (propertyType) where.propertyType = propertyType;
    if (bhkType) where.bhkType = bhkType;
    if (furnishing) where.furnishing = furnishing;
    if (status) where.status = status;
    if (ownerId) {
      const acting = await getActingUser();
      const canViewOwnerListings =
        acting?.role === 'admin' ||
        (acting?.role === 'owner' && acting.userId === ownerId);
      if (!canViewOwnerListings) {
        return NextResponse.json({ error: 'Not authorized to view these listings' }, { status: 403 });
      }
      where.ownerId = ownerId;
    }
    if (idsParam) {
      const ids = idsParam.split(',').filter(Boolean);
      if (ids.length > 0) where.id = { in: ids };
    }
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { area: { contains: search } },
        { city: { contains: search } },
        { address: { contains: search } },
      ];
    }

    // Only approved listings are visible publicly. An authenticated owner or
    // administrator using ownerId above may review moderated listings.
    if (!ownerId) {
      where.listingStatus = 'approved';
    }

    const query: any = { where, orderBy: { createdAt: 'desc' } };
    if (limit) query.take = Number(limit);

    const properties = await db.property.findMany(query);

    // Attach average rating to each property
    const withRatings = await Promise.all(properties.map(async (p) => {
      const agg = await db.rating.aggregate({
        where: { propertyId: p.id },
        _avg: { stars: true },
        _count: { stars: true },
      });
      return {
        ...p,
        avgRating: agg._avg.stars ? Number(agg._avg.stars.toFixed(1)) : 0,
        ratingCount: agg._count.stars,
      };
    }));

    return NextResponse.json(withRatings);
  } catch {
    return NextResponse.json({ error: 'Failed to fetch properties' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Authorization: property creation requires a signed session (owner or admin).
    // The session user is authoritative — the client-supplied ownerId is ignored
    // to prevent users creating properties under someone else's account.
    const sessionUser = await getActingUser();
    if (!sessionUser) {
      return NextResponse.json(
        { error: 'Your session has expired. Please log in again to continue.' },
        { status: 401 }
      );
    }
    // Role gate: only accounts whose DATABASE role is "owner" may create
    // listings. Tenants and admins are rejected here (admins manage listings
    // through the dedicated /api/admin/* endpoints instead).
    if (sessionUser.role !== 'owner') {
      return NextResponse.json(
        { error: 'Only property owner accounts can add listings.' },
        { status: 403 }
      );
    }
    const ownerId = sessionUser.userId;

    // Validate required fields server-side
    const required = ['title', 'city', 'area', 'address', 'rent', 'propertyType', 'ownerName', 'phone', 'email'];
    const missing = required.filter(f => !body[f] || (typeof body[f] === 'string' && !body[f].trim()));
    if (missing.length > 0) {
      return NextResponse.json({ error: `Missing required fields: ${missing.join(', ')}` }, { status: 400 });
    }

    // Validate owner exists in database
    const owner = await db.user.findUnique({ where: { id: ownerId } });
    if (!owner) {
      return NextResponse.json(
        { error: 'Owner account not found. Please login again.' },
        { status: 401 }
      );
    }

    // Validate rent is positive
    if (Number(body.rent) <= 0) {
      return NextResponse.json({ error: 'Rent must be greater than 0.' }, { status: 400 });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    // Validate phone (at least 10 digits)
    const phoneDigits = body.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      return NextResponse.json({ error: 'Please enter a valid phone number (min 10 digits).' }, { status: 400 });
    }

    // Validate the images payload: an array of image references (uploaded
    // /api/images/{id} entries or legacy absolute http(s) URLs). Anything
    // else is rejected so arbitrary paths/HTML can never enter the record.
    let imageList: string[] = [];
    try {
      const parsed = typeof body.images === 'string' ? JSON.parse(body.images) : body.images;
      if (Array.isArray(parsed)) imageList = parsed.map((s: unknown) => String(s).trim()).filter(Boolean);
    } catch {
      return NextResponse.json({ error: 'Invalid image data. Please re-select your images.' }, { status: 400 });
    }
    if (imageList.length === 0) {
      return NextResponse.json({ error: 'Please upload at least one property image.' }, { status: 400 });
    }
    if (imageList.length > MAX_IMAGES_PER_PROPERTY) {
      return NextResponse.json(
        { error: `A property can have at most ${MAX_IMAGES_PER_PROPERTY} images.` },
        { status: 400 }
      );
    }
    if (imageList.some(u => !isAcceptableImageRef(u))) {
      return NextResponse.json({ error: 'Invalid image reference detected. Please re-select your images.' }, { status: 400 });
    }

    const property = await db.property.create({
      data: {
        title: body.title.trim(),
        ownerName: body.ownerName.trim(),
        phone: body.phone.trim(),
        whatsapp: body.whatsapp?.trim() || null,
        email: body.email.trim(),
        city: body.city.trim(),
        area: body.area.trim(),
        address: body.address.trim(),
        rent: Number(body.rent),
        deposit: body.deposit ? Number(body.deposit) : null,
        propertyType: body.propertyType,
        bhkType: body.bhkType?.trim() || null,
        bathrooms: Number(body.bathrooms) || 1,
        furnishing: body.furnishing || 'unfurnished',
        parking: body.parking || 'none',
        description: body.description?.trim() || null,
        availableFrom: body.availableFrom || null,
        images: JSON.stringify(imageList),
        status: 'available',
        ownerId,
      },
    });

    // Associate every uploaded image referenced by this property with the
    // property record (the owner association was stamped at upload time).
    await stampImageOwnership(extractImageIds(imageList), property.id);

    // Create ActivityEvent for property creation
    await db.activityEvent.create({
      data: {
        type: 'property_created',
        userId: ownerId,
        propertyId: property.id,
        metadata: JSON.stringify({ title: body.title.trim(), city: body.city.trim() }),
      },
    });

    return NextResponse.json(property, { status: 201 });
  } catch (e: any) {
    // Never expose database errors to users
    console.error('[Property Create Error]', e.message);
    return NextResponse.json(
      { error: 'Unable to add property. Please ensure you are logged in as an owner and try again.' },
      { status: 500 }
    );
  }
}
