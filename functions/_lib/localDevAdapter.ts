import fs from 'node:fs';
import path from 'node:path';
import type {
  Env,
  KVListKeyLike,
  KVListResultLike,
  KVNamespaceLike,
  KVPutOptionsLike,
  PagesContextLike,
} from './types.ts';
import { KV_MAX_VALUE_BYTES } from './storage.ts';
import * as authLogin from '../api/auth/login.ts';
import * as authLogout from '../api/auth/logout.ts';
import * as authSession from '../api/auth/session.ts';
import * as authDiag from '../api/auth/diag.ts';
import * as contentSection from '../api/content/[section].ts';
import * as mediaList from '../api/media/list.ts';
import * as mediaUpload from '../api/media/upload.ts';
import * as mediaServe from '../api/media/[[path]].ts';
import * as enquiries from '../api/enquiries.ts';
import * as backups from '../api/backups.ts';
import * as audit from '../api/audit.ts';
import * as health from '../api/health.ts';
import * as search from '../api/search.ts';
import * as staff from '../api/staff.ts';

/**
 * Local file-backed Workers KV-compatible namespace for development (`npm run dev`).
 * Persists keys to `.wrangler-local-kv/` (gitignored) so local dev never
 * touches production Cloudflare Workers KV.
 */
export class LocalFileKVNamespace implements KVNamespaceLike {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private resolveSafe(key: string): string {
    if (!key || key.length > 512) {
      throw new Error('Invalid KV key');
    }
    const segments = key.replace(/\\/g, '/').split('/').filter(Boolean);
    if (segments.length === 0 || segments.some((s) => s === '.' || s === '..')) {
      throw new Error('Invalid KV key path');
    }
    const encoded = segments.map((s) => encodeURIComponent(s));
    const full = path.resolve(this.baseDir, ...encoded);
    if (!full.startsWith(path.resolve(this.baseDir))) {
      throw new Error('Invalid KV key path');
    }
    return full;
  }

  private readMeta(filePath: string): { metadata?: Record<string, unknown>; expiresAt?: number } | null {
    const metaPath = `${filePath}.otskvmeta.json`;
    if (!fs.existsSync(metaPath)) return null;
    try {
      return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch {
      return null;
    }
  }

  private isExpired(meta: { expiresAt?: number } | null): boolean {
    return Boolean(meta?.expiresAt && Date.now() >= meta.expiresAt);
  }

  async getWithMetadata<M = Record<string, unknown>>(
    key: string,
    type: 'text' | 'json' | 'arrayBuffer' | 'stream' = 'text'
  ): Promise<{ value: any; metadata: M | null }> {
    const filePath = this.resolveSafe(key);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      return { value: null, metadata: null };
    }
    const meta = this.readMeta(filePath);
    if (this.isExpired(meta)) {
      await this.delete(key);
      return { value: null, metadata: null };
    }
    const buf = fs.readFileSync(filePath);
    const metadata = (meta?.metadata ?? null) as M | null;
    if (type === 'arrayBuffer') {
      return {
        value: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
        metadata,
      };
    }
    if (type === 'stream') {
      return {
        value: new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(buf));
            controller.close();
          },
        }),
        metadata,
      };
    }
    if (type === 'json') {
      return { value: JSON.parse(buf.toString('utf8')), metadata };
    }
    return { value: buf.toString('utf8'), metadata };
  }

  async get(key: string, type: 'text' | 'json' | 'arrayBuffer' | 'stream' = 'text'): Promise<any> {
    const res = await this.getWithMetadata(key, type);
    return res.value;
  }

  async put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView | ReadableStream,
    options?: KVPutOptionsLike
  ): Promise<void> {
    const filePath = this.resolveSafe(key);
    let data: Buffer;
    if (typeof value === 'string') {
      data = Buffer.from(value, 'utf8');
    } else if (value instanceof ArrayBuffer) {
      data = Buffer.from(new Uint8Array(value));
    } else if (ArrayBuffer.isView(value)) {
      data = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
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

    if (data.byteLength > KV_MAX_VALUE_BYTES) {
      throw new Error(`KV value exceeds maximum allowed size (${KV_MAX_VALUE_BYTES} bytes).`);
    }

    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, data);

    const expiresAt =
      typeof options?.expiration === 'number'
        ? options.expiration * 1000
        : typeof options?.expirationTtl === 'number'
        ? Date.now() + options.expirationTtl * 1000
        : undefined;

    if (options?.metadata || expiresAt) {
      fs.writeFileSync(
        `${filePath}.otskvmeta.json`,
        JSON.stringify({ metadata: options?.metadata, expiresAt }),
        'utf8'
      );
    } else if (fs.existsSync(`${filePath}.otskvmeta.json`)) {
      fs.unlinkSync(`${filePath}.otskvmeta.json`);
    }
  }

  async delete(key: string): Promise<void> {
    const filePath = this.resolveSafe(key);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    if (fs.existsSync(`${filePath}.otskvmeta.json`)) fs.unlinkSync(`${filePath}.otskvmeta.json`);
  }

  async list<M = Record<string, unknown>>(options?: {
    prefix?: string;
    limit?: number;
    cursor?: string;
  }): Promise<KVListResultLike<M>> {
    const prefix = options?.prefix || '';
    const limit = Math.min(1000, Math.max(1, options?.limit ?? 1000));
    const offset = options?.cursor ? Math.max(0, Number(options.cursor) || 0) : 0;
    const allKeys: Array<KVListKeyLike<M>> = [];

    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (!entry.name.endsWith('.otskvmeta.json')) {
          const relParts = path.relative(this.baseDir, full).split(path.sep);
          const decodedKey = relParts.map((p) => decodeURIComponent(p)).join('/');
          if (!prefix || decodedKey.startsWith(prefix)) {
            const meta = this.readMeta(full);
            if (this.isExpired(meta)) {
              fs.unlinkSync(full);
              if (fs.existsSync(`${full}.otskvmeta.json`)) fs.unlinkSync(`${full}.otskvmeta.json`);
              continue;
            }
            allKeys.push({
              name: decodedKey,
              expiration: meta?.expiresAt ? Math.floor(meta.expiresAt / 1000) : undefined,
              metadata: meta?.metadata as M | undefined,
            });
          }
        }
      }
    };

    walk(this.baseDir);
    allKeys.sort((a, b) => a.name.localeCompare(b.name));
    const slice = allKeys.slice(offset, offset + limit);
    const nextOffset = offset + slice.length;
    const list_complete = nextOffset >= allKeys.length;
    return {
      keys: slice,
      list_complete,
      cursor: list_complete ? undefined : String(nextOffset),
    };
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
    OTS_KV: new LocalFileKVNamespace(path.join(rootDir, '.wrangler-local-kv')),
    ADMIN_USERNAME: devVars.ADMIN_USERNAME || process.env.ADMIN_USERNAME,
    ADMIN_PASSWORD_HASH: devVars.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD_HASH,
    STAFF_ACCOUNTS_JSON: devVars.STAFF_ACCOUNTS_JSON || process.env.STAFF_ACCOUNTS_JSON,
    AUTH_SECRET: devVars.AUTH_SECRET || process.env.AUTH_SECRET,
    STORAGE_MODE: 'local-dev-kv',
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
  if (pathname === '/api/auth/diag' && method === 'GET') return authDiag.onRequestGet(ctx());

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
    if (method === 'DELETE') return enquiries.onRequestDelete(ctx());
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

