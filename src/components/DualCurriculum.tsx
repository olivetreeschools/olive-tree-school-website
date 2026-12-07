import React, { useState } from 'react';
import {
  BookOpen,
  Languages,
  Binary,
  FlaskConical,
  Globe2,
  Laptop,
  Compass,
  CheckCircle,
  Sun,
  Shield,
  Layers,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { curriculumData } from '../data/translations';

interface DualCurriculumProps {
  mode?: 'both' | 'academic' | 'islamic';
}

export const DualCurriculum: React.FC<DualCurriculumProps> = ({ mode = 'both' }) => {
  const { t, language, openAdmissionModal, theme } = useSchool();
  const [activeTab, setActiveTab] = useState<'both' | 'academic' | 'islamic'>('both');
  const [showMobileLangs, setShowMobileLangs] = useState(true);
  const [showMobileStem, setShowMobileStem] = useState(false);

  const { academic, islamic } = curriculumData;

  const isAcademicOnly = mode === 'academic';
  const isIslamicOnly = mode === 'islamic';

  const methodologyHighlights = {
    en: [
      { title: 'Montessori & Activity-Based', desc: 'Hands-on tactile learning tools and experiential classroom discovery.' },
      { title: 'Smart Computer & STEM Lab', desc: 'Interactive digital literacy, science experiments, and logical puzzles.' },
      { title: 'Safe & Engaging Classrooms', desc: 'Child-friendly spaces with 1:15 personal teacher mentorship.' },
      { title: 'Sports, Yoga & Playground', desc: 'Daily physical fitness, outdoor slides/swings, and team sports.' },
    ],
    ta: [
      { title: 'மாண்டிசோரி & செயல்முறை கல்வி', desc: 'தொடுவுணர்வு உபகரணங்கள் மற்றும் அனுபவப்பூர்வ வகுப்பறை கற்றல்.' },
      { title: 'ஸ்மார்ட் கணினி & அறிவியல் ஆய்வகம்', desc: 'கணினி பயிற்சி, அறிவியல் சோதனைகள் மற்றும் தர்க்கப் புதிர்கள்.' },
      { title: 'பாதுகாப்பான வகுப்பறைகள்', desc: '1:15 ஆசிரியர்-மாணவர் விகிதத்தில் அன்பான தனித்துவக் கவனிப்பு.' },
      { title: 'விளையாட்டு, யோகா & மைதானம்', desc: 'தினசரி உடற்பயிற்சி, வெளியரங்கு விளையாட்டுகள் மற்றும் குழுச் செயல்பாடுகள்.' },
    ],
    ur: [
      { title: 'مونٹیسوری اور سرگرمی پر مبنی تعلیم', desc: 'عملی تعلیمی آلات اور تجرباتی کلاس روم سرگرمیاں۔' },
      { title: 'اسمارٹ کمپیوٹر اور سائنس لیب', desc: 'ڈیجیٹل مہارتیں، سائنسی تجربات اور ذہنی مشقیں۔' },
      { title: 'محفوظ اور دلکش کلاس رومز', desc: '1:15 کے تناسب کے ساتھ ہر بچے پر انفرادی توجہ۔' },
      { title: 'کھیل کود، یوگا اور پلے گراؤنڈ', desc: 'روزانہ جسمانی ورزش، جھولے اور صحت مند اجتماعی کھیل۔' },
    ],
  }[language] || [];

  const getLangName = (item: any) => {
    if (language === 'ta') return item.nameTa;
    if (language === 'ur') return item.nameUr;
    return item.nameEn;
  };

  const getLangDesc = (item: any) => {
    if (language === 'ta') return item.descTa;
    if (language === 'ur') return item.descUr;
    return item.descEn;
  };

  const getIslamicTitle = (item: any) => {
    if (language === 'ta') return item.titleTa;
    if (language === 'ur') return item.titleUr;
    return item.titleEn;
  };

  const getIslamicDesc = (item: any) => {
    if (language === 'ta') return item.descTa;
    if (language === 'ur') return item.descUr;
    return item.descEn;
  };

  const getIslamicHighlights = (item: any) => {
    if (language === 'ta') return item.keyHighlightsTa;
    if (language === 'ur') return item.keyHighlightsUr;
    return item.keyHighlightsEn;
  };

  const getIslamicBadge = (item: any) => {
    if (language === 'ta') return item.badgeTa || item.badge;
    if (language === 'ur') return item.badgeUr || item.badge;
    return item.badge;
  };

  const renderStemIcon = (iconName: string) => {
    switch (iconName) {
      case 'Calculator':
        return <Binary className="w-6 h-6 text-[#1E3A8A]" />;
      case 'FlaskConical':
        return <FlaskConical className="w-6 h-6 text-[#123524]" />;
      case 'Globe':
        return <Globe2 className="w-6 h-6 text-[#D97706]" />;
      case 'Laptop':
        return <Laptop className="w-6 h-6 text-[#1E3A8A]" />;
      case 'Compass':
        return <Compass className="w-6 h-6 text-[#123524]" />;
      default:
        return <BookOpen className="w-6 h-6 text-[#123524]" />;
    }
  };

  return (
    <section
      id={isIslamicOnly ? 'islamic-tarbiyah' : 'curriculum'}
      className={`py-12 sm:py-20 relative overflow-hidden transition-colors scroll-mt-20 sm:scroll-mt-24 ${
        theme === 'dark'
          ? isIslamicOnly
            ? 'bg-[#121E19] text-[#F3F7F4]'
            : 'bg-[#0E1714] text-[#F3F7F4]'
          : isIslamicOnly
          ? 'bg-[#EBF2EE] text-slate-900'
          : 'bg-[#F4F7F5] text-slate-900'
      }`}
    >
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 text-xs sm:text-sm font-extrabold tracking-wider uppercase mb-3 shadow-xs">
            <Layers className="w-4 h-4 text-amber-800" />
            <span>{isIslamicOnly ? t.curriculum.islamicSectionTagline : t.curriculum.tagline}</span>
          </div>

          <h2
            className={`font-heading text-3xl sm:text-4xl lg:text-5xl font-extrabold ${
              theme === 'dark' ? 'text-[#93C5FD]' : 'text-slate-900'
            } tracking-tight ${language === 'ur' ? 'font-urdu leading-[1.4]' : ''}`}
          >
            {isIslamicOnly ? t.curriculum.islamicSectionTitle : t.curriculum.title}
          </h2>

          <p
            className={`mt-4 text-lg sm:text-xl font-medium ${
              theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'
            } leading-relaxed max-w-2xl mx-auto ${language === 'ur' ? 'font-urdu leading-[1.8]' : ''}`}
          >
            {isIslamicOnly ? t.curriculum.islamicSectionDesc : t.curriculum.description}
          </p>

          {/* Quick Filter Switcher (only shown when mode === 'both') */}
          {mode === 'both' && (
            <div
              className={`mt-8 inline-flex flex-wrap justify-center p-1.5 rounded-2xl shadow-sm border gap-1.5 ${
                theme === 'dark' ? 'bg-[#16241F] border-[#243B32]' : 'bg-white border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveTab('both')}
                className={`px-5 py-2.5 text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  activeTab === 'both'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : theme === 'dark'
                    ? 'text-[#9DB0A6] hover:text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t.curriculum.filterBoth}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('academic')}
                className={`px-5 py-2.5 text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  activeTab === 'academic'
                    ? 'bg-blue-700 text-white shadow-xs'
                    : theme === 'dark'
                    ? 'text-[#9DB0A6] hover:text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t.curriculum.academicTab}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('islamic')}
                className={`px-5 py-2.5 text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  activeTab === 'islamic'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : theme === 'dark'
                    ? 'text-[#9DB0A6] hover:text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t.curriculum.islamicTab}
              </button>
            </div>
          )}
        </div>

        {/* Grid Container */}
        <div className={mode === 'both' ? 'grid grid-cols-1 lg:grid-cols-2 gap-8 items-start' : 'space-y-8'}>
          {/* COLUMN 1: Academic Education (10 Subjects) */}
          {(isAcademicOnly || (mode === 'both' && (activeTab === 'both' || activeTab === 'academic'))) && (
            <div
              className={`rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 border transition-all flex flex-col justify-between text-start relative overflow-hidden ${
                theme === 'dark'
                  ? 'bg-[#16241F] border-[#243B32] text-white shadow-xl'
                  : 'bg-white border-slate-200/90 text-slate-900 shadow-md shadow-slate-900/5'
              }`}
            >
              {/* Subtle architectural top accent bar */}
              <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-blue-700 via-blue-500 to-emerald-700" />

              <div>
                {/* Column Banner */}
                <div className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 pb-6 border-b ${
                  theme === 'dark' ? 'border-[#243B32]' : 'border-slate-200'
                }`}>
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-blue-700 flex items-center justify-center text-white shadow-sm shrink-0">
                      <BookOpen className="w-7 h-7" />
                    </div>
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-[#93C5FD] block">
                        {language === 'ta'
                          ? 'நவீன கல்விப் பாடத்திட்டம்'
                          : language === 'ur'
                          ? 'جدید عصری نصاب'
                          : 'MODERN ACADEMIC CURRICULUM'}
                      </span>
                      <h3 className={`font-editorial text-2xl sm:text-3xl font-bold ${
                        theme === 'dark' ? 'text-white' : 'text-slate-900'
                      }`}>
                        {t.curriculum.languagesHeading} &amp; {language === 'ta' ? 'அறிவியல்' : language === 'ur' ? 'سائنس' : 'Sciences'}
                      </h3>
                    </div>
                  </div>
                  <span className="inline-flex items-center justify-center px-4 py-1.5 bg-blue-700 text-white rounded-full text-xs font-bold tracking-tight shadow-xs shrink-0 whitespace-nowrap w-fit">
                    {language === 'ta' ? '10 பாடங்கள்' : language === 'ur' ? '10 مضامین' : '10 Subjects'}
                  </span>
                </div>

                {/* Academic Subjects Container: Side-by-side on desktop when mode === 'academic' */}
                <div className={isAcademicOnly ? 'mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start' : ''}>
                  {/* Sub-Group 1: The 5-Language Polyglot Foundation */}
                  <div className={isAcademicOnly ? '' : 'mt-6 sm:mt-8'}>
                    <div className="flex items-center justify-between mb-3 sm:mb-4 gap-2">
                      <div className="flex items-center gap-2">
                        <Languages className="w-5 h-5 text-blue-700 dark:text-[#34D399]" />
                        <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-[#34D399]">
                          {t.curriculum.languagesHeading}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowMobileLangs((prev) => !prev)}
                        aria-expanded={showMobileLangs}
                        className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border border-slate-200 dark:border-[#243B32] bg-slate-50 dark:bg-[#0E1714] text-slate-700 dark:text-[#A7F3D0] cursor-pointer shrink-0"
                      >
                        <span>
                          {showMobileLangs
                            ? language === 'ta'
                              ? 'சுருக்கு'
                              : language === 'ur'
                              ? 'کم کریں'
                              : 'Hide'
                            : language === 'ta'
                            ? 'காட்டு'
                            : language === 'ur'
                            ? 'دکھائیں'
                            : 'Show'}
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMobileLangs ? 'rotate-180' : ''}`} />
                      </button>
                    </div>

                    <div className={`${showMobileLangs ? 'grid' : 'hidden sm:grid'} grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4`}>
                      {academic.languages.map((langItem) => (
                        <div
                          key={langItem.id}
                          className="flex flex-col items-start gap-2 p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700 shadow-sm hover:shadow-md transition-all text-start"
                        >
                          {/* Top Row: Small badge pill above title */}
                          <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-50 text-blue-800 border border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-700/60">
                            {langItem.tag}
                          </span>

                          {/* Second Row: Subject Name on its own full line */}
                          <h5 className="text-xl font-bold text-slate-900 dark:text-white">
                            {getLangName(langItem)}
                          </h5>

                          {/* Third Row: Description */}
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {getLangDesc(langItem)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Sub-Group 2: Core Sciences & Humanities */}
                  <div className={isAcademicOnly ? '' : 'mt-6 sm:mt-8'}>
                    <div className="flex items-center justify-between mb-3 sm:mb-4 gap-2">
                      <div className="flex items-center gap-2">
                        <Binary className="w-5 h-5 text-blue-700 dark:text-[#93C5FD]" />
                        <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-[#93C5FD]">
                          {t.curriculum.stemHeading}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowMobileStem((prev) => !prev)}
                        aria-expanded={showMobileStem}
                        className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border border-slate-200 dark:border-[#243B32] bg-slate-50 dark:bg-[#0E1714] text-slate-700 dark:text-[#93C5FD] cursor-pointer shrink-0"
                      >
                        <span>
                          {showMobileStem
                            ? language === 'ta'
                              ? 'சுருக்கு'
                              : language === 'ur'
                              ? 'کم کریں'
                              : 'Hide'
                            : language === 'ta'
                            ? 'காட்டு (5)'
                            : language === 'ur'
                            ? 'دکھائیں (5)'
                            : 'View (5)'}
                        </span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMobileStem ? 'rotate-180' : ''}`} />
                      </button>
                    </div>

                    <div className={`${showMobileStem ? 'block' : 'hidden sm:block'} space-y-2.5 sm:space-y-3`}>
                      {academic.stem.map((stemItem, sIdx) => (
                        <div
                          key={stemItem.id}
                          className="flex items-center gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm hover:shadow-md transition-all text-start group"
                        >
                          <div
                            className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                              theme === 'dark'
                                ? 'bg-[#16241F] border-[#243B32]'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            {renderStemIcon(stemItem.icon)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-base text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-[#93C5FD] transition-colors">
                                {getLangName(stemItem)}
                              </span>
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                                0{sIdx + 6}
                              </span>
                            </div>
                            <p
                              className="text-xs sm:text-sm mt-1 leading-relaxed text-slate-600 dark:text-[#9DB0A6]"
                            >
                              {getLangDesc(stemItem)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Teaching Methodology & Campus Facilities Strip (shown in academic mode) */}
                {isAcademicOnly && (
                  <div className="mt-8 pt-6 border-t border-slate-200 dark:border-[#243B32] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {methodologyHighlights.map((m, idx) => (
                      <div
                        key={idx}
                        className={`p-4 rounded-2xl border text-start ${
                          theme === 'dark'
                            ? 'bg-[#0E1714]/70 border-[#243B32]'
                            : 'bg-slate-50 border-slate-200/90'
                        }`}
                      >
                        <div className="text-sm font-bold text-emerald-800 dark:text-[#34D399] mb-1">
                          {m.title}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-[#9DB0A6] leading-relaxed">
                          {m.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Card Footer Action */}
              <div
                className={`mt-8 pt-5 border-t-2 flex items-center justify-between text-sm ${
                  theme === 'dark'
                    ? 'border-[#243B32] text-[#9DB0A6]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <span className="font-bold text-xs sm:text-sm">{t.curriculum.integratedSyllabus}</span>
                <button
                  type="button"
                  onClick={openAdmissionModal}
                  className="font-extrabold text-[#1E3A8A] dark:text-[#93C5FD] hover:text-[#D93829] dark:hover:text-[#D93829] inline-flex items-center gap-1.5 text-sm transition-colors cursor-pointer"
                >
                  <span>{t.curriculum.applyAcademicSeat}</span>
                  <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                </button>
              </div>
            </div>
          )}

          {/* COLUMN 2: Islamic Education in Proper Sunnah Way (4 Pillars) */}
          {(isIslamicOnly || (mode === 'both' && (activeTab === 'both' || activeTab === 'islamic'))) && (
            <div
              className={`rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 border transition-all flex flex-col justify-between relative overflow-hidden text-start ${
                theme === 'dark'
                  ? 'bg-[#16241F] border-[#133829] text-white shadow-xl'
                  : 'bg-white border-slate-200/90 text-slate-900 shadow-md shadow-slate-900/5'
              }`}
            >
              {/* Arabesque Heritage Ribbon Pattern */}
              <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-700 via-amber-500 to-emerald-700" />

              <div>
                {/* Column Banner */}
                <div
                  id="core-pillars"
                  className={`scroll-mt-24 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 pb-6 border-b ${
                    theme === 'dark' ? 'border-[#243B32]' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-700 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
                      <Sun className="w-7 h-7 text-amber-300" />
                    </div>
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-[#34D399] flex items-center gap-1.5 font-mono">
                        {t.curriculum.sunnahFoundation}
                      </span>
                      <h3
                        className={`font-editorial text-2xl sm:text-3xl font-bold ${
                          theme === 'dark' ? 'text-[#FDE68A]' : 'text-slate-900'
                        }`}
                      >
                        {t.curriculum.islamicPillarsHeading}
                      </h3>
                    </div>
                  </div>
                  <span className="inline-flex items-center justify-center px-4 py-1.5 bg-emerald-700 text-white rounded-full text-xs font-bold tracking-tight shadow-xs shrink-0 whitespace-nowrap w-fit">
                    {language === 'ta' ? '4 முக்கிய தூண்கள்' : language === 'ur' ? '4 بنیادی ستون' : '4 Core Pillars'}
                  </span>
                </div>

                {/* 4 Islamic Pillars Detailed Heritage Cards */}
                <div className={isIslamicOnly ? 'mt-6 sm:mt-8 grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-5' : 'mt-6 sm:mt-8 space-y-3 sm:space-y-4'}>
                  {islamic.map((pillar, idx) => (
                    <div
                      key={pillar.id}
                      className="min-w-0 p-3.5 sm:p-5 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm hover:shadow-md transition-all text-start relative group flex flex-col justify-between"
                    >
                      <div>
                        {/* Responsive Card Header: Badge on its own row so it never overflows narrow screens */}
                        <div className="flex flex-col gap-2.5">
                          <span className="inline-flex items-center w-fit max-w-full text-[11px] sm:text-xs font-bold text-white bg-emerald-700 px-2.5 py-1 rounded-md shadow-xs whitespace-normal">
                            {getIslamicBadge(pillar)}
                          </span>

                          <div className="flex items-start gap-2.5 sm:gap-3.5 min-w-0">
                            {/* Numbered Pillars 01, 02, 03, 04 in Gold Serif Type */}
                            <span className="font-editorial text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 tracking-tighter shrink-0 leading-none pt-0.5 select-none">
                              0{idx + 1}
                            </span>
                            <h4
                              className={`min-w-0 flex-1 break-words font-editorial font-bold text-lg sm:text-xl leading-snug ${
                                theme === 'dark' ? 'text-[#FDE68A]' : 'text-slate-900'
                              } ${language === 'ur' ? 'font-urdu leading-[1.45]' : ''}`}
                            >
                              {getIslamicTitle(pillar)}
                            </h4>
                          </div>
                        </div>

                        <p
                          className={`text-xs sm:text-sm mt-3 leading-relaxed break-words ${
                            theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'
                          } ${language === 'ur' ? 'font-urdu leading-[1.85]' : ''}`}
                        >
                          {getIslamicDesc(pillar)}
                        </p>
                      </div>

                      {/* Clean highlight pills */}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {getIslamicHighlights(pillar).map((highlight: string, hIdx: number) => (
                          <span
                            key={hIdx}
                            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold border max-w-full whitespace-normal break-words ${
                              theme === 'dark'
                                ? 'bg-[#16241F] border-[#243B32] text-[#9DB0A6]'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-[#34D399] shrink-0" />
                            <span className="min-w-0">{highlight}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Card Footer Action */}
              <div
                className={`mt-8 pt-5 border-t flex flex-wrap items-center justify-between gap-3 text-sm ${
                  theme === 'dark'
                    ? 'border-[#243B32] text-[#9DB0A6]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                  <Shield className="w-4 h-4 text-emerald-700" />
                  {t.curriculum.sunnahDaily}
                </span>
                <button
                  type="button"
                  onClick={openAdmissionModal}
                  className="font-extrabold text-emerald-700 dark:text-[#FDE68A] hover:text-[#D93829] dark:hover:text-[#D93829] inline-flex items-center gap-1.5 text-sm transition-colors cursor-pointer"
                >
                  <span>{t.curriculum.joinTarbiyahCohort}</span>
                  <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Banner with Inquiry Prompt (shown in academic or both mode) */}
        {!isIslamicOnly && (
          <div
          className={`mt-14 rounded-3xl p-8 border-2 flex flex-col md:flex-row items-center justify-between gap-6 text-start ${
            theme === 'dark'
              ? 'bg-[#16241F] border-[#243B32] text-white'
              : 'bg-[#123524] text-[#FBF9F5] border-[#123524] shadow-xl'
          }`}
        >
          <div className="flex items-center gap-5">
            <div className="w-12 h-12 rounded-2xl bg-[#D97706] text-white flex items-center justify-center shrink-0 font-bold font-editorial text-xl shadow-xs">
              ★
            </div>
            <div>
              <h4 className="font-editorial text-lg sm:text-xl font-bold">
                {t.curriculum.syllabusPromptTitle}
              </h4>
              <p
                className={`text-sm mt-1 max-w-2xl ${
                  theme === 'dark' ? 'text-[#9DB0A6]' : 'text-[#FBF9F5]/90'
                }`}
              >
                {t.curriculum.syllabusPromptDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openAdmissionModal}
            className="px-6 py-3.5 rounded-2xl bg-[#B45309] hover:bg-[#92400E] text-white text-sm font-extrabold transition-all shrink-0 shadow-md cursor-pointer hover:shadow-lg"
          >
            {t.curriculum.exploreFullSyllabus} →
          </button>
        </div>
        )}
      </div>
    </section>
  );
};
