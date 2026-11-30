import type { PagesContextLike } from './_lib/types.ts';
import { generateRobotsTxt } from './_lib/seo.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const txt = await generateRobotsTxt(context.env);
  return new Response(txt, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}

