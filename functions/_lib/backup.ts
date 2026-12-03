import type { ContentSectionKey, Env, VersionedDocument } from './types.ts';
import { KV_MAX_VALUE_BYTES, listAllKVKeys, requireKV } from './storage.ts';

export const BACKUP_ASSET_PREFIX = 'backups-assets:';
export const MAX_KV_BACKUP_TOTAL_BYTES = 100 * 1024 * 1024; // 100 MiB total across per-asset KV keys
export const MAX_PORTABLE_EXPORT_BYTES = 24 * 1024 * 1024; // 24 MiB safe single-JSON export limit

export interface BackupMediaAssetManifest {
  mediaId: string;
  binaryKey: string;
  metadataKey: string;
  url: string;
  folder: string;
  name: string;
  originalName: string;
  contentType: string;
  size: number;
  uploaded: string;
  uploadedBy?: string;
  sha256: string;
  assetKey?: string;
}

export interface BackupBundleV1 {
  schemaVersion: 1;
  createdAt: string;
  createdBy: string;
  sections: Partial<Record<ContentSectionKey, VersionedDocument>>;
}

export interface BackupBundleV2 {
  schemaVersion: 2;
  backupId?: string;
  createdAt: string;
  createdBy: string;
  sections: Partial<Record<ContentSectionKey, VersionedDocument>>;
  mediaManifest: BackupMediaAssetManifest[];
  totalMediaBytes: number;
  manifestSha256: string;
  /** Present only in portable downloaded JSON exports; never stored in a single KV key. */
  mediaData?: Record<string, string>;
}

export type AnyBackupBundle = BackupBundleV1 | BackupBundleV2;

export async function sha256Hex(input: ArrayBuffer | Uint8Array | string): Promise<string> {
  const bytes =
    typeof input === 'string'
      ? new TextEncoder().encode(input)
      : input instanceof Uint8Array
      ? input
      : new Uint8Array(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes.buffer as ArrayBuffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function computeManifestSha256(bundle: {
  schemaVersion: 2;
  createdAt: string;
  createdBy: string;
  sections: Partial<Record<ContentSectionKey, VersionedDocument>>;
  mediaManifest: BackupMediaAssetManifest[];
  totalMediaBytes: number;
}): Promise<string> {
  // Normalize mediaManifest without transient assetKey so portable exports & KV snapshots share checksums
  const normalizedManifest = bundle.mediaManifest.map(({ assetKey: _ignored, ...rest }) => rest);
  const canonical = JSON.stringify({
    schemaVersion: bundle.schemaVersion,
    createdAt: bundle.createdAt,
    createdBy: bundle.createdBy,
    sections: bundle.sections,
    mediaManifest: normalizedManifest,
    totalMediaBytes: bundle.totalMediaBytes,
  });
  return sha256Hex(canonical);
}

export function extractMediaIdsFromSections(
  sections: Partial<Record<ContentSectionKey, VersionedDocument>>
): Set<string> {
  const ids = new Set<string>();
  const addUrl = (url: unknown) => {
    if (typeof url === 'string' && url.startsWith('/api/media/')) {
      const rel = url.slice('/api/media/'.length).trim();
      if (rel) ids.add(rel);
    }
  };

  const site = sections.siteConfig;
  if (site) {
    addUrl((site.data as { brochureUrl?: string } | undefined)?.brochureUrl);
    addUrl((site.draftData as { brochureUrl?: string } | undefined)?.brochureUrl);
  }

  const notices = sections.notices;
  if (notices) {
    for (const list of [notices.data, notices.draftData]) {
      if (Array.isArray(list)) {
        for (const n of list) {
          addUrl((n as { attachmentUrl?: string } | undefined)?.attachmentUrl);
        }
      }
    }
  }

  const gallery = sections.gallery;
  if (gallery) {
    for (const list of [gallery.data, gallery.draftData]) {
      if (Array.isArray(list)) {
        for (const g of list) {
          addUrl((g as { url?: string } | undefined)?.url);
        }
      }
    }
  }

  return ids;
}

export interface CollectedMediaEntry {
  manifest: BackupMediaAssetManifest;
  bytes: ArrayBuffer;
}

export async function collectAllMediaEntries(
  env: Env,
  backupId?: string
): Promise<{
  entries: CollectedMediaEntry[];
  totalMediaBytes: number;
}> {
  const kv = requireKV(env);
  const [imageKeys, fileKeys] = await Promise.all([
    listAllKVKeys<Record<string, unknown>>(kv, 'media:images/', 500),
    listAllKVKeys<Record<string, unknown>>(kv, 'media:files/', 500),
  ]);

  const allKeys = [...imageKeys, ...fileKeys];
  const entries: CollectedMediaEntry[] = [];
  let totalMediaBytes = 0;

  for (const entry of allKeys) {
    const binaryKey = entry.name;
    const isImage = binaryKey.startsWith('media:images/');
    const mediaId = binaryKey.replace(/^media:(?:images|files)\//, '');
    const metadataKey = `media:metadata/${mediaId}`;

    let bytes: ArrayBuffer | null = null;
    let meta: Record<string, unknown> | null = entry.metadata || null;

    if (kv.getWithMetadata) {
      const res = await kv.getWithMetadata<Record<string, unknown>>(binaryKey, 'arrayBuffer');
      bytes = (res.value as ArrayBuffer | null) ?? null;
      if (res.metadata) meta = res.metadata;
    } else {
      bytes = (await kv.get(binaryKey, 'arrayBuffer')) as ArrayBuffer | null;
    }

    if (!bytes) {
      throw new Error(`Media binary data missing for "${binaryKey}".`);
    }
    if (bytes.byteLength > KV_MAX_VALUE_BYTES) {
      throw new Error(`Media asset "${mediaId}" exceeds 25 MiB KV per-value limit.`);
    }

    if (!meta) {
      meta = (await kv.get(metadataKey, 'json').catch(() => null)) as Record<string, unknown> | null;
    }

    totalMediaBytes += bytes.byteLength;
    if (totalMediaBytes > MAX_KV_BACKUP_TOTAL_BYTES) {
      throw new Error(
        `Total media size (${Math.round(totalMediaBytes / (1024 * 1024))} MB) exceeds the 100 MB maximum backup limit.`
      );
    }

    const parts = mediaId.split('/');
    const folder = typeof meta?.folder === 'string' ? meta.folder : parts[0] || 'gallery';
    const name = typeof meta?.name === 'string' ? meta.name : parts.slice(1).join('/') || mediaId;
    const originalName = typeof meta?.originalName === 'string' ? meta.originalName : name;
    const contentType =
      typeof meta?.contentType === 'string'
        ? meta.contentType
        : isImage
        ? 'image/webp'
        : 'application/pdf';
    const uploaded =
      typeof meta?.uploaded === 'string' ? meta.uploaded : new Date().toISOString();
    const uploadedBy = typeof meta?.uploadedBy === 'string' ? meta.uploadedBy : undefined;
    const sha256 = await sha256Hex(bytes);

    entries.push({
      bytes,
      manifest: {
        mediaId,
        binaryKey,
        metadataKey,
        url: typeof meta?.url === 'string' ? meta.url : `/api/media/${mediaId}`,
        folder,
        name,
        originalName,
        contentType,
        size: bytes.byteLength,
        uploaded,
        ...(uploadedBy ? { uploadedBy } : {}),
        sha256,
        ...(backupId ? { assetKey: `${BACKUP_ASSET_PREFIX}${backupId}:${mediaId}` } : {}),
      },
    });
  }

  return { entries, totalMediaBytes };
}
