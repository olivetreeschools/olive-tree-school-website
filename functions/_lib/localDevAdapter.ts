import fs from 'node:fs';
import path from 'node:path';
import type { Env, PagesContextLike, R2BucketLike, R2ListResultLike, R2ObjectBodyLike, R2PutOptionsLike } from './types.ts';
import * as authLogin from '../api/auth/login.ts';
import * as authLogout from '../api/auth/logout.ts';
import * as authSession from '../api/auth/session.ts';
import * as contentSection from '../api/content/[section].ts';
import * as mediaList from '../api/media/list.ts';
import * as mediaUpload from '../api/media/upload.ts';
import * as mediaServe from '../api/media/[...path].ts';
import * as enquiries from '../api/enquiries.ts';
import * as backups from '../api/backups.ts';
import * as audit from '../api/audit.ts';
import * as health from '../api/health.ts';
import * as search from '../api/search.ts';
import * as staff from '../api/staff.ts';

/**
 * Local file-backed R2-compatible bucket for development (`npm run dev`).
 * Persists objects to `.wrangler-local-r2/` (gitignored) so local dev never
 * pretends to save to production Cloudflare R2.
 */
export class LocalFileR2Bucket implements R2BucketLike {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private resolveSafe(key: string): string {
    const normalized = key.replace(/\\/g, '/').replace(/^\/+/, '');
    const full = path.resolve(this.baseDir, normalized);
    if (!full.startsWith(path.resolve(this.baseDir))) {
      throw new Error('Invalid R2 key path');
    }
    return full;
  }

  async get(key: string): Promise<R2ObjectBodyLike | null> {
    const filePath = this.resolveSafe(key);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      return null;
    }
    const buf = fs.readFileSync(filePath);
    const metaPath = `${filePath}.otsmeta.json`;
    let httpMetadata: { contentType?: string; cacheControl?: string } | undefined;
    if (fs.existsSync(metaPath)) {
      try {
        httpMetadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      } catch {
        // Ignore metadata parse error
      }
    }
    return {
      httpMetadata,
      size: buf.byteLength,
      async arrayBuffer() {
        return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      },
      async text() {
        return buf.toString('utf8');
      },
      async json<T = unknown>() {
        return JSON.parse(buf.toString('utf8')) as T;
      },
    };
  }

  async put(
    key: string,
    value: string | ArrayBuffer | Uint8Array | ReadableStream,
    options?: R2PutOptionsLike
  ): Promise<void> {
    const filePath = this.resolveSafe(key);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    let data: Buffer;
    if (typeof value === 'string') {
      data = Buffer.from(value, 'utf8');
    } else if (value instanceof ArrayBuffer) {
      data = Buffer.from(new Uint8Array(value));
    } else if (value instanceof Uint8Array) {
      data = Buffer.from(value);
    } else {
      const reader = value.getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        if (chunk) chunks.push(chunk);
      }
      data = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    }
    fs.writeFileSync(filePath, data);
    if (options?.httpMetadata) {
      fs.writeFileSync(`${filePath}.otsmeta.json`, JSON.stringify(options.httpMetadata), 'utf8');
    }
  }

  async delete(key: string | string[]): Promise<void> {
    const keys = Array.isArray(key) ? key : [key];
    for (const k of keys) {
      const filePath = this.resolveSafe(k);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      if (fs.existsSync(`${filePath}.otsmeta.json`)) fs.unlinkSync(`${filePath}.otsmeta.json`);
    }
  }

  async list(options?: { prefix?: string; limit?: number }): Promise<R2ListResultLike> {
    const prefix = (options?.prefix || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const limit = options?.limit ?? 1000;
    const objects: R2ListResultLike['objects'] = [];

    const walk = (dir: string) => {
      if (!fs.existsSync(dir) || objects.length >= limit) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (!entry.name.endsWith('.otsmeta.json')) {
          const rel = path.relative(this.baseDir, full).replace(/\\/g, '/');
          if (!prefix || rel.startsWith(prefix)) {
            const stat = fs.statSync(full);
            objects.push({
              key: rel,
              size: stat.size,
              uploaded: stat.mtime,
            });
          }
        }
      }
    };

    walk(this.baseDir);
    return { objects: objects.slice(0, limit), truncated: false };
  }
}

export function loadDevVars(rootDir: string): Record<string, string> {
  const devVarsPath = path.join(rootDir, '.dev.vars');
  const vars: Record<string, string> = {};
  if (!fs.existsSync(devVarsPath)) return vars;
  const lines = fs.readFileSync(devVarsPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      vars[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return vars;
}

export function createLocalDevEnv(rootDir: string): Env {
  const devVars = loadDevVars(rootDir);
  return {
    OTS_BUCKET: new LocalFileR2Bucket(path.join(rootDir, '.wrangler-local-r2')),
    ADMIN_USERNAME: devVars.ADMIN_USERNAME || process.env.ADMIN_USERNAME,
    ADMIN_PASSWORD_HASH: devVars.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD_HASH,
    STAFF_ACCOUNTS_JSON: devVars.STAFF_ACCOUNTS_JSON || process.env.STAFF_ACCOUNTS_JSON,
    AUTH_SECRET: devVars.AUTH_SECRET || process.env.AUTH_SECRET,
    STORAGE_MODE: 'local-dev-r2',
  };
}

export async function dispatchLocalPagesFunction(
  request: Request,
  env: Env
): Promise<Response | null> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();
  const ctx = (params: Record<string, string | string[]> = {}): PagesContextLike => ({
    request,
    env,
    params,
  });

  if (pathname === '/api/auth/login' && method === 'POST') return authLogin.onRequestPost(ctx());
  if (pathname === '/api/auth/logout' && method === 'POST') return authLogout.onRequestPost(ctx());
  if (pathname === '/api/auth/session' && method === 'GET') return authSession.onRequestGet(ctx());

  if (pathname.startsWith('/api/content/')) {
    const section = pathname.slice('/api/content/'.length);
    if (method === 'GET') return contentSection.onRequestGet(ctx({ section }));
    if (method === 'PUT') return contentSection.onRequestPut(ctx({ section }));
  }

  if (pathname === '/api/media/list' && method === 'GET') return mediaList.onRequestGet(ctx());
  if (pathname === '/api/media/upload' && method === 'POST') return mediaUpload.onRequestPost(ctx());
  if (pathname.startsWith('/api/media/')) {
    const segments = pathname.slice('/api/media/'.length).split('/').filter(Boolean);
    if (method === 'GET') return mediaServe.onRequestGet(ctx({ path: segments }));
    if (method === 'DELETE') return mediaServe.onRequestDelete(ctx({ path: segments }));
  }

  if (pathname === '/api/enquiries') {
    if (method === 'GET') return enquiries.onRequestGet(ctx());
    if (method === 'POST') return enquiries.onRequestPost(ctx());
    if (method === 'PATCH') return enquiries.onRequestPatch(ctx());
  }

  if (pathname === '/api/backups') {
    if (method === 'GET') return backups.onRequestGet(ctx());
    if (method === 'POST') return backups.onRequestPost(ctx());
    if (method === 'DELETE') return backups.onRequestDelete(ctx());
  }

  if (pathname === '/api/audit' && method === 'GET') return audit.onRequestGet(ctx());
  if (pathname === '/api/health' && method === 'GET') return health.onRequestGet(ctx());
  if (pathname === '/api/search' && method === 'GET') return search.onRequestGet(ctx());
  if (pathname === '/api/staff' && method === 'GET') return staff.onRequestGet(ctx());

  return null;
}

