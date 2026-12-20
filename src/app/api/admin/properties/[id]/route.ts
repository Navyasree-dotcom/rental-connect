import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/admin-auth';

const LISTING_STATUSES = ['pending', 'approved', 'rejected'];
const AVAILABILITY_STATUSES = ['available', 'rented'];

/**
 * PATCH /api/admin/properties/[id] — admin property management:
 * edit listing fields, approve/reject the listing, change availability status.
 * Every action is recorded in the ActivityEvent audit log.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();

    const existing = await db.property.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // ---- Listing moderation (approve / reject) ----
    if (body.listingStatus !== undefined) {
      if (!LISTING_STATUSES.includes(body.listingStatus)) {
        return NextResponse.json(
          { error: 'listingStatus must be pending, approved or rejected' },
          { status: 400 }
        );
      }
      const updated = await db.property.update({
        where: { id },
        data: {
          listingStatus: body.listingStatus,
          rejectionReason:
            body.listingStatus === 'rejected' ? body.rejectionReason || null : null,
        },
        include: {
          owner: { select: { id: true, name: true, email: true } },
        },
      });

      await db.activityEvent.create({
        data: {
          type:
            body.listingStatus === 'approved'
              ? 'property_approved'
              : body.listingStatus === 'rejected'
                ? 'property_rejected'
                : 'property_updated',
          userId: session.userId,
          propertyId: id,
          metadata: JSON.stringify({
            adminAction: true,
            adminEmail: session.email,
            listingStatus: body.listingStatus,
            rejectionReason: body.rejectionReason || undefined,
            title: existing.title,
          }),
        },
      });

      return NextResponse.json(updated);
    }

    // ---- Availability status change ----
    if (body.status !== undefined) {
      if (!AVAILABILITY_STATUSES.includes(body.status)) {
        return NextResponse.json(
          { error: 'status must be available or rented' },
          { status: 400 }
        );
      }
      const updated = await db.property.update({
        where: { id },
        data: { status: body.status },
        include: {
          owner: { select: { id: true, name: true, email: true } },
        },
      });

      await db.activityEvent.create({
        data: {
          type: 'admin_property_status_changed',
          userId: session.userId,
          propertyId: id,
          metadata: JSON.stringify({
            adminAction: true,
            adminEmail: session.email,
            from: existing.status,
            to: body.status,
            title: existing.title,
          }),
        },
      });

      return NextResponse.json(updated);
    }

    // ---- Full field edit ----
    const editableFields = [
      'title', 'ownerName', 'phone', 'whatsapp', 'email', 'city', 'area',
      'address', 'rent', 'deposit', 'propertyType', 'bhkType', 'bathrooms',
      'furnishing', 'parking', 'description', 'availableFrom', 'images',
    ] as const;

    const data: Record<string, unknown> = {};
    const changedFields: string[] = [];
    for (const f of editableFields) {
      if (body[f] !== undefined) {
        data[f] = ['rent', 'deposit', 'bathrooms'].includes(f)
          ? body[f] === null || body[f] === '' ? null : Number(body[f])
          : f === 'whatsapp' || f === 'description' || f === 'availableFrom'
            ? body[f] || null
            : body[f];
        if (['rent', 'deposit'].includes(f) && data[f] === null) {
          return NextResponse.json({ error: `${f} cannot be empty` }, { status: 400 });
        }
        changedFields.push(f);
      }
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const updated = await db.property.update({
      where: { id },
      data,
      include: {
        owner: { select: { id: true, name: true, email: true } },
      },
    });

    await db.activityEvent.create({
      data: {
        type: 'admin_property_edited',
        userId: session.userId,
        propertyId: id,
        metadata: JSON.stringify({
          adminAction: true,
          adminEmail: session.email,
          updatedFields: changedFields,
          title: updated.title,
        }),
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Admin property PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update property' }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/properties/[id] — remove inappropriate or duplicate listings.
 * Recorded in the audit log.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await db.property.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Cascade: required relations must be cleaned up before the property row
    await db.favorite.deleteMany({ where: { propertyId: id } });
    await db.rating.deleteMany({ where: { propertyId: id } });
    await db.propertyView.deleteMany({ where: { propertyId: id } });
    await db.property.delete({ where: { id } });

    await db.activityEvent.create({
      data: {
        type: 'admin_property_deleted',
        userId: session.userId,
        propertyId: null,
        metadata: JSON.stringify({
          adminAction: true,
          adminEmail: session.email,
          title: existing.title,
          city: existing.city,
          ownerName: existing.ownerName,
        }),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin property DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete property' }, { status: 500 });
  }
}
