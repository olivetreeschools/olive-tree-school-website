import type {
  AdminRole,
  AuditLogEntry,
  ContentSectionKey,
  Env,
  KVListKeyLike,
  KVNamespaceLike,
  VersionedDocument,
} from './types.ts';

export const KV_MAX_VALUE_BYTES = 25 * 1024 * 1024; // 25 MiB Cloudflare Workers KV limit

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

export function requireKV(env: Env): KVNamespaceLike {
  if (!env.OTS_KV) {
    throw new Error(
      'Cloudflare Workers KV binding (OTS_KV) is not configured. Bind OTS_KV in Cloudflare Pages settings or run local Vite/Wrangler dev storage.'
    );
  }
  return env.OTS_KV;
}

export function getStorageMode(env: Env): 'cloudflare-kv' | 'local-dev-kv' | 'unconfigured' {
  if (!env.OTS_KV) return 'unconfigured';
  if (env.STORAGE_MODE === 'local-dev-kv') return 'local-dev-kv';
  return 'cloudflare-kv';
}

export function contentKey(section: ContentSectionKey): string {
  return `cms:content:${section}`;
}

export async function listAllKVKeys<M = Record<string, unknown>>(
  kv: KVNamespaceLike,
  prefix: string,
  maxKeys = 1000
): Promise<Array<KVListKeyLike<M>>> {
  if (!kv.list) return [];
  const collected: Array<KVListKeyLike<M>> = [];
  let cursor: string | undefined;

  while (collected.length < maxKeys) {
    const res = await kv.list<M>({
      prefix,
      limit: Math.min(1000, maxKeys - collected.length),
      cursor,
    });
    if (Array.isArray(res.keys)) {
      collected.push(...res.keys);
    }
    if (res.list_complete || !res.cursor) break;
    cursor = res.cursor;
  }

  return collected.slice(0, maxKeys);
}

export async function readContentDoc<T = unknown>(
  env: Env,
  section: ContentSectionKey
): Promise<VersionedDocument<T> | null> {
  const kv = requireKV(env);
  const key = contentKey(section);
  const parsed = await kv.get(key, 'json');
  if (!parsed || typeof parsed !== 'object') return null;
  return parsed as VersionedDocument<T>;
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
    skipAudit?: boolean;
  }
): Promise<{ ok: true; doc: VersionedDocument<T> } | { ok: false; status: number; error: string; currentVersion?: number }> {
  const kv = requireKV(env);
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
    const revKey = `revisions:${section}:v${String(existing.version).padStart(5, '0')}_${Date.now()}`;
    await kv.put(revKey, JSON.stringify(existing), {
      metadata: {
        section,
        version: existing.version,
        updatedAt: existing.updatedAt,
        updatedBy: existing.updatedBy,
      },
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

  await kv.put(contentKey(section), JSON.stringify(nextDoc), {
    metadata: {
      section,
      version: nextVersion,
      status: payload.status,
      updatedAt: now,
    },
  });

  if (!payload.skipAudit) {
    await appendAuditLog(env, {
      actor: payload.actor,
      role: payload.role,
      action: payload.status === 'published' ? 'PUBLISH_CONTENT' : 'SAVE_DRAFT',
      target: section,
      details: `Saved v${nextVersion}`,
    });
  }

  return { ok: true, doc: nextDoc };
}

export const AUDIT_LOG_KEY = 'audit:log';

export async function appendAuditLog(
  env: Env,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): Promise<void> {
  try {
    const kv = requireKV(env);
    const full: AuditLogEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const existing = await kv.get(AUDIT_LOG_KEY, 'json');
    const updated = [full, ...(Array.isArray(existing) ? existing : [])].slice(0, 250);
    await kv.put(AUDIT_LOG_KEY, JSON.stringify(updated));
  } catch {
    // Non-fatal audit write failure (e.g. KV 1 write/sec per-key limit)
  }
}
