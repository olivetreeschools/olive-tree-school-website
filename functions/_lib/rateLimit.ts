import type { Env } from './types.ts';

export interface RateLimitOptions {
  maxAttempts: number;
  windowSeconds: number;
}

export interface RateLimitRecord {
  count: number;
  resetAt: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSec?: number;
  count: number;
}

/**
 * Fallback in-memory store used only when OTS_KV is unbound (e.g. unit tests)
 * or if a KV read/write fails. Across Cloudflare Worker isolates, OTS_KV is
 * the shared backing store.
 *
 * Cloudflare Workers KV limitations for distributed rate limiting:
 * 1. No atomic INCR / compare-and-swap: concurrent bursts from the same IP across
 *    isolates can race on read-modify-write and under-count parallel attempts.
 * 2. Eventual consistency: KV writes can take up to ~60s to propagate globally
 *    across PoPs, though same-PoP reads are typically fast.
 * 3. Per-key write rate limit (1 write/sec per key): rapid writes are wrapped
 *    in try/catch with in-memory fallback so login/enquiry flows never 500.
 * 4. Minimum KV TTL is 60s: `expirationTtl` is clamped to >= 60s, while exact
 *    window expiry is enforced via `record.resetAt`.
 */
const fallbackStore = new Map<string, RateLimitRecord & { updatedAt: number }>();

async function buildRateLimitKey(scope: string, identifier: string): Promise<string> {
  const input = new TextEncoder().encode(`${scope}:${identifier}`);
  const digest = await crypto.subtle.digest('SHA-256', input);
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `ratelimit:${scope}:${hex}`;
}

async function readRecord(env: Env, key: string): Promise<RateLimitRecord | null> {
  const now = Date.now();
  const mem = fallbackStore.get(key);
  if (mem && now >= mem.resetAt) {
    fallbackStore.delete(key);
  }
  const activeMem = mem && now < mem.resetAt ? mem : null;

  if (env.OTS_KV) {
    try {
      const kvRec = (await env.OTS_KV.get(key, 'json')) as RateLimitRecord | null;
      if (kvRec && typeof kvRec.count === 'number' && typeof kvRec.resetAt === 'number') {
        if (!activeMem || kvRec.resetAt > activeMem.resetAt || kvRec.count >= activeMem.count) {
          return kvRec;
        }
        return activeMem;
      }
      // If KV returned null, only use very recent local fallback (< 2s) in case KV write was throttled
      if (activeMem && now - activeMem.updatedAt < 2000) {
        return activeMem;
      }
      return null;
    } catch {
      return activeMem;
    }
  }
  return activeMem;
}

async function writeRecord(env: Env, key: string, record: RateLimitRecord): Promise<void> {
  fallbackStore.set(key, { ...record, updatedAt: Date.now() });
  if (!env.OTS_KV) return;
  const remainingSec = Math.ceil((record.resetAt - Date.now()) / 1000);
  const ttl = Math.max(60, remainingSec);
  try {
    await env.OTS_KV.put(key, JSON.stringify(record), { expirationTtl: ttl });
  } catch {
    // Non-fatal (e.g., KV 1 write/sec per-key limit); isolate fallback still holds record
  }
}

export async function checkRateLimit(
  env: Env,
  scope: string,
  identifier: string,
  options: RateLimitOptions
): Promise<RateLimitCheckResult> {
  const key = await buildRateLimitKey(scope, identifier);
  const now = Date.now();
  const rec = await readRecord(env, key);

  if (!rec || now >= rec.resetAt) {
    return { allowed: true, count: 0 };
  }

  if (rec.count >= options.maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((rec.resetAt - now) / 1000)),
      count: rec.count,
    };
  }

  return { allowed: true, count: rec.count };
}

export async function recordRateLimitHit(
  env: Env,
  scope: string,
  identifier: string,
  options: RateLimitOptions
): Promise<RateLimitRecord> {
  const key = await buildRateLimitKey(scope, identifier);
  const now = Date.now();
  const existing = await readRecord(env, key);

  const next: RateLimitRecord =
    !existing || now >= existing.resetAt
      ? { count: 1, resetAt: now + options.windowSeconds * 1000 }
      : { count: existing.count + 1, resetAt: existing.resetAt };

  await writeRecord(env, key, next);
  return next;
}

export async function clearRateLimit(
  env: Env,
  scope: string,
  identifier: string
): Promise<void> {
  const key = await buildRateLimitKey(scope, identifier);
  fallbackStore.delete(key);
  if (!env.OTS_KV) return;
  try {
    await env.OTS_KV.delete(key);
  } catch {
    // Non-fatal
  }
}
