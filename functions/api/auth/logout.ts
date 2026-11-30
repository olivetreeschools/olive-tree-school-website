import type { PagesContextLike } from '../../_lib/types.ts';
import {
  clearSessionCookies,
  getAuthenticatedSession,
  jsonResponse,
  revokeSession,
} from '../../_lib/auth.ts';
import { appendAuditLog } from '../../_lib/storage.ts';

export async function onRequestPost(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const session = await getAuthenticatedSession(request, env);

  if (session) {
    await revokeSession(env, session);
    await appendAuditLog(env, {
      actor: session.sub,
      role: session.role,
      action: 'LOGOUT',
      target: 'auth',
    });
  }

  return jsonResponse(
    { success: true },
    200,
    { 'Set-Cookie': clearSessionCookies(request) }
  );
}

