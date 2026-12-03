import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  Archive,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AdmissionEnquiryService, CampusVisitService } from '../../services';
import type { EnquiryRecord, EnquiryStatus } from '../../types';
import { ConfirmDialog } from './ConfirmDialog';

interface EnquiryManagerProps {
  mode: 'admission' | 'visit';
  isDark: boolean;
}

const STATUS_OPTIONS: Array<{ value: EnquiryStatus; label: string }> = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'follow_up_required', label: 'Follow-up Required' },
  { value: 'scheduled', label: 'Visit Scheduled' },
  { value: 'enrolled', label: 'Enrolled' },
  { value: 'not_interested', label: 'Not Interested' },
  { value: 'archived', label: 'Archived' },
];

export const EnquiryManager: React.FC<EnquiryManagerProps> = ({ mode, isDark }) => {
  const svc = mode === 'visit' ? CampusVisitService : AdmissionEnquiryService;

  const [records, setRecords] = useState<EnquiryRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<EnquiryStatus>('contacted');
  const [detailRecord, setDetailRecord] = useState<EnquiryRecord | null>(null);
  const [detailStatus, setDetailStatus] = useState<EnquiryStatus>('new');
  const [detailNotes, setDetailNotes] = useState('');
  const [detailFollowUp, setDetailFollowUp] = useState('');
  const [savingDetail, setSavingDetail] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EnquiryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    setStatusMsg(null);
    try {
      await svc.delete(target.id);
      setRecords((prev) => prev.filter((r) => r.id !== target.id));
      setTotal((prev) => Math.max(0, prev - 1));
      setSelectedIds((prev) => prev.filter((id) => id !== target.id));
      if (detailRecord?.id === target.id) setDetailRecord(null);
      const displayName = target.studentName
        ? `${target.studentName} (${target.parentName})`
        : target.parentName;
      setStatusMsg({ type: 'ok', text: `Permanently deleted enquiry for ${displayName}.` });
      await loadRecords();
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Failed to delete enquiry.' });
    } finally {
      setDeleteTarget(null);
      setDeleting(false);
    }
  };

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await svc.list({
        search: search.trim() || undefined,
        status: statusFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sort,
        page,
        pageSize,
      });
      setRecords(res.records || []);
      setTotal(res.total ?? (res.records || []).length);
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Failed to load enquiries.' });
    } finally {
      setLoading(false);
    }
  }, [svc, search, statusFilter, dateFrom, dateTo, sort, page]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const openDetail = (rec: EnquiryRecord) => {
    setDetailRecord(rec);
    setDetailStatus(rec.status);
    setDetailNotes(rec.notes || '');
    setDetailFollowUp(rec.followUpDate || '');
  };

  const handleSaveDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailRecord) return;
    setSavingDetail(true);
    try {
      await svc.updateStatus(detailRecord.id, detailStatus, detailNotes, detailFollowUp);
      setDetailRecord(null);
      await loadRecords();
      setStatusMsg({ type: 'ok', text: `Updated record for ${detailRecord.parentName}.` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Update failed.' });
    } finally {
      setSavingDetail(false);
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await svc.bulkUpdateStatus(selectedIds, bulkStatus);
      setSelectedIds([]);
      await loadRecords();
      setStatusMsg({ type: 'ok', text: `Updated ${res.updatedCount} record(s) to "${bulkStatus}".` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Bulk update failed.' });
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === records.length) setSelectedIds([]);
    else setSelectedIds(records.map((r) => r.id));
  };

  const inputClass = `px-3 py-2 rounded-lg border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
    isDark
      ? 'bg-[#0B120F] border-[#243B32] text-slate-100'
      : 'bg-white border-slate-300 text-slate-900'
  }`;

  const cardClass = `rounded-xl border p-4 sm:p-5 ${
    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
  }`;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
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

      {/* Filter & Export Toolbar */}
      <div className={`${cardClass} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Showing <strong>{records.length}</strong> of <strong>{total}</strong> private KV record(s)
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadRecords()}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <a
              href={svc.getCsvExportUrl()}
              className="px-3.5 py-1.5 rounded-lg bg-[#133829] hover:bg-[#194734] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#D97706]" />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search parent, student, phone, grade..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className={`${inputClass} w-full pl-8`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className={inputClass}
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setPage(1);
              setDateFrom(e.target.value);
            }}
            title="From date"
            className={inputClass}
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setPage(1);
              setDateTo(e.target.value);
            }}
            title="To date"
            className={inputClass}
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}
            className={inputClass}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-[#243B32] flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold">{selectedIds.length} selected:</span>
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as EnquiryStatus)}
              className={inputClass}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBulkUpdate}
              className="px-3 py-1.5 rounded-lg bg-[#D97706] text-white font-semibold cursor-pointer"
            >
              Apply Bulk Status
            </button>
          </div>
        )}
      </div>

      {/* Records Table / Mobile Cards */}
      <div className={cardClass}>
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Loading enquiries from KV...</div>
        ) : records.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No {mode === 'visit' ? 'campus visit' : 'admission'} enquiries match your filters.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 dark:border-[#243B32] text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 pr-3">
                      <input type="checkbox" checked={selectedIds.length === records.length && records.length > 0} onChange={toggleSelectAll} />
                    </th>
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3">{mode === 'visit' ? 'Parent' : 'Student / Parent'}</th>
                    <th className="py-2.5 pr-3">Phone</th>
                    <th className="py-2.5 pr-3">{mode === 'visit' ? 'Preferred Visit' : 'Grade'}</th>
                    <th className="py-2.5 pr-3">Follow-up</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#243B32]">
                  {records.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-3 pr-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(rec.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(rec.id) ? prev.filter((x) => x !== rec.id) : [...prev, rec.id]
                            )
                          }
                        />
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-slate-500">
                        {new Date(rec.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-semibold">
                          {rec.studentName ? `${rec.studentName}` : rec.parentName}
                        </div>
                        {rec.studentName && <div className="text-slate-500">{rec.parentName}</div>}
                      </td>
                      <td className="py-3 pr-3 font-mono">{rec.phone}</td>
                      <td className="py-3 pr-3">
                        {mode === 'visit' ? `${rec.preferredDate || '—'} ${rec.timeSlot || ''}` : rec.grade || '—'}
                      </td>
                      <td className="py-3 pr-3 text-slate-500">{rec.followUpDate || '—'}</td>
                      <td className="py-3 pr-3">
                        <select
                          value={rec.status}
                          onChange={async (e) => {
                            await svc.updateStatus(rec.id, e.target.value as EnquiryStatus);
                            await loadRecords();
                          }}
                          className={`${inputClass} py-1 text-xs`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s.value} value={s.value}>{s.label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openDetail(rec)}
                          className="p-1.5 rounded border border-slate-300 dark:border-[#243B32] cursor-pointer"
                          title="View Details & Notes"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const nextSt: EnquiryStatus = rec.status === 'archived' ? 'new' : 'archived';
                            await svc.updateStatus(rec.id, nextSt);
                            await loadRecords();
                          }}
                          className="p-1.5 rounded border border-slate-300 dark:border-[#243B32] cursor-pointer"
                          title={rec.status === 'archived' ? 'Restore' : 'Archive'}
                        >
                          {rec.status === 'archived' ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rec)}
                          className="p-1.5 rounded border border-rose-200 dark:border-rose-900/60 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Delete Enquiry Permanently"
                          aria-label={`Delete ${rec.studentName || rec.parentName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-3">
              {records.map((rec) => (
                <div key={rec.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-[#243B32] space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold">{rec.studentName || rec.parentName}</div>
                      <div className="text-slate-500">{rec.parentName} • {rec.phone}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openDetail(rec)}
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#243B32] font-semibold cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(rec)}
                        className="p-1.5 rounded border border-rose-200 dark:border-rose-900/60 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Delete Enquiry Permanently"
                        aria-label={`Delete ${rec.studentName || rec.parentName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">{new Date(rec.createdAt).toLocaleDateString()}</span>
                    <select
                      value={rec.status}
                      onChange={async (e) => {
                        await svc.updateStatus(rec.id, e.target.value as EnquiryStatus);
                        await loadRecords();
                      }}
                      className={`${inputClass} py-1`}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="pt-4 mt-4 border-t border-slate-200 dark:border-[#243B32] flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded border border-slate-300 dark:border-[#243B32] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span>Page {page} of {totalPages}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded border border-slate-300 dark:border-[#243B32] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detailed Enquiry Modal */}
      {detailRecord && (
        <div
          onClick={() => setDetailRecord(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border p-6 shadow-xl space-y-4 ${
              isDark ? 'bg-[#13201B] border-[#243B32] text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Enquiry Details</h3>
              <button type="button" onClick={() => setDetailRecord(null)} className="p-1 rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs space-y-1.5 p-3 rounded-lg bg-slate-50 dark:bg-[#0B120F]">
              <div><strong>Parent:</strong> {detailRecord.parentName}</div>
              <div><strong>Phone:</strong> {detailRecord.phone}</div>
              {detailRecord.studentName && <div><strong>Student:</strong> {detailRecord.studentName} ({detailRecord.grade})</div>}
              {detailRecord.preferredDate && <div><strong>Preferred Visit:</strong> {detailRecord.preferredDate} ({detailRecord.timeSlot})</div>}
              {detailRecord.message && <div><strong>Message:</strong> {detailRecord.message}</div>}
              <div className="text-slate-500">
                Created: {new Date(detailRecord.createdAt).toLocaleString()} • Updated: {new Date(detailRecord.updatedAt).toLocaleString()}
              </div>
            </div>

            <form onSubmit={handleSaveDetail} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Status</label>
                  <select value={detailStatus} onChange={(e) => setDetailStatus(e.target.value as EnquiryStatus)} className={`${inputClass} w-full`}>
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Follow-up Date</label>
                  <input type="date" value={detailFollowUp} onChange={(e) => setDetailFollowUp(e.target.value)} className={`${inputClass} w-full`} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Internal Staff Notes</label>
                <textarea rows={3} value={detailNotes} onChange={(e) => setDetailNotes(e.target.value)} placeholder="Add call summary or follow-up notes..." className={`${inputClass} w-full`} />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setDetailRecord(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={savingDetail} className="px-4 py-2 rounded-lg bg-[#133829] text-white text-xs font-semibold cursor-pointer">
                  {savingDetail ? 'Saving...' : 'Save Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Enquiry Permanently?"
        message={`Permanently delete the enquiry for ${
          deleteTarget?.studentName
            ? `${deleteTarget.studentName} (Parent: ${deleteTarget.parentName})`
            : deleteTarget?.parentName || 'this record'
        }? Permanent deletion cannot be undone.`}
        confirmLabel={deleting ? 'Deleting...' : 'Delete Permanently'}
        cancelLabel="Cancel"
        danger
        isDark={isDark}
        onConfirm={() => {
          if (!deleting) void handleConfirmDelete();
        }}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
};
