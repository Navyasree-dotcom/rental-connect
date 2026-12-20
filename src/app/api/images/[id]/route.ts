import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getActingUser } from '@/lib/session-auth';
import { extractImageIds } from '@/lib/image-storage';

/**
 * GET /api/images/[id] — serves an uploaded image straight from the database
 * with long-lived caching (ids never change, so the content is immutable).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const image = await db.uploadedImage.findUnique({ where: { id } });
    if (!image) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    return new Response(new Uint8Array(image.data), {
      status: 200,
      headers: {
        'Content-Type': image.mimeType,
        'Content-Length': String(image.size),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to load image' }, { status: 500 });
  }
}

/**
 * DELETE /api/images/[id] — frees storage for an uploaded image that the
 * owner removed before saving. An image is only deletable when it is NOT
 * referenced by any property (the "never delete referenced images" rule)
 * and the requester is the uploader or an administrator.
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getActingUser();
    if (!user) {
      return NextResponse.json({ error: 'Please log in to manage images.' }, { status: 401 });
    }

    const image = await db.uploadedImage.findUnique({ where: { id } });
    if (!image) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    // Uploader or admin only
    if (user.role !== 'admin' && image.ownerId && image.ownerId !== user.userId) {
      return NextResponse.json({ error: 'Not authorized to delete this image.' }, { status: 403 });
    }

    // Never delete an image that is referenced by any property
    const properties = await db.property.findMany({ select: { images: true } });
    for (const p of properties) {
      try {
        const arr = JSON.parse(p.images);
        if (Array.isArray(arr) && extractImageIds(arr).includes(id)) {
          return NextResponse.json(
            { error: 'Image is used by a property and cannot be deleted.' },
            { status: 409 }
          );
        }
      } catch { /* skip malformed */ }
    }

    await db.uploadedImage.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete image' }, { status: 500 });
  }
}
