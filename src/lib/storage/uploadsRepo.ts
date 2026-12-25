import { getDB, UPLOADS_STORE, type StoredUpload } from "@/lib/storage/db";

export type { StoredUpload };

export const ACCEPTED_UPLOAD_TYPES = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml";

// Uploads are held as data URLs inside IndexedDB, which browsers cap per
// origin. 20MB a file keeps a single bad drop from exhausting that budget
// while still accepting any reasonable photo.
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export async function listUploads(): Promise<StoredUpload[]> {
  const db = await getDB();
  const all = await db.getAll(UPLOADS_STORE);
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function addUpload(upload: StoredUpload): Promise<void> {
  const db = await getDB();
  await db.put(UPLOADS_STORE, upload);
}

export async function deleteUpload(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(UPLOADS_STORE, id);
}

export async function totalUploadBytes(): Promise<number> {
  const uploads = await listUploads();
  return uploads.reduce((sum, upload) => sum + upload.size, 0);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read that file."));
    };
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

function measure(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    // An SVG without an intrinsic size reports 0x0; fall back to a square so
    // the thumbnail grid still has an aspect ratio to lay out with.
    img.onload = () => resolve({ width: img.naturalWidth || 512, height: img.naturalHeight || 512 });
    img.onerror = () => resolve({ width: 512, height: 512 });
    img.src = dataUrl;
  });
}

/**
 * Reads a picked/dropped file into the upload library. Throws with a
 * user-facing message when the file is the wrong type or too large.
 */
export async function importFile(file: File): Promise<StoredUpload> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files can be uploaded.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB.`);
  }

  const dataUrl = await readAsDataUrl(file);
  const { width, height } = await measure(dataUrl);

  const upload: StoredUpload = {
    id: crypto.randomUUID(),
    name: file.name,
    dataUrl,
    width,
    height,
    size: file.size,
    createdAt: Date.now(),
  };

  await addUpload(upload);
  return upload;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
