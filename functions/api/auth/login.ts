import type { PagesContextLike } from '../../_lib/types.ts';
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  createSessionCookies,
  getClientIp,
  jsonResponse,
  recordFailedLogin,
} from '../../_lib/auth.ts';
import { verifyPassword } from '../../_lib/crypto.ts';
import { appendAuditLog, getStorageMode } from '../../_lib/storage.ts';

export async function onRequestPost(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;

  if (!env.ADMIN_PASSWORD_HASH || !env.AUTH_SECRET) {
    return jsonResponse(
      {
        success: false,
        code: 'MISSING_AUTH_CONFIG',
        error:
          'Authentication secrets (ADMIN_PASSWORD_HASH / AUTH_SECRET) are not configured on this server.',
      },
      503
    );
  }

  const ip = getClientIp(request);
  const rate = checkLoginRateLimit(ip);
  if (!rate.allowed) {
    return jsonResponse(
      {
        success: false,
        code: 'RATE_LIMITED',
        error: `Too many failed login attempts. Try again in ${rate.retryAfterSec}s.`,
      },
      429,
      { 'Retry-After': String(rate.retryAfterSec || 600) }
    );
  }

  let body: { username?: string; password?: string };
  try {
    body = (await request.json()) as { username?: string; password?: string };
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const expectedUser = (env.ADMIN_USERNAME || 'admin').trim();
  const username = (body.username || '').trim();
  const password = body.password || '';

  if (!username || !password) {
    return jsonResponse({ success: false, error: 'Username and password are required.' }, 400);
  }

  let matchedRole: 'super_admin' | 'editor' | 'admissions_staff' | null = null;
  if (username === expectedUser && (await verifyPassword(password, env.ADMIN_PASSWORD_HASH))) {
    matchedRole = 'super_admin';
  } else if (env.STAFF_ACCOUNTS_JSON) {
    try {
      const parsed = JSON.parse(env.STAFF_ACCOUNTS_JSON) as Array<{
        username?: string;
        passwordHash?: string;
        role?: 'super_admin' | 'editor' | 'admissions_staff';
      }>;
      if (Array.isArray(parsed)) {
        const found = parsed.find((a) => a && a.username?.trim() === username && a.passwordHash);
        if (
          found &&
          found.passwordHash &&
          (found.role === 'super_admin' || found.role === 'editor' || found.role === 'admissions_staff') &&
          (await verifyPassword(password, found.passwordHash))
        ) {
          matchedRole = found.role;
        }
      }
    } catch {
      // Ignore malformed optional STAFF_ACCOUNTS_JSON
    }
  }

  if (!matchedRole) {
    recordFailedLogin(ip);
    return jsonResponse(
      { success: false, code: 'INVALID_CREDENTIALS', error: 'Invalid username or password.' },
      401
    );
  }

  clearLoginAttempts(ip);
  const { cookies, csrfToken, payload } = await createSessionCookies(
    request,
    env,
    username,
    matchedRole
  );

  await appendAuditLog(env, {
    actor: username,
    role: matchedRole,
    action: 'LOGIN',
    target: 'auth',
    details: `Authenticated (${getStorageMode(env)})`,
  });

  return jsonResponse(
    {
      success: true,
      user: { username: payload.sub, role: payload.role, expiresAt: payload.exp },
      csrfToken,
      storageMode: getStorageMode(env),
    },
    200,
    { 'Set-Cookie': cookies }
  );
}

