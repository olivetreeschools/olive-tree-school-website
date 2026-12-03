import type { AuditLogEntry, PagesContextLike } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';
import { AUDIT_LOG_KEY, getStorageMode, requireKV } from '../_lib/storage.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
  });
  if (!auth.ok) return auth.response;

  const storageMode = getStorageMode(env);
  if (storageMode === 'unconfigured') {
    return jsonResponse(
      { success: false, code: 'MISSING_KV_BINDING', error: 'Workers KV binding OTS_KV not configured.' },
      503
    );
  }

  const kv = requireKV(env);
  const logs = await kv.get(AUDIT_LOG_KEY, 'json');

  return jsonResponse({
    success: true,
    storageMode,
    logs: Array.isArray(logs) ? (logs as AuditLogEntry[]) : [],
  });
}
