import React, { useEffect, useMemo, useState } from 'react';
import { Search, X, ArrowRight, Loader2 } from 'lucide-react';
import { SystemService, type GlobalSearchResult } from '../../services';
import { ADMIN_NAV_ITEMS, type AdminSectionId } from './adminTypes';
import type { AdminRole } from '../../types';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: AdminSectionId) => void;
  userRole: AdminRole;
  isDark: boolean;
}

interface CombinedResult {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  targetTab: AdminSectionId;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  onNavigate,
  userRole,
  isDark,
}) => {
  const [query, setQuery] = useState('');
  const [remoteResults, setRemoteResults] = useState<GlobalSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await SystemService.globalSearch(trimmed);
        if (!cancelled) {
          setRemoteResults(res.results || []);
        }
      } catch {
        if (!cancelled) setRemoteResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  const combinedResults = useMemo<CombinedResult[]>(() => {
    const q = query.trim().toLowerCase();
    const sectionMatches: CombinedResult[] = ADMIN_NAV_ITEMS.filter(
      (item) =>
        item.allowedRoles.includes(userRole) &&
        (!q ||
          item.label.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q))
    )
      .slice(0, q ? 6 : 8)
      .map((item) => ({
        id: `nav-${item.id}`,
        category: 'Sections',
        title: item.label,
        subtitle: item.description,
        targetTab: item.id,
      }));

    const apiMatches: CombinedResult[] = remoteResults.map((r) => ({
      id: `res-${r.category}-${r.id}`,
      category: r.category.charAt(0).toUpperCase() + r.category.slice(1),
      title: r.title,
      subtitle: r.subtitle,
      targetTab: r.targetTab as AdminSectionId,
    }));

    return [...sectionMatches, ...apiMatches];
  }, [query, remoteResults, userRole]);

  const activeIndex = Math.min(selectedIndex, Math.max(0, combinedResults.length - 1));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, Math.max(0, combinedResults.length - 1)));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && combinedResults[activeIndex]) {
        e.preventDefault();
        onNavigate(combinedResults[activeIndex].targetTab);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, combinedResults, activeIndex, onNavigate, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Global Search"
        className={`w-full max-w-xl rounded-2xl border shadow-xl overflow-hidden ${
          isDark ? 'bg-[#13201B] border-[#243B32] text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`flex items-center gap-3 px-4 py-3 border-b ${
            isDark ? 'border-[#243B32]' : 'border-slate-200'
          }`}
        >
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              const v = e.target.value;
              setQuery(v);
              setSelectedIndex(0);
              if (v.trim().length < 2) setRemoteResults([]);
            }}
            placeholder="Search sections, notices, FAQs, gallery, media, enquiries..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 animate-spin text-[#D97706]" />}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-[#1C2F27] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {combinedResults.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {loading ? 'Searching R2 records...' : 'No matching records or sections found.'}
            </div>
          ) : (
            combinedResults.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.targetTab);
                    onClose();
                  }}
                  className={`w-full text-start px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? isDark
                        ? 'bg-[#1C3229] text-white'
                        : 'bg-[#133829]/10 text-[#133829]'
                      : isDark
                      ? 'hover:bg-[#192A23]'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#D97706]/15 text-[#D97706]">
                        {item.category}
                      </span>
                      <span className="text-sm font-semibold truncate">{item.title}</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                </button>
              );
            })
          )}
        </div>

        <div
          className={`px-4 py-2 border-t text-[11px] flex items-center justify-between ${
            isDark ? 'border-[#243B32] text-slate-400' : 'border-slate-100 text-slate-500'
          }`}
        >
          <span>Use ↑ ↓ and Enter to jump</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};
