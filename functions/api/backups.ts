import type { ContentSectionKey, PagesContextLike, VersionedDocument } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';
import {
  KV_MAX_VALUE_BYTES,
  VALID_SECTIONS,
  appendAuditLog,
  contentKey,
  isValidSection,
  listAllKVKeys,
  readContentDoc,
  requireKV,
  writeContentDoc,
} from '../_lib/storage.ts';
import {
  BACKUP_ASSET_PREFIX,
  MAX_PORTABLE_EXPORT_BYTES,
  arrayBufferToBase64,
  base64ToArrayBuffer,
  collectAllMediaEntries,
  computeManifestSha256,
  extractMediaIdsFromSections,
  sha256Hex,
  type AnyBackupBundle,
  type BackupBundleV2,
  type BackupMediaAssetManifest,
} from '../_lib/backup.ts';

interface BackupMeta {
  schemaVersion?: number;
  backupId?: string;
  createdAt?: string;
  createdBy?: string;
  sections?: string[];
  mediaCount?: number;
  totalMediaBytes?: number;
  size?: number;
}

interface MediaRecoverySnapshot {
  binaryKey: string;
  metadataKey: string;
  existed: boolean;
  bytes: ArrayBuffer | null;
  binaryMeta: Record<string, unknown> | null;
  metaDoc: Record<string, unknown> | null;
}

function getBackupIdFromKey(key: string, parsed?: { backupId?: string } | null): string {
  if (parsed?.backupId) return parsed.backupId;
  const lastColon = key.lastIndexOf(':');
  return lastColon >= 0 ? key.slice(lastColon + 1) : key;
}

async function resolveAssetBytes(
  kv: ReturnType<typeof requireKV>,
  bundle: AnyBackupBundle,
  asset: BackupMediaAssetManifest,
  backupKey?: string
): Promise<ArrayBuffer | null> {
  if (bundle.schemaVersion === 2 && bundle.mediaData && typeof bundle.mediaData[asset.mediaId] === 'string') {
    return base64ToArrayBuffer(bundle.mediaData[asset.mediaId]);
  }
  const backupId =
    bundle.schemaVersion === 2
      ? bundle.backupId || (backupKey ? getBackupIdFromKey(backupKey) : '')
      : '';
  const assetKey = asset.assetKey || (backupId ? `${BACKUP_ASSET_PREFIX}${backupId}:${asset.mediaId}` : '');
  if (!assetKey) return null;
  return (await kv.get(assetKey, 'arrayBuffer')) as ArrayBuffer | null;
}

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  const url = new URL(request.url);
  const exportMode = url.searchParams.get('export');
  if (exportMode === 'all' || exportMode === 'backup') {
    const requestedKey = url.searchParams.get('key') || '';
    let sections: Partial<Record<ContentSectionKey, VersionedDocument>> = {};
    let createdAt = new Date().toISOString();
    let createdBy = auth.session.sub;
    const mediaManifest: BackupMediaAssetManifest[] = [];
    const mediaData: Record<string, string> = {};
    let totalMediaBytes = 0;

    if (exportMode === 'backup' && requestedKey) {
      if (!requestedKey.startsWith('backups:') || requestedKey.includes('..')) {
        return jsonResponse({ success: false, error: 'Invalid backup key.' }, 400);
      }
      const stored = (await kv.get(requestedKey, 'json')) as AnyBackupBundle | null;
      if (!stored) {
        return jsonResponse({ success: false, error: 'Backup not found.' }, 404);
      }
      sections = stored.sections || {};
      createdAt = stored.createdAt || createdAt;
      createdBy = stored.createdBy || createdBy;

      if (stored.schemaVersion === 2 && Array.isArray(stored.mediaManifest)) {
        for (const asset of stored.mediaManifest) {
          const bytes = await resolveAssetBytes(kv, stored, asset, requestedKey);
          if (!bytes) {
            return jsonResponse(
              {
                success: false,
                code: 'CORRUPTED_BACKUP',
                error: `Backup asset "${asset.mediaId}" is missing from KV.`,
              },
              500
            );
          }
          totalMediaBytes += bytes.byteLength;
          const estimatedBytes = Math.ceil(totalMediaBytes * 1.37) + JSON.stringify(sections).length;
          if (estimatedBytes > MAX_PORTABLE_EXPORT_BYTES) {
            return jsonResponse(
              {
                success: false,
                code: 'BACKUP_TOO_LARGE',
                error: `Portable export exceeds the 24 MB JSON download limit (estimated ${Math.round(estimatedBytes / (1024 * 1024))} MB with base64 encoding). Use in-KV snapshots for oversized galleries.`,
              },
              413
            );
          }
          const { assetKey: _ignored, ...cleanAsset } = asset;
          mediaManifest.push(cleanAsset);
          mediaData[asset.mediaId] = arrayBufferToBase64(bytes);
        }
      }
    } else {
      for (const sec of VALID_SECTIONS) {
        const doc = await readContentDoc(env, sec);
        if (doc) sections[sec] = doc;
      }
      let collected;
      try {
        collected = await collectAllMediaEntries(env);
      } catch (err: any) {
        return jsonResponse(
          { success: false, code: 'BACKUP_MEDIA_ERROR', error: err?.message || 'Failed to collect media.' },
          413
        );
      }
      totalMediaBytes = collected.totalMediaBytes;
      const estimatedBytes = Math.ceil(totalMediaBytes * 1.37) + JSON.stringify(sections).length;
      if (estimatedBytes > MAX_PORTABLE_EXPORT_BYTES) {
        return jsonResponse(
          {
            success: false,
            code: 'BACKUP_TOO_LARGE',
            error: `Portable export exceeds the 24 MB JSON download limit (estimated ${Math.round(estimatedBytes / (1024 * 1024))} MB with base64 encoding). Use in-KV snapshots instead.`,
          },
          413
        );
      }
      for (const entry of collected.entries) {
        mediaManifest.push(entry.manifest);
        mediaData[entry.manifest.mediaId] = arrayBufferToBase64(entry.bytes);
      }
    }

    const manifestSha256 = await computeManifestSha256({
      schemaVersion: 2,
      createdAt,
      createdBy,
      sections,
      mediaManifest,
      totalMediaBytes,
    });

    const bundle: BackupBundleV2 = {
      schemaVersion: 2,
      createdAt,
      createdBy,
      sections,
      mediaManifest,
      totalMediaBytes,
      manifestSha256,
      mediaData,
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

  const [listedBackups, listedRevisions] = await Promise.all([
    listAllKVKeys<BackupMeta>(kv, 'backups:', 50),
    listAllKVKeys<{ updatedAt?: string }>(kv, 'revisions:', 100),
  ]);

  const backupsWithMeta = await Promise.all(
    listedBackups
      .sort((a, b) => b.name.localeCompare(a.name))
      .map(async (k) => {
        let schemaVersion = k.metadata?.schemaVersion || 1;
        let createdAt = k.metadata?.createdAt || new Date().toISOString();
        let createdBy = k.metadata?.createdBy || 'admin';
        let sections: string[] = Array.isArray(k.metadata?.sections) ? k.metadata.sections : [];
        let mediaCount = k.metadata?.mediaCount ?? 0;
        let totalMediaBytes = k.metadata?.totalMediaBytes ?? 0;
        let size = k.metadata?.size || 0;

        if (!k.metadata || k.metadata.schemaVersion === undefined) {
          try {
            const parsed = (await kv.get(k.name, 'json')) as AnyBackupBundle | null;
            if (parsed) {
              schemaVersion = parsed.schemaVersion || 1;
              if (parsed.createdAt) createdAt = parsed.createdAt;
              if (parsed.createdBy) createdBy = parsed.createdBy;
              if (parsed.sections) sections = Object.keys(parsed.sections);
              if (parsed.schemaVersion === 2) {
                mediaCount = parsed.mediaManifest?.length ?? 0;
                totalMediaBytes = parsed.totalMediaBytes ?? 0;
              }
              size = JSON.stringify(parsed).length + totalMediaBytes;
            }
          } catch {
            // Non-fatal
          }
        }

        return {
          key: k.name,
          schemaVersion,
          size,
          totalMediaBytes,
          mediaCount,
          sectionCount: sections.length,
          uploaded: createdAt,
          createdAt,
          createdBy,
          sections,
          validated: true,
        };
      })
  );

  return jsonResponse({
    success: true,
    backups: backupsWithMeta,
    revisions: listedRevisions
      .map((k) => ({
        key: k.name,
        size: 0,
        uploaded: k.metadata?.updatedAt || '',
      }))
      .sort((a, b) => b.key.localeCompare(a.key)),
  });
}

export async function onRequestDelete(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    requireCsrf: true,
  });
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  const key = new URL(request.url).searchParams.get('key') || '';
  if (!key.startsWith('backups:') || key.includes('..')) {
    return jsonResponse({ success: false, error: 'Invalid backup key.' }, 400);
  }

  const parsed = (await kv.get(key, 'json').catch(() => null)) as AnyBackupBundle | null;
  if (parsed && parsed.schemaVersion === 2) {
    const backupId = getBackupIdFromKey(key, parsed);
    const assetKeys = await listAllKVKeys(kv, `${BACKUP_ASSET_PREFIX}${backupId}:`, 1000);
    await Promise.all(assetKeys.map((a) => kv.delete(a.name).catch(() => undefined)));
  }

  await kv.delete(key);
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
  });
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  let body: {
    action?: 'create' | 'inspect' | 'restore_backup' | 'restore_revision' | 'import';
    key?: string;
    bundle?: AnyBackupBundle;
    confirmOverwrite?: boolean;
    selectedSections?: string[];
    selectedMediaIds?: string[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON payload.' }, 400);
  }

  // ---------------------------------------------------------------------------
  // CREATE IN-KV BACKUP SNAPSHOT (v2 manifest + per-asset KV entries)
  // ---------------------------------------------------------------------------
  if (body.action === 'create') {
    const sections: Partial<Record<ContentSectionKey, VersionedDocument>> = {};
    for (const sec of VALID_SECTIONS) {
      const doc = await readContentDoc(env, sec);
      if (doc) sections[sec] = doc;
    }

    const createdAt = new Date().toISOString();
    const ts = createdAt.replace(/[:.]/g, '-');
    const backupId = `backup-${Math.random().toString(36).slice(2, 7)}`;
    const key = `backups:${ts}:${backupId}`;

    let collected;
    try {
      collected = await collectAllMediaEntries(env, backupId);
    } catch (err: any) {
      return jsonResponse(
        {
          success: false,
          code: 'BACKUP_TOO_LARGE',
          error: err?.message || 'Failed to collect media assets for backup.',
        },
        413
      );
    }

    const writtenAssetKeys: string[] = [];
    try {
      for (const entry of collected.entries) {
        if (!entry.manifest.assetKey) continue;
        await kv.put(entry.manifest.assetKey, entry.bytes, {
          metadata: {
            backupKey: key,
            mediaId: entry.manifest.mediaId,
            sha256: entry.manifest.sha256,
            size: entry.manifest.size,
            contentType: entry.manifest.contentType,
          },
        });
        writtenAssetKeys.push(entry.manifest.assetKey);
      }
    } catch (err: any) {
      await Promise.all(writtenAssetKeys.map((k) => kv.delete(k).catch(() => undefined)));
      return jsonResponse(
        {
          success: false,
          code: 'BACKUP_WRITE_FAILED',
          error: err?.message || 'Failed to write backup media asset to KV.',
        },
        500
      );
    }

    const mediaManifest = collected.entries.map((e) => e.manifest);
    const manifestSha256 = await computeManifestSha256({
      schemaVersion: 2,
      createdAt,
      createdBy: auth.session.sub,
      sections,
      mediaManifest,
      totalMediaBytes: collected.totalMediaBytes,
    });

    const bundle: BackupBundleV2 = {
      schemaVersion: 2,
      backupId,
      createdAt,
      createdBy: auth.session.sub,
      sections,
      mediaManifest,
      totalMediaBytes: collected.totalMediaBytes,
      manifestSha256,
    };

    const serialized = JSON.stringify(bundle);
    if (serialized.length > KV_MAX_VALUE_BYTES) {
      await Promise.all(writtenAssetKeys.map((k) => kv.delete(k).catch(() => undefined)));
      return jsonResponse(
        {
          success: false,
          code: 'BACKUP_TOO_LARGE',
          error: 'Backup manifest exceeds the 25 MiB KV per-value limit.',
        },
        413
      );
    }

    await kv.put(key, serialized, {
      metadata: {
        schemaVersion: 2,
        backupId,
        createdAt,
        createdBy: auth.session.sub,
        sections: Object.keys(sections),
        mediaCount: mediaManifest.length,
        totalMediaBytes: collected.totalMediaBytes,
        size: serialized.length + collected.totalMediaBytes,
      },
    });
    await appendAuditLog(env, {
      actor: auth.session.sub,
      role: auth.session.role,
      action: 'CREATE_BACKUP',
      target: key,
      details: `${Object.keys(sections).length} sections, ${mediaManifest.length} media assets (${Math.round(collected.totalMediaBytes / 1024)} KB)`,
    });
    return jsonResponse({
      success: true,
      key,
      schemaVersion: 2,
      sectionCount: Object.keys(sections).length,
      mediaCount: mediaManifest.length,
      totalMediaBytes: collected.totalMediaBytes,
    });
  }

  // ---------------------------------------------------------------------------
  // RESTORE REVISION (unchanged)
  // ---------------------------------------------------------------------------
  if (body.action === 'restore_revision' && body.key) {
    if (!body.key.startsWith('revisions:') || body.key.includes('..')) {
      return jsonResponse({ success: false, error: 'Invalid revision key.' }, 400);
    }
    const revDoc = (await kv.get(body.key, 'json')) as VersionedDocument | null;
    if (!revDoc) {
      return jsonResponse({ success: false, error: 'Revision not found.' }, 404);
    }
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

  // ---------------------------------------------------------------------------
  // LOAD & VALIDATE BUNDLE FOR INSPECT / RESTORE_BACKUP / IMPORT
  // ---------------------------------------------------------------------------
  let bundleToRestore: AnyBackupBundle | null = null;
  if ((body.action === 'restore_backup' || body.action === 'inspect') && body.key) {
    if (!body.key.startsWith('backups:') || body.key.includes('..')) {
      return jsonResponse({ success: false, error: 'Invalid backup key.' }, 400);
    }
    bundleToRestore = (await kv.get(body.key, 'json')) as AnyBackupBundle | null;
    if (!bundleToRestore) return jsonResponse({ success: false, error: 'Backup not found.' }, 404);
  } else if ((body.action === 'import' || body.action === 'inspect') && body.bundle) {
    bundleToRestore = body.bundle;
  }

  if (
    !bundleToRestore ||
    (bundleToRestore.schemaVersion !== 1 && bundleToRestore.schemaVersion !== 2) ||
    !bundleToRestore.sections ||
    typeof bundleToRestore.sections !== 'object'
  ) {
    return jsonResponse({ success: false, code: 'INVALID_BACKUP', error: 'Invalid or unsupported backup bundle format.' }, 400);
  }

  // Step 1: Validate v2 manifest checksum if present
  if (bundleToRestore.schemaVersion === 2 && bundleToRestore.manifestSha256) {
    const expectedHash = await computeManifestSha256({
      schemaVersion: 2,
      createdAt: bundleToRestore.createdAt,
      createdBy: bundleToRestore.createdBy,
      sections: bundleToRestore.sections,
      mediaManifest: Array.isArray(bundleToRestore.mediaManifest) ? bundleToRestore.mediaManifest : [],
      totalMediaBytes: bundleToRestore.totalMediaBytes || 0,
    });
    if (expectedHash !== bundleToRestore.manifestSha256) {
      return jsonResponse(
        {
          success: false,
          code: 'CORRUPTED_BACKUP',
          error: 'Backup manifest integrity checksum mismatch. The backup may be corrupted.',
        },
        400
      );
    }
  }

  // Step 2: Determine target sections (full vs partial restore)
  const bundleSectionKeys = Object.keys(bundleToRestore.sections).filter((s): s is ContentSectionKey =>
    isValidSection(s)
  );
  const targetSections: ContentSectionKey[] =
    Array.isArray(body.selectedSections) && body.selectedSections.length > 0
      ? body.selectedSections.filter((s): s is ContentSectionKey => isValidSection(s) && s in bundleToRestore!.sections)
      : bundleSectionKeys;

  const targetSectionsMap: Partial<Record<ContentSectionKey, VersionedDocument>> = {};
  for (const sec of targetSections) {
    const doc = bundleToRestore.sections[sec];
    if (!doc || typeof doc !== 'object' || !('data' in doc)) {
      return jsonResponse(
        { success: false, code: 'INVALID_BACKUP', error: `Invalid CMS section payload for "${sec}".` },
        400
      );
    }
    targetSectionsMap[sec] = doc;
  }

  // Step 3: Determine media dependencies & validate media entries + checksums BEFORE any KV write
  const allMediaManifest: BackupMediaAssetManifest[] =
    bundleToRestore.schemaVersion === 2 && Array.isArray(bundleToRestore.mediaManifest)
      ? bundleToRestore.mediaManifest
      : [];
  const manifestById = new Map(allMediaManifest.map((m) => [m.mediaId, m]));

  const isPartialSectionRestore =
    Array.isArray(body.selectedSections) && body.selectedSections.length > 0;
  const requiredMediaIds = extractMediaIdsFromSections(targetSectionsMap);

  let targetMediaAssets: BackupMediaAssetManifest[] = [];
  if (bundleToRestore.schemaVersion === 2) {
    if (Array.isArray(body.selectedMediaIds) && body.selectedMediaIds.length > 0) {
      const selectedSet = new Set([...body.selectedMediaIds, ...requiredMediaIds]);
      targetMediaAssets = allMediaManifest.filter((m) => selectedSet.has(m.mediaId));
    } else if (isPartialSectionRestore) {
      targetMediaAssets = allMediaManifest.filter((m) => requiredMediaIds.has(m.mediaId));
    } else {
      targetMediaAssets = allMediaManifest;
    }

    // Check for missing referenced media in v2 backups
    for (const reqId of requiredMediaIds) {
      if (!manifestById.has(reqId)) {
        // Allow only if already present in live KV
        const existsInKv =
          (await kv.get(`media:images/${reqId}`, 'arrayBuffer').catch(() => null)) ||
          (await kv.get(`media:files/${reqId}`, 'arrayBuffer').catch(() => null));
        if (!existsInKv) {
          return jsonResponse(
            {
              success: false,
              code: 'MISSING_MEDIA_REFERENCE',
              error: `Selected CMS section references media "${reqId}", which is missing from both the backup and live KV.`,
            },
            400
          );
        }
      }
    }
  }

  const validatedMedia: Array<{ asset: BackupMediaAssetManifest; bytes: ArrayBuffer }> = [];
  for (const asset of targetMediaAssets) {
    if (
      !asset.mediaId ||
      !asset.binaryKey ||
      !asset.metadataKey ||
      asset.mediaId.includes('..') ||
      asset.binaryKey.includes('..')
    ) {
      return jsonResponse(
        { success: false, code: 'INVALID_BACKUP', error: `Invalid media manifest entry "${asset.mediaId || 'unknown'}".` },
        400
      );
    }

    let bytes: ArrayBuffer | null = null;
    try {
      bytes = await resolveAssetBytes(kv, bundleToRestore, asset, body.key);
    } catch {
      return jsonResponse(
        { success: false, code: 'CORRUPTED_BACKUP', error: `Failed to decode media data for "${asset.mediaId}".` },
        400
      );
    }

    if (!bytes) {
      return jsonResponse(
        { success: false, code: 'CORRUPTED_BACKUP', error: `Media bytes missing for "${asset.mediaId}".` },
        400
      );
    }
    if (bytes.byteLength > KV_MAX_VALUE_BYTES) {
      return jsonResponse(
        { success: false, code: 'BACKUP_TOO_LARGE', error: `Media asset "${asset.mediaId}" exceeds 25 MiB KV limit.` },
        413
      );
    }
    if (bytes.byteLength !== asset.size) {
      return jsonResponse(
        {
          success: false,
          code: 'CORRUPTED_BACKUP',
          error: `Size mismatch for media "${asset.mediaId}" (expected ${asset.size}, got ${bytes.byteLength}).`,
        },
        400
      );
    }
    const actualSha = await sha256Hex(bytes);
    if (actualSha !== asset.sha256) {
      return jsonResponse(
        {
          success: false,
          code: 'CHECKSUM_MISMATCH',
          error: `Checksum verification failed for media "${asset.mediaId}".`,
        },
        400
      );
    }
    validatedMedia.push({ asset, bytes });
  }

  // Step 4: Check conflicts (newer live sections & colliding media keys)
  const newerSections: Array<{ section: string; currentVersion: number; backupVersion: number }> = [];
  for (const sec of targetSections) {
    const doc = targetSectionsMap[sec]!;
    const existing = await readContentDoc(env, sec);
    const backupVer = typeof doc.version === 'number' ? doc.version : 0;
    const backupTime = Date.parse(doc.updatedAt || bundleToRestore.createdAt || '') || 0;
    const currentTime = Date.parse(existing?.updatedAt || '') || 0;
    if (existing && (existing.version > backupVer || currentTime > backupTime)) {
      newerSections.push({
        section: sec,
        currentVersion: existing.version,
        backupVersion: backupVer,
      });
    }
  }

  const collidingMedia: string[] = [];
  for (const { asset } of validatedMedia) {
    const existingMedia = await kv.get(asset.binaryKey, 'arrayBuffer').catch(() => null);
    if (existingMedia) {
      collidingMedia.push(asset.mediaId);
    }
  }

  // Handle dry-run inspect action
  if (body.action === 'inspect') {
    const totalMediaBytes =
      bundleToRestore.schemaVersion === 2 ? bundleToRestore.totalMediaBytes || 0 : 0;
    return jsonResponse({
      success: true,
      inspection: {
        schemaVersion: bundleToRestore.schemaVersion,
        createdAt: bundleToRestore.createdAt,
        createdBy: bundleToRestore.createdBy,
        sections: bundleSectionKeys,
        sectionCount: bundleSectionKeys.length,
        mediaCount: allMediaManifest.length,
        totalMediaBytes,
        valid: true,
        newerSections,
        collidingMedia,
        requiredMediaForSelected: Array.from(requiredMediaIds),
      },
    });
  }

  if (!body.confirmOverwrite && (newerSections.length > 0 || collidingMedia.length > 0)) {
    const reasons: string[] = [];
    if (newerSections.length > 0) {
      reasons.push(
        `Newer content exists in ${newerSections.map((s) => `${s.section} (v${s.currentVersion} vs backup v${s.backupVersion})`).join(', ')}`
      );
    }
    if (collidingMedia.length > 0) {
      reasons.push(`${collidingMedia.length} existing media asset(s) will be overwritten`);
    }
    return jsonResponse(
      {
        success: false,
        code: 'BACKUP_OVERWRITE_WARNING',
        error: `${reasons.join('; ')}. Confirm overwrite to proceed.`,
        newerSections,
        collidingMedia,
      },
      409
    );
  }

  // Step 5: Prepare recovery snapshot of all affected current KV data
  const sectionRecovery = new Map<ContentSectionKey, VersionedDocument | null>();
  for (const sec of targetSections) {
    sectionRecovery.set(sec, await readContentDoc(env, sec));
  }

  const mediaRecovery: MediaRecoverySnapshot[] = [];
  for (const { asset } of validatedMedia) {
    let existingBytes: ArrayBuffer | null = null;
    let binaryMeta: Record<string, unknown> | null = null;
    if (kv.getWithMetadata) {
      const res = await kv.getWithMetadata<Record<string, unknown>>(asset.binaryKey, 'arrayBuffer').catch(() => ({
        value: null,
        metadata: null,
      }));
      existingBytes = (res.value as ArrayBuffer | null) ?? null;
      binaryMeta = res.metadata ?? null;
    } else {
      existingBytes = (await kv.get(asset.binaryKey, 'arrayBuffer').catch(() => null)) as ArrayBuffer | null;
    }
    const metaDoc = (await kv.get(asset.metadataKey, 'json').catch(() => null)) as Record<string, unknown> | null;
    mediaRecovery.push({
      binaryKey: asset.binaryKey,
      metadataKey: asset.metadataKey,
      existed: Boolean(existingBytes),
      bytes: existingBytes,
      binaryMeta,
      metaDoc,
    });
  }

  // Step 6 & 7: Restore media FIRST, then CMS sections SECOND, with best-effort rollback on failure
  const restoredMedia: string[] = [];
  const restoredSections: string[] = [];
  const failedMedia: Array<{ mediaId: string; error: string }> = [];
  const failedSections: Array<{ section: string; error: string }> = [];
  let restoreError: string | null = null;

  try {
    // Step 6: Restore media bytes and metadata
    for (const { asset, bytes } of validatedMedia) {
      const mediaMeta = {
        key: asset.binaryKey,
        mediaId: asset.mediaId,
        url: asset.url,
        folder: asset.folder,
        name: asset.name,
        originalName: asset.originalName,
        contentType: asset.contentType,
        size: asset.size,
        uploaded: asset.uploaded,
        ...(asset.uploadedBy ? { uploadedBy: asset.uploadedBy } : {}),
      };
      try {
        await kv.put(asset.binaryKey, bytes, { metadata: mediaMeta });
        await kv.put(asset.metadataKey, JSON.stringify(mediaMeta));
        restoredMedia.push(asset.mediaId);
      } catch (err: any) {
        failedMedia.push({ mediaId: asset.mediaId, error: err?.message || 'Media write failed' });
        throw new Error(`Failed to restore media "${asset.mediaId}": ${err?.message || 'Write failed'}`);
      }
    }

    // Step 7: Restore CMS sections (only after all required media is available)
    for (const sec of targetSections) {
      const doc = targetSectionsMap[sec]!;
      try {
        const res = await writeContentDoc(env, sec, {
          data: doc.data,
          status: 'published',
          actor: auth.session.sub,
          role: auth.session.role,
          skipAudit: true,
        });
        if (!res.ok) {
          failedSections.push({ section: sec, error: res.error });
          throw new Error(res.error);
        }
        restoredSections.push(sec);
      } catch (err: any) {
        if (!failedSections.some((f) => f.section === sec)) {
          failedSections.push({ section: sec, error: err?.message || 'Section write failed' });
        }
        throw new Error(`Failed to restore section "${sec}": ${err?.message || 'Write failed'}`);
      }
    }

    // Step 8: Verify restored assets and sections are retrievable
    for (const { asset } of validatedMedia) {
      const checkBytes = (await kv.get(asset.binaryKey, 'arrayBuffer').catch(() => null)) as ArrayBuffer | null;
      if (!checkBytes || checkBytes.byteLength !== asset.size) {
        failedMedia.push({ mediaId: asset.mediaId, error: 'Post-restore verification failed' });
        throw new Error(`Post-restore verification failed for media "${asset.mediaId}".`);
      }
    }
    for (const sec of restoredSections) {
      const checkDoc = await kv.get(contentKey(sec as ContentSectionKey), 'json').catch(() => null);
      if (!checkDoc) {
        failedSections.push({ section: sec, error: 'Post-restore verification failed' });
        throw new Error(`Post-restore verification failed for section "${sec}".`);
      }
    }
  } catch (err: any) {
    restoreError = err?.message || 'Restore failed';
  }

  // Best-effort rollback if any step failed
  if (restoreError) {
    const rolledBack: string[] = [];
    const unresolved: string[] = [];

    for (const sec of restoredSections) {
      const prev = sectionRecovery.get(sec as ContentSectionKey);
      try {
        if (prev) {
          await kv.put(contentKey(sec as ContentSectionKey), JSON.stringify(prev));
        } else {
          await kv.delete(contentKey(sec as ContentSectionKey));
        }
        rolledBack.push(`section:${sec}`);
      } catch {
        unresolved.push(`section:${sec}`);
      }
    }

    for (const mediaId of restoredMedia) {
      const snap = mediaRecovery.find((m) => m.binaryKey.endsWith(`/${mediaId}`));
      if (!snap) continue;
      try {
        if (snap.existed && snap.bytes) {
          await kv.put(snap.binaryKey, snap.bytes, snap.binaryMeta ? { metadata: snap.binaryMeta } : undefined);
          if (snap.metaDoc) {
            await kv.put(snap.metadataKey, JSON.stringify(snap.metaDoc));
          }
        } else {
          await kv.delete(snap.binaryKey);
          await kv.delete(snap.metadataKey);
        }
        rolledBack.push(`media:${mediaId}`);
      } catch {
        unresolved.push(`media:${mediaId}`);
      }
    }

    await appendAuditLog(env, {
      actor: auth.session.sub,
      role: auth.session.role,
      action: body.action === 'import' ? 'IMPORT_BACKUP' : 'RESTORE_BACKUP',
      target: body.key || 'uploaded-json',
      details: `FAILED (${restoreError}); rolledBack: ${rolledBack.length}, unresolved: ${unresolved.length}`,
    });

    return jsonResponse(
      {
        success: false,
        code: unresolved.length > 0 ? 'RESTORE_PARTIAL_FAILURE' : 'RESTORE_ROLLED_BACK',
        error: restoreError,
        restoredSections,
        restoredMedia,
        rolledBack,
        unresolved,
        failedSections,
        failedMedia,
      },
      500
    );
  }

  // Step 9: Record audit event
  await appendAuditLog(env, {
    actor: auth.session.sub,
    role: auth.session.role,
    action: body.action === 'import' ? 'IMPORT_BACKUP' : 'RESTORE_BACKUP',
    target: body.key || 'uploaded-json',
    details: `Restored ${restoredSections.length} section(s) & ${restoredMedia.length} media asset(s)`,
  });

  return jsonResponse({
    success: true,
    schemaVersion: bundleToRestore.schemaVersion,
    restoredSections,
    restoredMedia,
    verified: true,
  });
}
