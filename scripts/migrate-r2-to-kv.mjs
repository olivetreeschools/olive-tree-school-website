#!/usr/bin/env node
/**
 * Safe, resumable R2 -> Workers KV migration utility for Olive Tree School.
 *
 * Modes:
 *   Local test mode:
 *     node scripts/migrate-r2-to-kv.mjs --local --r2-dir .wrangler-local-r2 --kv-dir .wrangler-local-kv [--dry-run] [--overwrite]
 *
 *   Cloudflare API mode (requires CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, R2_BUCKET_NAME, KV_NAMESPACE_ID):
 *     node scripts/migrate-r2-to-kv.mjs --remote [--dry-run] [--overwrite]
 *
 * Safety guarantees:
 *   - Never deletes or modifies source R2 objects.
 *   - Skips keys that already exist in target KV unless --overwrite is passed.
 *   - Migrates unexpired revoked sessions from auth/revoked-sessions.json into auth:revoked:{jti} with TTL.
 *   - Verifies SHA-256 integrity after each write.
 *   - Accounts for every R2 object in migrated[], skipped[], or failed[].
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const KV_MAX_VALUE_BYTES = 25 * 1024 * 1024;
const KV_FREE_DAILY_WRITES = 1000;

function parseArgs(argv) {
  const args = {
    mode: 'local',
    dryRun: false,
    overwrite: false,
    r2Dir: '.wrangler-local-r2',
    kvDir: '.wrangler-local-kv',
    reportPath: 'scratch/r2-to-kv-migration-report.json',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--remote') args.mode = 'remote';
    else if (a === '--local') args.mode = 'local';
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--overwrite') args.overwrite = true;
    else if (a === '--r2-dir' && argv[i + 1]) args.r2Dir = argv[++i];
    else if (a === '--kv-dir' && argv[i + 1]) args.kvDir = argv[++i];
    else if (a === '--report' && argv[i + 1]) args.reportPath = argv[++i];
  }
  return args;
}

export function mapR2KeyToKV(r2Key, contentType = '') {
  if (r2Key === 'auth/revoked-sessions.json') {
    return { kind: 'revoked_sessions', kvKey: 'auth:revoked:*' };
  }
  if (r2Key === 'audit/log.json') {
    return { kvKey: 'audit:log', kind: 'audit' };
  }
  if (r2Key.startsWith('content/') && r2Key.endsWith('.json')) {
    const section = r2Key.slice('content/'.length, -'.json'.length);
    return { kvKey: `cms:content:${section}`, kind: 'content', section };
  }
  if (r2Key.startsWith('revisions/') && r2Key.endsWith('.json')) {
    const rest = r2Key.slice('revisions/'.length, -'.json'.length);
    const [section, ...verParts] = rest.split('/');
    return {
      kvKey: `revisions:${section}:${verParts.join('_')}`,
      kind: 'revision',
      section,
    };
  }
  if (r2Key.startsWith('backups/') && r2Key.endsWith('.json')) {
    const name = r2Key.slice('backups/'.length, -'.json'.length).replace(/[^a-zA-Z0-9_-]/g, '-');
    return { kvKey: `backups:${name}:migrated`, kind: 'backup' };
  }
  if (r2Key.startsWith('enquiries/') && r2Key.endsWith('.json')) {
    const rest = r2Key.slice('enquiries/'.length, -'.json'.length);
    const [type, ...idParts] = rest.split('/');
    return { kvKey: `enquiries:${type}:${idParts.join('-')}`, kind: 'enquiry', type };
  }
  if (r2Key.startsWith('media/')) {
    const relPath = r2Key.slice('media/'.length);
    const parts = relPath.split('/');
    const folder = parts[0] || 'gallery';
    const name = parts.slice(1).join('/') || relPath;
    const isPdf = contentType === 'application/pdf' || relPath.toLowerCase().endsWith('.pdf');
    return {
      kvKey: isPdf ? `media:files/${relPath}` : `media:images/${relPath}`,
      metaKey: `media:metadata/${relPath}`,
      kind: 'media',
      relPath,
      folder,
      name,
      isPdf,
    };
  }
  return { skip: true, reason: `Unsupported/unrecognized R2 key pattern: ${r2Key}` };
}

function guessContentType(key) {
  const lower = key.toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.json')) return 'application/json';
  return 'application/octet-stream';
}

function createLocalClients(r2Dir, kvDir) {
  const encodeKeyPath = (key) => {
    const segments = key.split('/').filter(Boolean).map((s) => encodeURIComponent(s));
    return path.resolve(kvDir, ...segments);
  };

  const listR2 = async () => {
    const items = [];
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (!entry.name.endsWith('.otsmeta.json')) {
          const rel = path.relative(r2Dir, full).replace(/\\/g, '/');
          const metaPath = `${full}.otsmeta.json`;
          let contentType = guessContentType(rel);
          if (fs.existsSync(metaPath)) {
            try {
              const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
              if (m.contentType) contentType = m.contentType;
            } catch {
              // ignore
            }
          }
          items.push({ key: rel, size: fs.statSync(full).size, contentType });
        }
      }
    };
    walk(r2Dir);
    return items;
  };

  const getR2 = async (key) => fs.readFileSync(path.resolve(r2Dir, key));
  const existsKV = async (key) => fs.existsSync(encodeKeyPath(key));

  const putKV = async (key, buf, metadata, expirationTtl) => {
    const full = encodeKeyPath(key);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, buf);
    const expiresAt = typeof expirationTtl === 'number' ? Date.now() + expirationTtl * 1000 : undefined;
    if (metadata || expiresAt) {
      fs.writeFileSync(`${full}.otskvmeta.json`, JSON.stringify({ metadata, expiresAt }), 'utf8');
    }
  };

  const getKVBytes = async (key) => {
    const full = encodeKeyPath(key);
    return fs.existsSync(full) ? fs.readFileSync(full) : null;
  };

  return { listR2, getR2, existsKV, putKV, getKVBytes };
}

function createRemoteClients() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const bucket = process.env.R2_BUCKET_NAME;
  const namespaceId = process.env.KV_NAMESPACE_ID;

  if (!accountId || !apiToken || !bucket || !namespaceId) {
    throw new Error(
      'Remote mode requires CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, R2_BUCKET_NAME, and KV_NAMESPACE_ID environment variables.'
    );
  }

  const headers = { Authorization: `Bearer ${apiToken}` };
  const base = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;

  const listR2 = async () => {
    const items = [];
    let cursor = '';
    while (true) {
      const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
      const res = await fetch(`${base}/r2/buckets/${bucket}/objects${qs}`, { headers });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(`R2 list failed: ${JSON.stringify(data.errors)}`);
      for (const o of data.result || []) {
        items.push({
          key: o.key,
          size: o.size || 0,
          contentType: o.http_metadata?.contentType || guessContentType(o.key),
        });
      }
      if (!data.result_info?.cursor) break;
      cursor = data.result_info.cursor;
    }
    return items;
  };

  const getR2 = async (key) => {
    const res = await fetch(`${base}/r2/buckets/${bucket}/objects/${encodeURIComponent(key)}`, { headers });
    if (!res.ok) throw new Error(`R2 get failed (${res.status}) for ${key}`);
    return Buffer.from(await res.arrayBuffer());
  };

  const existsKV = async (key) => {
    const res = await fetch(`${base}/storage/kv/namespaces/${namespaceId}/values/${encodeURIComponent(key)}`, {
      method: 'GET',
      headers,
    });
    return res.status === 200;
  };

  const putKV = async (key, buf, metadata, expirationTtl) => {
    const form = new FormData();
    form.append('value', new Blob([buf]));
    if (metadata) form.append('metadata', JSON.stringify(metadata));
    const ttlQuery = typeof expirationTtl === 'number' ? `?expiration_ttl=${Math.max(60, Math.ceil(expirationTtl))}` : '';
    const res = await fetch(`${base}/storage/kv/namespaces/${namespaceId}/values/${encodeURIComponent(key)}${ttlQuery}`, {
      method: 'PUT',
      headers,
      body: form,
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`KV put failed (${res.status}) for ${key}: ${txt}`);
    }
  };

  const getKVBytes = async (key) => {
    const res = await fetch(`${base}/storage/kv/namespaces/${namespaceId}/values/${encodeURIComponent(key)}`, {
      headers,
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  };

  return { listR2, getR2, existsKV, putKV, getKVBytes };
}

export async function runMigration(options) {
  const clients =
    options.mode === 'remote'
      ? createRemoteClients()
      : createLocalClients(options.r2Dir, options.kvDir);

  const objects = await clients.listR2();
  const totalBytes = objects.reduce((acc, o) => acc + (o.size || 0), 0);
  const largestObjects = [...objects]
    .sort((a, b) => (b.size || 0) - (a.size || 0))
    .slice(0, 5)
    .map((o) => ({ key: o.key, size: o.size }));

  const report = {
    startedAt: new Date().toISOString(),
    mode: options.mode,
    dryRun: options.dryRun,
    overwrite: options.overwrite,
    totalR2Objects: objects.length,
    totalBytes,
    largestObjects,
    unsupportedObjects: [],
    existingDestinationKeys: 0,
    projectedKvWrites: 0,
    fitsDailyFreeTierWrites: true,
    migrated: [],
    skipped: [],
    failed: [],
  };

  for (const obj of objects) {
    const mapped = mapR2KeyToKV(obj.key, obj.contentType);
    if (mapped.skip) {
      report.unsupportedObjects.push({ r2Key: obj.key, size: obj.size, reason: mapped.reason });
      report.skipped.push({ r2Key: obj.key, reason: mapped.reason });
      continue;
    }

    if (obj.size > KV_MAX_VALUE_BYTES) {
      report.unsupportedObjects.push({ r2Key: obj.key, size: obj.size, reason: 'Exceeds 25 MiB KV limit' });
      report.failed.push({ r2Key: obj.key, kvKey: mapped.kvKey, error: 'Exceeds 25 MiB KV limit' });
      continue;
    }

    if (mapped.kind === 'revoked_sessions') {
      try {
        const raw = await clients.getR2(obj.key);
        const list = JSON.parse(raw.toString('utf8'));
        const now = Date.now();
        const active = (Array.isArray(list) ? list : []).filter(
          (e) => e && typeof e.jti === 'string' && typeof e.exp === 'number' && e.exp > now
        );
        if (active.length === 0) {
          report.skipped.push({ r2Key: obj.key, reason: 'No unexpired revoked sessions to migrate' });
          continue;
        }
        let migratedJtis = 0;
        let skippedJtis = 0;
        for (const entry of active) {
          const jtiKey = `auth:revoked:${entry.jti}`;
          const exists = await clients.existsKV(jtiKey);
          if (exists && !options.overwrite) {
            report.existingDestinationKeys += 1;
            skippedJtis += 1;
            continue;
          }
          const ttl = Math.max(60, Math.ceil((entry.exp - now) / 1000));
          report.projectedKvWrites += 1;
          if (!options.dryRun) {
            await clients.putKV(jtiKey, Buffer.from('1', 'utf8'), undefined, ttl);
          }
          migratedJtis += 1;
        }
        if (migratedJtis > 0) {
          report.migrated.push({
            r2Key: obj.key,
            kvKey: `auth:revoked:* (${migratedJtis} active JTIs)`,
            size: raw.byteLength,
            dryRun: options.dryRun,
          });
        } else {
          report.skipped.push({
            r2Key: obj.key,
            reason: `All ${skippedJtis} active revoked JTIs already exist in KV`,
          });
        }
      } catch (err) {
        report.failed.push({ r2Key: obj.key, kvKey: 'auth:revoked:*', error: err?.message || String(err) });
      }
      continue;
    }

    try {
      const alreadyExists = await clients.existsKV(mapped.kvKey);
      if (alreadyExists && !options.overwrite) {
        report.existingDestinationKeys += 1;
        report.skipped.push({ r2Key: obj.key, kvKey: mapped.kvKey, reason: 'Already exists in KV' });
        continue;
      }

      const writesForObj = mapped.metaKey ? 2 : 1;
      report.projectedKvWrites += writesForObj;

      if (options.dryRun) {
        report.migrated.push({ r2Key: obj.key, kvKey: mapped.kvKey, size: obj.size, dryRun: true });
        continue;
      }

      const buf = await clients.getR2(obj.key);
      const srcHash = crypto.createHash('sha256').update(buf).digest('hex');

      let metadata;
      if (mapped.kind === 'media') {
        metadata = {
          key: mapped.kvKey,
          mediaId: mapped.relPath,
          url: `/api/media/${mapped.relPath}`,
          folder: mapped.folder,
          name: mapped.name,
          originalName: mapped.name,
          contentType: obj.contentType,
          size: buf.byteLength,
          uploaded: new Date().toISOString(),
          uploadedBy: 'r2-migration',
        };
      } else if (mapped.kind === 'content') {
        const parsed = JSON.parse(buf.toString('utf8'));
        metadata = {
          section: mapped.section,
          version: parsed.version,
          status: parsed.status,
          updatedAt: parsed.updatedAt,
        };
      }

      await clients.putKV(mapped.kvKey, buf, metadata);
      if (mapped.metaKey && metadata) {
        await clients.putKV(mapped.metaKey, Buffer.from(JSON.stringify(metadata), 'utf8'));
      }

      const readBack = await clients.getKVBytes(mapped.kvKey);
      if (!readBack) throw new Error('Verification failed: key not readable after write');
      const dstHash = crypto.createHash('sha256').update(readBack).digest('hex');
      if (srcHash !== dstHash) throw new Error('Verification failed: SHA-256 mismatch after write');

      report.migrated.push({ r2Key: obj.key, kvKey: mapped.kvKey, size: buf.byteLength, sha256: srcHash });
    } catch (err) {
      report.failed.push({ r2Key: obj.key, kvKey: mapped.kvKey, error: err?.message || String(err) });
    }
  }

  report.fitsDailyFreeTierWrites = report.projectedKvWrites <= KV_FREE_DAILY_WRITES;
  report.finishedAt = new Date().toISOString();
  if (options.reportPath) {
    fs.mkdirSync(path.dirname(options.reportPath), { recursive: true });
    fs.writeFileSync(options.reportPath, JSON.stringify(report, null, 2), 'utf8');
  }
  return report;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const opts = parseArgs(process.argv.slice(2));
  runMigration(opts)
    .then((report) => {
      console.log(
        JSON.stringify(
          {
            totalR2Objects: report.totalR2Objects,
            totalBytes: report.totalBytes,
            largestObjects: report.largestObjects,
            unsupportedObjects: report.unsupportedObjects.length,
            existingDestinationKeys: report.existingDestinationKeys,
            projectedKvWrites: report.projectedKvWrites,
            fitsDailyFreeTierWrites: report.fitsDailyFreeTierWrites,
            migratedCount: report.migrated.length,
            skippedCount: report.skipped.length,
            failedCount: report.failed.length,
            reportPath: opts.reportPath,
          },
          null,
          2
        )
      );
      if (report.failed.length > 0) process.exit(1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
