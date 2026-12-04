import React, { useState } from 'react';
import { Award, TreePine, CheckCircle, Brain, Trophy, Activity, Mic } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';

export const AboutSection: React.FC = () => {
  const { language, t, theme, siteConfig } = useSchool();
  const [expandedMobile, setExpandedMobile] = useState(false);

  const content = {
    en: {
      estBadge: 'Est. 2013 • Kaspa, Vellore',
      heroCardTitle: `${siteConfig.yearsOfExcellence} Years of Nurturing Curious Minds & Noble Character`,
      heroCardDesc:
        'Founded with a clear vision: to provide quality academic education, holistic child development, and a joyful nurturing learning environment — complemented by Islamic values and Tarbiyah.',
      ratioLabel: 'Teacher-Student Ratio',
      tarbiyahLabel: 'Holistic Development',
      badge: 'About Our Philosophy',
      heading: 'Why Parents Choose Olive Tree School',
      description:
        'At Olive Tree School (in association with Brainy Stars International School), early education shapes the child’s intellect, creativity, communication, and character. Our modern activity-based methodology builds strong academic foundations alongside sports, yoga, public speaking, and moral values.',
      f1Title: 'Multilingual Fluency',
      f1Desc: 'Five languages taught actively — English, Tamil, Urdu, Arabic, and Hindi to build confident communicative mastery.',
      f2Title: 'Activity-Based & Montessori Learning',
      f2Desc: 'Hands-on Montessori tools, smart classroom activities, and joyful experiential learning tailored to each child’s pace.',
      f3Title: 'Quizzes & Brain Games',
      f3Desc: 'Fun quizzes, puzzles and general knowledge activities that encourage curiosity, memory and logical thinking.',
      f4Title: 'Sports & Team Activities',
      f4Desc: 'Indoor and outdoor games that develop teamwork, sportsmanship, confidence and a healthy competitive spirit.',
      f5Title: 'Physical Exercises & Yoga',
      f5Desc: 'Simple exercises, yoga, stretching and movement activities that promote physical fitness and healthy habits.',
      f6Title: 'Debates & Public Speaking',
      f6Desc: 'Group discussions, storytelling, simple debates and speaking activities that build communication skills and self-confidence.',
    },
    ta: {
      estBadge: 'தொடக்கம் 2013 • கஸ்பா, வேலூர்',
      heroCardTitle: `${siteConfig.yearsOfExcellence} ஆண்டுகால தரமான கல்வியும் குழந்தை வளர்ச்சியும்`,
      heroCardDesc:
        'தரமான பொதுக் கல்வி, முழுமையான குழந்தைகள் வளர்ச்சி மற்றும் மகிழ்ச்சியான பாதுகாப்பான கற்றல் சூழலை வழங்குவதே எங்கள் நோக்கம் — இஸ்லாமிய விழுமியங்கள் மற்றும் தர்பிய்யாவுடன்.',
      ratioLabel: 'ஆசிரியர்-மாணவர் விகிதம்',
      tarbiyahLabel: 'முழுமையான வளர்ச்சி',
      badge: 'எங்கள் கல்விக் கோட்பாடு',
      heading: 'பெற்றோர்கள் ஏன் ஆலிவ் ட்ரீ பள்ளியைத் தேர்ந்தடுக்கிறார்கள்?',
      description:
        'ஆலிவ் ட்ரீ பள்ளியில் (பிரைனி ஸ்டார்ஸ் இன்டர்நேஷனல் பள்ளியுடன் இணைந்து), ஆரம்பக் கல்வி என்பது குழந்தையின் அறிவு, படைப்பாற்றல், தொடர்பாடல் திறன் மற்றும் நற்பண்புகளை வளர்க்கிறது. எங்கள் செயல்முறை கற்றல் முறை, விளையாட்டு, யோகா, மேடைப் பேச்சு மற்றும் நன்னடத்தையை ஊக்குவிக்கிறது.',
      f1Title: 'பன்மொழிப் புலமை',
      f1Desc: '5 மொழிகள் தொடக்கத்திலிருந்தே பயிற்றுவிக்கப்படுகின்றன — ஆங்கிலம், தமிழ், உருது, அரபி, இந்தி.',
      f2Title: 'செயல்முறை & மாண்டிசோரி கற்றல்',
      f2Desc: 'மாண்டிசோரி உபகரணங்கள், ஸ்மார்ட் வகுப்பறை செயல்பாடுகள் மற்றும் குழந்தையின் திறனுக்கேற்ற மகிழ்ச்சியான கற்றல் முறை.',
      f3Title: 'வினாடி வினா & புத்தி கூர்மை விளையாட்டுகள்',
      f3Desc: 'ஆர்வத்தையும், நினைவாற்றலையும், தர்க்கரீதியான சிந்தனையையும் தூண்டும் வினாடி வினாக்கள், புதிர்கள் மற்றும் பொது அறிவு செயல்பாடுகள்.',
      f4Title: 'விளையாட்டு & குழு செயல்பாடுகள்',
      f4Desc: 'குழுப்பணி, விளையாட்டு உணர்வு, தன்னம்பிக்கை மற்றும் ஆரோக்கியமான போட்டி மனப்பான்மையை வளர்க்கும் உள்ளரங்கு மற்றும் வெளியரங்கு விளையாட்டுகள்.',
      f5Title: 'உடற்பயிற்சிகள் & யோகா',
      f5Desc: 'உடல் ஆரோக்கியத்தையும் நற்பழக்கங்களையும் ஊக்குவிக்கும் எளிய பயிற்சிகள், யோகா, நீட்சி மற்றும் உடலியக்க செயல்பாடுகள்.',
      f6Title: 'விவாதங்கள் & பொதுப் பேச்சு',
      f6Desc: 'தொடர்பாடல் திறன் மற்றும் தன்னம்பிக்கையை வளர்க்கும் குழு விவாதங்கள், கதை சொல்லுதல், எளிய விவாதங்கள் மற்றும் பேச்சு செயல்பாடுகள்.',
    },
    ur: {
      estBadge: 'قیام: 2013 • کاسپا، ویلور',
      heroCardTitle: `${siteConfig.yearsOfExcellence} سالہ معیاری تعلیم اور ہمہ جہت ترقی کا سفر`,
      heroCardDesc:
        'ہمارا واضح مقصد ہر بچے کو معیاری عصری تعلیم، ہمہ جہت نشوونما اور محفوظ و پرمسرت تعلیمی ماحول فراہم کرنا ہے — اسلامی اقدار اور تربیت کے ساتھ۔',
      ratioLabel: 'استاد و طالب علم کا تناسب',
      tarbiyahLabel: 'ہمہ جہت ترقی',
      badge: 'ہمارا تعلیمی و فکری نظریہ',
      heading: 'والدین اولیو ٹری اسکول کا انتخاب کیوں کرتے ہیں؟',
      description:
        'اولیو ٹری اسکول (برینی اسٹارز انٹرنیشنل اسکول کے اشتراک سے) میں ابتدائی تعلیم بچے کی ذہانت، تخلیقی صلاحیت، ابلاغ اور کردار کو نکھارتی ہے۔ ہمارا عملی طریقہ تدریس تعلیمی برتری کے ساتھ ساتھ کھیل کود، یوگا، تقریری مہارت اور اعلیٰ اخلاقی اقدار کو فروغ دیتا ہے۔',
      f1Title: 'کثیر لسانی مہارت',
      f1Desc: 'ابتدائی کلاسز سے ہی 5 زبانوں کی عملی تدریس — انگریزی، اردو، تمل، عربی اور ہندی تاکہ خود اعتمادی پیدا ہو۔',
      f2Title: 'سرگرمیوں پر مبنی اور مونٹیسوری تعلیم',
      f2Desc: 'مونٹیسوری آلات، اسمارٹ کلاس روم سرگرمیاں اور بچے کی فطری رفتار کے مطابق دلچسپ عملی تعلیم۔',
      f3Title: 'کوئز اور ذہنی کھیل',
      f3Desc: 'دلچسپ کوئز، پہیلیاں اور معلوماتِ عامہ کی سرگرمیاں جو جستجو، یادداشت اور منطقی سوچ کو فروغ دیتی ہیں۔',
      f4Title: 'کھیل کود اور اجتماعی سرگرمیاں',
      f4Desc: 'انڈور اور آؤٹ ڈور کھیل جو ٹیم ورک، اسپورٹس مین شپ، خود اعتمادی اور صحت مند مسابقتی جذبے کو ابھارتے ہیں۔',
      f5Title: 'جسمانی ورزش اور یوگا',
      f5Desc: 'سادہ ورزشیں، یوگا، اسٹریچنگ اور حرکاتی مشقیں جو جسمانی تندرستی اور صحت بخش عادات کو پروان چڑھاتی ہیں۔',
      f6Title: 'مباحثے اور تقریری سرگرمیاں',
      f6Desc: 'گروہی مباحثے، کہانی سنانا، سادہ مباحثے اور تقریری سرگرمیاں جو ابلاغی صلاحیت اور خود اعتمادی پیدا کرتی ہیں۔',
    },
  };

  const c = content[language] || content.en;

  return (
    <section
      id="about"
      className={`py-8 sm:py-20 relative overflow-hidden transition-colors duration-200 scroll-mt-20 sm:scroll-mt-24 ${
        theme === 'dark' ? 'bg-[#121E19] text-[#F3F7F4]' : 'bg-[#EBF2EE] text-slate-900'
      }`}
    >
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-16 xl:px-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center text-start">
          {/* Left Column: Academic Heritage Showcase */}
          <div className="lg:col-span-5 relative">
            <div
              className={`relative rounded-2xl sm:rounded-3xl p-5 sm:p-8 lg:p-10 border shadow-md shadow-slate-900/5 overflow-hidden transition-colors ${
                theme === 'dark'
                  ? 'bg-[#16241F] border-[#243B32] text-[#F3F7F4]'
                  : 'bg-white border-slate-200/90 text-slate-900'
              }`}
            >
              <div
                className={`absolute top-0 end-0 w-48 h-48 rounded-full blur-2xl pointer-events-none ${
                  theme === 'dark' ? 'bg-amber-400/10' : 'bg-amber-500/10'
                }`}
              />

              <div className="relative z-10 text-start">
                <div className="w-14 h-14 rounded-2xl bg-emerald-700 flex items-center justify-center text-amber-300 mb-6 shadow-md">
                  <TreePine className="w-8 h-8" />
                </div>

                <span
                  className={`text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${
                    theme === 'dark' ? 'text-[#FDE68A]' : 'text-amber-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-amber-600" /> {c.estBadge}
                </span>

                <h2
                  className={`font-heading text-2xl sm:text-3xl font-extrabold mt-2 leading-snug ${
                    theme === 'dark' ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {c.heroCardTitle}
                </h2>

                <p
                  className={`text-base mt-4 leading-relaxed ${
                    theme === 'dark' ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {c.heroCardDesc}
                </p>

                <div
                  className={`mt-8 pt-6 border-t grid grid-cols-2 gap-4 text-center ${
                    theme === 'dark' ? 'border-slate-800' : 'border-slate-200'
                  }`}
                >
                  <div
                    className={`rounded-2xl p-4 border shadow-xs ${
                      theme === 'dark'
                        ? 'bg-slate-800/80 border-slate-700'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="font-heading text-3xl font-black text-emerald-700 dark:text-emerald-400">
                      {t.stats.stat3Value}
                    </div>
                    <div
                      className={`text-xs sm:text-sm font-extrabold mt-0.5 ${
                        theme === 'dark' ? 'text-slate-300' : 'text-slate-800'
                      }`}
                    >
                      {c.ratioLabel}
                    </div>
                  </div>

                  <div
                    className={`rounded-2xl p-4 border shadow-xs ${
                      theme === 'dark'
                        ? 'bg-slate-800/80 border-slate-700'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="font-heading text-3xl font-black text-amber-600 dark:text-amber-400">
                      {t.stats.stat4Value}
                    </div>
                    <div
                      className={`text-xs sm:text-sm font-extrabold mt-0.5 ${
                        theme === 'dark' ? 'text-slate-300' : 'text-slate-800'
                      }`}
                    >
                      {c.tarbiyahLabel}
                    </div>
                  </div>
                </div>

                {/* Co-Brand Banner in Normal Document Flow - Zero Overlap */}
                <div
                  className={`mt-6 pt-5 border-t border-slate-200 dark:border-emerald-700/20 flex items-center justify-between gap-4 rounded-2xl p-3.5 ${
                    theme === 'dark'
                      ? 'bg-[#0E1714]/60 text-white'
                      : 'bg-slate-50 text-slate-900 border border-slate-200'
                  }`}
                >
                  <picture>
                    <source type="image/webp" srcSet="/brainy-stars-logo.webp" />
                    <img
                      src="/brainy-stars-logo.jpeg"
                      alt="Brainy Stars International School"
                      width={362}
                      height={197}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-auto object-contain rounded-md shrink-0 shadow-xs"
                    />
                  </picture>
                  <div className="text-start">
                    <div
                      className={`text-xs font-bold leading-tight ${
                        theme === 'dark' ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {t.branding.coBrandName}
                    </div>
                    <div
                      className={`text-[11px] font-bold mt-0.5 ${
                        theme === 'dark' ? 'text-emerald-400' : 'text-emerald-700'
                      }`}
                    >
                      ★ {t.branding.coBrandMotto}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Mission & 4 Core Strengths */}
          <div id="why-choose" className="lg:col-span-7 text-start scroll-mt-20 sm:scroll-mt-24">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold tracking-wider uppercase mb-3 bg-amber-100 text-amber-950 border border-amber-300 shadow-xs">
              <Award className="w-4 h-4 text-amber-700" />
              <span>{c.badge}</span>
            </div>

            <h2
              className={`font-heading text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight ${
                theme === 'dark' ? 'text-white' : 'text-slate-900'
              } ${language === 'ur' ? 'font-urdu leading-[1.4]' : ''}`}
            >
              {c.heading}
            </h2>

            <p
              className={`mt-3 sm:mt-4 text-base sm:text-xl font-medium leading-relaxed ${
                !expandedMobile ? 'line-clamp-3 sm:line-clamp-none' : ''
              } ${theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'} ${
                language === 'ur' ? 'font-urdu leading-[1.8]' : ''
              }`}
            >
              {c.description}
            </p>
            <button
              type="button"
              onClick={() => setExpandedMobile((v) => !v)}
              className="sm:hidden mt-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {expandedMobile
                ? language === 'ta'
                  ? 'சுருக்கு'
                  : language === 'ur'
                  ? 'کم دکھائیں'
                  : 'Read less'
                : language === 'ta'
                ? 'மேலும் படிக்க'
                : language === 'ur'
                ? 'مزید پڑھیں'
                : 'Read more'}
            </button>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-5 mt-5 sm:mt-8">
              <div
                className={`p-3 sm:p-5 rounded-2xl sm:rounded-3xl border transition-colors shadow-sm text-start flex flex-col justify-between ${
                  theme === 'dark'
                    ? 'bg-[#16241F] border-[#243B32] text-[#F3F7F4] hover:border-[#385B4D]'
                    : 'bg-white border-slate-200/90 text-slate-900 hover:border-emerald-700'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 sm:gap-2.5 font-bold text-xs sm:text-base mb-1 sm:mb-1.5 ${
                    theme === 'dark' ? 'text-[#A7F3D0]' : 'text-emerald-800'
                  }`}
                >
                  <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700 dark:text-[#A7F3D0] shrink-0" />
                  <span>{c.f1Title}</span>
                </div>
                <p
                  className={`text-[11px] sm:text-base leading-snug sm:leading-normal line-clamp-3 sm:line-clamp-none ${
                    theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'
                  }`}
                >
                  {c.f1Desc}
                </p>
              </div>

              <div
                className={`p-3 sm:p-5 rounded-2xl sm:rounded-3xl border transition-colors shadow-sm text-start flex flex-col justify-between ${
                  theme === 'dark'
                    ? 'bg-[#16241F] border-[#243B32] text-[#F3F7F4] hover:border-[#385B4D]'
                    : 'bg-white border-slate-200/90 text-slate-900 hover:border-emerald-700'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 sm:gap-2.5 font-bold text-xs sm:text-base mb-1 sm:mb-1.5 ${
                    theme === 'dark' ? 'text-[#A7F3D0]' : 'text-emerald-800'
                  }`}
                >
                  <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700 dark:text-[#A7F3D0] shrink-0" />
                  <span>{c.f2Title}</span>
                </div>
                <p
                  className={`text-[11px] sm:text-base leading-snug sm:leading-normal line-clamp-3 sm:line-clamp-none ${
                    theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'
                  }`}
                >
                  {c.f2Desc}
                </p>
              </div>

              {/* Row 2 - Card 3: Quizzes & Brain Games */}
              <div
                className={`p-3 sm:p-5 rounded-2xl sm:rounded-3xl border transition-colors shadow-sm text-start flex flex-col justify-between ${
                  theme === 'dark'
                    ? 'bg-[#16241F] border-[#243B32] text-[#F3F7F4] hover:border-[#385B4D]'
                    : 'bg-white border-slate-200/90 text-slate-900 hover:border-emerald-700'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 sm:gap-2.5 font-bold text-xs sm:text-base mb-1 sm:mb-1.5 ${
                    theme === 'dark' ? 'text-[#A7F3D0]' : 'text-emerald-800'
                  }`}
                >
                  <Brain className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700 dark:text-[#A7F3D0] shrink-0" />
                  <span>{c.f3Title}</span>
                </div>
                <p
                  className={`text-[11px] sm:text-base leading-snug sm:leading-normal line-clamp-3 sm:line-clamp-none ${
                    theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'
                  }`}
                >
                  {c.f3Desc}
                </p>
              </div>

              {/* Row 2 - Card 4: Sports & Team Activities */}
              <div
                className={`p-3 sm:p-5 rounded-2xl sm:rounded-3xl border transition-colors shadow-sm text-start flex flex-col justify-between ${
                  theme === 'dark'
                    ? 'bg-[#16241F] border-[#243B32] text-[#F3F7F4] hover:border-[#385B4D]'
                    : 'bg-white border-slate-200/90 text-slate-900 hover:border-emerald-700'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 sm:gap-2.5 font-bold text-xs sm:text-base mb-1 sm:mb-1.5 ${
                    theme === 'dark' ? 'text-[#A7F3D0]' : 'text-emerald-800'
                  }`}
                >
                  <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700 dark:text-[#A7F3D0] shrink-0" />
                  <span>{c.f4Title}</span>
                </div>
                <p
                  className={`text-[11px] sm:text-base leading-snug sm:leading-normal line-clamp-3 sm:line-clamp-none ${
                    theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'
                  }`}
                >
                  {c.f4Desc}
                </p>
              </div>

              {/* Row 3 - Card 5: Physical Exercises & Yoga */}
              <div
                className={`p-3 sm:p-5 rounded-2xl sm:rounded-3xl border transition-colors shadow-sm text-start flex flex-col justify-between ${
                  theme === 'dark'
                    ? 'bg-[#16241F] border-[#243B32] text-[#F3F7F4] hover:border-[#385B4D]'
                    : 'bg-white border-slate-200/90 text-slate-900 hover:border-emerald-700'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 sm:gap-2.5 font-bold text-xs sm:text-base mb-1 sm:mb-1.5 ${
                    theme === 'dark' ? 'text-[#A7F3D0]' : 'text-emerald-800'
                  }`}
                >
                  <Activity className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700 dark:text-[#A7F3D0] shrink-0" />
                  <span>{c.f5Title}</span>
                </div>
                <p
                  className={`text-[11px] sm:text-base leading-snug sm:leading-normal line-clamp-3 sm:line-clamp-none ${
                    theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'
                  }`}
                >
                  {c.f5Desc}
                </p>
              </div>

              {/* Row 3 - Card 6: Debates & Public Speaking */}
              <div
                className={`p-3 sm:p-5 rounded-2xl sm:rounded-3xl border transition-colors shadow-sm text-start flex flex-col justify-between ${
                  theme === 'dark'
                    ? 'bg-[#16241F] border-[#243B32] text-[#F3F7F4] hover:border-[#385B4D]'
                    : 'bg-white border-slate-200/90 text-slate-900 hover:border-emerald-700'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 sm:gap-2.5 font-bold text-xs sm:text-base mb-1 sm:mb-1.5 ${
                    theme === 'dark' ? 'text-[#A7F3D0]' : 'text-emerald-800'
                  }`}
                >
                  <Mic className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700 dark:text-[#A7F3D0] shrink-0" />
                  <span>{c.f6Title}</span>
                </div>
                <p
                  className={`text-[11px] sm:text-base leading-snug sm:leading-normal line-clamp-3 sm:line-clamp-none ${
                    theme === 'dark' ? 'text-[#9DB0A6]' : 'text-slate-600'
                  }`}
                >
                  {c.f6Desc}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
