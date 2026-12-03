export interface KVListKeyLike<M = Record<string, unknown>> {
  name: string;
  expiration?: number;
  metadata?: M;
}

export interface KVListResultLike<M = Record<string, unknown>> {
  keys: Array<KVListKeyLike<M>>;
  list_complete: boolean;
  cursor?: string;
}

export interface KVPutOptionsLike {
  expiration?: number;
  expirationTtl?: number;
  metadata?: Record<string, unknown>;
}

export interface KVNamespaceLike {
  get(key: string, type?: 'text' | 'json' | 'arrayBuffer' | 'stream'): Promise<any>;
  getWithMetadata?<M = Record<string, unknown>>(
    key: string,
    type?: 'text' | 'json' | 'arrayBuffer' | 'stream'
  ): Promise<{ value: any; metadata: M | null }>;
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView | ReadableStream,
    options?: KVPutOptionsLike
  ): Promise<void>;
  delete(key: string): Promise<void>;
  list?<M = Record<string, unknown>>(options?: {
    prefix?: string;
    limit?: number;
    cursor?: string;
  }): Promise<KVListResultLike<M>>;
}

export interface Env {
  OTS_KV?: KVNamespaceLike;
  OTS_CACHE?: KVNamespaceLike;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD_HASH?: string;
  STAFF_ACCOUNTS_JSON?: string;
  AUTH_SECRET?: string;
  STORAGE_MODE?: string;
  CF_PAGES?: string;
  MAX_IMAGE_BYTES?: string;
  MAX_PDF_BYTES?: string;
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

