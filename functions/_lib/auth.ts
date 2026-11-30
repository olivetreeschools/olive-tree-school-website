import type { AdminRole, Env, SessionPayload } from './types.ts';
import { generateRandomHex, signSession, verifySession } from './crypto.ts';

export const SESSION_COOKIE_NAME = 'ots_session';
export const CSRF_COOKIE_NAME = 'ots_csrf';
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

// In-memory IP login rate limiter per Worker isolate (5 attempts / 10 minutes)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;

export function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (!rec || now > rec.resetAt) {
    return { allowed: true };
  }
  if (rec.count >= MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((rec.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

export function recordFailedLogin(ip: string): void {
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (!rec || now > rec.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    rec.count += 1;
  }
}

export function clearLoginAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get('cookie') || '';
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

export function isHttpsRequest(request: Request): boolean {
  const url = new URL(request.url);
  return url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
}

export function buildCookieHeader(
  name: string,
  value: string,
  options: { maxAge: number; httpOnly: boolean; secure: boolean }
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${options.maxAge}`,
    'SameSite=Lax',
  ];
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}

export async function createSessionCookies(
  request: Request,
  env: Env,
  username: string,
  role: AdminRole = 'super_admin'
): Promise<{ cookies: string[]; csrfToken: string; payload: SessionPayload }> {
  if (!env.AUTH_SECRET) {
    throw new Error('AUTH_SECRET is not configured in environment secrets.');
  }
  const now = Date.now();
  const csrfToken = generateRandomHex(24);
  const jti = generateRandomHex(16);
  const payload: SessionPayload = {
    sub: username,
    role,
    iat: now,
    exp: now + SESSION_TTL_SECONDS * 1000,
    csrf: csrfToken,
    jti,
  };
  const token = await signSession(payload, env.AUTH_SECRET);
  const secure = isHttpsRequest(request);
  return {
    cookies: [
      buildCookieHeader(SESSION_COOKIE_NAME, token, {
        maxAge: SESSION_TTL_SECONDS,
        httpOnly: true,
        secure,
      }),
      buildCookieHeader(CSRF_COOKIE_NAME, csrfToken, {
        maxAge: SESSION_TTL_SECONDS,
        httpOnly: false,
        secure,
      }),
    ],
    csrfToken,
    payload,
  };
}

export function clearSessionCookies(request: Request): string[] {
  const secure = isHttpsRequest(request);
  return [
    buildCookieHeader(SESSION_COOKIE_NAME, '', { maxAge: 0, httpOnly: true, secure }),
    buildCookieHeader(CSRF_COOKIE_NAME, '', { maxAge: 0, httpOnly: false, secure }),
  ];
}

interface RevokedSessionEntry {
  jti: string;
  exp: number;
}

const REVOKED_SESSIONS_KEY = 'auth/revoked-sessions.json';

export async function revokeSession(env: Env, session: SessionPayload): Promise<void> {
  if (!session.jti) return;
  const now = Date.now();
  if (env.OTS_CACHE) {
    try {
      const ttl = Math.max(60, Math.ceil((session.exp - now) / 1000));
      await env.OTS_CACHE.put(`revoked:${session.jti}`, '1', { expirationTtl: ttl });
    } catch {
      // Fall through to bucket
    }
  }
  if (env.OTS_BUCKET) {
    try {
      const obj = await env.OTS_BUCKET.get(REVOKED_SESSIONS_KEY);
      const existing = obj ? await obj.json<RevokedSessionEntry[]>() : [];
      const pruned = (Array.isArray(existing) ? existing : []).filter(
        (entry) => entry && typeof entry.exp === 'number' && entry.exp > now
      );
      if (!pruned.some((entry) => entry.jti === session.jti)) {
        pruned.push({ jti: session.jti, exp: session.exp });
      }
      await env.OTS_BUCKET.put(REVOKED_SESSIONS_KEY, JSON.stringify(pruned), {
        httpMetadata: { contentType: 'application/json' },
      });
    } catch {
      // Non-fatal
    }
  }
}

export async function isSessionRevoked(env: Env, jti?: string): Promise<boolean> {
  if (!jti) return false;
  if (env.OTS_CACHE) {
    try {
      const hit = await env.OTS_CACHE.get(`revoked:${jti}`, 'text');
      if (hit) return true;
    } catch {
      // Fall through to bucket
    }
  }
  if (env.OTS_BUCKET) {
    try {
      const obj = await env.OTS_BUCKET.get(REVOKED_SESSIONS_KEY);
      if (!obj) return false;
      const list = await obj.json<RevokedSessionEntry[]>();
      const now = Date.now();
      return Array.isArray(list) && list.some((e) => e.jti === jti && e.exp > now);
    } catch {
      return false;
    }
  }
  return false;
}

export async function getAuthenticatedSession(
  request: Request,
  env: Env
): Promise<SessionPayload | null> {
  if (!env.AUTH_SECRET) return null;
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  const session = await verifySession(token, env.AUTH_SECRET);
  if (!session) return null;
  if (await isSessionRevoked(env, session.jti)) return null;
  return session;
}

export async function requireAdmin(
  request: Request,
  env: Env,
  options: { requireCsrf?: boolean; allowedRoles?: AdminRole[] } = {}
): Promise<{ ok: true; session: SessionPayload } | { ok: false; response: Response }> {
  if (!env.AUTH_SECRET || !env.ADMIN_PASSWORD_HASH) {
    return {
      ok: false,
      response: jsonResponse(
        {
          success: false,
          code: 'MISSING_AUTH_CONFIG',
          error:
            'Cloudflare authentication secrets (AUTH_SECRET / ADMIN_PASSWORD_HASH) are not configured.',
        },
        503
      ),
    };
  }

  const session = await getAuthenticatedSession(request, env);
  if (!session) {
    return {
      ok: false,
      response: jsonResponse(
        { success: false, code: 'UNAUTHORIZED', error: 'Authentication required.' },
        401
      ),
    };
  }

  if (options.allowedRoles && !options.allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: jsonResponse(
        { success: false, code: 'FORBIDDEN', error: 'Insufficient role permissions.' },
        403
      ),
    };
  }

  if (options.requireCsrf) {
    const headerCsrf = request.headers.get('x-csrf-token') || '';
    const cookies = parseCookies(request);
    const cookieCsrf = cookies[CSRF_COOKIE_NAME] || '';
    if (!headerCsrf || !cookieCsrf || headerCsrf !== session.csrf || headerCsrf !== cookieCsrf) {
      return {
        ok: false,
        response: jsonResponse(
          { success: false, code: 'INVALID_CSRF', error: 'Invalid or missing CSRF token.' },
          403
        ),
      };
    }
  }

  return { ok: true, session };
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string | string[]> = {}
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  for (const [k, v] of Object.entries(extraHeaders)) {
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(data), { status, headers });
}

