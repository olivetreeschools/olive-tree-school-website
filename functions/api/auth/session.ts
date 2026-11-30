import type { PagesContextLike } from '../../_lib/types.ts';
import { getAuthenticatedSession, jsonResponse } from '../../_lib/auth.ts';
import { getStorageMode } from '../../_lib/storage.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const { request, env } = context;
  const storageMode = getStorageMode(env);
  const authConfigured = Boolean(env.AUTH_SECRET && env.ADMIN_PASSWORD_HASH);
  const session = await getAuthenticatedSession(request, env);

  if (!session) {
    return jsonResponse({
      authenticated: false,
      user: null,
      csrfToken: null,
      storageMode,
      authConfigured,
    });
  }

  return jsonResponse({
    authenticated: true,
    user: {
      username: session.sub,
      role: session.role,
      expiresAt: session.exp,
    },
    csrfToken: session.csrf,
    storageMode,
    authConfigured,
  });
}

