import React, { useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Archive,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Play,
  Eye,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { MediaStorageService, NoticeService } from '../../services';
import type { NoticeItem } from '../../types';
import { ContentPreviewModal } from './ContentPreviewModal';
import { ConfirmDialog } from './ConfirmDialog';

interface NoticeManagerProps {
  isDark: boolean;
}

export const NoticeManager: React.FC<NoticeManagerProps> = ({ isDark }) => {
  const { notices, sectionVersions, refreshPublicContent } = useSchool();
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoticeItem | null>(null);

  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [nTitleEn, setNTitleEn] = useState('');
  const [nTitleTa, setNTitleTa] = useState('');
  const [nTitleUr, setNTitleUr] = useState('');
  const [nContentEn, setNContentEn] = useState('');
  const [nCategory, setNCategory] = useState<NoticeItem['category']>('Admissions');
  const [nDate, setNDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [nScheduledAt, setNScheduledAt] = useState('');
  const [nExpiry, setNExpiry] = useState('');
  const [nPublishMode, setNPublishMode] = useState<'now' | 'schedule' | 'draft'>('now');
  const [nAttachmentUrl, setNAttachmentUrl] = useState('');
  const [nAttachmentName, setNAttachmentName] = useState('');

  const inputClass = `w-full px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
    isDark
      ? 'bg-[#0B120F] border-[#243B32] text-slate-100'
      : 'bg-white border-slate-300 text-slate-900'
  }`;

  const cardClass = `rounded-xl border p-5 ${
    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
  }`;

  const resetForm = () => {
    setEditingNoticeId(null);
    setNTitleEn('');
    setNTitleTa('');
    setNTitleUr('');
    setNContentEn('');
    setNScheduledAt('');
    setNExpiry('');
    setNPublishMode('now');
    setNAttachmentUrl('');
    setNAttachmentName('');
  };

  const saveNoticesList = async (updated: NoticeItem[], msg: string) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await NoticeService.save({
        data: updated,
        status: 'published',
        expectedVersion: sectionVersions.notices,
      });
      await refreshPublicContent();
      setStatusMsg({ type: 'ok', text: msg });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Notice save failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nTitleEn.trim() || !nContentEn.trim()) {
      setStatusMsg({ type: 'err', text: 'English title and description are required.' });
      return;
    }
    if (nPublishMode === 'schedule' && !nScheduledAt) {
      setStatusMsg({ type: 'err', text: 'Select a future scheduled date/time.' });
      return;
    }

    const scheduledIso = nPublishMode === 'schedule' ? nScheduledAt : undefined;
    const isPublished = nPublishMode !== 'draft';

    if (editingNoticeId) {
      const updatedList = notices.map((item) =>
        item.id === editingNoticeId
          ? {
              ...item,
              date: nDate,
              scheduledAt: scheduledIso,
              expiryDate: nExpiry || undefined,
              category: nCategory,
              titleEn: nTitleEn.trim(),
              titleTa: nTitleTa.trim() || nTitleEn.trim(),
              titleUr: nTitleUr.trim() || nTitleEn.trim(),
              contentEn: nContentEn.trim(),
              contentTa: item.contentTa === item.contentEn ? nContentEn.trim() : item.contentTa,
              contentUr: item.contentUr === item.contentEn ? nContentEn.trim() : item.contentUr,
              attachmentUrl: nAttachmentUrl || undefined,
              attachmentName: nAttachmentName || undefined,
              isPublished,
            }
          : item
      );
      await saveNoticesList(updatedList, 'Notice updated in Cloudflare KV.');
      resetForm();
      return;
    }

    const next: NoticeItem = {
      id: `notice-${Date.now()}`,
      date: nDate,
      scheduledAt: scheduledIso,
      expiryDate: nExpiry || undefined,
      category: nCategory,
      titleEn: nTitleEn.trim(),
      titleTa: nTitleTa.trim() || nTitleEn.trim(),
      titleUr: nTitleUr.trim() || nTitleEn.trim(),
      contentEn: nContentEn.trim(),
      contentTa: nContentEn.trim(),
      contentUr: nContentEn.trim(),
      attachmentUrl: nAttachmentUrl || undefined,
      attachmentName: nAttachmentName || undefined,
      isPublished,
      isArchived: false,
    };
    await saveNoticesList([next, ...notices], 'Notice saved to Cloudflare KV.');
    resetForm();
  };

  const handleAttachPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const res = await MediaStorageService.uploadFile(file, 'notices');
      setNAttachmentUrl(res.url);
      setNAttachmentName(file.name);
      setStatusMsg({ type: 'ok', text: `Attached PDF (${file.name}) uploaded to Cloudflare KV.` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'PDF upload failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateScheduledCheck = () => {
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const dueCount = notices.filter(
      (n) => n.scheduledAt && new Date(n.scheduledAt) <= now && n.isPublished !== false
    ).length;
    const expiredCount = notices.filter(
      (n) => n.expiryDate && n.expiryDate < todayIso && !n.isArchived
    ).length;
    setStatusMsg({
      type: 'ok',
      text: `Schedule check complete: ${dueCount} scheduled notice(s) active now; ${expiredCount} expired notice(s) hidden from public view.`,
    });
  };

  return (
    <div className="space-y-5">
      {statusMsg && (
        <div
          className={`p-3 rounded-lg border text-xs sm:text-sm font-medium flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Create / Edit Notice Form */}
      <form onSubmit={handleSubmit} className={`${cardClass} space-y-3`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">{editingNoticeId ? 'Edit Notice' : 'Create / Schedule Notice'}</h3>
          {editingNoticeId && (
            <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 cursor-pointer">
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="text" placeholder="Title (English) *" value={nTitleEn} onChange={(e) => setNTitleEn(e.target.value)} className={inputClass} />
          <input type="text" placeholder="Title (Tamil)" value={nTitleTa} onChange={(e) => setNTitleTa(e.target.value)} className={inputClass} />
          <input type="text" dir="rtl" placeholder="عنوان (اردو)" value={nTitleUr} onChange={(e) => setNTitleUr(e.target.value)} className={inputClass} />
        </div>

        <textarea rows={2} placeholder="Notice description *" value={nContentEn} onChange={(e) => setNContentEn(e.target.value)} className={inputClass} />

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select value={nCategory} onChange={(e) => setNCategory(e.target.value as NoticeItem['category'])} className={inputClass}>
            <option value="Admissions">Admissions</option>
            <option value="Academic">Academic</option>
            <option value="Islamic">Islamic</option>
            <option value="Events">Events</option>
            <option value="Urgent">Urgent</option>
          </select>
          <select value={nPublishMode} onChange={(e) => setNPublishMode(e.target.value as 'now' | 'schedule' | 'draft')} className={inputClass}>
            <option value="now">Publish Immediately</option>
            <option value="schedule">Schedule Future Date</option>
            <option value="draft">Save as Draft</option>
          </select>
          <input type="date" value={nDate} onChange={(e) => setNDate(e.target.value)} title="Display Date" className={inputClass} />
          <input type="date" value={nExpiry} onChange={(e) => setNExpiry(e.target.value)} title="Expiry Date (optional)" className={inputClass} />
        </div>

        {nPublishMode === 'schedule' && (
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold">Scheduled Publication Date &amp; Time</label>
            <div className="flex flex-wrap items-center gap-2">
              <input type="datetime-local" value={nScheduledAt} onChange={(e) => setNScheduledAt(e.target.value)} className={`${inputClass} flex-1`} />
              <button
                type="button"
                onClick={handleSimulateScheduledCheck}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Play className="w-3 h-3 text-[#D97706]" />
                <span>Check Schedule</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Clock className="w-3 h-3 shrink-0" />
              <span>Public Notice Board checks scheduled &amp; expiry dates automatically when visitors load the page.</span>
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs font-semibold cursor-pointer">
            <FileText className="w-4 h-4 text-[#D97706]" />
            <span>{nAttachmentName ? `Attached: ${nAttachmentName}` : 'Attach PDF (max 5 MB)'}</span>
            <input type="file" accept="application/pdf" className="hidden" onChange={handleAttachPdf} />
          </label>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Notice Board</span>
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-[#133829] hover:bg-[#194734] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#D97706]" />
            <span>{editingNoticeId ? 'Save Changes' : nPublishMode === 'draft' ? 'Save Draft' : nPublishMode === 'schedule' ? 'Schedule Notice' : 'Publish Notice'}</span>
          </button>
        </div>
      </form>

      {/* Notices List */}
      <div className={`${cardClass} space-y-3`}>
        <div className="text-sm font-bold">Stored Notices ({notices.length})</div>
        {notices.length === 0 ? (
          <p className="text-xs text-slate-500">No notices in KV yet.</p>
        ) : (
          notices.map((n) => (
            <div key={n.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-[#243B32] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">{n.category}</span>
                  <span className="text-slate-500">{n.date}</span>
                  {n.scheduledAt && <span className="text-sky-600 font-semibold">Sched: {n.scheduledAt.replace('T', ' ')}</span>}
                  {n.expiryDate && <span className="text-amber-600">Exp: {n.expiryDate}</span>}
                  {n.isPublished === false && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">Draft</span>}
                  {n.isArchived && <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold">Archived</span>}
                </div>
                <div className="font-semibold text-sm mt-1 truncate">{n.titleEn}</div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingNoticeId(n.id);
                    setNTitleEn(n.titleEn);
                    setNTitleTa(n.titleTa || '');
                    setNTitleUr(n.titleUr || '');
                    setNContentEn(n.contentEn);
                    setNCategory(n.category);
                    setNDate(n.date || new Date().toISOString().slice(0, 10));
                    setNScheduledAt(n.scheduledAt || '');
                    setNExpiry(n.expiryDate || '');
                    setNPublishMode(n.isPublished === false ? 'draft' : n.scheduledAt ? 'schedule' : 'now');
                    setNAttachmentUrl(n.attachmentUrl || '');
                    setNAttachmentName(n.attachmentName || '');
                  }}
                  className="p-1.5 rounded-lg border border-slate-300 dark:border-[#243B32] cursor-pointer"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveNoticesList(
                      notices.map((x) => (x.id === n.id ? { ...x, isPublished: !(x.isPublished ?? true) } : x)),
                      'Notice visibility updated.'
                    )
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs font-semibold cursor-pointer"
                >
                  {n.isPublished === false ? 'Publish' : 'Unpublish'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveNoticesList(
                      notices.map((x) => (x.id === n.id ? { ...x, isArchived: !x.isArchived } : x)),
                      'Notice archive toggled.'
                    )
                  }
                  className="p-1.5 rounded-lg border border-slate-300 dark:border-[#243B32] cursor-pointer"
                  title="Archive / Restore"
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(n)}
                  className="p-1.5 rounded-lg border border-rose-200 text-rose-600 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ContentPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        initialSectionAnchor="notices"
        draftNotices={
          nTitleEn.trim()
            ? [
                {
                  id: editingNoticeId || 'preview-draft',
                  date: nDate,
                  category: nCategory,
                  titleEn: nTitleEn.trim(),
                  titleTa: nTitleTa.trim() || nTitleEn.trim(),
                  titleUr: nTitleUr.trim() || nTitleEn.trim(),
                  contentEn: nContentEn.trim() || 'Draft notice preview',
                  contentTa: nContentEn.trim() || 'Draft notice preview',
                  contentUr: nContentEn.trim() || 'Draft notice preview',
                  attachmentUrl: nAttachmentUrl || undefined,
                  attachmentName: nAttachmentName || undefined,
                  isPublished: true,
                },
                ...notices.filter((n) => n.id !== editingNoticeId),
              ]
            : notices
        }
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Notice?"
        message={`Permanently delete "${deleteTarget?.titleEn || ''}" from the Notice Board?`}
        confirmLabel="Delete Notice"
        isDark={isDark}
        onConfirm={() => {
          if (deleteTarget) {
            void saveNoticesList(notices.filter((x) => x.id !== deleteTarget.id), 'Notice deleted.');
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

