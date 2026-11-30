import type { AuditLogEntry, PagesContextLike } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';
import { getStorageMode, requireBucket } from '../_lib/storage.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
  });
  if (!auth.ok) return auth.response;

  const storageMode = getStorageMode(env);
  if (storageMode === 'unconfigured') {
    return jsonResponse(
      { success: false, code: 'MISSING_R2_BINDING', error: 'R2 binding OTS_BUCKET not configured.' },
      503
    );
  }

  const bucket = requireBucket(env);
  const obj = await bucket.get('audit/log.json');
  const logs = obj ? await obj.json<AuditLogEntry[]>() : [];

  return jsonResponse({
    success: true,
    storageMode,
    logs: Array.isArray(logs) ? logs : [],
  });
}

