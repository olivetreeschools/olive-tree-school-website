import type { Env, PagesContextLike } from '../../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../../_lib/auth.ts';
import { readContentDoc, requireBucket } from '../../_lib/storage.ts';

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

  let bucket;
  try {
    bucket = requireBucket(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_R2_BINDING', error: err.message }, 503);
  }

  const url = new URL(request.url);
  const folderFilter = (url.searchParams.get('folder') || '').trim();
  const prefix = folderFilter && folderFilter !== 'all' ? `media/${folderFilter}/` : 'media/';

  const listed = await bucket.list({ prefix, limit: 500 });
  const refs = await findMediaReferences(env);

  const items = await Promise.all(
    listed.objects.map(async (obj) => {
      const publicUrl = `/api/media/${obj.key.replace(/^media\//, '')}`;
      const parts = obj.key.split('/');
      const folder = parts[1] || 'gallery';
      const name = parts.slice(2).join('/') || obj.key;
      let contentType = obj.httpMetadata?.contentType || '';
      if (!contentType) {
        const metaObj = await bucket.get(obj.key);
        contentType = metaObj?.httpMetadata?.contentType || 'application/octet-stream';
      }
      return {
        key: obj.key,
        url: publicUrl,
        folder,
        name,
        size: obj.size,
        uploaded: obj.uploaded instanceof Date ? obj.uploaded.toISOString() : String(obj.uploaded),
        contentType,
        referencedBy: refs.get(publicUrl) || [],
      };
    })
  );

  items.sort((a, b) => b.uploaded.localeCompare(a.uploaded));

  return jsonResponse({ success: true, items });
}

