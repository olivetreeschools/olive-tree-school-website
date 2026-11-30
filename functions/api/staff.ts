import type { AdminRole, PagesContextLike } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
  });
  if (!auth.ok) return auth.response;

  const accounts: Array<{ username: string; role: AdminRole; source: string }> = [
    {
      username: (env.ADMIN_USERNAME || 'admin').trim(),
      role: 'super_admin',
      source: 'Cloudflare Secret (ADMIN_USERNAME)',
    },
  ];

  if (env.STAFF_ACCOUNTS_JSON) {
    try {
      const parsed = JSON.parse(env.STAFF_ACCOUNTS_JSON) as Array<{
        username?: string;
        role?: AdminRole;
      }>;
      if (Array.isArray(parsed)) {
        for (const acc of parsed) {
          if (acc?.username && acc?.role) {
            accounts.push({
              username: acc.username.trim(),
              role: acc.role,
              source: 'Cloudflare Secret (STAFF_ACCOUNTS_JSON)',
            });
          }
        }
      }
    } catch {
      // Ignore malformed optional secret
    }
  }

  return jsonResponse({
    success: true,
    currentUser: {
      username: auth.session.sub,
      role: auth.session.role,
      expiresAt: auth.session.exp,
    },
    accounts,
    multiUserSupportedViaSecrets: true,
  });
}

