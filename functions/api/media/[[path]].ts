import type { KVNamespaceLike, PagesContextLike } from '../../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../../_lib/auth.ts';
import { appendAuditLog, requireKV } from '../../_lib/storage.ts';
import { findMediaReferences } from './list.ts';

function resolveMediaRelPath(context: PagesContextLike): string {
  const raw = context.params?.path;
  if (Array.isArray(raw)) {
    return raw.join('/');
  }
  if (typeof raw === 'string' && raw.length > 0) {
    return raw;
  }
  const pathname = new URL(context.request.url).pathname;
  return pathname.replace(/^\/api\/media\//, '');
}

function isSafeRelPath(relPath: string): boolean {
  let decoded = relPath;
  try {
    decoded = decodeURIComponent(relPath);
  } catch {
    return false;
  }
  for (const candidate of [relPath, decoded]) {
    if (
      !candidate ||
      candidate.startsWith('/') ||
      candidate.includes('..') ||
      candidate.includes('\\') ||
      candidate.includes('\0')
    ) {
      return false;
    }
  }
  return true;
}

async function findMediaKeyAndData(
  kv: KVNamespaceLike,
  relPath: string
): Promise<{
  key: string;
  bytes: ArrayBuffer;
  contentType: string;
} | null> {
  const candidates = [`media:images/${relPath}`, `media:files/${relPath}`];
  for (const key of candidates) {
    if (kv.getWithMetadata) {
      const res = await kv.getWithMetadata<{ contentType?: string }>(key, 'arrayBuffer');
      if (res.value) {
        return {
          key,
          bytes: res.value as ArrayBuffer,
          contentType: res.metadata?.contentType || (key.startsWith('media:files/') ? 'application/pdf' : 'application/octet-stream'),
        };
      }
    } else {
      const buf = (await kv.get(key, 'arrayBuffer')) as ArrayBuffer | null;
      if (buf) {
        const meta = (await kv.get(`media:metadata/${relPath}`, 'json')) as { contentType?: string } | null;
        return {
          key,
          bytes: buf,
          contentType: meta?.contentType || 'application/octet-stream',
        };
      }
    }
  }
  return null;
}

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { env } = context;
  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  const relPath = resolveMediaRelPath(context);
  if (!isSafeRelPath(relPath)) {
    return jsonResponse({ success: false, error: 'Invalid media path.' }, 400);
  }

  const found = await findMediaKeyAndData(kv, relPath);
  if (!found) {
    return jsonResponse({ success: false, error: 'Media asset not found.' }, 404);
  }

  const headers = new Headers();
  headers.set('Content-Type', found.contentType);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(found.bytes, { status: 200, headers });
}

export async function onRequestDelete(context: PagesContextLike): Promise<Response> {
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

  const relPath = resolveMediaRelPath(context);
  if (!isSafeRelPath(relPath)) {
    return jsonResponse({ success: false, error: 'Invalid media path.' }, 400);
  }

  const publicUrl = `/api/media/${relPath}`;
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

  await kv.delete(`media:images/${relPath}`);
  await kv.delete(`media:files/${relPath}`);
  await kv.delete(`media:metadata/${relPath}`);

  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: 'DELETE_MEDIA',
    target: relPath,
  });

  return jsonResponse({ success: true, deleted: relPath });
}
