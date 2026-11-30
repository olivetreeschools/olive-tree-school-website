import type { ContentSectionKey, PagesContextLike } from '../../_lib/types.ts';
import { getAuthenticatedSession, jsonResponse, requireAdmin } from '../../_lib/auth.ts';
import {
  VALID_SECTIONS,
  getStorageMode,
  isValidSection,
  readContentDoc,
  requireBucket,
  writeContentDoc,
} from '../../_lib/storage.ts';

function getSectionParam(context: PagesContextLike): string {
  const raw = context.params?.section;
  if (Array.isArray(raw)) return raw[0] || '';
  if (typeof raw === 'string') return raw;
  const pathname = new URL(context.request.url).pathname;
  return pathname.split('/').pop() || '';
}

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const sectionParam = getSectionParam(context);
  const storageMode = getStorageMode(env);

  if (storageMode === 'unconfigured') {
    return jsonResponse(
      {
        success: false,
        code: 'MISSING_R2_BINDING',
        storageMode,
        error: 'Cloudflare R2 binding (OTS_BUCKET) is not configured.',
      },
      503
    );
  }

  const session = await getAuthenticatedSession(request, env);
  const isAdmin = Boolean(session);

  if (sectionParam === 'all') {
    const sections: Record<string, unknown> = {};
    for (const key of VALID_SECTIONS) {
      const doc = await readContentDoc(env, key);
      if (doc) {
        sections[key] = isAdmin
          ? doc
          : {
              section: doc.section,
              version: doc.version,
              updatedAt: doc.updatedAt,
              data: doc.data,
            };
      }
    }
    return jsonResponse(
      {
        success: true,
        storageMode,
        sections,
      },
      200,
      isAdmin
        ? {}
        : { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' }
    );
  }

  if (!isValidSection(sectionParam)) {
    return jsonResponse({ success: false, error: `Unknown section "${sectionParam}".` }, 404);
  }

  const doc = await readContentDoc(env, sectionParam);
  if (!doc) {
    return jsonResponse({
      success: true,
      storageMode,
      section: sectionParam,
      version: 0,
      data: null,
    });
  }

  return jsonResponse(
    {
      success: true,
      storageMode,
      ...(isAdmin
        ? doc
        : {
            section: doc.section,
            version: doc.version,
            updatedAt: doc.updatedAt,
            data: doc.data,
          }),
    },
    200,
    isAdmin ? {} : { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' }
  );
}

export async function onRequestPut(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const auth = await requireAdmin(request, env, {
    requireCsrf: true,
    allowedRoles: ['super_admin', 'editor'],
  });
  if (!auth.ok) return auth.response;

  try {
    requireBucket(env);
  } catch (err: any) {
    return jsonResponse(
      { success: false, code: 'MISSING_R2_BINDING', error: err.message },
      503
    );
  }

  const sectionParam = getSectionParam(context);
  if (!isValidSection(sectionParam)) {
    return jsonResponse({ success: false, error: `Invalid section "${sectionParam}".` }, 400);
  }

  let body: {
    data?: unknown;
    draftData?: unknown;
    status?: 'draft' | 'published';
    expectedVersion?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON payload.' }, 400);
  }

  const status = body.status === 'draft' ? 'draft' : 'published';
  if (body.data === undefined && body.draftData === undefined) {
    return jsonResponse({ success: false, error: 'Missing content data.' }, 400);
  }

  const result = await writeContentDoc(env, sectionParam as ContentSectionKey, {
    data: body.data,
    draftData: body.draftData,
    status,
    expectedVersion: body.expectedVersion,
    actor: auth.session.sub,
    role: auth.session.role,
  });

  if (!result.ok) {
    return jsonResponse(
      {
        success: false,
        code: result.status === 409 ? 'VERSION_CONFLICT' : 'SAVE_FAILED',
        error: result.error,
        currentVersion: result.currentVersion,
      },
      result.status
    );
  }

  return jsonResponse({
    success: true,
    storageMode: getStorageMode(env),
    doc: result.doc,
  });
}

