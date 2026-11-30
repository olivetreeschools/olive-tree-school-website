import React, { useEffect, useRef, useState } from 'react';
import { Monitor, Tablet, Smartphone, ArrowLeft, X, Globe } from 'lucide-react';
import type { ContentSectionKey, Language, NoticeItem, SiteConfig } from '../../types';

interface ContentPreviewModalProps {
  open: boolean;
  onClose: () => void;
  initialLang?: Language;
  initialSectionAnchor?: string;
  draftSectionKey?: ContentSectionKey;
  draftConfig?: SiteConfig;
  draftLangDataMap?: Record<Language, any>;
  draftNotices?: NoticeItem[];
}

const SECTION_LINKS = [
  { id: 'home', label: 'Hero' },
  { id: 'about', label: 'About' },
  { id: 'curriculum', label: 'Curriculum' },
  { id: 'grades', label: 'Grades' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'islamic-tarbiyah', label: 'Islamic' },
  { id: 'notices', label: 'Notices' },
  { id: 'faq', label: 'FAQs' },
  { id: 'contact', label: 'Contact' },
];

export const ContentPreviewModal: React.FC<ContentPreviewModalProps> = ({
  open,
  onClose,
  initialLang = 'en',
  initialSectionAnchor = 'home',
  draftSectionKey,
  draftConfig,
  draftLangDataMap,
  draftNotices,
}) => {
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewLang, setPreviewLang] = useState<Language>(initialLang);
  const [activeAnchor, setActiveAnchor] = useState<string>(initialSectionAnchor);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const sendPreviewState = (anchor?: string) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'OTS_PREVIEW_STATE',
        previewLang,
        draftSectionKey,
        draftConfig,
        draftLangDataMap,
        draftNotices,
        scrollTo: anchor,
      },
      window.location.origin
    );
  };

  useEffect(() => {
    if (!open) return;
    sendPreviewState();
    const onReady = (ev: MessageEvent) => {
      if (ev.origin === window.location.origin && ev.data?.type === 'OTS_PREVIEW_READY') {
        sendPreviewState(activeAnchor);
      }
    };
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, previewLang, draftSectionKey, draftConfig, draftLangDataMap, draftNotices]);

  if (!open) return null;

  const frameWidthClass =
    device === 'mobile'
      ? 'w-[390px] max-w-full'
      : device === 'tablet'
      ? 'w-[768px] max-w-full'
      : 'w-full max-w-[1360px]';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col">
      {/* Preview Toolbar */}
      <header className="h-auto min-h-14 px-3 sm:px-6 py-2 bg-[#133829] text-white border-b border-white/15 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Editor</span>
          </button>
          <span className="px-2.5 py-0.5 rounded-full bg-[#D97706] text-white text-[11px] font-bold">
            Draft Preview (Isolated — Not Published)
          </span>
        </div>

        {/* Device & Language Switchers */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg bg-black/25 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              aria-label="Desktop preview"
              className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer ${
                device === 'desktop' ? 'bg-white text-[#133829] font-bold' : 'text-white/80'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setDevice('tablet')}
              aria-label="Tablet preview"
              className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer ${
                device === 'tablet' ? 'bg-white text-[#133829] font-bold' : 'text-white/80'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tablet</span>
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              aria-label="Mobile preview"
              className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer ${
                device === 'mobile' ? 'bg-white text-[#133829] font-bold' : 'text-white/80'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mobile</span>
            </button>
          </div>

          <div className="flex items-center rounded-lg bg-black/25 p-0.5 text-xs">
            <Globe className="w-3.5 h-3.5 mx-1.5 text-[#D97706]" />
            {(['en', 'ta', 'ur'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setPreviewLang(code)}
                className={`px-2.5 py-1 rounded-md uppercase cursor-pointer ${
                  previewLang === code ? 'bg-[#D97706] text-white font-bold' : 'text-white/80'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* In-Preview Section Navigation */}
      <div className="px-4 py-1.5 bg-[#0E291E] text-white/90 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto text-[11px] shrink-0">
        <span className="text-white/60 font-semibold me-1 shrink-0">Jump to section:</span>
        {SECTION_LINKS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setActiveAnchor(s.id);
              sendPreviewState(s.id);
            }}
            className={`px-2.5 py-1 rounded-md hover:bg-white/15 shrink-0 cursor-pointer ${
              activeAnchor === s.id ? 'bg-white/15 font-bold text-amber-300' : ''
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Isolated Responsive Iframe Viewport */}
      <div className="flex-1 overflow-auto p-3 sm:p-5 flex justify-center">
        <iframe
          ref={iframeRef}
          src="/?ots_preview=1"
          title="Website Draft Preview"
          data-preview-device={device}
          onLoad={() => sendPreviewState(initialSectionAnchor)}
          className={`${frameWidthClass} h-full min-h-[540px] rounded-2xl bg-white shadow-2xl border border-white/20 transition-all duration-200`}
        />
      </div>
    </div>
  );
};
