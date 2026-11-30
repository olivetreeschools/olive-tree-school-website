import type { PagesContextLike } from '../../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../../_lib/auth.ts';
import { appendAuditLog, requireBucket } from '../../_lib/storage.ts';
import { findMediaReferences } from './list.ts';

function resolveMediaKey(context: PagesContextLike): string {
  const raw = context.params?.path;
  if (Array.isArray(raw)) {
    return `media/${raw.join('/')}`;
  }
  if (typeof raw === 'string' && raw.length > 0) {
    return `media/${raw}`;
  }
  const pathname = new URL(context.request.url).pathname;
  const trimmed = pathname.replace(/^\/api\/media\//, '');
  return `media/${trimmed}`;
}

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { env } = context;
  let bucket;
  try {
    bucket = requireBucket(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_R2_BINDING', error: err.message }, 503);
  }

  const key = resolveMediaKey(context);
  if (!key || key === 'media/' || key.includes('..')) {
    return jsonResponse({ success: false, error: 'Invalid media path.' }, 400);
  }

  const obj = await bucket.get(key);
  if (!obj) {
    return jsonResponse({ success: false, error: 'Media asset not found.' }, 404);
  }

  const bytes = await obj.arrayBuffer();
  const headers = new Headers();
  headers.set('Content-Type', obj.httpMetadata?.contentType || 'application/octet-stream');
  headers.set('Cache-Control', obj.httpMetadata?.cacheControl || 'public, max-age=86400');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(bytes, { status: 200, headers });
}

export async function onRequestDelete(context: PagesContextLike): Promise<Response> {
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

  const key = resolveMediaKey(context);
  if (!key || key === 'media/' || key.includes('..')) {
    return jsonResponse({ success: false, error: 'Invalid media path.' }, 400);
  }

  const publicUrl = `/api/media/${key.replace(/^media\//, '')}`;
  const forceDelete = new URL(request.url).searchParams.get('force') === '1';
  const refs = await findMediaReferences(env);
  const usedBy = refs.get(publicUrl) || [];
  if (usedBy.length > 0 && !forceDelete) {
    return jsonResponse(
      {
        success: false,
        code: 'MEDIA_IN_USE',
        error: `This file is referenced by: ${usedBy.join(', ')}. Confirm deletion to proceed.`,
        referencedBy: usedBy,
      },
      409
    );
  }

  await bucket.delete(key);
  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: 'DELETE_MEDIA',
    target: key,
  });

  return jsonResponse({ success: true, deleted: key });
}

