import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getActingUser } from '@/lib/session-auth';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE,
  sniffImageType,
  buildSafeFilename,
} from '@/lib/image-storage';

/**
 * POST /api/upload — accepts multipart/form-data with a `file` field,
 * validates the image server-side (declared type + real magic bytes),
 * stores the bytes in the project database (persistent storage) and
 * returns its serving URL. Works on Vercel without any external service.
 */
export async function POST(req: NextRequest) {
  try {
    // Only owners and administrators can upload images (used for property
    // listings). Tenant accounts are rejected — uploading is an owner-only
    // capability tied to listing management.
    const user = await getActingUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Your session has expired. Please log in again to upload images.' },
        { status: 401 }
      );
    }
    if (user.role !== 'owner' && user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only property owner accounts can upload images.' },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: 'No file received. Please choose an image from your device and try again.' },
        { status: 400 }
      );
    }

    const mimeType = (file.type || '').toLowerCase();
    if (!ALLOWED_IMAGE_TYPES[mimeType]) {
      return NextResponse.json(
        { error: 'Unsupported format. Property images must be JPG, JPEG, PNG or WEBP.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: `"${file.name}" is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum size is 4 MB per image.` },
        { status: 400 }
      );
    }
    if (file.size === 0) {
      return NextResponse.json(
        { error: `"${file.name}" is empty. Please choose a valid image file.` },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());

    // Content-based validation: the declared MIME type is client-controlled,
    // so verify the actual file signature before accepting the upload.
    const sniffed = sniffImageType(bytes);
    if (!sniffed || sniffed !== mimeType) {
      return NextResponse.json(
        { error: `"${file.name}" is not a valid JPG, PNG or WEBP image. Please re-save it and try again.` },
        { status: 400 }
      );
    }

    // Safe unique filename generated server-side (original name sanitized,
    // extension derived from the verified content type).
    const safeName = buildSafeFilename(file.name, sniffed);

    const record = await db.uploadedImage.create({
      data: {
        filename: safeName,
        mimeType: sniffed,
        size: bytes.length,
        data: bytes,
        ownerId: user.userId, // associate the upload with the authenticated owner
      },
    });

    return NextResponse.json(
      {
        url: `/api/images/${record.id}`,
        filename: record.filename,
        originalName: file.name.slice(0, 200),
        size: record.size,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: 'Failed to upload image. Please check your connection and try again.' },
      { status: 500 }
    );
  }
}
