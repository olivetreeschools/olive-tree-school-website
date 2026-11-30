import type { PagesContextLike } from '../../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../../_lib/auth.ts';
import { appendAuditLog, getStorageMode, requireBucket } from '../../_lib/storage.ts';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_DOC_TYPES = new Set(['application/pdf']);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'file';
}

export async function onRequestPost(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    requireCsrf: true,
    allowedRoles: ['super_admin', 'editor'],
  });
  if (!auth.ok) return auth.response;

  let bucket;
  try {
    bucket = requireBucket(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_R2_BINDING', error: err.message }, 503);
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

  const maxBytes = isPdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    return jsonResponse(
      {
        success: false,
        error: `File exceeds ${isPdf ? '5 MB' : '2 MB'} upload limit.`,
      },
      413
    );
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

  const safeName = sanitizeFilename(file.name);
  const key = `media/${folder}/${Date.now()}-${safeName}`;
  const buffer = await file.arrayBuffer();

  if (!hasValidMagicBytes(new Uint8Array(buffer), mime)) {
    return jsonResponse(
      {
        success: false,
        error: 'File content does not match its declared file type (magic-byte check failed).',
      },
      400
    );
  }

  await bucket.put(key, buffer, {
    httpMetadata: {
      contentType: mime,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      uploadedBy: auth.session.sub,
      originalName: file.name,
    },
  });

  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: 'UPLOAD_MEDIA',
    target: key,
    details: `${mime} (${Math.round(file.size / 1024)} KB)`,
  });

  return jsonResponse({
    success: true,
    storageMode: getStorageMode(env),
    key,
    url: `/api/media/${key.replace(/^media\//, '')}`,
    contentType: mime,
    size: file.size,
  });
}

