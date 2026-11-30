import type { AuditLogEntry, PagesContextLike } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';
import { getStorageMode } from '../_lib/storage.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
  });
  if (!auth.ok) return auth.response;

  const storageMode = getStorageMode(env);
  const r2Connected = Boolean(env.OTS_BUCKET);
  const kvConfigured = Boolean(env.OTS_CACHE);
  const authConfigured = Boolean(env.AUTH_SECRET && env.ADMIN_PASSWORD_HASH);

  let lastBackupAt: string | null = null;
  let totalBackups = 0;
  let recentAuditCount = 0;
  let storageError: string | null = null;

  if (env.OTS_BUCKET) {
    try {
      const backups = await env.OTS_BUCKET.list({ prefix: 'backups/', limit: 50 });
      totalBackups = backups.objects.length;
      if (backups.objects.length > 0) {
        const sorted = [...backups.objects].sort((a, b) => b.key.localeCompare(a.key));
        const latest = sorted[0].uploaded;
        lastBackupAt = latest instanceof Date ? latest.toISOString() : String(latest);
      }
      const auditObj = await env.OTS_BUCKET.get('audit/log.json');
      if (auditObj) {
        const logs = await auditObj.json<AuditLogEntry[]>();
        recentAuditCount = Array.isArray(logs) ? logs.length : 0;
      }
    } catch (err: any) {
      storageError = err?.message || 'Storage health check failed.';
    }
  }

  return jsonResponse({
    success: true,
    health: {
      storageMode,
      isProductionCloudflare: storageMode === 'cloudflare-r2',
      r2Connected,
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

