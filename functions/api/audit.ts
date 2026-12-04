import type { PagesContextLike } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';
import { getStorageMode, readAuditLogs } from '../_lib/storage.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const storageMode = getStorageMode(env);
  if (storageMode === 'unconfigured') {
    return jsonResponse(
      { success: false, code: 'MISSING_KV_BINDING', error: 'Workers KV binding OTS_KV not configured.' },
      503
    );
  }

  const url = new URL(request.url);
  const search = url.searchParams.get('search') || url.searchParams.get('q') || '';
  const action = url.searchParams.get('action') || 'all';
  const sort = url.searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const page = Number(url.searchParams.get('page') || 1);
  const pageSize = Number(url.searchParams.get('pageSize') || 50);

  const result = await readAuditLogs(env, {
    search,
    action,
    sort,
    page: Number.isFinite(page) ? page : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 50,
  });

  return jsonResponse({
    success: true,
    storageMode,
    ...result,
  });
}
