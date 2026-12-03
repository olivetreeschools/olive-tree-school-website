import type { Env, PagesContextLike } from '../../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../../_lib/auth.ts';
import { listAllKVKeys, readContentDoc, requireKV } from '../../_lib/storage.ts';

interface StoredMediaMetadata {
  key?: string;
  mediaId?: string;
  url?: string;
  folder?: string;
  name?: string;
  originalName?: string;
  contentType?: string;
  size?: number;
  uploaded?: string;
}

export async function findMediaReferences(env: Env): Promise<Map<string, string[]>> {
  const refs = new Map<string, string[]>();
  const addRef = (url: string | undefined, label: string) => {
    if (!url || !url.startsWith('/api/media/')) return;
    const list = refs.get(url) || [];
    list.push(label);
    refs.set(url, list);
  };

  try {
    const siteDoc = await readContentDoc<{ brochureUrl?: string }>(env, 'siteConfig');
    addRef(siteDoc?.data?.brochureUrl, 'Brochure (Published)');
    addRef(siteDoc?.draftData?.brochureUrl, 'Brochure (Draft)');
  } catch {
    // Non-fatal
  }

  try {
    const noticesDoc = await readContentDoc<Array<{ titleEn?: string; attachmentUrl?: string }>>(env, 'notices');
    for (const n of noticesDoc?.data || []) {
      addRef(n.attachmentUrl, `Notice: ${n.titleEn || 'Untitled'}`);
    }
  } catch {
    // Non-fatal
  }

  try {
    const galleryDoc = await readContentDoc<Array<{ captionEn?: string; url?: string }>>(env, 'gallery');
    for (const g of galleryDoc?.data || []) {
      addRef(g.url, `Gallery: ${g.captionEn || 'Photo'}`);
    }
  } catch {
    // Non-fatal
  }

  return refs;
}

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    allowedRoles: ['super_admin', 'editor'],
  });
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  const url = new URL(request.url);
  const folderFilter = (url.searchParams.get('folder') || '').trim();
  const folderPrefix = folderFilter && folderFilter !== 'all' ? `${folderFilter}/` : '';

  const [imageKeys, fileKeys, refs] = await Promise.all([
    listAllKVKeys<StoredMediaMetadata>(kv, `media:images/${folderPrefix}`, 500),
    listAllKVKeys<StoredMediaMetadata>(kv, `media:files/${folderPrefix}`, 500),
    findMediaReferences(env),
  ]);

  const allEntries = [...imageKeys, ...fileKeys];
  const items = await Promise.all(
    allEntries.map(async (entry) => {
      const relPath = entry.name.replace(/^media:(?:images|files)\//, '');
      let meta = entry.metadata;
      if (!meta) {
        meta = (await kv.get(`media:metadata/${relPath}`, 'json')) as StoredMediaMetadata | undefined;
      }
      const parts = relPath.split('/');
      const folder = meta?.folder || parts[0] || 'gallery';
      const name = meta?.name || parts.slice(1).join('/') || relPath;
      const publicUrl = meta?.url || `/api/media/${relPath}`;

      return {
        key: entry.name,
        url: publicUrl,
        folder,
        name,
        originalName: meta?.originalName || name,
        size: meta?.size || 0,
        uploaded: meta?.uploaded || new Date(0).toISOString(),
        contentType: meta?.contentType || 'application/octet-stream',
        referencedBy: refs.get(publicUrl) || [],
      };
    })
  );

  items.sort((a, b) => b.uploaded.localeCompare(a.uploaded));

  return jsonResponse({ success: true, items });
}
