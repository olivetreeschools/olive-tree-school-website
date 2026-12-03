import type { AuditLogEntry, PagesContextLike } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';
import { AUDIT_LOG_KEY, getStorageMode, listAllKVKeys } from '../_lib/storage.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
  });
  if (!auth.ok) return auth.response;

  const storageMode = getStorageMode(env);
  const kvConnected = Boolean(env.OTS_KV);
  const kvConfigured = kvConnected || Boolean(env.OTS_CACHE);
  const authConfigured = Boolean(env.AUTH_SECRET && env.ADMIN_PASSWORD_HASH);

  let lastBackupAt: string | null = null;
  let totalBackups = 0;
  let recentAuditCount = 0;
  let storageError: string | null = null;

  if (env.OTS_KV) {
    try {
      const backups = await listAllKVKeys<{ createdAt?: string }>(env.OTS_KV, 'backups:', 100);
      totalBackups = backups.length;
      if (backups.length > 0) {
        const sorted = [...backups].sort((a, b) => b.name.localeCompare(a.name));
        lastBackupAt = sorted[0].metadata?.createdAt || null;
        if (!lastBackupAt) {
          const latest = await env.OTS_KV.get(sorted[0].name, 'json');
          if (latest && typeof latest === 'object' && 'createdAt' in latest) {
            lastBackupAt = String((latest as { createdAt?: string }).createdAt || '');
          }
        }
      }
      const logs = await env.OTS_KV.get(AUDIT_LOG_KEY, 'json');
      recentAuditCount = Array.isArray(logs) ? (logs as AuditLogEntry[]).length : 0;
    } catch (err: any) {
      storageError = err?.message || 'Storage health check failed.';
    }
  }

  return jsonResponse({
    success: true,
    health: {
      storageMode,
      isProductionCloudflare: storageMode === 'cloudflare-kv',
      kvConnected,
      kvConfigured,
      authConfigured,
      lastBackupAt,
      totalBackups,
      recentAuditCount,
      storageError,
      checkedAt: new Date().toISOString(),
    },
  });
}
