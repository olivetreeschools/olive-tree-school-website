import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { SchoolContext, SchoolProvider, deepMerge, useSchool, type SchoolContextValue } from './context/SchoolContext';
import { getInterpolatedTranslations } from './data/translations';
import type { ContentSectionKey, Language, NoticeItem, SiteConfig, TranslationSchema } from './types';

import { TopBar } from './components/TopBar';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { AboutSection } from './components/AboutSection';
import { DualCurriculum } from './components/DualCurriculum';
import { LearningCorner } from './components/LearningCorner';
import { GradeRoadMap } from './components/GradeRoadMap';
import { CampusGallery } from './components/CampusGallery';
import { EligibilityChecker } from './components/EligibilityChecker';
import { NoticeBoard } from './components/NoticeBoard';
import { FAQSection } from './components/FAQSection';
import { ContactFooter } from './components/ContactFooter';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';

const AdmissionModal = lazy(() =>
  import('./components/AdmissionModal').then((m) => ({ default: m.AdmissionModal }))
);
const CampusVisitModal = lazy(() =>
  import('./components/CampusVisitModal').then((m) => ({ default: m.CampusVisitModal }))
);
const AdminLoginModal = lazy(() =>
  import('./components/AdminLoginModal').then((m) => ({ default: m.AdminLoginModal }))
);
const AdminDock = lazy(() =>
  import('./components/AdminDock').then((m) => ({ default: m.AdminDock }))
);
const AdminLoginPage = lazy(() =>
  import('./components/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);

export function PreviewReceiver() {
  const parentCtx = useSchool();
  const [previewLang, setPreviewLang] = useState<Language>('en');
  const [draftSectionKey, setDraftSectionKey] = useState<ContentSectionKey | undefined>();
  const [draftConfig, setDraftConfig] = useState<SiteConfig | undefined>();
  const [draftLangDataMap, setDraftLangDataMap] = useState<Record<Language, any> | undefined>();
  const [draftNotices, setDraftNotices] = useState<NoticeItem[] | undefined>();

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data;
      if (!msg || msg.type !== 'OTS_PREVIEW_STATE') return;
      if (msg.previewLang) setPreviewLang(msg.previewLang);
      setDraftSectionKey(msg.draftSectionKey);
      setDraftConfig(msg.draftConfig);
      setDraftLangDataMap(msg.draftLangDataMap);
      setDraftNotices(msg.draftNotices);
      if (msg.scrollTo) {
        setTimeout(() => {
          document.getElementById(msg.scrollTo)?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      }
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'OTS_PREVIEW_READY' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    document.documentElement.lang = previewLang;
    document.documentElement.dir = previewLang === 'ur' ? 'rtl' : 'ltr';
  }, [previewLang]);

  const mergedConfig = useMemo<SiteConfig>(
    () => (draftConfig ? { ...parentCtx.siteConfig, ...draftConfig } : parentCtx.siteConfig),
    [parentCtx.siteConfig, draftConfig]
  );

  const previewT = useMemo(() => {
    const overrides = { ...parentCtx.publishedOverrides };
    if (draftSectionKey && draftLangDataMap) {
      overrides[draftSectionKey] = draftLangDataMap;
    }
    const base = getInterpolatedTranslations(previewLang, mergedConfig);
    const langOverrides: Partial<TranslationSchema> = {};
    if (overrides.homepage?.[previewLang]) langOverrides.hero = overrides.homepage[previewLang];
    if (overrides.faqs?.[previewLang]) langOverrides.faq = overrides.faqs[previewLang];
    const currOv = overrides.curriculum?.[previewLang];
    const islOv = overrides.islamic?.[previewLang];
    if (currOv || islOv) {
      langOverrides.curriculum = {
        ...(currOv || {}),
        ...(islOv?.islamicSectionTitle ? { islamicSectionTitle: islOv.islamicSectionTitle } : {}),
        ...(islOv?.islamicSectionDesc ? { islamicSectionDesc: islOv.islamicSectionDesc } : {}),
      };
    }
    if (overrides.grades?.[previewLang]) langOverrides.grades = overrides.grades[previewLang];
    const trOv = overrides.translations?.[previewLang];
    return deepMerge(trOv ? deepMerge(base, trOv) : base, langOverrides);
  }, [parentCtx.publishedOverrides, draftSectionKey, draftLangDataMap, previewLang, mergedConfig]);

  const ctxValue = useMemo<SchoolContextValue>(
    () => ({
      ...parentCtx,
      language: previewLang,
      setLanguage: setPreviewLang,
      t: previewT,
      isRtl: previewLang === 'ur',
      siteConfig: mergedConfig,
      notices: draftNotices ?? parentCtx.notices,
      isAdminAuthenticated: false,
      liveEditMode: false,
    }),
    [parentCtx, previewLang, previewT, mergedConfig, draftNotices]
  );

  return (
    <SchoolContext.Provider value={ctxValue}>
      <div
        lang={previewLang}
        dir={previewLang === 'ur' ? 'rtl' : 'ltr'}
        className={`w-full min-h-screen flex flex-col bg-[#F4F7F5] text-slate-900 ${
          previewLang === 'ur' ? 'lang-ur font-urdu' : previewLang === 'ta' ? 'lang-ta' : ''
        }`}
      >
        <TopBar />
        <Navbar />
        <main className="flex-1 w-full">
          <Hero />
          <AboutSection />
          <DualCurriculum mode="academic" />
          <GradeRoadMap />
          <CampusGallery />
          <DualCurriculum mode="islamic" />
          <LearningCorner />
          <EligibilityChecker />
          <NoticeBoard />
          <FAQSection />
        </main>
        <ContactFooter />
      </div>
    </SchoolContext.Provider>
  );
}

export function AppContent() {
  const {
    theme,
    language,
    isAdminAuthenticated,
    authLoading,
    isAdmissionModalOpen,
    isVisitModalOpen,
    isAdminLoginModalOpen,
  } = useSchool();
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const isIframePreview =
    typeof window !== 'undefined' &&
    window.location.search.includes('ots_preview=1') &&
    window.parent !== window;

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (isIframePreview) {
    return <PreviewReceiver />;
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (authLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F6F5] text-slate-600 text-sm font-medium">
          Verifying administrator session...
        </div>
      );
    }
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#F4F6F5] text-slate-600 text-sm font-medium">
            Loading administrator portal...
          </div>
        }
      >
        {isAdminAuthenticated ? <AdminLayout /> : <AdminLoginPage />}
      </Suspense>
    );
  }

  return (
    <div
      lang={language}
      data-lang={language}
      className={`w-full min-h-screen flex flex-col transition-colors duration-200 ${
        theme === 'dark' ? 'bg-[#0E1714] text-[#F3F7F4]' : 'bg-[#F4F7F5] text-slate-900'
      }`}
    >
      {/* Top Scrolling Notification Bar */}
      <TopBar />

      {/* Main Dual-Brand Header */}
      <Navbar />

      {/* Main Body */}
      <main className="flex-1 w-full">
        {/* SECTION A – General School and Academic Education */}
        {/* 1. Home – Hero */}
        <Hero />

        {/* 2-3. About Olive Tree School & Why Parents Choose Olive Tree */}
        <AboutSection />

        {/* 4 & 6. Academic Curriculum & Teaching Methodology */}
        <DualCurriculum mode="academic" />

        {/* 5. Grades – Pre-KG to 5th Standard */}
        <GradeRoadMap />

        {/* 7-8. Campus Life, Extracurricular Activities & Gallery */}
        <CampusGallery />

        {/* SECTION B – Islamic Education and Tarbiyah */}
        {/* 9-11 & 13. Islamic Tarbiyah, Quran & Tajweed, Four Pillars & Values */}
        <DualCurriculum mode="islamic" />

        {/* 12. Sunnah Duas and Learning Corner */}
        <LearningCorner />

        {/* SECTION C – Parent Information */}
        {/* 14. Admissions and Eligibility */}
        <EligibilityChecker />

        {/* 15. Notice Board */}
        <NoticeBoard />

        {/* 16. FAQs */}
        <FAQSection />
      </main>

      {/* Contact & Kaspa Vellore Location Footer */}
      <ContactFooter />

      {/* Modals & Interactive Overlays (fetched only when opened/authenticated) */}
      {(isAdmissionModalOpen || isVisitModalOpen || isAdminLoginModalOpen || isAdminAuthenticated) && (
        <Suspense fallback={null}>
          {isAdmissionModalOpen && <AdmissionModal />}
          {isVisitModalOpen && <CampusVisitModal />}
          {isAdminLoginModalOpen && <AdminLoginModal />}
          {isAdminAuthenticated && <AdminDock />}
        </Suspense>
      )}

      {/* Floating Direct WhatsApp Action */}
      <FloatingWhatsApp />
    </div>
  );
}

export default function App() {
  return (
    <SchoolProvider>
      <AppContent />
    </SchoolProvider>
  );
}
