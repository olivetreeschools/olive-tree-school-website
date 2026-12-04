import React, { useState, useEffect, useRef } from 'react';
import { Menu, X, ShieldCheck, Sun, Moon, ChevronDown } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import type { Language } from '../types';

export const Navbar: React.FC = () => {
  const {
    language,
    setLanguage,
    theme,
    toggleTheme,
    siteConfig,
    t,
    openAdmissionModal,
    isAdminAuthenticated,
    liveEditMode,
    openAdminLoginModal,
    logoutAdmin,
  } = useSchool();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('home');
  const [isScrolled, setIsScrolled] = useState(
    typeof window !== 'undefined' ? window.scrollY > 12 : false
  );
  const [isXl, setIsXl] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false
  );
  const [is2Xl, setIs2Xl] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 1536 : false
  );
  const moreRef = useRef<HTMLDivElement>(null);

  // Track scroll position for subtle sticky navbar elevation
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Track window resize to adapt "More" dropdown and nav link visibility dynamically
  useEffect(() => {
    const handleResize = () => {
      setIsXl(window.innerWidth >= 1280);
      setIs2Xl(window.innerWidth >= 1536);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Tamil and Urdu labels are wider than English; when Admin Mode is active, the Admin pill
  // also occupies right-cluster width. Keep Grades in "More" until 2xl (and Contact until xl
  // at lg widths) for wide-label languages in Admin Mode so desktop nav never crowds or clips.
  const isWideLabelLang = language === 'ta' || language === 'ur';
  const showPromotedInBar = is2Xl;
  const showGradesInBar = isWideLabelLang
    ? isAdminAuthenticated
      ? is2Xl
      : isXl
    : true;
  const showContactInBar = isWideLabelLang && isAdminAuthenticated ? isXl : true;
  const promotedLinkClass = 'hidden 2xl:inline-flex ';
  const dropdownPromotedHideClass = '2xl:hidden ';
  const gradesLinkClass = isWideLabelLang
    ? isAdminAuthenticated
      ? 'hidden 2xl:inline-flex '
      : 'hidden xl:inline-flex '
    : '';
  const dropdownGradesHideClass = isWideLabelLang
    ? isAdminAuthenticated
      ? '2xl:hidden '
      : 'xl:hidden '
    : 'hidden ';
  const contactLinkClass = isWideLabelLang && isAdminAuthenticated ? 'hidden xl:inline-flex ' : '';
  const dropdownContactHideClass = isWideLabelLang && isAdminAuthenticated ? 'xl:hidden ' : 'hidden ';

  // Primary desktop navigation links (Academic & General School prioritized)
  const primaryNavLinks = [
    { href: '#home', id: 'home', label: t.nav.home, visibilityClass: '' },
    { href: '#about', id: 'about', label: t.nav.about, visibilityClass: '' },
    { href: '#curriculum', id: 'curriculum', label: t.nav.curriculum, visibilityClass: '' },
    { href: '#grades', id: 'grades', label: t.nav.grades, visibilityClass: gradesLinkClass },
    { href: '#gallery', id: 'gallery', label: t.nav.gallery, visibilityClass: promotedLinkClass },
    { href: '#notices', id: 'notices', label: t.nav.notices, visibilityClass: promotedLinkClass },
    { href: '#contact', id: 'contact', label: t.nav.contact, visibilityClass: contactLinkClass },
  ];

  // Secondary desktop navigation links inside "More" dropdown
  // Grouped: General School -> Islamic Tarbiyah -> Parent Info (Admissions, Notice Board, FAQs)
  const secondaryNavLinks = [
    { href: '#grades', id: 'grades', label: t.nav.grades, dropdownVisibilityClass: dropdownGradesHideClass, isShownInDropdown: !showGradesInBar },
    { href: '#gallery', id: 'gallery', label: t.nav.gallery, dropdownVisibilityClass: dropdownPromotedHideClass, isShownInDropdown: !showPromotedInBar },
    { href: '#why-choose', id: 'why-choose', label: t.nav.whyChoose, dropdownVisibilityClass: '', isShownInDropdown: true },
    { href: '#islamic-tarbiyah', id: 'islamic-tarbiyah', label: t.nav.islamicTarbiyah, dropdownVisibilityClass: '', isShownInDropdown: true },
    { href: '#learning-corner', id: 'learning-corner', label: t.nav.learningCorner, dropdownVisibilityClass: '', isShownInDropdown: true },
    { href: '#eligibility', id: 'eligibility', label: t.nav.eligibility, dropdownVisibilityClass: '', isShownInDropdown: true },
    { href: '#notices', id: 'notices', label: t.nav.notices, dropdownVisibilityClass: dropdownPromotedHideClass, isShownInDropdown: !showPromotedInBar },
    { href: '#faq', id: 'faq', label: t.nav.faq, dropdownVisibilityClass: '', isShownInDropdown: true },
    { href: '#contact', id: 'contact', label: t.nav.contact, dropdownVisibilityClass: dropdownContactHideClass, isShownInDropdown: !showContactInBar },
  ];

  // All navigation links displayed inside the mobile drawer (matches Section A -> Section B -> Section C)
  const allMobileNavLinks = [
    { href: '#home', id: 'home', label: t.nav.home },
    { href: '#about', id: 'about', label: t.nav.about },
    { href: '#why-choose', id: 'why-choose', label: t.nav.whyChoose },
    { href: '#curriculum', id: 'curriculum', label: t.nav.curriculum },
    { href: '#grades', id: 'grades', label: t.nav.grades },
    { href: '#gallery', id: 'gallery', label: t.nav.gallery },
    { href: '#islamic-tarbiyah', id: 'islamic-tarbiyah', label: t.nav.islamicTarbiyah },
    { href: '#learning-corner', id: 'learning-corner', label: t.nav.learningCorner },
    { href: '#eligibility', id: 'eligibility', label: t.nav.eligibility },
    { href: '#notices', id: 'notices', label: t.nav.notices },
    { href: '#faq', id: 'faq', label: t.nav.faq },
    { href: '#contact', id: 'contact', label: t.nav.contact },
  ];

  // IntersectionObserver to dynamically highlight the current active section
  useEffect(() => {
    const sectionIds = [
      'home',
      'about',
      'why-choose',
      'curriculum',
      'grades',
      'gallery',
      'eligibility',
      'notices',
      'faq',
      'islamic-tarbiyah',
      'core-pillars',
      'learning-corner',
      'contact',
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries.filter((entry) => entry.isIntersecting);
        if (visibleEntries.length > 0) {
          visibleEntries.sort(
            (a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top)
          );
          const topVisibleId = visibleEntries[0].target.id;
          if (topVisibleId === 'core-pillars') {
            setActiveSection('islamic-tarbiyah');
          } else {
            setActiveSection(topVisibleId);
          }
        }
      },
      {
        rootMargin: '-15% 0px -60% 0px',
        threshold: [0, 0.2, 0.5, 0.8, 1],
      }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  // Lock background scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Handle Escape key to close mobile menu or More dropdown
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setIsMoreOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handle click outside "More" dropdown
  useEffect(() => {
    if (!isMoreOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMoreOpen]);

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
  };

  const handleSectionClick = (href: string) => {
    setMobileMenuOpen(false);
    setIsMoreOpen(false);
    const targetId = href.replace('#', '');
    requestAnimationFrame(() => {
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    });
  };

  const isSecondaryActive = secondaryNavLinks.some((l) => {
    return l.isShownInDropdown && l.id === activeSection;
  });

  return (
    <header
      className={`w-full sticky top-0 z-50 backdrop-blur-md transition-all duration-200 overflow-x-clip ${
        theme === 'dark'
          ? isScrolled
            ? 'bg-[#0E1714]/98 border-b border-[#243B32] text-[#F3F7F4] shadow-lg shadow-black/30'
            : 'bg-[#0E1714]/95 border-b border-[#243B32] text-[#F3F7F4]'
          : isScrolled
          ? 'bg-white/98 border-b border-slate-200/90 text-slate-900 shadow-md shadow-slate-900/8'
          : 'bg-white/95 border-b border-slate-200 text-slate-900 shadow-xs'
      }`}
    >
      <div className="w-full px-3 sm:px-4 md:px-6 lg:px-4 xl:px-6 2xl:px-10 h-16 sm:h-[68px] lg:h-[68px] xl:h-[72px] flex items-center justify-between gap-2 lg:gap-2.5 xl:gap-4 2xl:gap-6">
        {/* Brand Left: Official Logo from public/assets/branding/olive-tree-logo.jpeg */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleSectionClick('#home');
          }}
          className="flex items-center gap-2 sm:gap-3 shrink-0 group"
          aria-label="Olive Tree School Home"
        >
          <div className="bg-white rounded-xl p-1 sm:p-1.5 shadow-xs flex items-center justify-center border border-slate-200/50 dark:border-slate-800 shrink-0">
            <img
              src="/assets/branding/olive-tree-logo.jpeg"
              alt="Olive Tree Nursery and Primary School"
              fetchPriority="high"
              className="h-8 xs:h-9 sm:h-10 md:h-10.5 lg:h-9 xl:h-10.5 2xl:h-11 w-auto max-w-[130px] xs:max-w-none object-contain group-hover:scale-102 transition-transform duration-200 shrink-0"
            />
          </div>
        </a>

        {/* Desktop Navigation Links: Primary shortcuts + Compact "More" dropdown */}
        <nav
          className={`hidden lg:flex flex-1 justify-center items-center min-w-0 font-semibold ${
            language === 'ta'
              ? isAdminAuthenticated
                ? 'gap-1.5 xl:gap-3 2xl:gap-4 text-[13.5px] xl:text-[14.5px] 2xl:text-[15.5px]'
                : 'gap-2 xl:gap-3.5 2xl:gap-4.5 text-[14.5px] xl:text-[15px] 2xl:text-[15.5px]'
              : language === 'ur'
              ? isAdminAuthenticated
                ? 'gap-2 xl:gap-3.5 2xl:gap-4.5 text-[14px] xl:text-[15px] 2xl:text-[16px]'
                : 'gap-2.5 xl:gap-4 2xl:gap-5 text-[15px] xl:text-[16px]'
              : 'gap-2.5 xl:gap-4 2xl:gap-5 text-[14px] xl:text-[15px]'
          }`}
          aria-label="Main Navigation"
        >
          {primaryNavLinks.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleSectionClick(link.href);
                }}
                className={`${link.visibilityClass}py-2 px-1 lg:px-1.5 xl:px-2 whitespace-nowrap shrink-0 transition-all border-b-2 cursor-pointer ${
                  isActive
                    ? 'text-emerald-700 dark:text-emerald-400 font-bold border-emerald-600 dark:border-emerald-400'
                    : 'text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 border-transparent'
                }`}
              >
                {link.label}
              </a>
            );
          })}

          {/* "More ▾" Dropdown for Secondary Sections */}
          <div className="relative shrink-0" ref={moreRef}>
            <button
              type="button"
              onClick={() => setIsMoreOpen(!isMoreOpen)}
              aria-expanded={isMoreOpen}
              aria-haspopup="true"
              className={`py-1.5 px-2 xl:px-2.5 rounded-lg whitespace-nowrap inline-flex items-center gap-1 transition-all border-b-2 cursor-pointer ${
                language === 'ta'
                  ? isAdminAuthenticated
                    ? 'text-[13.5px] xl:text-[14.5px] 2xl:text-[15.5px]'
                    : 'text-[14.5px] xl:text-[15px] 2xl:text-[15.5px]'
                  : language === 'ur'
                  ? isAdminAuthenticated
                    ? 'text-[14px] xl:text-[15px] 2xl:text-[16px]'
                    : 'text-[15px] xl:text-[16px]'
                  : 'text-[14px] xl:text-[15px]'
              } ${
                isSecondaryActive
                  ? 'text-emerald-700 dark:text-emerald-400 font-bold border-emerald-600 dark:border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30'
                  : 'text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 border-transparent hover:bg-slate-100/60 dark:hover:bg-[#16241F]'
              }`}
            >
              <span>{t.nav.more}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isMoreOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isMoreOpen && (
              <div
                className={`absolute top-full end-0 mt-2 w-60 rounded-2xl border p-2 shadow-xl animate-in fade-in zoom-in-95 duration-150 z-50 text-start ${
                  theme === 'dark'
                    ? 'bg-[#16241F] border-[#243B32] text-white'
                    : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                {secondaryNavLinks.map((sLink) => {
                  const isActive = activeSection === sLink.id;
                  return (
                    <a
                      key={sLink.href}
                      href={sLink.href}
                      onClick={(e) => {
                        e.preventDefault();
                        handleSectionClick(sLink.href);
                      }}
                      className={`${sLink.dropdownVisibilityClass}block px-3.5 py-2.5 rounded-xl text-[14px] xl:text-[14.5px] font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-[#0E1714] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {sLink.label}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Right Action Cluster: Language Switcher + Theme Toggle + Admin Badge + Apply CTA */}
        <div className="hidden sm:flex items-center gap-2 lg:gap-2 xl:gap-3 2xl:gap-3.5 shrink-0">
          {/* Segmented Trilingual Selector */}
          <div
            className={`p-0.5 xl:p-1 rounded-lg xl:rounded-xl flex items-center border ${
              theme === 'dark'
                ? 'bg-[#16241F] border-[#243B32]'
                : 'bg-slate-100 border-slate-200'
            }`}
            role="group"
            aria-label="Language Selector"
          >
            {[
              { code: 'en' as const, fullLabel: 'English', shortLabel: 'EN', font: '' },
              { code: 'ta' as const, fullLabel: 'தமிழ்', shortLabel: 'தமிழ்', font: 'font-tamil' },
              { code: 'ur' as const, fullLabel: 'اردو', shortLabel: 'اردو', font: 'font-urdu' },
            ].map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleLanguageChange(lang.code)}
                className={`px-1.5 xl:px-2.5 2xl:px-3 py-1 xl:py-1.5 text-[12px] xl:text-[13px] 2xl:text-[13.5px] font-bold rounded-md xl:rounded-lg transition-all shrink-0 cursor-pointer ${lang.font}`}
                style={
                  language === lang.code
                    ? { backgroundColor: '#133829', color: '#FFFFFF' }
                    : {
                        backgroundColor: 'transparent',
                        color: theme === 'dark' ? '#E2E8F0' : '#334155',
                      }
                }
              >
                <span className="hidden 2xl:inline">{lang.fullLabel}</span>
                <span className="inline 2xl:hidden">{lang.shortLabel}</span>
              </button>
            ))}
          </div>

          {/* Theme Toggle Sun / Moon Button */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.nav.themeToggle}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`p-2 xl:p-2.5 rounded-lg xl:rounded-xl border transition-colors shadow-xs active:scale-95 cursor-pointer ${
              theme === 'dark'
                ? 'bg-[#16241F] text-[#FBBF24] border-[#243B32] hover:bg-[#1E2E28]'
                : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 xl:w-5 xl:h-5 text-[#FBBF24] transition-transform rotate-0" />
            ) : (
              <Moon className="w-4 h-4 xl:w-5 xl:h-5 text-[#123524] transition-transform -rotate-12" />
            )}
          </button>

          {/* Admin Indicator pill if authenticated */}
          {isAdminAuthenticated && (
            <span
              className={`inline-flex items-center gap-1 px-2 xl:px-2.5 py-1 xl:py-1.5 rounded-lg text-[11px] xl:text-xs font-bold border whitespace-nowrap shrink-0 ${
                liveEditMode
                  ? theme === 'dark'
                    ? 'bg-amber-950/80 text-amber-300 border-amber-700'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                  : theme === 'dark'
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
                  : 'bg-emerald-100 text-emerald-900 border-emerald-300'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{liveEditMode ? 'Live' : 'Admin'}</span>
            </span>
          )}

          {/* Terracotta Admissions Button */}
          <button
            type="button"
            onClick={openAdmissionModal}
            className="shrink-0 whitespace-nowrap px-2.5 lg:px-3 xl:px-4 2xl:px-5 py-2 xl:py-2.5 rounded-lg xl:rounded-xl font-bold text-xs xl:text-sm shadow-md transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer group hover:opacity-90"
            style={{ backgroundColor: '#D93829', color: '#FFFFFF' }}
          >
            <span style={{ color: '#FFFFFF' }}>{t.nav.applyNow.replace(/→/g, '').trim()}</span>
            <span
              style={{ color: '#FFFFFF' }}
              className="opacity-80 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 rtl:rotate-180 transition-transform"
            >
              →
            </span>
          </button>
        </div>

        {/* Mobile Menu Button & Compact Mobile Controls */}
        <div className="flex items-center gap-1 xs:gap-1.5 sm:gap-2 lg:hidden shrink-0">
          {/* Mobile Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.nav.themeToggle}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg sm:rounded-xl border cursor-pointer transition-colors shrink-0 active:scale-95 ${
              theme === 'dark'
                ? 'bg-[#16241F] text-[#FBBF24] border-[#243B32]'
                : 'bg-[#F2F6F3] text-[#133829] border-[#E8E4DC]'
            }`}
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FBBF24]" />
            ) : (
              <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#133829]" />
            )}
          </button>

          {/* Mobile Language Switcher */}
          <div
            className={`p-0.5 rounded-lg sm:rounded-xl flex items-center border text-[10px] xs:text-[11px] sm:text-xs shrink-0 ${
              theme === 'dark' ? 'bg-[#16241F] border-[#243B32]' : 'bg-[#F2F6F3] border-[#E8E4DC]'
            }`}
            role="group"
            aria-label="Language Selector"
          >
            {[
              { code: 'en' as const, label: 'EN', font: '' },
              { code: 'ta' as const, label: 'தமிழ்', font: 'font-tamil' },
              { code: 'ur' as const, label: 'اردو', font: 'font-urdu' },
            ].map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleLanguageChange(lang.code)}
                className={`px-1.5 xs:px-2 py-0.5 sm:py-1 rounded-md sm:rounded-lg font-bold transition-all shrink-0 cursor-pointer ${lang.font}`}
                style={
                  language === lang.code
                    ? { backgroundColor: '#133829', color: '#FFFFFF' }
                    : {
                        backgroundColor: 'transparent',
                        color: theme === 'dark' ? '#E2E8F0' : '#334155',
                      }
                }
              >
                {lang.label}
              </button>
            ))}
          </div>

          {/* Hamburger Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg sm:rounded-xl transition-colors cursor-pointer shrink-0 active:scale-95 ${
              theme === 'dark'
                ? 'text-[#F3F7F4] hover:bg-[#16241F]'
                : 'text-[#133829] hover:bg-[#F2F6F3]'
            }`}
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            ) : (
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu — Complete Homepage Section Navigation */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation-drawer"
          className={`lg:hidden border-t px-4 pt-3 pb-8 shadow-2xl animate-in fade-in slide-in-from-top-4 duration-200 max-h-[85vh] overflow-y-auto ${
            theme === 'dark'
              ? 'border-[#243B32] bg-[#0E1714] text-[#F3F7F4]'
              : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          {/* Dedicated Full Language Switcher inside Drawer */}
          <div className="mb-4 pb-3 border-b border-slate-200 dark:border-[#243B32]">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wider">
              {language === 'ta'
                ? 'மொழியைத் தேர்வு செய்க'
                : language === 'ur'
                ? 'زبان منتخب کریں'
                : 'Choose Language'}
            </div>
            <div
              className={`p-1 rounded-xl grid grid-cols-3 gap-1 border ${
                theme === 'dark'
                  ? 'bg-[#16241F] border-[#243B32]'
                  : 'bg-slate-100 border-slate-200'
              }`}
            >
              {[
                { code: 'en' as const, label: 'English', font: '' },
                { code: 'ta' as const, label: 'தமிழ்', font: 'font-tamil' },
                { code: 'ur' as const, label: 'اردو', font: 'font-urdu' },
              ].map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    handleLanguageChange(lang.code);
                    setMobileMenuOpen(false);
                  }}
                  className={`py-2 px-1 text-center rounded-lg font-bold text-xs transition-all cursor-pointer ${lang.font}`}
                  style={
                    language === lang.code
                      ? { backgroundColor: '#133829', color: '#FFFFFF' }
                      : {
                          backgroundColor: 'transparent',
                          color: theme === 'dark' ? '#E2E8F0' : '#334155',
                        }
                  }
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Section Navigation Links with ≥44px touch targets */}
          <nav className="flex flex-col space-y-1" aria-label="Mobile Navigation">
            {allMobileNavLinks.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleSectionClick(link.href);
                  }}
                  className={`min-h-[48px] px-4 py-3 text-[15px] sm:text-base font-semibold rounded-xl flex items-center justify-between transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-600/30'
                      : 'text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-[#16241F]'
                  }`}
                >
                  <span>{link.label}</span>
                  <span
                    className={`text-xs font-mono ${
                      isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    →
                  </span>
                </a>
              );
            })}
          </nav>

          {/* Mobile Admission Action & Admin Footer */}
          <div
            className={`mt-4 pt-3 border-t flex flex-col gap-2.5 ${
              theme === 'dark' ? 'border-[#243B32]' : 'border-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openAdmissionModal();
              }}
              className="w-full min-h-[48px] shrink-0 whitespace-nowrap flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold shadow-md cursor-pointer hover:opacity-90 transition-opacity"
              style={{ backgroundColor: '#D93829', color: '#FFFFFF' }}
            >
              <span style={{ color: '#FFFFFF' }}>{t.nav.applyNow.replace(/→/g, '').trim()}</span>
              <span style={{ color: '#FFFFFF' }} className="opacity-80 rtl:rotate-180">
                →
              </span>
            </button>

            <div className="flex items-center justify-between pt-1">
              {isAdminAuthenticated ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    logoutAdmin();
                    setMobileMenuOpen(false);
                  }}
                  className={`text-xs font-semibold hover:underline cursor-pointer relative z-10 pointer-events-auto ${
                    theme === 'dark' ? 'text-rose-400' : 'text-rose-600'
                  }`}
                >
                  {t.nav.adminLogout}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setMobileMenuOpen(false);
                    openAdminLoginModal();
                  }}
                  className={`text-xs font-medium cursor-pointer relative z-10 pointer-events-auto ${
                    theme === 'dark'
                      ? 'text-slate-400 hover:text-white'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.nav.adminLogin}
                </button>
              )}

              <a
                href={`tel:+91${siteConfig.primaryPhone.replace(/\D/g, '')}`}
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  theme === 'dark' ? 'text-emerald-400' : 'text-emerald-700'
                }`}
              >
                <span>Call: {siteConfig.primaryPhone}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
