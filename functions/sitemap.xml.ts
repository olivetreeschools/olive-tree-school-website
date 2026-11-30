import type { PagesContextLike } from './_lib/types.ts';
import { generateSitemapXml } from './_lib/seo.ts';

export async function onRequestGet(context: PagesContextLike): Promise<Response> {
  const xml = await generateSitemapXml(context.env);
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}

