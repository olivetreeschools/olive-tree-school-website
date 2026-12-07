import type { Env } from './types.ts';
import { readContentDoc } from './storage.ts';

export const PRODUCTION_DOMAIN = 'https://olivetreeschools.in';

export interface PublishedLangSeo {
  title: string;
  description: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  robots: string;
}

export interface PublishedSeoConfig {
  siteName: string;
  canonicalDomain: string;
  logoUrl: string;
  defaultSeoImage: string;
  defaultSocialImage: string;
  defaultRobots: string;
  defaultLanguage: 'en' | 'ta' | 'ur';
  languages: Record<'en' | 'ta' | 'ur', PublishedLangSeo>;
}

export const DEFAULT_PUBLISHED_SEO: PublishedSeoConfig = {
  siteName: 'Olive Tree School',
  canonicalDomain: PRODUCTION_DOMAIN,
  logoUrl: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
  defaultSeoImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
  defaultSocialImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
  defaultRobots: 'index, follow',
  defaultLanguage: 'en',
  languages: {
    en: {
      title: 'Olive Tree Nursery and Primary School, Vellore | Admissions 2027–28',
      description:
        'Discover Olive Tree Nursery and Primary School in Vellore, offering quality academic education and Islamic Tarbiyah. Explore our curriculum, facilities and admissions for 2027–2028.',
      canonicalUrl: `${PRODUCTION_DOMAIN}/`,
      ogTitle: 'Olive Tree Nursery and Primary School, Vellore | Admissions 2027–28',
      ogDescription:
        'Discover Olive Tree Nursery and Primary School in Vellore, offering quality academic education and Islamic Tarbiyah. Explore our curriculum, facilities and admissions for 2027–2028.',
      ogImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      twitterTitle: 'Olive Tree Nursery and Primary School, Vellore | Admissions 2027–28',
      twitterDescription:
        'Discover Olive Tree Nursery and Primary School in Vellore, offering quality academic education and Islamic Tarbiyah. Explore our curriculum, facilities and admissions for 2027–2028.',
      twitterImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      robots: 'index, follow',
    },
    ta: {
      title: 'ஆலிவ் ட்ரீ பள்ளி, வேலூர் | மாணவர் சேர்க்கை 2027–2028 (பொதுக்கல்வி & இஸ்லாமிய தர்பிய்யா)',
      description:
        'வேலூர் கஸ்பாவில் உள்ள ஆலிவ் ட்ரீ நர்சரி மற்றும் தொடக்கப் பள்ளி (Pre-KG முதல் 5-ஆம் வகுப்பு வரை). 10 கல்விப் பாடங்கள், 5 மொழிகள் மற்றும் குர்ஆன் தஜ்வீத், இஸ்லாமிய தர்பிய்யா.',
      canonicalUrl: `${PRODUCTION_DOMAIN}/`,
      ogTitle: 'ஆலிவ் ட்ரீ பள்ளி, வேலூர் | மாணவர் சேர்க்கை 2027–2028',
      ogDescription:
        'பொதுக்கல்வி மற்றும் இஸ்லாமிய தர்பிய்யா இணைந்த இருவழிப் பாடத்திட்டம் — Pre-KG முதல் 5-ஆம் வகுப்பு வரை.',
      ogImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      twitterTitle: 'ஆலிவ் ட்ரீ பள்ளி, வேலூர் | மாணவர் சேர்க்கை 2027–2028',
      twitterDescription:
        'வேலூர் கஸ்பாவில் Pre-KG முதல் 5-ஆம் வகுப்பு வரை மாணவர் சேர்க்கை நடைபெறுகிறது.',
      twitterImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      robots: 'index, follow',
    },
    ur: {
      title: 'اولیو ٹری اسکول، ویلور | داخلے جاری ہیں تعلیمی سال 2027–2028 (عصری و دینی تعلیم)',
      description:
        'اولیو ٹری نرسری اینڈ پرائمری اسکول، قصبہ ویلور۔ پری کے جی تا پنجم جماعت، 10 عصری مضامین، 5 زبانیں اور قرآن مع تجوید و اسلامی تربیت۔',
      canonicalUrl: `${PRODUCTION_DOMAIN}/`,
      ogTitle: 'اولیو ٹری اسکول، ویلور | داخلے جاری ہیں 2027–2028',
      ogDescription:
        'عصری تعلیمی معیار اور مستند دینی تربیت کا حسین امتزاج — پری کے جی تا پنجم جماعت۔',
      ogImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      twitterTitle: 'اولیو ٹری اسکول، ویلور | داخلے جاری ہیں 2027–2028',
      twitterDescription: 'قصبہ ویلور میں پری کے جی تا پنجم جماعت کے داخلے جاری ہیں۔',
      twitterImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      robots: 'index, follow',
    },
  },
};

export function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeProductionUrl(raw: string, fallbackDomain = PRODUCTION_DOMAIN): string {
  const cleanDomain = (fallbackDomain || PRODUCTION_DOMAIN).replace(/\/+$/, '');
  const val = (raw || '').trim();
  if (!val) return `${cleanDomain}/`;
  if (val.startsWith('http://') || val.startsWith('https://')) {
    return val.replace(/https?:\/\/(?:olivetreeschool\.in|olivetreeschools\.org)/gi, PRODUCTION_DOMAIN);
  }
  return `${cleanDomain}${val.startsWith('/') ? val : `/${val}`}`;
}

export async function getPublishedSeoBundle(env: Env): Promise<{
  seo: PublishedSeoConfig;
  updatedAt?: string;
  contact: {
    primaryPhone: string;
    secondaryPhone: string;
    altPhone: string;
    email: string;
    address: string;
  };
}> {
  let seo: PublishedSeoConfig = DEFAULT_PUBLISHED_SEO;
  let updatedAt: string | undefined;
  const contact = {
    primaryPhone: '+91-8610113160',
    secondaryPhone: '+91-9629049907',
    altPhone: '+91-8903799660',
    email: 'olivetreeschool032013@gmail.com',
    address: 'Chinayya Layout, Behind Janipoonthattam, Kaspa, Vellore, Tamil Nadu 632001',
  };

  if (env.OTS_KV) {
    try {
      const seoDoc = await readContentDoc<Partial<PublishedSeoConfig>>(env, 'seo');
      if (seoDoc?.data) {
        updatedAt = seoDoc.updatedAt;
        seo = {
          ...DEFAULT_PUBLISHED_SEO,
          ...seoDoc.data,
          canonicalDomain: normalizeProductionUrl(
            seoDoc.data.canonicalDomain || PRODUCTION_DOMAIN,
            PRODUCTION_DOMAIN
          ).replace(/\/+$/, ''),
          languages: {
            en: { ...DEFAULT_PUBLISHED_SEO.languages.en, ...(seoDoc.data.languages?.en || {}) },
            ta: { ...DEFAULT_PUBLISHED_SEO.languages.ta, ...(seoDoc.data.languages?.ta || {}) },
            ur: { ...DEFAULT_PUBLISHED_SEO.languages.ur, ...(seoDoc.data.languages?.ur || {}) },
          },
        };
      }
      const contactDoc = await readContentDoc<Record<string, string>>(env, 'contact');
      if (contactDoc?.data) {
        if (contactDoc.data.primaryPhone) contact.primaryPhone = contactDoc.data.primaryPhone;
        if (contactDoc.data.secondaryPhone) contact.secondaryPhone = contactDoc.data.secondaryPhone;
        if (contactDoc.data.altPhone) contact.altPhone = contactDoc.data.altPhone;
        if (contactDoc.data.email) contact.email = contactDoc.data.email;
        if (contactDoc.data.address) contact.address = contactDoc.data.address;
      }
    } catch {
      // Fall back safely to verified defaults
    }
  }

  return { seo, updatedAt, contact };
}

export function buildStructuredDataJson(
  seo: PublishedSeoConfig,
  contact: { primaryPhone: string; secondaryPhone: string; altPhone: string; email: string; address: string },
  lang: 'en' | 'ta' | 'ur'
): string {
  const domain = seo.canonicalDomain || PRODUCTION_DOMAIN;
  const langSeo = seo.languages[lang] || seo.languages.en;
  const logo = normalizeProductionUrl(seo.logoUrl, domain);
  const image = normalizeProductionUrl(langSeo.ogImage || seo.defaultSeoImage, domain);
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['EducationalOrganization', 'School'],
        name: seo.siteName || 'Olive Tree School',
        alternateName: 'Olive Tree School with Brainy Stars International',
        url: `${domain}/`,
        logo,
        image,
        description: langSeo.description,
        telephone: [contact.primaryPhone, contact.secondaryPhone, contact.altPhone].filter(Boolean),
        email: contact.email,
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Chinayya Layout, Behind Janipoonthattam, Kaspa',
          addressLocality: 'Vellore',
          addressRegion: 'Tamil Nadu',
          postalCode: '632001',
          addressCountry: 'IN',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: '12.9069697',
          longitude: '79.1190469',
        },
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            opens: '09:00',
            closes: '16:00',
          },
        ],
        sameAs: ['https://wa.me/918610113160'],
      },
      {
        '@type': 'WebSite',
        name: seo.siteName || 'Olive Tree School',
        url: `${domain}/`,
        inLanguage: lang,
      },
    ],
  };
  return JSON.stringify(graph).replace(/<\/script/gi, '<\\/script');
}

function replaceOrInsertHeadTag(html: string, regex: RegExp, replacement: string): string {
  if (regex.test(html)) {
    return html.replace(regex, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

export async function injectSeoIntoHtml(
  html: string,
  requestUrl: string,
  env: Env
): Promise<string> {
  const url = new URL(requestUrl);
  const isAdminRoute = url.pathname === '/admin' || url.pathname.startsWith('/admin/');

  if (isAdminRoute) {
    let out = html;
    out = replaceOrInsertHeadTag(out, /<title>[\s\S]*?<\/title>/i, '<title>Admin CMS | Olive Tree School</title>');
    out = replaceOrInsertHeadTag(
      out,
      /<meta\s+name=["']robots["'][^>]*>/i,
      '<meta name="robots" content="noindex, nofollow" />'
    );
    return out;
  }

  const { seo, contact } = await getPublishedSeoBundle(env);
  const qLang = url.searchParams.get('lang');
  const lang: 'en' | 'ta' | 'ur' =
    qLang === 'ta' || qLang === 'ur' || qLang === 'en' ? qLang : seo.defaultLanguage || 'en';
  const langSeo = seo.languages[lang] || seo.languages.en;
  const domain = seo.canonicalDomain || PRODUCTION_DOMAIN;

  const title = escapeHtml(langSeo.title || DEFAULT_PUBLISHED_SEO.languages.en.title);
  const description = escapeHtml(langSeo.description || DEFAULT_PUBLISHED_SEO.languages.en.description);
  const canonical = escapeHtml(normalizeProductionUrl(langSeo.canonicalUrl || `${domain}/`, domain));
  const robots = escapeHtml(langSeo.robots || seo.defaultRobots || 'index, follow');
  const ogTitle = escapeHtml(langSeo.ogTitle || title);
  const ogDesc = escapeHtml(langSeo.ogDescription || description);
  const ogImage = escapeHtml(
    normalizeProductionUrl(langSeo.ogImage || seo.defaultSocialImage, domain)
  );
  const twTitle = escapeHtml(langSeo.twitterTitle || ogTitle);
  const twDesc = escapeHtml(langSeo.twitterDescription || ogDesc);
  const twImage = escapeHtml(
    normalizeProductionUrl(langSeo.twitterImage || langSeo.ogImage || seo.defaultSocialImage, domain)
  );
  const locale = lang === 'ta' ? 'ta_IN' : lang === 'ur' ? 'ur_IN' : 'en_IN';
  const dir = lang === 'ur' ? 'rtl' : 'ltr';
  const jsonLd = buildStructuredDataJson(seo, contact, lang);

  let out = html;
  out = out.replace(/<html\b[^>]*>/i, `<html lang="${lang}" dir="${dir}">`);
  out = replaceOrInsertHeadTag(out, /<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${description}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="${robots}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${canonical}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${ogTitle}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${ogDesc}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${ogImage}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${canonical}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+property=["']og:locale["'][^>]*>/i,
    `<meta property="og:locale" content="${locale}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${twTitle}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${twDesc}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<meta\s+name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${twImage}" />`
  );
  out = replaceOrInsertHeadTag(
    out,
    /<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i,
    `<script type="application/ld+json">${jsonLd}</script>`
  );

  return out;
}

export async function generateSitemapXml(env: Env): Promise<string> {
  const { seo, updatedAt } = await getPublishedSeoBundle(env);
  const domain = (seo.canonicalDomain || PRODUCTION_DOMAIN).replace(/\/+$/, '');
  const lastmod = (updatedAt || new Date().toISOString()).slice(0, 10);
  // Single-page application with anchor-based sections: only include genuine canonical public URL(s).
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeHtml(`${domain}/`)}</loc>
    <lastmod>${escapeHtml(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
}

export async function generateRobotsTxt(env: Env): Promise<string> {
  const { seo } = await getPublishedSeoBundle(env);
  const domain = (seo.canonicalDomain || PRODUCTION_DOMAIN).replace(/\/+$/, '');
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/
Disallow: /api/

Sitemap: ${domain}/sitemap.xml
`;
}

