import React, { useEffect, useState } from 'react';
import {
  Save,
  Eye,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  Globe,
  RotateCcw,
  Clock,
} from 'lucide-react';
import { ContentPreviewModal } from './ContentPreviewModal';
import { ConfirmDialog } from './ConfirmDialog';
import { useSchool } from '../../context/SchoolContext';
import { translations } from '../../data/translations';
import {
  AnnouncementService,
  ContactService,
  CurriculumService,
  FAQService,
  GradeService,
  HomepageService,
  IslamicContentService,
  MediaStorageService,
  SiteConfigService,
  TranslationService,
} from '../../services';
import type { ContentSectionKey, Language, SiteConfig } from '../../types';

export type ContentEditorSectionId =
  | 'homepage'
  | 'announcements'
  | 'brochure'
  | 'contact'
  | 'faqs'
  | 'curriculum'
  | 'grades'
  | 'islamic'
  | 'translations';

interface ContentEditorsProps {
  sectionId: ContentEditorSectionId;
  isDark: boolean;
  onDirtyChange?: (dirty: boolean) => void;
}

const LANG_TABS: Array<{ code: Language; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
  { code: 'ur', label: 'اردو (Urdu)' },
];

export const ContentEditors: React.FC<ContentEditorsProps> = ({
  sectionId,
  isDark,
  onDirtyChange,
}) => {
  const {
    siteConfig,
    sectionVersions,
    publishedOverrides,
    sectionDrafts,
    refreshPublicContent,
  } = useSchool();

  const [editLang, setEditLang] = useState<Language>('en');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const configDraftKey: ContentSectionKey | null =
    sectionId === 'announcements'
      ? 'announcements'
      : sectionId === 'contact'
      ? 'contact'
      : sectionId === 'brochure'
      ? 'siteConfig'
      : null;

  const activeSectionKey: ContentSectionKey = configDraftKey || (sectionId as ContentSectionKey);
  const hasDraft = Boolean(sectionDrafts[activeSectionKey]);
  const currentVersion = sectionVersions[activeSectionKey] || 0;

  const buildInitialConfig = (): SiteConfig => ({
    ...siteConfig,
    ...(configDraftKey && sectionDrafts[configDraftKey] ? sectionDrafts[configDraftKey] : {}),
  });

  const buildInitialLangMap = (): Record<Language, any> => {
    const draftOv = sectionDrafts[activeSectionKey] || {};
    const pubOv = publishedOverrides[activeSectionKey] || {};
    const pick = (lang: Language) => {
      if (draftOv[lang]) return JSON.parse(JSON.stringify(draftOv[lang]));
      if (pubOv[lang]) return JSON.parse(JSON.stringify(pubOv[lang]));
      if (sectionId === 'homepage') return JSON.parse(JSON.stringify(translations[lang].hero));
      if (sectionId === 'faqs') return JSON.parse(JSON.stringify(translations[lang].faq));
      if (sectionId === 'curriculum') return JSON.parse(JSON.stringify(translations[lang].curriculum));
      if (sectionId === 'islamic') {
        return {
          islamicSectionTitle: translations[lang].curriculum.islamicSectionTitle,
          islamicSectionDesc: translations[lang].curriculum.islamicSectionDesc,
        };
      }
      if (sectionId === 'grades') return JSON.parse(JSON.stringify(translations[lang].grades));
      if (sectionId === 'translations') return JSON.parse(JSON.stringify(translations[lang].nav));
      return {};
    };
    return { en: pick('en'), ta: pick('ta'), ur: pick('ur') };
  };

  const [configForm, setConfigForm] = useState<SiteConfig>(buildInitialConfig);
  const [langDataMap, setLangDataMap] = useState<Record<Language, any>>(buildInitialLangMap);

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  const applyDiscard = () => {
    setConfigForm(buildInitialConfig());
    setLangDataMap(buildInitialLangMap());
    setIsDirty(false);
    setConfirmDiscardOpen(false);
    setStatusMsg({ type: 'ok', text: 'Reverted to last saved KV state.' });
  };

  const handleDiscard = () => {
    if (!isDirty) return;
    setConfirmDiscardOpen(true);
  };

  const handleSaveConfigSection = async (
    targetSection: 'siteConfig' | 'announcements' | 'contact',
    partialData: Partial<SiteConfig>,
    mode: 'draft' | 'published'
  ) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const svc =
        targetSection === 'announcements'
          ? AnnouncementService
          : targetSection === 'contact'
          ? ContactService
          : SiteConfigService;
      const res = await svc.save({
        data: mode === 'published' ? (partialData as any) : undefined,
        draftData: mode === 'draft' ? (partialData as any) : undefined,
        status: mode,
        expectedVersion: sectionVersions[targetSection] ?? 0,
      });
      await refreshPublicContent();
      setIsDirty(false);
      setLastSavedAt(res.doc?.updatedAt || new Date().toISOString());
      setStatusMsg({
        type: 'ok',
        text: mode === 'published' ? 'Published live to Cloudflare KV.' : 'Saved as unpublished draft.',
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Failed to save.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLangSection = async (
    secKey: 'homepage' | 'faqs' | 'curriculum' | 'grades' | 'islamic' | 'translations',
    mode: 'draft' | 'published'
  ) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const svcMap = {
        homepage: HomepageService,
        faqs: FAQService,
        curriculum: CurriculumService,
        grades: GradeService,
        islamic: IslamicContentService,
        translations: TranslationService,
      };
      const res = await svcMap[secKey].save({
        data: mode === 'published' ? langDataMap : undefined,
        draftData: mode === 'draft' ? langDataMap : undefined,
        status: mode,
        expectedVersion: sectionVersions[secKey] ?? 0,
      });
      await refreshPublicContent();
      setIsDirty(false);
      setLastSavedAt(res.doc?.updatedAt || new Date().toISOString());
      setStatusMsg({
        type: 'ok',
        text:
          mode === 'published'
            ? `Published ${secKey} (EN, TA & UR kept independent).`
            : `Saved ${secKey} draft.`,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Failed to save.' });
    } finally {
      setSaving(false);
    }
  };

  const handleBrochurePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    setStatusMsg(null);
    try {
      const res = await MediaStorageService.uploadFile(file, 'brochures');
      const next = { ...configForm, brochureUrl: res.url };
      setConfigForm(next);
      await SiteConfigService.save({
        data: next,
        status: 'published',
        expectedVersion: sectionVersions.siteConfig,
      });
      await refreshPublicContent();
      setIsDirty(false);
      setStatusMsg({ type: 'ok', text: `Brochure uploaded (${res.url}) and published.` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'PDF upload failed.' });
    } finally {
      setUploadingPdf(false);
    }
  };

  const updateCurrentLangField = (field: string, value: any) => {
    markDirty();
    setLangDataMap((prev) => ({
      ...prev,
      [editLang]: { ...prev[editLang], [field]: value },
    }));
  };

  const inputClass = `w-full px-3.5 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
    isDark
      ? 'bg-[#0B120F] border-[#243B32] text-slate-100'
      : 'bg-white border-slate-300 text-slate-900'
  }`;

  const cardClass = `rounded-xl border p-5 ${
    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
  }`;

  const currentData = langDataMap[editLang] || {};
  const isUr = editLang === 'ur';

  const previewSectionAnchor =
    sectionId === 'announcements' || sectionId === 'homepage' || sectionId === 'brochure'
      ? 'home'
      : sectionId === 'curriculum'
      ? 'curriculum'
      : sectionId === 'islamic'
      ? 'islamic-tarbiyah'
      : sectionId === 'grades'
      ? 'grades'
      : sectionId === 'faqs'
      ? 'faq'
      : sectionId === 'contact'
      ? 'contact'
      : 'home';

  const renderHeaderBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-200 dark:border-[#243B32]">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`px-2.5 py-1 rounded-full font-semibold ${
            hasDraft
              ? 'bg-amber-100 text-amber-900'
              : 'bg-emerald-100 text-emerald-900'
          }`}
        >
          {hasDraft ? 'Draft Pending' : 'Published'} • v{currentVersion}
        </span>
        {isDirty && (
          <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold">
            Unsaved changes
          </span>
        )}
        {lastSavedAt && (
          <span className="text-slate-500 inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>Updated {new Date(lastSavedAt).toLocaleTimeString()}</span>
          </span>
        )}
      </div>

      {isDirty && (
        <button
          type="button"
          onClick={handleDiscard}
          className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Discard Changes</span>
        </button>
      )}
    </div>
  );

  const renderStatus = () =>
    statusMsg && (
      <div
        className={`mb-4 p-3 rounded-lg border text-xs sm:text-sm font-medium flex items-center gap-2 ${
          statusMsg.type === 'ok'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-700'
        }`}
      >
        {statusMsg.type === 'ok' ? (
          <CheckCircle2 className="w-4 h-4 shrink-0" />
        ) : (
          <AlertCircle className="w-4 h-4 shrink-0" />
        )}
        <span>{statusMsg.text}</span>
      </div>
    );

  const renderActions = (onDraft: () => void, onPublish: () => void) => (
    <div className="pt-4 mt-5 border-t border-slate-200 dark:border-[#243B32] flex flex-wrap items-center justify-between gap-3">
      <button
        type="button"
        onClick={() => setPreviewMode(true)}
        className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-[#1A2C25]"
      >
        <Eye className="w-4 h-4" />
        <span>Preview Public Layout</span>
      </button>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={onDraft}
          className="px-4 py-2 rounded-lg border border-amber-400 bg-amber-50 text-amber-900 text-xs sm:text-sm font-semibold hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
        >
          Save Draft
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onPublish}
          className="px-4 py-2 rounded-lg bg-[#133829] hover:bg-[#194734] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4 text-[#D97706]" />
          <span>{saving ? 'Saving...' : 'Publish Live'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className={cardClass}>
      {renderHeaderBar()}
      {renderStatus()}

      {sectionId === 'announcements' && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">English Announcement Ticker</label>
            <input
              type="text"
              value={configForm.tickerAnnouncementEn}
              onChange={(e) => {
                markDirty();
                setConfigForm({ ...configForm, tickerAnnouncementEn: e.target.value });
              }}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Tamil Announcement Ticker (தமிழ்)</label>
            <input
              type="text"
              value={configForm.tickerAnnouncementTa}
              onChange={(e) => {
                markDirty();
                setConfigForm({ ...configForm, tickerAnnouncementTa: e.target.value });
              }}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Urdu Announcement Ticker (اردو)</label>
            <input
              type="text"
              dir="rtl"
              value={configForm.tickerAnnouncementUr}
              onChange={(e) => {
                markDirty();
                setConfigForm({ ...configForm, tickerAnnouncementUr: e.target.value });
              }}
              className={inputClass}
            />
          </div>
          {renderActions(
            () =>
              handleSaveConfigSection(
                'announcements',
                {
                  tickerAnnouncementEn: configForm.tickerAnnouncementEn,
                  tickerAnnouncementTa: configForm.tickerAnnouncementTa,
                  tickerAnnouncementUr: configForm.tickerAnnouncementUr,
                },
                'draft'
              ),
            () =>
              handleSaveConfigSection(
                'announcements',
                {
                  tickerAnnouncementEn: configForm.tickerAnnouncementEn,
                  tickerAnnouncementTa: configForm.tickerAnnouncementTa,
                  tickerAnnouncementUr: configForm.tickerAnnouncementUr,
                },
                'published'
              )
          )}
        </div>
      )}

      {sectionId === 'brochure' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Admission Academic Year *</label>
              <input
                type="text"
                value={configForm.admissionYear}
                onChange={(e) => {
                  markDirty();
                  setConfigForm({ ...configForm, admissionYear: e.target.value });
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Years of Excellence Badge *</label>
              <input
                type="text"
                value={configForm.yearsOfExcellence}
                onChange={(e) => {
                  markDirty();
                  setConfigForm({ ...configForm, yearsOfExcellence: e.target.value });
                }}
                className={inputClass}
              />
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-[#243B32] space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <FileText className="w-4 h-4 text-[#D97706]" />
                <span>Official School Brochure (PDF)</span>
              </div>
              <a
                href={configForm.brochureUrl || '/assets/brochure/olive-tree-school-brochure-2026.pdf'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#D97706] hover:underline"
              >
                Open Current PDF ↗
              </a>
            </div>
            <p className="text-xs text-slate-500 break-all">
              Active URL: <code>{configForm.brochureUrl || '/assets/brochure/olive-tree-school-brochure-2026.pdf'}</code>
            </p>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-[#1A2C25]">
              <Upload className="w-4 h-4 text-[#D97706]" />
              <span>{uploadingPdf ? 'Uploading to Cloudflare KV...' : 'Upload New Brochure PDF (max 5 MB)'}</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                disabled={uploadingPdf}
                onChange={handleBrochurePdfUpload}
              />
            </label>
          </div>

          {renderActions(
            () => handleSaveConfigSection('siteConfig', configForm, 'draft'),
            () => handleSaveConfigSection('siteConfig', configForm, 'published')
          )}
        </div>
      )}

      {sectionId === 'contact' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Primary Phone (WhatsApp) *</label>
              <input
                type="tel"
                value={configForm.primaryPhone}
                onChange={(e) => {
                  markDirty();
                  setConfigForm({ ...configForm, primaryPhone: e.target.value });
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Secondary Phone</label>
              <input
                type="tel"
                value={configForm.secondaryPhone}
                onChange={(e) => {
                  markDirty();
                  setConfigForm({ ...configForm, secondaryPhone: e.target.value });
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Alternate Phone</label>
              <input
                type="tel"
                value={configForm.altPhone}
                onChange={(e) => {
                  markDirty();
                  setConfigForm({ ...configForm, altPhone: e.target.value });
                }}
                className={inputClass}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Official Email</label>
              <input
                type="email"
                value={configForm.email}
                onChange={(e) => {
                  markDirty();
                  setConfigForm({ ...configForm, email: e.target.value });
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Office Hours</label>
              <input
                type="text"
                value={configForm.officeHours}
                onChange={(e) => {
                  markDirty();
                  setConfigForm({ ...configForm, officeHours: e.target.value });
                }}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Campus Address</label>
            <textarea
              rows={2}
              value={configForm.address}
              onChange={(e) => {
                markDirty();
                setConfigForm({ ...configForm, address: e.target.value });
              }}
              className={inputClass}
            />
          </div>
          {renderActions(
            () => handleSaveConfigSection('contact', configForm, 'draft'),
            () => handleSaveConfigSection('contact', configForm, 'published')
          )}
        </div>
      )}

      {(sectionId === 'homepage' ||
        sectionId === 'faqs' ||
        sectionId === 'curriculum' ||
        sectionId === 'grades' ||
        sectionId === 'islamic' ||
        sectionId === 'translations') && (
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-slate-200 dark:border-[#243B32]">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 me-2">
              <Globe className="w-3.5 h-3.5" /> Language:
            </span>
            {LANG_TABS.map((lt) => (
              <button
                key={lt.code}
                type="button"
                onClick={() => setEditLang(lt.code)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  editLang === lt.code
                    ? 'bg-[#133829] text-white'
                    : isDark
                    ? 'bg-[#0B120F] text-slate-300'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {lt.label}
              </button>
            ))}
          </div>

          {sectionId === 'homepage' && (
            <div className="space-y-4" dir={isUr ? 'rtl' : 'ltr'}>
              <div>
                <label className="block text-xs font-semibold mb-1">Hero Admissions Pill</label>
                <input
                  type="text"
                  value={currentData.admissionsOpenPill || ''}
                  onChange={(e) => updateCurrentLangField('admissionsOpenPill', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Hero Subheadline</label>
                <textarea
                  rows={3}
                  value={currentData.subheadline || ''}
                  onChange={(e) => updateCurrentLangField('subheadline', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Primary CTA Label</label>
                  <input
                    type="text"
                    value={currentData.applyCta || ''}
                    onChange={(e) => updateCurrentLangField('applyCta', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Visit CTA Label</label>
                  <input
                    type="text"
                    value={currentData.visitCta || ''}
                    onChange={(e) => updateCurrentLangField('visitCta', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          )}

          {sectionId === 'faqs' && (
            <div className="space-y-4" dir={isUr ? 'rtl' : 'ltr'}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">FAQ Section Title</label>
                  <input
                    type="text"
                    value={currentData.title || ''}
                    onChange={(e) => updateCurrentLangField('title', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Assistance Card Heading</label>
                  <input
                    type="text"
                    value={currentData.assistance?.heading || ''}
                    onChange={(e) =>
                      updateCurrentLangField('assistance', {
                        ...(currentData.assistance || {}),
                        heading: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="space-y-3">
                {(currentData.items || []).map((item: { question: string; answer: string }, idx: number) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-[#243B32] space-y-2"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-[#D97706]">FAQ #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...(currentData.items || [])];
                          next.splice(idx, 1);
                          updateCurrentLangField('items', next);
                        }}
                        className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={item.question}
                      onChange={(e) => {
                        const next = [...(currentData.items || [])];
                        next[idx] = { ...item, question: e.target.value };
                        updateCurrentLangField('items', next);
                      }}
                      className={inputClass}
                    />
                    <textarea
                      rows={2}
                      value={item.answer}
                      onChange={(e) => {
                        const next = [...(currentData.items || [])];
                        next[idx] = { ...item, answer: e.target.value };
                        updateCurrentLangField('items', next);
                      }}
                      className={inputClass}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateCurrentLangField('items', [
                      ...(currentData.items || []),
                      { question: 'New Question', answer: 'Answer text...' },
                    ])
                  }
                  className="px-3.5 py-2 rounded-lg border border-[#133829] text-xs font-semibold cursor-pointer"
                >
                  + Add FAQ Item ({editLang.toUpperCase()})
                </button>
              </div>
            </div>
          )}

          {(sectionId === 'curriculum' || sectionId === 'islamic') && (
            <div className="space-y-4" dir={isUr ? 'rtl' : 'ltr'}>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {sectionId === 'islamic' ? 'Islamic Section Title' : 'Academic Curriculum Title'}
                </label>
                <input
                  type="text"
                  value={(sectionId === 'islamic' ? currentData.islamicSectionTitle : currentData.title) || ''}
                  onChange={(e) =>
                    updateCurrentLangField(
                      sectionId === 'islamic' ? 'islamicSectionTitle' : 'title',
                      e.target.value
                    )
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Section Description</label>
                <textarea
                  rows={3}
                  value={
                    (sectionId === 'islamic'
                      ? currentData.islamicSectionDesc
                      : currentData.description) || ''
                  }
                  onChange={(e) =>
                    updateCurrentLangField(
                      sectionId === 'islamic' ? 'islamicSectionDesc' : 'description',
                      e.target.value
                    )
                  }
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {sectionId === 'grades' && (
            <div className="space-y-4" dir={isUr ? 'rtl' : 'ltr'}>
              <div>
                <label className="block text-xs font-semibold mb-1">Grades Section Title</label>
                <input
                  type="text"
                  value={currentData.title || ''}
                  onChange={(e) => updateCurrentLangField('title', e.target.value)}
                  className={inputClass}
                />
              </div>
              {(['preKgDesc', 'lkgDesc', 'ukgDesc', 'primaryDesc'] as const).map((field) => (
                <div key={field}>
                  <label className="block text-xs font-semibold mb-1">{field}</label>
                  <textarea
                    rows={2}
                    value={currentData[field] || ''}
                    onChange={(e) => updateCurrentLangField(field, e.target.value)}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
          )}

          {sectionId === 'translations' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" dir={isUr ? 'rtl' : 'ltr'}>
              {Object.entries(currentData).map(([key, val]) => (
                <div key={key}>
                  <label className="block text-xs font-semibold mb-1">{key}</label>
                  <input
                    type="text"
                    value={typeof val === 'string' ? val : ''}
                    onChange={(e) => updateCurrentLangField(key, e.target.value)}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
          )}

          {renderActions(
            () => handleSaveLangSection(sectionId as any, 'draft'),
            () => handleSaveLangSection(sectionId as any, 'published')
          )}
        </div>
      )}

      <ContentPreviewModal
        open={previewMode}
        onClose={() => setPreviewMode(false)}
        initialLang={editLang}
        initialSectionAnchor={previewSectionAnchor}
        draftSectionKey={configDraftKey ? undefined : activeSectionKey}
        draftConfig={configDraftKey ? configForm : undefined}
        draftLangDataMap={configDraftKey ? undefined : langDataMap}
      />

      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Discard Unsaved Changes?"
        message="This will revert your unsaved edits in this section back to the last saved KV state."
        confirmLabel="Discard Changes"
        isDark={isDark}
        onConfirm={applyDiscard}
        onCancel={() => setConfirmDiscardOpen(false)}
      />
    </div>
  );
};

