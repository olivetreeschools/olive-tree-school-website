import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import type {
  AdminUser,
  ContentSectionKey,
  GalleryPhoto,
  Language,
  NoticeItem,
  SiteConfig,
  StorageMode,
  Theme,
  TranslationSchema,
} from '../types';
import { getInterpolatedTranslations } from '../data/translations';
import { defaultGalleryPhotos } from '../data/defaultGallery';
import { sanitizeGalleryPhotos } from '../utils/gallery';
import {
  AuthenticationService,
  GalleryService,
  NoticeService,
  SiteConfigService,
  loadAllPublicContent,
} from '../services';

export const DEFAULT_CONFIG: SiteConfig = {
  admissionYear: '2027-2028',
  yearsOfExcellence: '13+',
  primaryPhone: '86101 13160',
  secondaryPhone: '96290 49907',
  altPhone: '89037 99660',
  email: 'olivetreeschool032013@gmail.com',
  address: 'Chinayya Layout, Behind Janipoonthattam, Kaspa, Vellore - 632 001',
  officeHours: '9:00 AM to 4:00 PM on all Working Days',
  tickerAnnouncementEn:
    'Admissions Open 2027-2028 for Pre-KG to 5th Std • Quality Academic Education & Holistic Child Development • Kaspa, Vellore',
  tickerAnnouncementTa:
    '2027-2028 மாணவர் சேர்க்கை ஆரம்பம் (Pre-KG முதல் 5-ஆம் வகுப்பு வரை) • தரமான பொதுக் கல்வி & முழுமையான குழந்தைகள் வளர்ச்சி • கஸ்பா, வேலூர்',
  tickerAnnouncementUr:
    'تعلیمی سال 2027-2028 کے داخلے جاری ہیں (پری کے جی تا پنجم) • معیاری عصری تعلیم اور ہمہ جہت نشوونما • کاسپا، ویلور',
  brochureUrl: '/assets/brochure/olive-tree-school-brochure-2026.pdf',
};

export function deepMerge<T extends Record<string, any>>(base: T, override?: Partial<T> | null): T {
  if (!override || typeof override !== 'object') return base;
  const out: Record<string, any> = { ...base };
  for (const key of Object.keys(override)) {
    const val = (override as Record<string, any>)[key];
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      out[key] = val;
    } else if (typeof val === 'object' && typeof out[key] === 'object' && !Array.isArray(out[key])) {
      out[key] = deepMerge(out[key], val);
    } else {
      out[key] = val;
    }
  }
  return out as T;
}

export interface SchoolContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationSchema;
  isRtl: boolean;

  theme: Theme;
  toggleTheme: () => void;

  siteConfig: SiteConfig;
  updateSiteConfig: (partial: Partial<SiteConfig>) => void;
  saveSchoolConfig: (partial: Partial<SiteConfig>) => Promise<{ success: boolean; error?: string }>;

  notices: NoticeItem[];
  addNotice: (notice: Omit<NoticeItem, 'id'>) => Promise<void>;
  updateNotice: (id: string, partial: Partial<NoticeItem>) => Promise<void>;
  togglePublishNotice: (id: string) => Promise<void>;
  deleteNotice: (id: string) => Promise<void>;

  galleryPhotos: GalleryPhoto[];
  addGalleryPhoto: (photo: Omit<GalleryPhoto, 'id'>) => Promise<void>;
  deleteGalleryPhoto: (id: string) => Promise<void>;

  isAdminAuthenticated: boolean;
  authLoading: boolean;
  adminUser: AdminUser | null;
  storageMode: StorageMode;
  authConfigured: boolean;
  loginAdmin: (user: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;

  liveEditMode: boolean;
  setLiveEditMode: (val: boolean) => void;

  isAdmissionModalOpen: boolean;
  openAdmissionModal: () => void;
  closeAdmissionModal: () => void;

  isVisitModalOpen: boolean;
  openVisitModal: () => void;
  closeVisitModal: () => void;

  isAdminLoginModalOpen: boolean;
  openAdminLoginModal: () => void;
  closeAdminLoginModal: () => void;

  isAdminDashboardOpen: boolean;
  openAdminDashboard: () => void;
  closeAdminDashboard: () => void;

  sectionVersions: Partial<Record<ContentSectionKey, number>>;
  publishedOverrides: Partial<Record<ContentSectionKey, any>>;
  sectionDrafts: Partial<Record<ContentSectionKey, any>>;
  refreshPublicContent: () => Promise<void>;

  resetDemoData: () => Promise<void>;
}

export const SchoolContext = createContext<SchoolContextValue | undefined>(undefined);

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. UI Preferences (Language & Theme) remain in localStorage as non-critical user preferences
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('ots_language') as Language;
    return saved === 'ta' || saved === 'ur' ? saved : 'en';
  });

  const isRtl = language === 'ur';

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('ots_language', lang);
  };

  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('ots_theme') as Theme;
    return saved === 'dark' ? 'dark' : 'light';
  });

  const toggleTheme = () => {
    const update = () => {
      setTheme((prev) => {
        const nextTheme: Theme = prev === 'light' ? 'dark' : 'light';
        localStorage.setItem('ots_theme', nextTheme);
        return nextTheme;
      });
    };

    if (typeof document !== 'undefined' && 'startViewTransition' in document) {
      (document as any).startViewTransition(update);
    } else {
      update();
    }
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // 2. Shared Content State (Backed by Cloudflare Workers KV / Local Dev KV Adapter)
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_CONFIG);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>(defaultGalleryPhotos);
  const [sectionVersions, setSectionVersions] = useState<Partial<Record<ContentSectionKey, number>>>({});
  const [publishedOverrides, setPublishedOverrides] = useState<Partial<Record<ContentSectionKey, any>>>({});
  const [sectionDrafts, setSectionDrafts] = useState<Partial<Record<ContentSectionKey, any>>>({});

  // 3. Server-Validated Admin Auth State (HttpOnly Cookie Session)
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [storageMode, setStorageMode] = useState<StorageMode>('unconfigured');
  const [authConfigured, setAuthConfigured] = useState<boolean>(true);
  const [liveEditMode, setLiveEditMode] = useState<boolean>(false);

  const isAdminAuthenticated = Boolean(adminUser);

  const refreshSession = useCallback(async () => {
    try {
      const session = await AuthenticationService.getSession();
      setStorageMode(session.storageMode);
      setAuthConfigured(session.authConfigured);
      setAdminUser(session.authenticated ? session.user : null);
      if (!session.authenticated) {
        setLiveEditMode(false);
      }
    } catch {
      // Leave existing state if session endpoint unreachable
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshPublicContent = useCallback(async () => {
    try {
      const res = await loadAllPublicContent();
      if (!res || !res.success || !res.sections) return;
      setStorageMode(res.storageMode);

      const versions: Partial<Record<ContentSectionKey, number>> = {};
      const overrides: Partial<Record<ContentSectionKey, any>> = {};
      const drafts: Partial<Record<ContentSectionKey, any>> = {};

      for (const [key, doc] of Object.entries(res.sections)) {
        if (doc && typeof doc === 'object') {
          versions[key as ContentSectionKey] = doc.version || 0;
          overrides[key as ContentSectionKey] = doc.data;
          if (doc.draftData !== undefined) {
            drafts[key as ContentSectionKey] = doc.draftData;
          }
        }
      }

      setSectionVersions(versions);
      setPublishedOverrides(overrides);
      setSectionDrafts(drafts);

      const mergedConfig: SiteConfig = {
        ...DEFAULT_CONFIG,
        ...(overrides.siteConfig || {}),
        ...(overrides.announcements || {}),
        ...(overrides.contact || {}),
      };
      setSiteConfig(mergedConfig);

      if (Array.isArray(overrides.notices)) {
        setNotices(overrides.notices);
      }
      if (Array.isArray(overrides.gallery) && overrides.gallery.length > 0) {
        const sanitized = sanitizeGalleryPhotos(overrides.gallery);
        if (sanitized.length > 0) {
          setGalleryPhotos(sanitized);
        }
      }
    } catch {
      // Graceful fallback to static defaults when Workers KV is not yet initialized
    }
  }, []);

  useEffect(() => {
    refreshSession();
    refreshPublicContent();

    const handleFocus = () => {
      refreshPublicContent();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshPublicContent();
      }
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener('visibilitychange', handleVisibility);
    const interval = setInterval(refreshPublicContent, 180000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(interval);
    };
  }, [refreshSession, refreshPublicContent]);

  // Sync HTML element attributes, dynamic title, and published SEO metadata
  useEffect(() => {
    const isAdminPath =
      typeof window !== 'undefined' &&
      (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/'));
    if (isAdminPath) return;

    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
    const year = siteConfig.admissionYear;
    const seoOv = publishedOverrides.seo as any;
    const langSeo = seoOv?.languages?.[language];

    const fallbackTitle =
      language === 'ur'
        ? `اولیو ٹری اسکول، ویلور | داخلے جاری ہیں تعلیمی سال ${year} (عصری و دینی تعلیم)`
        : language === 'ta'
        ? `ஆலிவ் ட்ரீ பள்ளி, வேலூர் | மாணவர் சேர்க்கை ${year} (பொதுக்கல்வி & இஸ்லாமிய தர்பிய்யா)`
        : `Olive Tree School, Vellore | Pre-KG to 5th Std Admissions Open ${year} (Academic & Islamic Education)`;

    if (language === 'ur') {
      document.body.classList.add('lang-ur');
      document.body.classList.remove('lang-ta');
    } else if (language === 'ta') {
      document.body.classList.add('lang-ta');
      document.body.classList.remove('lang-ur');
    } else {
      document.body.classList.remove('lang-ta', 'lang-ur');
    }

    document.title = langSeo?.title || fallbackTitle;

    const setMeta = (selector: string, attr: string, value?: string) => {
      if (!value) return;
      const el = document.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };

    setMeta('meta[name="description"]', 'content', langSeo?.description);
    setMeta('meta[name="robots"]', 'content', langSeo?.robots || seoOv?.defaultRobots);
    setMeta('link[rel="canonical"]', 'href', langSeo?.canonicalUrl);
    setMeta('meta[property="og:title"]', 'content', langSeo?.ogTitle || langSeo?.title);
    setMeta('meta[property="og:description"]', 'content', langSeo?.ogDescription || langSeo?.description);
    setMeta('meta[property="og:image"]', 'content', langSeo?.ogImage || seoOv?.defaultSocialImage);
    setMeta('meta[name="twitter:title"]', 'content', langSeo?.twitterTitle || langSeo?.ogTitle);
    setMeta('meta[name="twitter:description"]', 'content', langSeo?.twitterDescription || langSeo?.ogDescription);
    setMeta('meta[name="twitter:image"]', 'content', langSeo?.twitterImage || langSeo?.ogImage);
  }, [language, siteConfig.admissionYear, publishedOverrides.seo]);

  // Dynamically interpolated trilingual schema + Workers KV published content overrides
  const t = useMemo(() => {
    const base = getInterpolatedTranslations(language, siteConfig);
    const langOverrides: Partial<TranslationSchema> = {};

    const hp = publishedOverrides.homepage?.[language];
    if (hp) langOverrides.hero = hp;

    const faqOv = publishedOverrides.faqs?.[language];
    if (faqOv) langOverrides.faq = faqOv;

    const currOv = publishedOverrides.curriculum?.[language];
    const islamicOv = publishedOverrides.islamic?.[language];
    if (currOv || islamicOv) {
      langOverrides.curriculum = {
        ...(currOv || {}),
        ...(islamicOv?.islamicSectionTitle ? { islamicSectionTitle: islamicOv.islamicSectionTitle } : {}),
        ...(islamicOv?.islamicSectionDesc ? { islamicSectionDesc: islamicOv.islamicSectionDesc } : {}),
      };
    }

    const gradeOv = publishedOverrides.grades?.[language];
    if (gradeOv) langOverrides.grades = gradeOv;

    const trOv = publishedOverrides.translations?.[language];
    const normalizedTrOv = trOv && !trOv.nav ? { nav: trOv } : trOv;
    const mergedWithTranslations = normalizedTrOv ? deepMerge(base, normalizedTrOv) : base;

    return deepMerge(mergedWithTranslations, langOverrides);
  }, [language, siteConfig, publishedOverrides]);

  const updateSiteConfig = (partial: Partial<SiteConfig>) => {
    setSiteConfig((prev) => ({ ...prev, ...partial }));
  };

  const saveSchoolConfig = async (
    partial: Partial<SiteConfig>
  ): Promise<{ success: boolean; error?: string }> => {
    const updated = { ...siteConfig, ...partial };
    try {
      const res = await SiteConfigService.save({
        data: updated,
        status: 'published',
        expectedVersion: sectionVersions.siteConfig ?? 0,
      });
      if (res.success && res.doc) {
        setSiteConfig(res.doc.data);
        setSectionVersions((prev) => ({ ...prev, siteConfig: res.doc.version }));
        return { success: true };
      }
      return { success: false, error: 'Unexpected response saving configuration.' };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to save configuration.' };
    }
  };

  const persistNotices = async (updatedList: NoticeItem[]) => {
    setNotices(updatedList);
    try {
      const res = await NoticeService.save({
        data: updatedList,
        status: 'published',
        expectedVersion: sectionVersions.notices ?? 0,
      });
      if (res.doc) {
        setSectionVersions((prev) => ({ ...prev, notices: res.doc.version }));
      }
    } catch {
      await refreshPublicContent();
    }
  };

  const addNotice = async (notice: Omit<NoticeItem, 'id'>) => {
    const newNotice: NoticeItem = {
      ...notice,
      id: `notice-${Date.now()}`,
      isPublished: notice.isPublished ?? true,
    };
    await persistNotices([newNotice, ...notices]);
  };

  const updateNotice = async (id: string, partial: Partial<NoticeItem>) => {
    await persistNotices(notices.map((n) => (n.id === id ? { ...n, ...partial } : n)));
  };

  const togglePublishNotice = async (id: string) => {
    await persistNotices(
      notices.map((n) => (n.id === id ? { ...n, isPublished: !(n.isPublished ?? true) } : n))
    );
  };

  const deleteNotice = async (id: string) => {
    await persistNotices(notices.filter((n) => n.id !== id));
  };

  const persistGallery = async (updatedList: GalleryPhoto[]) => {
    setGalleryPhotos(updatedList);
    try {
      const res = await GalleryService.save({
        data: updatedList,
        status: 'published',
        expectedVersion: sectionVersions.gallery ?? 0,
      });
      if (res.doc) {
        setSectionVersions((prev) => ({ ...prev, gallery: res.doc.version }));
      }
    } catch {
      await refreshPublicContent();
    }
  };

  const addGalleryPhoto = async (photo: Omit<GalleryPhoto, 'id'>) => {
    const newPhoto: GalleryPhoto = {
      ...photo,
      id: `photo-${Date.now()}`,
    };
    await persistGallery([newPhoto, ...galleryPhotos]);
  };

  const deleteGalleryPhoto = async (id: string) => {
    await persistGallery(galleryPhotos.filter((p) => p.id !== id));
  };

  const loginAdmin = async (
    user: string,
    pass: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await AuthenticationService.login(user, pass);
      setAdminUser(res.user);
      setStorageMode(res.storageMode);
      setLiveEditMode(true);
      await refreshPublicContent();
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Invalid credentials or server configuration error.',
      };
    }
  };

  const logoutAdmin = async () => {
    try {
      await AuthenticationService.logout();
    } catch {
      // Clear local session state regardless
    }
    setAdminUser(null);
    setLiveEditMode(false);
    setIsAdminDashboardOpen(false);
  };

  const [isAdmissionModalOpen, setIsAdmissionModalOpen] = useState(false);
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false);
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState(false);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);

  const resetDemoData = async () => {
    await saveSchoolConfig(DEFAULT_CONFIG);
    await persistNotices([]);
    await persistGallery(defaultGalleryPhotos);
  };

  return (
    <SchoolContext.Provider
      value={{
        language,
        setLanguage,
        t,
        isRtl,
        theme,
        toggleTheme,
        siteConfig,
        updateSiteConfig,
        saveSchoolConfig,
        notices,
        addNotice,
        updateNotice,
        togglePublishNotice,
        deleteNotice,
        galleryPhotos,
        addGalleryPhoto,
        deleteGalleryPhoto,
        isAdminAuthenticated,
        authLoading,
        adminUser,
        storageMode,
        authConfigured,
        loginAdmin,
        logoutAdmin,
        liveEditMode,
        setLiveEditMode,
        isAdmissionModalOpen,
        openAdmissionModal: () => setIsAdmissionModalOpen(true),
        closeAdmissionModal: () => setIsAdmissionModalOpen(false),
        isVisitModalOpen,
        openVisitModal: () => setIsVisitModalOpen(true),
        closeVisitModal: () => setIsVisitModalOpen(false),
        isAdminLoginModalOpen,
        openAdminLoginModal: () => setIsAdminLoginModalOpen(true),
        closeAdminLoginModal: () => setIsAdminLoginModalOpen(false),
        isAdminDashboardOpen,
        openAdminDashboard: () => setIsAdminDashboardOpen(true),
        closeAdminDashboard: () => setIsAdminDashboardOpen(false),
        sectionVersions,
        publishedOverrides,
        sectionDrafts,
        refreshPublicContent,
        resetDemoData,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
};

export const useSchool = () => {
  const context = useContext(SchoolContext);
  if (!context) {
    throw new Error('useSchool must be used within a SchoolProvider');
  }
  return context;
};
