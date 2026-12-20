import { db } from '@/lib/db';

/* ------------------------------------------------------------------ */
/*  Shared image-storage helpers for property images.                  */
/*                                                                     */
/*  Storage strategy: images are stored as bytes in the UploadedImage  */
/*  table of the project database (SQLite locally / Turso in           */
/*  production). This is persistent storage — rows survive restarts,   */
/*  refreshes and re-logins, and are served through /api/images/[id].  */
/*  It matches the existing DB-backed architecture (no extra storage   */
/*  service needed) and works identically on the Z.ai preview and on   */
/*  Vercel (where the database is the hosted Turso instance).          */
/* ------------------------------------------------------------------ */

/** Formats accepted for property photos (matches the owner-facing UI). */
export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Per-file upload limit. 4 MB keeps every request under the ~4.5 MB
 * serverless request-body limit enforced by Vercel, so the exact same
 * code path works in the preview and in production deployments.
 */
export const MAX_IMAGE_SIZE = 4 * 1024 * 1024; // 4 MB

/** At least 10 images per property must be possible (spec) — cap at 15. */
export const MAX_IMAGES_PER_PROPERTY = 15;

/**
 * Validates the real content of an uploaded file against its declared
 * MIME type using magic bytes. Browsers set File.type from the file
 * extension, which is client-controlled — sniffing the first bytes is
 * the server-side source of truth.
 */
export function sniffImageType(bytes: Buffer): string | null {
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes.length > 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * Builds a safe, unique filename: strips any path components and unsafe
 * characters from the original name, keeps a readable base, and appends
 * a cuid-style unique suffix with the correct extension. The original
 * extension is never trusted — the sniffed MIME type decides it.
 */
export function buildSafeFilename(originalName: string, mimeType: string): string {
  const ext = ALLOWED_IMAGE_TYPES[mimeType] || 'bin';
  const base = (originalName || 'property-image')
    .split(/[\\/]/).pop()! // drop any path components
    .replace(/\.[^.]*$/, '') // drop original extension
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-') // safe characters only
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'property-image';
  const unique = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${base}-${unique}.${ext}`;
}

/**
 * Extracts UploadedImage ids from an images array. Property image
 * references are either "/api/images/{id}" (uploaded files) or plain
 * https?:// URLs (legacy records).
 */
export function extractImageIds(images: string[]): string[] {
  const ids: string[] = [];
  for (const url of images) {
    const match = /^\/api\/images\/([a-z0-9]+)$/i.exec(url.trim());
    if (match) ids.push(match[1]);
  }
  return ids;
}

/** True when the string is a reference we accept in property.images. */
export function isAcceptableImageRef(url: string): boolean {
  const u = url.trim();
  if (/^\/api\/images\/[a-z0-9]+$/i.test(u)) return true;
  try {
    const parsed = new URL(u);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Removes DB-stored images that are no longer referenced by ANY property.
 * Called after a property update/delete with the list of image ids that
 * were just dropped from this property — an id still used by another
 * property (or unknown) is never deleted.
 */
export async function deleteUnreferencedImages(droppedIds: string[]): Promise<number> {
  const candidates = droppedIds.filter(Boolean);
  if (candidates.length === 0) return 0;

  // Collect every image reference currently used by any property
  const properties = await db.property.findMany({ select: { images: true } });
  const referenced = new Set<string>();
  for (const p of properties) {
    try {
      const arr = JSON.parse(p.images);
      if (Array.isArray(arr)) extractImageIds(arr).forEach(id => referenced.add(id));
    } catch { /* skip malformed */ }
  }

  const orphanIds = candidates.filter(id => !referenced.has(id));
  if (orphanIds.length === 0) return 0;

  const result = await db.uploadedImage.deleteMany({
    where: { id: { in: orphanIds } },
  });
  return result.count;
}

/**
 * Stamps UploadedImage rows with the property that now references them
 * (association requirement: every uploaded image is tied to its property
 * and the authenticated owner who uploaded it).
 */
export async function stampImageOwnership(imageIds: string[], propertyId: string) {
  if (imageIds.length === 0) return;
  await db.uploadedImage.updateMany({
    where: { id: { in: imageIds } },
    data: { propertyId },
  });
}
