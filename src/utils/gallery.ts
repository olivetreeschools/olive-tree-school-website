import type { GalleryPhoto } from '../types';

// Curated 6 representative default photographs for homepage preview
export const CURATED_HOMEPAGE_PHOTO_IDS = [
  'gallery-2',
  'gallery-1',
  'gallery-5',
  'gallery-4',
  'gallery-10',
  'gallery-6',
];

const DEFAULT_GALLERY_ID_SET = new Set([
  'gallery-1',
  'gallery-2',
  'gallery-3',
  'gallery-4',
  'gallery-5',
  'gallery-6',
  'gallery-7',
  'gallery-8',
  'gallery-9',
  'gallery-10',
  'gallery-11',
  'gallery-12',
]);

/**
 * Filter out invalid or duplicate gallery records while preserving display order.
 */
export function sanitizeGalleryPhotos(photos: GalleryPhoto[]): GalleryPhoto[] {
  if (!Array.isArray(photos)) return [];
  const seen = new Set<string>();
  const valid: GalleryPhoto[] = [];
  for (const photo of photos) {
    if (!photo || typeof photo.id !== 'string' || !photo.id.trim()) continue;
    if (typeof photo.url !== 'string' || !photo.url.trim()) continue;
    if (seen.has(photo.id)) continue;
    seen.add(photo.id);
    valid.push(photo);
  }
  return valid;
}

/**
 * Select up to `limit` (default 6) representative photos for the homepage gallery:
 * 1. Featured photos (in display order)
 * 2. Newly uploaded / KV-added photos (in display order)
 * 3. Curated default photos (in curated order)
 * 4. Any remaining valid photos
 */
export function selectHomepageGalleryPhotos(photos: GalleryPhoto[], limit = 6): GalleryPhoto[] {
  const valid = sanitizeGalleryPhotos(photos);
  if (valid.length <= limit) return valid;

  const picked: GalleryPhoto[] = [];
  const pickedIds = new Set<string>();
  const add = (photo: GalleryPhoto | undefined) => {
    if (!photo || picked.length >= limit || pickedIds.has(photo.id)) return;
    pickedIds.add(photo.id);
    picked.push(photo);
  };

  // 1. Featured photos first
  for (const p of valid) {
    if (p.featured) add(p);
  }

  // 2. Newly uploaded / custom KV photos
  for (const p of valid) {
    if (p.url.startsWith('/api/media/') || !DEFAULT_GALLERY_ID_SET.has(p.id)) {
      add(p);
    }
  }

  // 3. Curated default representative photos in curated order
  for (const id of CURATED_HOMEPAGE_PHOTO_IDS) {
    add(valid.find((p) => p.id === id));
  }

  // 4. Fill any remaining slots
  for (const p of valid) {
    add(p);
  }

  return picked;
}
