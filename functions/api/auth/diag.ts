import type { PagesContextLike } from '../../_lib/types.ts';
import { jsonResponse } from '../../_lib/auth.ts';
import { getStorageMode } from '../../_lib/storage.ts';

/**
 * Temporary read-only diagnostic endpoint for Preview environment verification.
 * Returns ONLY boolean presence checks and storageMode — never values, lengths,
 * hashes, or partial secrets. Remove after Preview auth is verified.
 */
export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { env } = context;
  return jsonResponse({
    storageMode: getStorageMode(env),
    hasKvBinding: Boolean(env.OTS_KV),
    hasAuthSecret: Boolean(env.AUTH_SECRET),
    hasAdminPasswordHash: Boolean(env.ADMIN_PASSWORD_HASH),
    hasAdminUsername: Boolean(env.ADMIN_USERNAME),
    isCfPages: Boolean(env.CF_PAGES),
  });
}
