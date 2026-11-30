export interface R2ObjectBodyLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
  size?: number;
  etag?: string;
}

export interface R2PutOptionsLike {
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
  customMetadata?: Record<string, string>;
}

export interface R2ListResultLike {
  objects: Array<{
    key: string;
    size: number;
    uploaded: Date;
    httpMetadata?: { contentType?: string };
  }>;
  truncated: boolean;
  cursor?: string;
}

export interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>;
  put(key: string, value: string | ArrayBuffer | Uint8Array | ReadableStream, options?: R2PutOptionsLike): Promise<unknown>;
  delete(key: string | string[]): Promise<void>;
  list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<R2ListResultLike>;
}

export interface KVNamespaceLike {
  get(key: string, type?: 'text' | 'json'): Promise<any>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env {
  OTS_BUCKET?: R2BucketLike;
  OTS_CACHE?: KVNamespaceLike;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD_HASH?: string;
  STAFF_ACCOUNTS_JSON?: string;
  AUTH_SECRET?: string;
  STORAGE_MODE?: string;
  CF_PAGES?: string;
}

export type AdminRole = 'super_admin' | 'editor' | 'admissions_staff';

export interface SessionPayload {
  sub: string;
  role: AdminRole;
  iat: number;
  exp: number;
  csrf: string;
  jti?: string;
}

export type ContentSectionKey =
  | 'siteConfig'
  | 'homepage'
  | 'announcements'
  | 'notices'
  | 'gallery'
  | 'faqs'
  | 'curriculum'
  | 'grades'
  | 'islamic'
  | 'contact'
  | 'translations'
  | 'seo';

export interface VersionedDocument<T = unknown> {
  section: ContentSectionKey;
  version: number;
  status: 'draft' | 'published';
  updatedAt: string;
  updatedBy: string;
  data: T;
  draftData?: T;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: AdminRole;
  action: string;
  target: string;
  details?: string;
}

export interface PagesContextLike {
  request: Request;
  env: Env;
  params?: Record<string, string | string[]>;
}

