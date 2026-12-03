import React, { useEffect, useState } from 'react';
import {
  Save,
  Eye,
  CheckCircle2,
  AlertCircle,
  Globe,
  RotateCcw,
  Upload,
  ExternalLink,
  Code2,
  Share2,
  Search,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { MediaStorageService, SeoService } from '../../services';
import type { Language, LanguageSeoFields, SeoConfig } from '../../types';
import { ConfirmDialog } from './ConfirmDialog';

const PRODUCTION_DOMAIN = 'https://olivetreeschools.org';

const DEFAULT_SEO_CONFIG: SeoConfig = {
  siteName: 'Olive Tree School',
  canonicalDomain: PRODUCTION_DOMAIN,
  logoUrl: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
  defaultSeoImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
  defaultSocialImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
  defaultRobots: 'index, follow',
  defaultLanguage: 'en',
  languages: {
    en: {
      title: 'Olive Tree School, Vellore | Pre-KG to 5th Std Admissions Open 2027–2028 (Academic & Islamic Education)',
      description:
        'Olive Tree School (in association with Brainy Stars International School) in Kaspa, Vellore. Offering Pre-KG to 5th Std with 10 Academic Subjects, 5 Languages & authentic Islamic Tarbiyah.',
      canonicalUrl: `${PRODUCTION_DOMAIN}/`,
      ogTitle: 'Olive Tree School, Vellore | Admissions Open 2027–2028',
      ogDescription:
        'Dual Curriculum of Academic Excellence & Authentic Sunnah Tarbiyah (Quran with Tajweed) from Pre-KG to 5th Std in Kaspa, Vellore.',
      ogImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      twitterTitle: 'Olive Tree School, Vellore | Admissions Open 2027–2028',
      twitterDescription: 'Pre-KG to 5th Std Admissions Open at Olive Tree School, Kaspa, Vellore.',
      twitterImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      robots: 'index, follow',
    },
    ta: {
      title: 'ஆலிவ் ட்ரீ பள்ளி, வேலூர் | மாணவர் சேர்க்கை 2027–2028 (பொதுக்கல்வி & இஸ்லாமிய தர்பிய்யா)',
      description:
        'வேலூர் கஸ்பாவில் உள்ள ஆலிவ் ட்ரீ நர்சரி மற்றும் தொடக்கப் பள்ளி (Pre-KG முதல் 5-ஆம் வகுப்பு வரை). 10 கல்விப் பாடங்கள், 5 மொழிகள் மற்றும் குர்ஆன் தஜ்வீத்.',
      canonicalUrl: `${PRODUCTION_DOMAIN}/`,
      ogTitle: 'ஆலிவ் ட்ரீ பள்ளி, வேலூர் | மாணவர் சேர்க்கை 2027–2028',
      ogDescription: 'பொதுக்கல்வி மற்றும் இஸ்லாமிய தர்பிய்யா இணைந்த இருவழிப் பாடத்திட்டம்.',
      ogImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      twitterTitle: 'ஆலிவ் ட்ரீ பள்ளி, வேலூர் | மாணவர் சேர்க்கை 2027–2028',
      twitterDescription: 'வேலூர் கஸ்பாவில் Pre-KG முதல் 5-ஆம் வகுப்பு வரை மாணவர் சேர்க்கை.',
      twitterImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      robots: 'index, follow',
    },
    ur: {
      title: 'اولیو ٹری اسکول، ویلور | داخلے جاری ہیں تعلیمی سال 2027–2028 (عصری و دینی تعلیم)',
      description:
        'اولیو ٹری نرسری اینڈ پرائمری اسکول، قصبہ ویلور۔ پری کے جی تا پنجم جماعت، 10 عصری مضامین، 5 زبانیں اور قرآن مع تجوید و اسلامی تربیت۔',
      canonicalUrl: `${PRODUCTION_DOMAIN}/`,
      ogTitle: 'اولیو ٹری اسکول، ویلور | داخلے جاری ہیں 2027–2028',
      ogDescription: 'عصری تعلیمی معیار اور مستند دینی تربیت کا حسین امتزاج۔',
      ogImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      twitterTitle: 'اولیو ٹری اسکول، ویلور | داخلے جاری ہیں 2027–2028',
      twitterDescription: 'قصبہ ویلور میں پری کے جی تا پنجم جماعت کے داخلے جاری ہیں۔',
      twitterImage: `${PRODUCTION_DOMAIN}/assets/branding/olive-tree-logo.jpeg`,
      robots: 'index, follow',
    },
  },
};

interface SeoManagerProps {
  isDark: boolean;
  onDirtyChange?: (dirty: boolean) => void;
}

export const SeoManager: React.FC<SeoManagerProps> = ({ isDark, onDirtyChange }) => {
  const {
    publishedOverrides,
    sectionDrafts,
    sectionVersions,
    siteConfig,
    refreshPublicContent,
  } = useSchool();

  const buildInitial = (): SeoConfig => {
    const src = (sectionDrafts.seo || publishedOverrides.seo || {}) as Partial<SeoConfig>;
    return {
      ...DEFAULT_SEO_CONFIG,
      ...src,
      languages: {
        en: { ...DEFAULT_SEO_CONFIG.languages.en, ...(src.languages?.en || {}) },
        ta: { ...DEFAULT_SEO_CONFIG.languages.ta, ...(src.languages?.ta || {}) },
        ur: { ...DEFAULT_SEO_CONFIG.languages.ur, ...(src.languages?.ur || {}) },
      },
    };
  };

  const [seoForm, setSeoForm] = useState<SeoConfig>(buildInitial);
  const [subTab, setSubTab] = useState<'general' | 'languages' | 'previews' | 'technical'>('languages');
  const [editLang, setEditLang] = useState<Language>('en');
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [imageInfo, setImageInfo] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const hasDraft = Boolean(sectionDrafts.seo);
  const currentVersion = sectionVersions.seo || 0;

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  const updateGeneral = (field: keyof SeoConfig, value: string) => {
    setIsDirty(true);
    setSeoForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateLangField = (field: keyof LanguageSeoFields, value: string) => {
    setIsDirty(true);
    setSeoForm((prev) => ({
      ...prev,
      languages: {
        ...prev.languages,
        [editLang]: {
          ...prev.languages[editLang],
          [field]: value,
        },
      },
    }));
  };

  const handleSave = async (mode: 'draft' | 'published') => {
    setSaving(true);
    setStatusMsg(null);
    try {
      await SeoService.save({
        data: mode === 'published' ? seoForm : undefined,
        draftData: mode === 'draft' ? seoForm : undefined,
        status: mode,
        expectedVersion: sectionVersions.seo ?? 0,
      });
      await refreshPublicContent();
      setIsDirty(false);
      setStatusMsg({
        type: 'ok',
        text:
          mode === 'published'
            ? 'SEO configuration published live to Cloudflare KV (crawler HTML, sitemap & JSON-LD updated).'
            : 'SEO draft saved in Cloudflare KV (public crawlers still serve previously published SEO).',
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Failed to save SEO settings.' });
    } finally {
      setSaving(false);
    }
  };

  const applyDiscard = () => {
    setSeoForm(buildInitial());
    setIsDirty(false);
    setConfirmDiscardOpen(false);
    setStatusMsg({ type: 'ok', text: 'Reverted to last saved SEO configuration.' });
  };

  const handleDiscard = () => {
    if (!isDirty) return;
    setConfirmDiscardOpen(true);
  };

  const handleUploadSocialImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setImageInfo(null);
    try {
      // Validate dimensions client-side before upload
      const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          resolve({ w: img.width, h: img.height });
          URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('Invalid image file.'));
        };
        img.src = url;
      });
      const res = await MediaStorageService.uploadFile(file, 'branding');
      const fullUrl = `${seoForm.canonicalDomain.replace(/\/+$/, '')}${res.url}`;
      updateLangField('ogImage', fullUrl);
      updateLangField('twitterImage', fullUrl);
      setImageInfo(`Uploaded ${dims.w}×${dims.h}px (${res.contentType}). Recommended OG: 1200×630px.`);
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Social image upload failed.' });
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const currentLangSeo = seoForm.languages[editLang];
  const isUr = editLang === 'ur';

  const cardClass = `rounded-xl border p-4 sm:p-5 ${
    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
  }`;

  const inputClass = `w-full px-3 py-2 rounded-lg border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
    isDark ? 'bg-[#0B120F] border-[#243B32] text-slate-100' : 'bg-white border-slate-300 text-slate-900'
  }`;

  const structuredDataPreview = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': ['EducationalOrganization', 'School'],
          name: seoForm.siteName,
          url: `${seoForm.canonicalDomain}/`,
          logo: seoForm.logoUrl,
          description: currentLangSeo.description,
          telephone: [siteConfig.primaryPhone, siteConfig.secondaryPhone, siteConfig.altPhone],
          email: siteConfig.email,
          address: {
            '@type': 'PostalAddress',
            streetAddress: 'Chinayya Layout, Behind Janipoonthattam, Kaspa',
            addressLocality: 'Vellore',
            addressRegion: 'Tamil Nadu',
            postalCode: '632001',
            addressCountry: 'IN',
          },
        },
        {
          '@type': 'WebSite',
          name: seoForm.siteName,
          url: `${seoForm.canonicalDomain}/`,
          inLanguage: editLang,
        },
      ],
    },
    null,
    2
  );

  return (
    <div className="space-y-4">
      {/* Status & Draft Header */}
      <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`px-2.5 py-1 rounded-full font-semibold ${hasDraft ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
            {hasDraft ? 'SEO Draft Pending' : 'Published'} • v{currentVersion}
          </span>
          {isDirty && <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold">Unsaved changes</span>}
          <span className="text-slate-500">Production Domain: <code>{seoForm.canonicalDomain}</code></span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <button type="button" onClick={handleDiscard} className="px-3 py-1.5 rounded-lg border text-xs font-semibold text-rose-600 inline-flex items-center gap-1 cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave('draft')}
            className="px-3.5 py-1.5 rounded-lg border border-amber-400 bg-amber-50 text-amber-900 text-xs font-semibold cursor-pointer"
          >
            Save SEO Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave('published')}
            className="px-4 py-1.5 rounded-lg bg-[#133829] hover:bg-[#194734] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#D97706]" />
            <span>{saving ? 'Publishing...' : 'Publish SEO'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-lg border text-xs sm:text-sm font-medium flex items-center gap-2 ${
            statusMsg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* SEO Sub-Navigation */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'languages', label: 'Homepage & Language SEO', icon: Globe },
          { id: 'general', label: 'General SEO Settings', icon: Search },
          { id: 'previews', label: 'Google & Social Previews', icon: Share2 },
          { id: 'technical', label: 'Technical SEO & Schema.org', icon: Code2 },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#133829] text-white'
                  : isDark
                  ? 'bg-[#13201B] border border-[#243B32] text-slate-300'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#D97706]" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Language Selector (shared across Language SEO, Previews, Technical) */}
      {subTab !== 'general' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Language:</span>
          {([
            { code: 'en', label: 'English' },
            { code: 'ta', label: 'தமிழ் (Tamil)' },
            { code: 'ur', label: 'اردو (Urdu)' },
          ] as const).map((lt) => (
            <button
              key={lt.code}
              type="button"
              onClick={() => setEditLang(lt.code)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                editLang === lt.code
                  ? 'bg-[#D97706] text-white'
                  : isDark
                  ? 'bg-[#13201B] border border-[#243B32] text-slate-300'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {lt.label}
            </button>
          ))}
        </div>
      )}

      {/* 1. GENERAL SEO */}
      {subTab === 'general' && (
        <div className={`${cardClass} grid grid-cols-1 sm:grid-cols-2 gap-4`}>
          <div>
            <label className="block text-xs font-semibold mb-1">Website Name</label>
            <input type="text" value={seoForm.siteName} onChange={(e) => updateGeneral('siteName', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Production Canonical Domain</label>
            <input type="url" value={seoForm.canonicalDomain} onChange={(e) => updateGeneral('canonicalDomain', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Website Logo URL</label>
            <input type="url" value={seoForm.logoUrl} onChange={(e) => updateGeneral('logoUrl', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Default Social Sharing Image URL</label>
            <input type="url" value={seoForm.defaultSocialImage} onChange={(e) => updateGeneral('defaultSocialImage', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Default Robots Directive</label>
            <select value={seoForm.defaultRobots} onChange={(e) => updateGeneral('defaultRobots', e.target.value)} className={inputClass}>
              <option value="index, follow">index, follow (Recommended)</option>
              <option value="noindex, follow">noindex, follow</option>
              <option value="noindex, nofollow">noindex, nofollow</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Default Crawlable Language</label>
            <select value={seoForm.defaultLanguage} onChange={(e) => updateGeneral('defaultLanguage', e.target.value)} className={inputClass}>
              <option value="en">English (en)</option>
              <option value="ta">Tamil (ta)</option>
              <option value="ur">Urdu (ur)</option>
            </select>
          </div>
        </div>
      )}

      {/* 2. HOMEPAGE & LANGUAGE SEO */}
      {subTab === 'languages' && (
        <div className={`${cardClass} space-y-4`} dir={isUr ? 'rtl' : 'ltr'}>
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span>SEO Title ({editLang.toUpperCase()})</span>
              <span className={currentLangSeo.title.length > 65 ? 'text-amber-600' : 'text-emerald-600'}>
                {currentLangSeo.title.length} chars (rec: 50–65)
              </span>
            </div>
            <input type="text" value={currentLangSeo.title} onChange={(e) => updateLangField('title', e.target.value)} className={inputClass} />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span>Meta Description ({editLang.toUpperCase()})</span>
              <span className={currentLangSeo.description.length > 165 ? 'text-amber-600' : 'text-emerald-600'}>
                {currentLangSeo.description.length} chars (rec: 120–160)
              </span>
            </div>
            <textarea rows={2} value={currentLangSeo.description} onChange={(e) => updateLangField('description', e.target.value)} className={inputClass} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Canonical URL</label>
              <input type="url" dir="ltr" value={currentLangSeo.canonicalUrl} onChange={(e) => updateLangField('canonicalUrl', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Robots Directive</label>
              <select dir="ltr" value={currentLangSeo.robots} onChange={(e) => updateLangField('robots', e.target.value)} className={inputClass}>
                <option value="index, follow">index, follow</option>
                <option value="noindex, follow">noindex, follow</option>
                <option value="noindex, nofollow">noindex, nofollow</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-[#243B32]">
            <div>
              <label className="block text-xs font-semibold mb-1">Open Graph Title (WhatsApp / Facebook)</label>
              <input type="text" value={currentLangSeo.ogTitle} onChange={(e) => updateLangField('ogTitle', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Twitter / X Card Title</label>
              <input type="text" value={currentLangSeo.twitterTitle} onChange={(e) => updateLangField('twitterTitle', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Open Graph Description</label>
              <textarea rows={2} value={currentLangSeo.ogDescription} onChange={(e) => updateLangField('ogDescription', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Twitter / X Description</label>
              <textarea rows={2} value={currentLangSeo.twitterDescription} onChange={(e) => updateLangField('twitterDescription', e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1">Open Graph / Social Image URL</label>
              <input type="url" dir="ltr" value={currentLangSeo.ogImage} onChange={(e) => updateLangField('ogImage', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#D97706]" />
                <span>{uploadingImg ? 'Uploading...' : 'Upload Social Image to KV'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImg} onChange={handleUploadSocialImage} className="hidden" />
              </label>
              {imageInfo && <p className="text-[11px] text-emerald-600 mt-1">{imageInfo}</p>}
            </div>
          </div>
        </div>
      )}

      {/* 3. GOOGLE & SOCIAL PREVIEWS */}
      {subTab === 'previews' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={`${cardClass} space-y-3`}>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Eye className="w-3.5 h-3.5 text-[#D97706]" />
              <span>Google-Style Search Result Preview ({editLang.toUpperCase()})</span>
            </div>
            <div dir={isUr ? 'rtl' : 'ltr'} className="p-4 rounded-lg border border-slate-200 bg-white text-slate-900 space-y-1">
              <div className="text-xs text-slate-600 truncate" dir="ltr">{currentLangSeo.canonicalUrl}</div>
              <div className="text-base font-medium text-[#1a0dab] leading-snug">{currentLangSeo.title}</div>
              <div className="text-xs text-slate-600 leading-relaxed">{currentLangSeo.description}</div>
            </div>
            <p className="text-[11px] text-slate-500">
              Note: Search engines generate final snippets dynamically; this preview illustrates your configured metadata.
            </p>
          </div>

          <div className={`${cardClass} space-y-3`}>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              WhatsApp / Facebook Social Share Card
            </div>
            <div dir={isUr ? 'rtl' : 'ltr'} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 text-slate-900 max-w-sm">
              <img
                src={currentLangSeo.ogImage.startsWith(PRODUCTION_DOMAIN) ? currentLangSeo.ogImage.replace(PRODUCTION_DOMAIN, '') : currentLangSeo.ogImage}
                alt="Social preview"
                className="w-full h-40 object-cover bg-slate-200"
              />
              <div className="p-3 space-y-1">
                <div className="text-[10px] uppercase text-slate-500" dir="ltr">olivetreeschools.org</div>
                <div className="text-sm font-bold leading-snug">{currentLangSeo.ogTitle}</div>
                <div className="text-xs text-slate-600 line-clamp-2">{currentLangSeo.ogDescription}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. TECHNICAL SEO & STRUCTURED DATA */}
      {subTab === 'technical' && (
        <div className="space-y-4">
          <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3 text-xs`}>
            <div>
              <div className="font-bold text-sm">Crawl Endpoints &amp; SPA Metadata Delivery</div>
              <p className="text-slate-500 mt-0.5">
                Cloudflare Pages Functions middleware (<code>functions/_middleware.ts</code>) injects published SEO tags &amp; JSON-LD into HTML responses before crawlers read the page.
              </p>
            </div>
            <div className="flex gap-2">
              <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1">
                <span>/sitemap.xml</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1">
                <span>/robots.txt</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className={cardClass}>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Verified Schema.org JSON-LD ({editLang.toUpperCase()})
            </div>
            <pre className="p-3 rounded-lg bg-slate-900 text-emerald-300 text-xs overflow-x-auto max-h-72">
              {structuredDataPreview}
            </pre>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Discard SEO Changes?"
        message="This will revert your unsaved SEO edits back to the last saved KV configuration."
        confirmLabel="Discard Changes"
        isDark={isDark}
        onConfirm={applyDiscard}
        onCancel={() => setConfirmDiscardOpen(false)}
      />
    </div>
  );
};

