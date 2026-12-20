'use client';

import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Upload, X, Loader2, ImageIcon, Star, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/store';

/* ------------------------------------------------------------------ */
/*  PropertyImageUploader                                              */
/*                                                                     */
/*  Shared image management UI for the Add Property and Edit Property  */
/*  forms. Replaces the old manual "paste image URLs" inputs with real */
/*  local file uploads: laptop file picker, multi-select (up to 15),   */
/*  thumbnails with filenames, per-image remove, primary image choice  */
/*  and a clear upload progress indicator.                             */
/*                                                                     */
/*  Files are uploaded immediately to POST /api/upload which stores    */
/*  them in the project database (persistent storage) and returns a    */
/*  permanent /api/images/{id} reference — browser object URLs or local */
/*  paths are never stored.                                            */
/*                                                                     */
/*  State flow: this component never keeps the authoritative image     */
/*  list. It calls onAdd/onRemove/onSetPrimary and the parent updates  */
/*  its state with FUNCTIONAL updates (setImages(prev => ...)), so a   */
/*  slow upload can never clobber newer list state and uploaded images */
/*  can never silently disappear after the progress bar reaches 100%.  */
/* ------------------------------------------------------------------ */

export interface PropertyImageItem {
  /** Permanent serving URL ("/api/images/{id}" for uploads). */
  url: string;
  /** Display name (original laptop filename, or stored filename). */
  name: string;
  /** True when uploaded in this session (not yet saved with the property). */
  isNew?: boolean;
  /** Human-readable size label, e.g. "1.2 MB". */
  sizeLabel?: string;
}

// Must match the server-side limits in src/lib/image-storage.ts
const MAX_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB per image
const MAX_IMAGES = 15; // "at least 10 images per property" — capped at 15
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

interface PropertyImageUploaderProps {
  images: PropertyImageItem[];
  /** Append one uploaded image — parent must update state functionally. */
  onAdd: (item: PropertyImageItem) => void;
  /** Remove this exact image (identity-based — safe under React batching). */
  onRemove: (item: PropertyImageItem) => void;
  /** Move this exact image to position 0 (primary photo). */
  onSetPrimary: (item: PropertyImageItem) => void;
  disabled?: boolean;
  /** Error message to show under the uploader (e.g. "at least one image"). */
  error?: string | null;
}

interface UploadFailure {
  name: string;
  reason: string;
}

export function PropertyImageUploader({
  images,
  onAdd,
  onRemove,
  onSetPrimary,
  disabled,
  error,
}: PropertyImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0); // 0-100 for the current batch
  const [progressLabel, setProgressLabel] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [failures, setFailures] = useState<UploadFailure[]>([]);

  // Refs mirror the latest values so async upload loops never act on stale
  // closures (the classic cause of "uploaded but never appears" bugs).
  const imagesCountRef = useRef(images.length);
  imagesCountRef.current = images.length;
  const uploadingRef = useRef(false);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  /* ---- Upload one file with real progress reporting (XHR) ---- */
  const uploadOne = useCallback((file: File): Promise<{ url: string; filename: string } | null> => {
    return new Promise(resolve => {
      const fd = new FormData();
      fd.append('file', file);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload');

      // Bearer fallback for contexts where cookie storage is blocked
      // (embedded preview iframes) — mirrors src/lib/api.ts.
      const user = useAuthStore.getState().user;
      const token = user?.adminToken || user?.sessionToken;
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = e => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);
          setProgress(pct);
          setProgressLabel(`Uploading ${file.name} — ${pct}%`);
        }
      };
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && data.url) {
            resolve({ url: data.url, filename: data.originalName || file.name });
          } else {
            toast.error(data.error || `Failed to upload ${file.name}`);
            resolve(null);
          }
        } catch {
          toast.error(`Unexpected server response while uploading ${file.name}`);
          resolve(null);
        }
      };
      xhr.onerror = () => {
        toast.error(`Network error while uploading ${file.name}`);
        resolve(null);
      };
      xhr.send(fd);
    });
  }, []);

  /* ---- Validate + upload a batch of selected files ---- */
  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      // Read live values from refs — never stale closure copies
      if (disabledRef.current || uploadingRef.current) return;

      const files = Array.from(fileList);
      setFailures([]);

      const rejected: UploadFailure[] = [];
      const valid: File[] = [];
      for (const f of files) {
        const okType = ACCEPTED.includes((f.type || '').toLowerCase()) ||
          /\.(jpe?g|png|webp)$/i.test(f.name);
        if (!okType) rejected.push({ name: f.name, reason: 'not a JPG, PNG or WEBP file' });
        else if (f.size > MAX_SIZE_BYTES) rejected.push({ name: f.name, reason: 'larger than 4 MB' });
        else if (f.size === 0) rejected.push({ name: f.name, reason: 'empty file' });
        else valid.push(f);
      }

      const remaining = MAX_IMAGES - imagesCountRef.current;
      if (remaining <= 0) {
        setFailures(rejected);
        toast.error(`You can attach up to ${MAX_IMAGES} images per property.`);
        return;
      }

      const batch = valid.slice(0, remaining);
      if (valid.length > remaining) {
        rejected.push({ name: `${valid.length - remaining} file(s)`, reason: `the limit is ${MAX_IMAGES} images per property` });
      }

      // Surface every rejected file inline so the reason is always visible
      if (rejected.length > 0) {
        setFailures(rejected);
        toast.error(`Skipped ${rejected.length} file${rejected.length > 1 ? 's' : ''}: ${rejected[0].name}${rejected.length > 1 ? ' +more' : ''}`);
      }
      if (batch.length === 0) return;

      uploadingRef.current = true;
      setUploading(true);
      setProgress(0);
      setProgressLabel(`Uploading ${batch.length} image${batch.length > 1 ? 's' : ''}…`);

      let uploadedCount = 0;
      for (let i = 0; i < batch.length; i++) {
        setProgressLabel(`Uploading image ${i + 1} of ${batch.length} — ${batch[i].name}`);
        const result = await uploadOne(batch[i]);
        if (result) {
          // Functional parent update — the item can never be lost to a
          // stale state overwrite, whatever else changed meanwhile.
          onAdd({
            url: result.url,
            name: result.filename,
            isNew: true,
            sizeLabel: formatSize(batch[i].size),
          });
          uploadedCount++;
        } else {
          setFailures(prev => [...prev, { name: batch[i].name, reason: 'upload failed — see message above' }]);
        }
        setProgress(Math.round(((i + 1) / batch.length) * 100));
      }

      if (uploadedCount > 0) {
        toast.success(`${uploadedCount} image${uploadedCount > 1 ? 's' : ''} uploaded.`);
      }
      uploadingRef.current = false;
      setUploading(false);
      setProgress(0);
      setProgressLabel('');
    },
    [onAdd, uploadOne]
  );

  /* ---- Remove one image ---- */
  const handleRemove = useCallback(
    (item: PropertyImageItem) => {
      // Identity-based removal: immune to index shifts when multiple
      // removals land in the same render batch.
      onRemove(item);

      // Free storage for uploads removed before saving — the server refuses
      // deletion if any property still references the image.
      if (item.url.startsWith('/api/images/')) {
        const user = useAuthStore.getState().user;
        const token = user?.adminToken || user?.sessionToken;
        fetch(item.url, { method: 'DELETE', headers: token ? { Authorization: `Bearer ${token}` } : undefined })
          .catch(() => { /* best-effort cleanup */ });
      }
    },
    [onRemove]
  );

  /* ---- Set an image as the primary (first) photo ---- */
  const handleSetPrimary = useCallback(
    (item: PropertyImageItem) => {
      onSetPrimary(item);
    },
    [onSetPrimary]
  );

  return (
    <div>
      {/* Select from laptop — hidden native input + professional button */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={e => {
          if (e.target.files?.length) {
            const files = e.target.files;
            handleFiles(files);
          }
          e.target.value = '';
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <Button
          type="button"
          disabled={disabled || uploading}
          onClick={() => fileInputRef.current?.click()}
          className="bg-primary hover:bg-primary/90"
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Upload className="w-4 h-4 mr-2" />
          )}
          Upload Property Images
        </Button>
        <p className="text-xs text-muted-foreground sm:ml-2">
          JPG, JPEG, PNG or WEBP — up to 4 MB each, max {MAX_IMAGES} images. Select multiple files at once.
        </p>
      </div>

      {/* Drop zone */}
      <div
        className={cn(
          'mt-3 relative border-2 border-dashed rounded-xl p-6 text-center transition-colors cursor-pointer',
          dragOver
            ? 'border-primary bg-primary/5'
            : error
              ? 'border-destructive'
              : 'border-border hover:border-primary/50 hover:bg-muted/30',
          (uploading || disabled) && 'pointer-events-none opacity-60'
        )}
        onClick={() => !uploading && !disabled && fileInputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files);
        }}
      >
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <ImageIcon className="w-6 h-6 text-primary" />
          </div>
          <p className="text-sm font-medium">Click to browse your laptop or drag &amp; drop images here</p>
          <p className="text-xs text-muted-foreground mt-1">Choose photos directly from your folders — no image URLs needed.</p>
        </div>
      </div>

      {/* Upload progress indicator */}
      {uploading && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
            <span>{progressLabel}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Failed files — always visible inline, never just a fleeting toast */}
      {failures.length > 0 && (
        <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2.5">
          <p className="text-xs font-medium text-destructive flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            {failures.length} file{failures.length > 1 ? 's' : ''} could not be added:
          </p>
          <ul className="mt-1.5 space-y-1">
            {failures.slice(0, 4).map((f, i) => (
              <li key={i} className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{f.name}</span> — {f.reason}
              </li>
            ))}
            {failures.length > 4 && (
              <li className="text-xs text-muted-foreground">and {failures.length - 4} more…</li>
            )}
          </ul>
        </div>
      )}

      {/* Count + previews */}
      <p className={cn('mt-3 text-sm', error ? 'text-destructive' : 'text-muted-foreground')} id="image-count">
        {images.length === 0
          ? 'No images selected yet — the first image will be used as the main photo.'
          : `${images.length} image${images.length > 1 ? 's' : ''} selected${images.length > 1 ? ' · the first image is used as the main photo' : ''}`}
      </p>
      {error && (
        <p className="text-xs text-destructive mt-1 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5" />{error}
        </p>
      )}

      {images.length > 0 && (
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {images.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className={cn(
                'relative group rounded-lg overflow-hidden bg-muted border',
                idx === 0 ? 'border-primary ring-1 ring-primary' : 'border-border'
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={img.name || `Property image ${idx + 1}`}
                className="w-full aspect-square object-cover"
              />
              <button
                type="button"
                onClick={() => handleRemove(img)}
                disabled={disabled || uploading}
                title="Remove this image"
                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-destructive transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
              {idx === 0 ? (
                <span className="absolute top-1.5 left-1.5 flex items-center gap-1 bg-primary text-primary-foreground text-[10px] font-medium px-2 py-0.5 rounded-full">
                  <Star className="w-3 h-3" /> Main photo
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSetPrimary(img)}
                  disabled={disabled || uploading}
                  title="Set as main photo"
                  className="absolute top-1.5 left-1.5 flex items-center gap-1 bg-black/60 text-white text-[10px] font-medium px-2 py-0.5 rounded-full hover:bg-primary transition-colors"
                >
                  <Star className="w-3 h-3" /> Set as main
                </button>
              )}
              <div className="px-2 py-1.5 bg-background/95 border-t border-border">
                <p className="text-[11px] font-medium truncate" title={img.name}>{img.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {img.sizeLabel ? `${img.sizeLabel} · ` : ''}Image {idx + 1}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
