import type { PagesContextLike } from '../../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../../_lib/auth.ts';
import {
  KV_MAX_VALUE_BYTES,
  appendAuditLog,
  getStorageMode,
  requireKV,
} from '../../_lib/storage.ts';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_DOC_TYPES = new Set(['application/pdf']);
const DEFAULT_MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const DEFAULT_MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'file'
  );
}

function parseConfiguredLimit(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.min(parsed, KV_MAX_VALUE_BYTES);
  }
  return fallback;
}

function hasValidMagicBytes(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 4) return false;
  if (mime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (mime === 'application/pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }
  return false;
}

export async function onRequestPost(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    requireCsrf: true,
    allowedRoles: ['super_admin', 'editor'],
  });
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ success: false, error: 'Expected multipart/form-data upload.' }, 400);
  }

  const file = formData.get('file');
  const folderRaw = String(formData.get('folder') || 'gallery');
  const folder = ['gallery', 'brochures', 'notices', 'branding'].includes(folderRaw)
    ? folderRaw
    : 'gallery';

  if (!(file instanceof File)) {
    return jsonResponse({ success: false, error: 'Missing file in formData.' }, 400);
  }

  const mime = file.type || '';
  if (mime.startsWith('video/')) {
    return jsonResponse(
      {
        success: false,
        error: 'Video uploads are not supported in Workers KV storage.',
      },
      400
    );
  }

  const isImage = ALLOWED_IMAGE_TYPES.has(mime);
  const isPdf = ALLOWED_DOC_TYPES.has(mime);

  if (!isImage && !isPdf) {
    return jsonResponse(
      {
        success: false,
        error: 'Unsupported file type. Allowed: JPEG, PNG, WebP images and PDF documents.',
      },
      400
    );
  }

  const maxBytes = isPdf
    ? parseConfiguredLimit(env.MAX_PDF_BYTES, DEFAULT_MAX_PDF_BYTES)
    : parseConfiguredLimit(env.MAX_IMAGE_BYTES, DEFAULT_MAX_IMAGE_BYTES);

  if (file.size > maxBytes) {
    const mbLabel = (maxBytes / (1024 * 1024)).toFixed(maxBytes % (1024 * 1024) === 0 ? 0 : 1);
    return jsonResponse(
      {
        success: false,
        code: 'FILE_TOO_LARGE',
        error: `File exceeds ${mbLabel} MB upload limit.`,
      },
      413
    );
  }

  const safeName = sanitizeFilename(file.name);
  const uniqueSuffix = Math.random().toString(36).slice(2, 7);
  const mediaId = `${folder}/${Date.now()}-${uniqueSuffix}-${safeName}`;
  const binaryKey = isImage ? `media:images/${mediaId}` : `media:files/${mediaId}`;
  const metadataKey = `media:metadata/${mediaId}`;

  const buffer = await file.arrayBuffer();
  if (buffer.byteLength > maxBytes || buffer.byteLength > KV_MAX_VALUE_BYTES) {
    return jsonResponse(
      {
        success: false,
        code: 'FILE_TOO_LARGE',
        error: 'Uploaded file exceeds maximum allowed KV size limit.',
      },
      413
    );
  }

  if (!hasValidMagicBytes(new Uint8Array(buffer), mime)) {
    return jsonResponse(
      {
        success: false,
        error: 'File content does not match its declared file type (magic-byte check failed).',
      },
      400
    );
  }

  const uploadedAt = new Date().toISOString();
  const publicUrl = `/api/media/${mediaId}`;
  const mediaMeta = {
    key: binaryKey,
    mediaId,
    url: publicUrl,
    folder,
    name: `${Date.now()}-${uniqueSuffix}-${safeName}`,
    originalName: file.name.slice(0, 120),
    contentType: mime,
    size: buffer.byteLength,
    uploaded: uploadedAt,
    uploadedBy: auth.session.sub,
  };

  await kv.put(binaryKey, buffer, { metadata: mediaMeta });
  await kv.put(metadataKey, JSON.stringify(mediaMeta));

  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: 'UPLOAD_MEDIA',
    target: binaryKey,
    details: `${mime} (${Math.round(buffer.byteLength / 1024)} KB)`,
  });

  return jsonResponse({
    success: true,
    storageMode: getStorageMode(env),
    key: binaryKey,
    url: publicUrl,
    contentType: mime,
    size: buffer.byteLength,
    originalName: file.name,
  });
}
