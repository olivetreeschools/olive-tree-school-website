import type { PagesContextLike } from '../_lib/types.ts';
import { jsonResponse, requireAdmin } from '../_lib/auth.ts';
import { listAllKVKeys, readContentDoc, requireKV } from '../_lib/storage.ts';
import type { EnquiryRecord } from './enquiries.ts';

interface SearchResultItem {
  category: 'notices' | 'faqs' | 'gallery' | 'media' | 'admissions' | 'visits';
  id: string;
  title: string;
  subtitle: string;
  targetTab: string;
}

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
  });
  if (!auth.ok) return auth.response;

  let kv;
  try {
    kv = requireKV(env);
  } catch (err: any) {
    return jsonResponse({ success: false, code: 'MISSING_KV_BINDING', error: err.message }, 503);
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  if (!q || q.length < 2) {
    return jsonResponse({ success: true, results: [] });
  }

  const results: SearchResultItem[] = [];
  const role = auth.session.role;
  const canViewContent = role === 'super_admin' || role === 'editor';
  const canViewEnquiries = role === 'super_admin' || role === 'editor' || role === 'admissions_staff';

  if (canViewContent) {
    try {
      const noticesDoc = await readContentDoc<Array<{ id: string; titleEn?: string; category?: string; contentEn?: string }>>(env, 'notices');
      for (const n of noticesDoc?.data || []) {
        if (`${n.titleEn || ''} ${n.contentEn || ''} ${n.category || ''}`.toLowerCase().includes(q)) {
          results.push({
            category: 'notices',
            id: n.id,
            title: n.titleEn || 'Notice',
            subtitle: n.category || 'Notice Board',
            targetTab: 'notices',
          });
        }
        if (results.length >= 25) break;
      }
    } catch {
      // Non-fatal
    }

    try {
      const faqsDoc = await readContentDoc<Record<string, { items?: Array<{ question?: string; answer?: string }> }>>(env, 'faqs');
      const enItems = faqsDoc?.data?.en?.items || [];
      enItems.forEach((item, idx) => {
        if (`${item.question || ''} ${item.answer || ''}`.toLowerCase().includes(q)) {
          results.push({
            category: 'faqs',
            id: `faq-${idx}`,
            title: item.question || 'FAQ',
            subtitle: 'FAQ Manager',
            targetTab: 'faqs',
          });
        }
      });
    } catch {
      // Non-fatal
    }

    try {
      const galDoc = await readContentDoc<Array<{ id: string; captionEn?: string; category?: string }>>(env, 'gallery');
      for (const g of galDoc?.data || []) {
        if (`${g.captionEn || ''} ${g.category || ''}`.toLowerCase().includes(q)) {
          results.push({
            category: 'gallery',
            id: g.id,
            title: g.captionEn || 'Gallery Photo',
            subtitle: `Gallery • ${g.category || 'photo'}`,
            targetTab: 'gallery',
          });
        }
      }
    } catch {
      // Non-fatal
    }

    try {
      const listedMedia = await listAllKVKeys<{ size?: number }>(kv, 'media:images/', 100);
      for (const m of listedMedia) {
        if (m.name.toLowerCase().includes(q)) {
          const kb = m.metadata?.size ? `${Math.round(m.metadata.size / 1024)} KB • ` : '';
          results.push({
            category: 'media',
            id: m.name,
            title: m.name.split('/').pop() || m.name,
            subtitle: `${kb}KV Media`,
            targetTab: 'media',
          });
        }
      }
    } catch {
      // Non-fatal
    }
  }

  if (canViewEnquiries) {
    try {
      const listed = await listAllKVKeys(kv, 'enquiries:', 150);
      for (const meta of listed) {
        const rec = (await kv.get(meta.name, 'json')) as EnquiryRecord | null;
        if (!rec) continue;
        if (`${rec.parentName} ${rec.studentName || ''} ${rec.phone} ${rec.grade || ''}`.toLowerCase().includes(q)) {
          results.push({
            category: rec.type === 'visit' ? 'visits' : 'admissions',
            id: rec.id,
            title: rec.studentName ? `${rec.studentName} (${rec.parentName})` : rec.parentName,
            subtitle: `${rec.type === 'visit' ? 'Campus Visit' : 'Admission'} • ${rec.status}`,
            targetTab: rec.type === 'visit' ? 'visits' : 'admissions',
          });
        }
        if (results.length >= 40) break;
      }
    } catch {
      // Non-fatal
    }
  }

  return jsonResponse({ success: true, results: results.slice(0, 30) });
}
