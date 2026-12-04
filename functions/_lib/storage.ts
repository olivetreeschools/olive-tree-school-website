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

export const AUDIT_LOG_KEY = 'audit:log'; // Legacy single-key array (read-only migration support)
export const AUDIT_EVENT_PREFIX = 'audit:events:';
export const AUDIT_RETENTION_SECONDS = 180 * 24 * 60 * 60; // 180 days automatic KV expiry
const MAX_AUDIT_SCAN_KEYS = 500; // Bound memory & KV list work per query
const REVERSE_TS_CEILING = 9_999_999_999_999;

function buildAuditEventKey(nowMs: number, id: string): string {
  const revTs = String(Math.max(0, REVERSE_TS_CEILING - nowMs)).padStart(13, '0');
  return `${AUDIT_EVENT_PREFIX}${revTs}_${id}`;
}

/**
 * Append an audit event to its own unique KV key (`audit:events:<revTs>_<id>`).
 * Concurrent calls never overwrite each other and avoid KV's 1 write/sec per-key limit.
 * Note: KV list() is eventually consistent globally (~up to 60s across PoPs) and
 * non-transactional, so transient KV failures are caught non-fatally.
 */
export async function appendAuditLog(
  env: Env,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): Promise<void> {
  try {
    const kv = requireKV(env);
    const nowMs = Date.now();
    const uniqueSuffix =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 12)
        : `${Math.random().toString(36).slice(2, 8)}${Math.random().toString(36).slice(2, 8)}`;
    const id = `audit-${nowMs}-${uniqueSuffix}`;
    const full: AuditLogEntry = {
      id,
      timestamp: new Date(nowMs).toISOString(),
      ...entry,
    };
    const key = buildAuditEventKey(nowMs, id);
    const detailsTruncated = Boolean(full.details && full.details.length > 180);
    await kv.put(key, JSON.stringify(full), {
      expirationTtl: AUDIT_RETENTION_SECONDS,
      metadata: {
        id: full.id,
        timestamp: full.timestamp,
        actor: full.actor,
        role: full.role,
        action: full.action,
        target: full.target,
        ...(full.details ? { details: full.details.slice(0, 180) } : {}),
        ...(detailsTruncated ? { detailsTruncated: true } : {}),
      },
    });
  } catch {
    // Non-fatal audit write failure
  }
}

export interface ReadAuditLogsOptions {
  search?: string;
  action?: string;
  sort?: 'newest' | 'oldest';
  page?: number;
  pageSize?: number;
}

export interface ReadAuditLogsResult {
  logs: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  actions: string[];
}

export async function readAuditLogs(
  env: Env,
  options: ReadAuditLogsOptions = {}
): Promise<ReadAuditLogsResult> {
  const kv = requireKV(env);
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(250, Math.max(1, Math.floor(options.pageSize ?? 50)));
  const sortOrder = options.sort === 'oldest' ? 'oldest' : 'newest';
  const actionFilter = (options.action || '').trim();
  const searchQuery = (options.search || '').trim().toLowerCase();

  const [eventKeys, legacyRaw] = await Promise.all([
    listAllKVKeys<Partial<AuditLogEntry> & { detailsTruncated?: boolean }>(
      kv,
      AUDIT_EVENT_PREFIX,
      MAX_AUDIT_SCAN_KEYS
    ),
    kv.get(AUDIT_LOG_KEY, 'json').catch(() => null),
  ]);

  const byId = new Map<string, AuditLogEntry>();

  const eventEntries = await Promise.all(
    eventKeys.map(async (k) => {
      const m = k.metadata;
      if (m && m.id && m.timestamp && m.actor && m.role && m.action && m.target && !m.detailsTruncated) {
        return {
          id: m.id,
          timestamp: m.timestamp,
          actor: m.actor,
          role: m.role,
          action: m.action,
          target: m.target,
          ...(m.details ? { details: m.details } : {}),
        } as AuditLogEntry;
      }
      try {
        return (await kv.get(k.name, 'json')) as AuditLogEntry | null;
      } catch {
        return null;
      }
    })
  );

  for (const item of eventEntries) {
    if (item && item.id) byId.set(item.id, item);
  }

  if (Array.isArray(legacyRaw)) {
    for (const item of legacyRaw as AuditLogEntry[]) {
      if (item && item.id && !byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
  }

  const allEntries = Array.from(byId.values());
  const actions = Array.from(new Set(allEntries.map((e) => e.action))).sort();

  let filtered = allEntries;
  if (actionFilter && actionFilter !== 'all') {
    filtered = filtered.filter((e) => e.action === actionFilter);
  }
  if (searchQuery) {
    filtered = filtered.filter((e) =>
      `${e.action} ${e.actor} ${e.role} ${e.target} ${e.details || ''}`.toLowerCase().includes(searchQuery)
    );
  }

  filtered.sort((a, b) =>
    sortOrder === 'oldest'
      ? (a.timestamp || '').localeCompare(b.timestamp || '')
      : (b.timestamp || '').localeCompare(a.timestamp || '')
  );

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const logs = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return {
    logs,
    total,
    page: safePage,
    pageSize,
    totalPages,
    actions,
  };
}
