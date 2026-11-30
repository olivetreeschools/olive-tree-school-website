import type {
  AdminRole,
  AuditLogEntry,
  ContentSectionKey,
  Env,
  R2BucketLike,
  VersionedDocument,
} from './types.ts';

export const VALID_SECTIONS: ContentSectionKey[] = [
  'siteConfig',
  'homepage',
  'announcements',
  'notices',
  'gallery',
  'faqs',
  'curriculum',
  'grades',
  'islamic',
  'contact',
  'translations',
  'seo',
];

export function isValidSection(value: string): value is ContentSectionKey {
  return (VALID_SECTIONS as string[]).includes(value);
}

export function requireBucket(env: Env): R2BucketLike {
  if (!env.OTS_BUCKET) {
    throw new Error(
      'Cloudflare R2 binding (OTS_BUCKET) is not configured. Configure OTS_BUCKET in Cloudflare Pages bindings or run local Wrangler/Vite dev storage.'
    );
  }
  return env.OTS_BUCKET;
}

export function getStorageMode(env: Env): 'cloudflare-r2' | 'local-dev-r2' | 'unconfigured' {
  if (!env.OTS_BUCKET) return 'unconfigured';
  if (env.STORAGE_MODE === 'local-dev-r2') return 'local-dev-r2';
  return 'cloudflare-r2';
}

export function contentKey(section: ContentSectionKey): string {
  return `content/${section}.json`;
}

export async function readContentDoc<T = unknown>(
  env: Env,
  section: ContentSectionKey
): Promise<VersionedDocument<T> | null> {
  const bucket = requireBucket(env);
  const cacheKey = `cache:content:${section}`;

  // Optional KV read-through cache for fast public reads
  if (env.OTS_CACHE) {
    try {
      const cached = await env.OTS_CACHE.get(cacheKey, 'json');
      if (cached && typeof cached === 'object') {
        return cached as VersionedDocument<T>;
      }
    } catch {
      // Ignore KV cache read error and fall back to R2 source of truth
    }
  }

  const obj = await bucket.get(contentKey(section));
  if (!obj) return null;
  const parsed = await obj.json<VersionedDocument<T>>();

  if (env.OTS_CACHE) {
    try {
      await env.OTS_CACHE.put(cacheKey, JSON.stringify(parsed), { expirationTtl: 60 });
    } catch {
      // Non-fatal
    }
  }

  return parsed;
}

export async function writeContentDoc<T = unknown>(
  env: Env,
  section: ContentSectionKey,
  payload: {
    data?: T;
    draftData?: T;
    status: 'draft' | 'published';
    expectedVersion?: number;
    actor: string;
    role: AdminRole;
  }
): Promise<{ ok: true; doc: VersionedDocument<T> } | { ok: false; status: number; error: string; currentVersion?: number }> {
  const bucket = requireBucket(env);
  const existing = await readContentDoc<T>(env, section);
  const currentVersion = existing?.version ?? 0;

  // Optimistic concurrency check to prevent silent overwrites
  if (
    typeof payload.expectedVersion === 'number' &&
    payload.expectedVersion !== currentVersion
  ) {
    return {
      ok: false,
      status: 409,
      error: `Version conflict for "${section}". Expected v${payload.expectedVersion}, but current is v${currentVersion}. Reload latest content before saving.`,
      currentVersion,
    };
  }

  // Archive previous version before overwriting
  if (existing) {
    const revKey = `revisions/${section}/v${String(existing.version).padStart(5, '0')}_${Date.now()}.json`;
    await bucket.put(revKey, JSON.stringify(existing, null, 2), {
      httpMetadata: { contentType: 'application/json' },
    });
  }

  const nextVersion = currentVersion + 1;
  const now = new Date().toISOString();
  const nextDoc: VersionedDocument<T> = {
    section,
    version: nextVersion,
    status: payload.status,
    updatedAt: now,
    updatedBy: payload.actor,
    data:
      payload.status === 'published'
        ? ((payload.data ?? payload.draftData ?? existing?.data) as T)
        : ((existing?.data ?? null) as T),
    draftData: payload.status === 'draft' ? (payload.draftData ?? payload.data) : undefined,
  };

  await bucket.put(contentKey(section), JSON.stringify(nextDoc, null, 2), {
    httpMetadata: { contentType: 'application/json' },
  });

  // Invalidate optional KV cache
  if (env.OTS_CACHE) {
    try {
      await env.OTS_CACHE.delete(`cache:content:${section}`);
      await env.OTS_CACHE.delete('cache:content:all');
    } catch {
      // Non-fatal
    }
  }

  await appendAuditLog(env, {
    actor: payload.actor,
    role: payload.role,
    action: payload.status === 'published' ? 'PUBLISH_CONTENT' : 'SAVE_DRAFT',
    target: section,
    details: `Saved v${nextVersion}`,
  });

  return { ok: true, doc: nextDoc };
}

export async function appendAuditLog(
  env: Env,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): Promise<void> {
  try {
    const bucket = requireBucket(env);
    const full: AuditLogEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const obj = await bucket.get('audit/log.json');
    const existing = obj ? await obj.json<AuditLogEntry[]>() : [];
    const updated = [full, ...(Array.isArray(existing) ? existing : [])].slice(0, 250);
    await bucket.put('audit/log.json', JSON.stringify(updated, null, 2), {
      httpMetadata: { contentType: 'application/json' },
    });
  } catch {
    // Non-fatal audit write failure
  }
}

