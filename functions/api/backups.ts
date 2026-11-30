import type { ContentSectionKey, PagesContextLike, VersionedDocument } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';
import {
  VALID_SECTIONS,
  appendAuditLog,
  isValidSection,
  readContentDoc,
  requireBucket,
  writeContentDoc,
} from '../_lib/storage.ts';

interface BackupBundle {
  schemaVersion: 1;
  createdAt: string;
  createdBy: string;
  sections: Partial<Record<ContentSectionKey, VersionedDocument>>;
}

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    allowedRoles: ['super_admin', 'editor'],
  });
  if (!auth.ok) return auth.response;

  let bucket;
  try {
    bucket = requireBucket(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_R2_BINDING', error: err.message }, 503);
  }

  const url = new URL(request.url);
  if (url.searchParams.get('export') === 'all') {
    const sections: Partial<Record<ContentSectionKey, VersionedDocument>> = {};
    for (const sec of VALID_SECTIONS) {
      const doc = await readContentDoc(env, sec);
      if (doc) sections[sec] = doc;
    }
    const bundle: BackupBundle = {
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      createdBy: auth.session.sub,
      sections,
    };
    return new Response(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="olive-tree-backup-${new Date().toISOString().slice(0, 10)}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const listedBackups = await bucket.list({ prefix: 'backups/', limit: 50 });
  const listedRevisions = await bucket.list({ prefix: 'revisions/', limit: 100 });

  const backupsWithMeta = await Promise.all(
    listedBackups.objects
      .sort((a, b) => b.key.localeCompare(a.key))
      .map(async (o) => {
        let createdAt = o.uploaded instanceof Date ? o.uploaded.toISOString() : String(o.uploaded);
        let createdBy = 'admin';
        let sections: string[] = [];
        try {
          const bObj = await bucket.get(o.key);
          if (bObj) {
            const parsed = await bObj.json<BackupBundle>();
            if (parsed.createdAt) createdAt = parsed.createdAt;
            if (parsed.createdBy) createdBy = parsed.createdBy;
            if (parsed.sections) sections = Object.keys(parsed.sections);
          }
        } catch {
          // Non-fatal
        }
        return {
          key: o.key,
          size: o.size,
          uploaded: o.uploaded,
          createdAt,
          createdBy,
          sections,
        };
      })
  );

  return jsonResponse({
    success: true,
    backups: backupsWithMeta,
    revisions: listedRevisions.objects
      .map((o) => ({ key: o.key, size: o.size, uploaded: o.uploaded }))
      .sort((a, b) => b.key.localeCompare(a.key)),
  });
}

export async function onRequestDelete(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    requireCsrf: true,
    allowedRoles: ['super_admin'],
  });
  if (!auth.ok) return auth.response;

  let bucket;
  try {
    bucket = requireBucket(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_R2_BINDING', error: err.message }, 503);
  }

  const key = new URL(request.url).searchParams.get('key') || '';
  if (!key.startsWith('backups/') || key.includes('..')) {
    return jsonResponse({ success: false, error: 'Invalid backup key.' }, 400);
  }

  await bucket.delete(key);
  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: 'DELETE_BACKUP',
    target: key,
  });

  return jsonResponse({ success: true, deleted: key });
}

export async function onRequestPost(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    requireCsrf: true,
    allowedRoles: ['super_admin'],
  });
  if (!auth.ok) return auth.response;

  let bucket;
  try {
    bucket = requireBucket(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_R2_BINDING', error: err.message }, 503);
  }

  let body: {
    action?: 'create' | 'restore_backup' | 'restore_revision' | 'import';
    key?: string;
    bundle?: BackupBundle;
    confirmOverwrite?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON payload.' }, 400);
  }

  if (body.action === 'create') {
    const sections: Partial<Record<ContentSectionKey, VersionedDocument>> = {};
    for (const sec of VALID_SECTIONS) {
      const doc = await readContentDoc(env, sec);
      if (doc) sections[sec] = doc;
    }
    const bundle: BackupBundle = {
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      createdBy: auth.session.sub,
      sections,
    };
    const key = `backups/backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    await bucket.put(key, JSON.stringify(bundle, null, 2), {
      httpMetadata: { contentType: 'application/json' },
    });
    await appendAuditLog(env, {
      actor: auth.session.sub,
      role: auth.session.role,
      action: 'CREATE_BACKUP',
      target: key,
    });
    return jsonResponse({ success: true, key });
  }

  if (body.action === 'restore_revision' && body.key) {
    if (!body.key.startsWith('revisions/') || body.key.includes('..')) {
      return jsonResponse({ success: false, error: 'Invalid revision key.' }, 400);
    }
    const obj = await bucket.get(body.key);
    if (!obj) {
      return jsonResponse({ success: false, error: 'Revision not found.' }, 404);
    }
    const revDoc = await obj.json<VersionedDocument>();
    if (!isValidSection(revDoc.section)) {
      return jsonResponse({ success: false, error: 'Invalid revision section.' }, 400);
    }
    const res = await writeContentDoc(env, revDoc.section, {
      data: revDoc.data,
      status: 'published',
      actor: auth.session.sub,
      role: auth.session.role,
    });
    if (!res.ok) return jsonResponse({ success: false, error: res.error }, res.status);
    await appendAuditLog(env, {
      actor: auth.session.sub,
      role: auth.session.role,
      action: 'RESTORE_REVISION',
      target: body.key,
    });
    return jsonResponse({ success: true, restored: revDoc.section, doc: res.doc });
  }

  let bundleToRestore: BackupBundle | null = null;
  if (body.action === 'restore_backup' && body.key) {
    if (!body.key.startsWith('backups/') || body.key.includes('..')) {
      return jsonResponse({ success: false, error: 'Invalid backup key.' }, 400);
    }
    const obj = await bucket.get(body.key);
    if (!obj) return jsonResponse({ success: false, error: 'Backup not found.' }, 404);
    bundleToRestore = await obj.json<BackupBundle>();
  } else if (body.action === 'import' && body.bundle) {
    bundleToRestore = body.bundle;
  }

  if (!bundleToRestore || bundleToRestore.schemaVersion !== 1 || !bundleToRestore.sections) {
    return jsonResponse({ success: false, error: 'Invalid backup bundle format.' }, 400);
  }

  // Prevent silently overwriting newer live content unless explicitly confirmed
  if (!body.confirmOverwrite) {
    const newerSections: Array<{ section: string; currentVersion: number; backupVersion: number }> = [];
    for (const [sec, doc] of Object.entries(bundleToRestore.sections)) {
      if (!isValidSection(sec) || !doc || typeof doc !== 'object') continue;
      const existing = await readContentDoc(env, sec);
      const backupVer = typeof (doc as VersionedDocument).version === 'number' ? (doc as VersionedDocument).version : 0;
      const backupTime = Date.parse((doc as VersionedDocument).updatedAt || bundleToRestore.createdAt || '') || 0;
      const currentTime = Date.parse(existing?.updatedAt || '') || 0;
      if (existing && (existing.version > backupVer || currentTime > backupTime)) {
        newerSections.push({
          section: sec,
          currentVersion: existing.version,
          backupVersion: backupVer,
        });
      }
    }
    if (newerSections.length > 0) {
      return jsonResponse(
        {
          success: false,
          code: 'BACKUP_OVERWRITE_WARNING',
          error: `Newer content exists in ${newerSections.map((s) => `${s.section} (v${s.currentVersion} vs backup v${s.backupVersion})`).join(', ')}. Confirm overwrite to proceed.`,
          newerSections,
        },
        409
      );
    }
  }

  const restoredSections: string[] = [];
  for (const [sec, doc] of Object.entries(bundleToRestore.sections)) {
    if (isValidSection(sec) && doc && typeof doc === 'object' && 'data' in doc) {
      await writeContentDoc(env, sec, {
        data: (doc as VersionedDocument).data,
        status: 'published',
        actor: auth.session.sub,
        role: auth.session.role,
      });
      restoredSections.push(sec);
    }
  }

  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: body.action === 'import' ? 'IMPORT_BACKUP' : 'RESTORE_BACKUP',
    target: body.key || 'uploaded-json',
    details: `Restored sections: ${restoredSections.join(', ')}`,
  });

  return jsonResponse({ success: true, restoredSections });
}

