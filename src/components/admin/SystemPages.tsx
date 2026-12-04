import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Trash2,
  Eye,
  Search,
  CheckCircle2,
  AlertCircle,
  Server,
  HardDrive,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  BackupService,
  SystemService,
  type BackupInspection,
  type HealthStatus,
  type RestoreResult,
} from '../../services';
import type { AuditLogEntry, BackupObjectInfo } from '../../types';
import type { AdminSectionId } from './adminTypes';
import { ConfirmDialog } from './ConfirmDialog';

interface SystemPagesProps {
  sectionId: 'activity' | 'backups' | 'revisions' | 'settings';
  isDark: boolean;
  onNavigate: (tab: AdminSectionId) => void;
}

interface ExtendedBackupInfo extends BackupObjectInfo {
  schemaVersion?: number;
  createdAt?: string;
  createdBy?: string;
  sections?: string[];
  sectionCount?: number;
  mediaCount?: number;
  totalMediaBytes?: number;
  validated?: boolean;
}

export const SystemPages: React.FC<SystemPagesProps> = ({ sectionId, isDark, onNavigate }) => {
  const { siteConfig, refreshPublicContent, resetDemoData } = useSchool();
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [backups, setBackups] = useState<ExtendedBackupInfo[]>([]);
  const [revisions, setRevisions] = useState<BackupObjectInfo[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditActions, setAuditActions] = useState<string[]>([]);
  const [pendingImport, setPendingImport] = useState<{
    filename: string;
    bundle: unknown;
    inspection: BackupInspection;
    selectedSections: string[];
  } | null>(null);
  const [restoreProgress, setRestoreProgress] = useState<string | null>(null);
  const [restoreSummary, setRestoreSummary] = useState<RestoreResult | null>(null);
  const [previewRevisionKey, setPreviewRevisionKey] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [settingsTab, setSettingsTab] = useState<
    'general' | 'academic' | 'contact' | 'languages' | 'appearance' | 'media' | 'security' | 'storage' | 'backups'
  >('storage');

  const loadData = useCallback(async () => {
    try {
      if (sectionId === 'activity') {
        const res = await BackupService.getAuditLogs({
          search: search.trim() || undefined,
          action: actionFilter,
          page: auditPage,
          pageSize: 25,
        });
        setAuditLogs(res.logs || []);
        setAuditTotal(res.total ?? (res.logs?.length || 0));
        setAuditTotalPages(res.totalPages ?? 1);
        if (Array.isArray(res.actions)) {
          setAuditActions(res.actions);
        }
      } else if (sectionId === 'backups' || sectionId === 'revisions') {
        const res = await BackupService.list();
        setBackups((res.backups as ExtendedBackupInfo[]) || []);
        setRevisions(res.revisions || []);
      } else if (sectionId === 'settings') {
        const res = await SystemService.getHealth();
        setHealth(res.health);
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Failed to load system data.' });
    }
  }, [sectionId, search, actionFilter, auditPage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const cardClass = `rounded-xl border p-4 sm:p-5 ${
    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
  }`;

  const inputClass = `px-3 py-2 rounded-lg border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
    isDark ? 'bg-[#0B120F] border-[#243B32] text-slate-100' : 'bg-white border-slate-300 text-slate-900'
  }`;

  const renderStatus = () =>
    statusMsg && (
      <div
        className={`mb-4 p-3 rounded-lg border text-xs sm:text-sm font-medium flex items-center gap-2 ${
          statusMsg.type === 'ok'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-700'
        }`}
      >
        {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
        <span>{statusMsg.text}</span>
      </div>
    );

  // =========================================================================
  // ACTIVITY LOGS
  // =========================================================================
  if (sectionId === 'activity') {
    const actions = auditActions.length > 0 ? auditActions : Array.from(new Set(auditLogs.map((l) => l.action)));

    return (
      <div className="space-y-4">
        {renderStatus()}
        <div className={`${cardClass} grid grid-cols-1 sm:grid-cols-3 gap-2.5`}>
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search audit actions, users, resources..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setAuditPage(1);
              }}
              className={`${inputClass} w-full pl-8`}
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setAuditPage(1);
            }}
            className={inputClass}
          >
            <option value="all">All Actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>

        <div className={cardClass}>
          {auditLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">No audit log entries found.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#243B32] text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold">{log.action}</span>
                    <span className="text-slate-500"> → </span>
                    <code>{log.target}</code>
                    {log.details && <span className="text-slate-500"> • {log.details}</span>}
                  </div>
                  <div className="text-slate-500">
                    {log.actor} ({log.role}) • {new Date(log.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}

          {auditTotal > 0 && (
            <div className="pt-3 mt-2 border-t border-slate-100 dark:border-[#243B32] flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing page {auditPage} of {auditTotalPages} ({auditTotal} {auditTotal === 1 ? 'event' : 'events'})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={auditPage <= 1}
                  onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-[#243B32] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={auditPage >= auditTotalPages}
                  onClick={() => setAuditPage((p) => Math.min(auditTotalPages, p + 1))}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-[#243B32] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // BACKUP & RESTORE
  // =========================================================================
  if (sectionId === 'backups') {
    return (
      <div className="space-y-4">
        {renderStatus()}
        <div className={`${cardClass} flex flex-wrap gap-2.5`}>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                setRestoreSummary(null);
                setRestoreProgress('Creating KV snapshot of CMS sections & media...');
                const res = await BackupService.createBackup();
                await loadData();
                setStatusMsg({
                  type: 'ok',
                  text: `Created v${res.schemaVersion || 2} snapshot (${res.sectionCount ?? 0} sections, ${res.mediaCount ?? 0} media): ${res.key}`,
                });
              } catch (err: any) {
                setStatusMsg({ type: 'err', text: err?.message || 'Backup failed.' });
              } finally {
                setRestoreProgress(null);
                setBusy(false);
              }
            }}
            className="px-4 py-2 rounded-lg bg-[#133829] hover:bg-[#194734] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Create KV Backup Snapshot
          </button>
          <a href={BackupService.getExportUrl()} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5">
            <Download className="w-4 h-4" />
            <span>Export JSON</span>
          </a>
          <label className="px-4 py-2 rounded-lg border border-amber-400 bg-amber-50 text-amber-900 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Import &amp; Restore JSON</span>
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  setRestoreSummary(null);
                  setRestoreProgress('Validating backup manifest and media checksums...');
                  const parsed = JSON.parse(await file.text());
                  if (!parsed?.sections || (parsed?.schemaVersion !== 1 && parsed?.schemaVersion !== 2)) {
                    throw new Error('Invalid or unsupported backup bundle schema.');
                  }
                  const { inspection } = await BackupService.inspectBackup({ bundle: parsed });
                  setPendingImport({
                    filename: file.name,
                    bundle: parsed,
                    inspection,
                    selectedSections: inspection.sections,
                  });
                } catch (err: any) {
                  setStatusMsg({ type: 'err', text: err?.message || 'Import validation failed.' });
                } finally {
                  setRestoreProgress(null);
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>

        {restoreProgress && (
          <div className={`${cardClass} text-xs font-medium text-amber-700 dark:text-amber-300 flex items-center gap-2`}>
            <RotateCcw className="w-4 h-4 animate-spin" />
            <span>{restoreProgress}</span>
          </div>
        )}

        {restoreSummary && (
          <div className={`${cardClass} text-xs space-y-1.5 border-emerald-300 dark:border-emerald-800`}>
            <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Restore Verification Summary</span>
            </div>
            <div>Restored CMS sections ({restoreSummary.restoredSections.length}): {restoreSummary.restoredSections.join(', ') || 'None'}</div>
            <div>Restored media assets: {restoreSummary.restoredMedia?.length ?? 0}</div>
            <div>Post-restore KV verification: {restoreSummary.verified ? 'Passed' : 'Pending'}</div>
          </div>
        )}

        {pendingImport && (
          <div className={`${cardClass} space-y-3 border-amber-300 dark:border-amber-700`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold">Ready to Import: {pendingImport.filename}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Version: v{pendingImport.inspection.schemaVersion} • Created: {new Date(pendingImport.inspection.createdAt).toLocaleString()} • Creator: {pendingImport.inspection.createdBy}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Sections: {pendingImport.inspection.sectionCount} • Media assets: {pendingImport.inspection.mediaCount} ({Math.round(pendingImport.inspection.totalMediaBytes / 1024)} KB) • Validation: {pendingImport.inspection.valid ? 'Valid' : 'Invalid'}
                </div>
              </div>
              <button type="button" onClick={() => setPendingImport(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold">Select CMS Sections to Restore (referenced media is restored automatically):</div>
              <div className="flex flex-wrap gap-2">
                {pendingImport.inspection.sections.map((sec) => {
                  const checked = pendingImport.selectedSections.includes(sec);
                  return (
                    <label key={sec} className="inline-flex items-center gap-1.5 text-xs px-2 py-1 rounded border border-slate-200 dark:border-[#243B32] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPendingImport((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  selectedSections: checked
                                    ? prev.selectedSections.filter((s) => s !== sec)
                                    : [...prev.selectedSections, sec],
                                }
                              : null
                          )
                        }
                      />
                      <span>{sec}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {(pendingImport.inspection.newerSections.length > 0 || pendingImport.inspection.collidingMedia.length > 0) && (
              <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-lg">
                Warning: {pendingImport.inspection.newerSections.length} live section(s) are newer than this backup and {pendingImport.inspection.collidingMedia.length} existing media key(s) will be overwritten.
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || pendingImport.selectedSections.length === 0}
                onClick={() => {
                  const target = pendingImport;
                  const runImport = async (confirmOverwrite: boolean) => {
                    setBusy(true);
                    setRestoreProgress('Restoring media assets, CMS sections, and verifying KV...');
                    try {
                      const res = await BackupService.importBundle(
                        target.bundle,
                        confirmOverwrite,
                        target.selectedSections
                      );
                      await refreshPublicContent();
                      await loadData();
                      setRestoreSummary(res);
                      setPendingImport(null);
                      setStatusMsg({
                        type: 'ok',
                        text: `Imported ${res.restoredSections.length} section(s) and ${res.restoredMedia?.length ?? 0} media asset(s).`,
                      });
                    } catch (err: any) {
                      if (err?.code === 'BACKUP_OVERWRITE_WARNING' && !confirmOverwrite) {
                        setConfirmAction({
                          title: 'Confirm Overwrite',
                          message: `${err.message} Proceed with overwrite?`,
                          confirmLabel: 'Overwrite & Restore',
                          danger: true,
                          onConfirm: () => runImport(true),
                        });
                      } else {
                        setStatusMsg({ type: 'err', text: err?.message || 'Import failed.' });
                      }
                    } finally {
                      setRestoreProgress(null);
                      setBusy(false);
                    }
                  };
                  setConfirmAction({
                    title: 'Confirm Backup Restore?',
                    message: `Restore ${target.selectedSections.length} section(s) from ${target.filename}?`,
                    confirmLabel: 'Restore Now',
                    danger: false,
                    onConfirm: () => runImport(false),
                  });
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#D97706] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Restore Selected ({pendingImport.selectedSections.length})
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#243B32] text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className={`${cardClass} space-y-2.5`}>
          <div className="text-sm font-bold">Stored KV Backups ({backups.length})</div>
          {backups.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">No backups created yet.</div>
          ) : (
            backups.map((b) => (
              <div key={b.key} className="p-3 rounded-lg border border-slate-200 dark:border-[#243B32] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-mono font-semibold truncate flex items-center gap-2">
                    <span>{b.key}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 font-sans text-[10px]">
                      v{b.schemaVersion ?? 1} • {b.validated === false ? 'Unverified' : 'Valid'}
                    </span>
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {b.createdAt ? new Date(b.createdAt).toLocaleString() : ''} • By {b.createdBy || 'admin'} • {b.sectionCount ?? b.sections?.length ?? 0} sections • {b.mediaCount ?? 0} media ({Math.max(1, Math.round(b.size / 1024))} KB total)
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={BackupService.getExportUrl(b.key)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#243B32] font-semibold inline-flex items-center gap-1"
                    title="Download Portable Backup JSON"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const secList = b.sections?.length ? b.sections.join(', ') : 'content sections';
                      const runRestore = async (confirmOverwrite: boolean) => {
                        setBusy(true);
                        setRestoreProgress(`Restoring ${b.key} (media first, then CMS sections)...`);
                        try {
                          const res = await BackupService.restoreBackup(b.key, confirmOverwrite);
                          await refreshPublicContent();
                          await loadData();
                          setRestoreSummary(res);
                          setStatusMsg({
                            type: 'ok',
                            text: `Restored ${res.restoredSections.length} section(s) and ${res.restoredMedia?.length ?? 0} media asset(s) from ${b.key}`,
                          });
                        } catch (err: any) {
                          if (err?.code === 'BACKUP_OVERWRITE_WARNING' && !confirmOverwrite) {
                            setConfirmAction({
                              title: 'Overwrite Warning',
                              message: `${err.message} Overwrite newer live content/media?`,
                              confirmLabel: 'Overwrite & Restore',
                              danger: true,
                              onConfirm: () => runRestore(true),
                            });
                          } else {
                            setStatusMsg({ type: 'err', text: err?.message || 'Restore failed.' });
                          }
                        } finally {
                          setRestoreProgress(null);
                          setBusy(false);
                        }
                      };
                      setConfirmAction({
                        title: 'Restore Backup Snapshot?',
                        message: `Restore ${secList} and ${b.mediaCount ?? 0} media asset(s) from ${b.key}?`,
                        confirmLabel: 'Restore Backup',
                        danger: false,
                        onConfirm: () => runRestore(false),
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#D97706] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmAction({
                        title: 'Delete Backup Snapshot?',
                        message: `Permanently delete backup ${b.key} from KV?`,
                        confirmLabel: 'Delete Backup',
                        danger: true,
                        onConfirm: async () => {
                          try {
                            await BackupService.deleteBackup(b.key);
                            await loadData();
                            setStatusMsg({ type: 'ok', text: `Deleted backup ${b.key}.` });
                          } catch (err: any) {
                            setStatusMsg({ type: 'err', text: err?.message || 'Delete failed.' });
                          }
                        },
                      });
                    }}
                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 cursor-pointer"
                    title="Delete Backup"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <ConfirmDialog
          open={Boolean(confirmAction)}
          title={confirmAction?.title || ''}
          message={confirmAction?.message || ''}
          confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
          danger={confirmAction?.danger ?? true}
          isDark={isDark}
          onConfirm={() => {
            const fn = confirmAction?.onConfirm;
            setConfirmAction(null);
            if (fn) void fn();
          }}
          onCancel={() => setConfirmAction(null)}
        />
      </div>
    );
  }

  // =========================================================================
  // REVISION HISTORY
  // =========================================================================
  if (sectionId === 'revisions') {
    const sections = Array.from(new Set(revisions.map((r) => r.key.split('/')[1]).filter(Boolean)));
    const filteredRevs = revisions.filter((r) => {
      const sec = r.key.split('/')[1] || '';
      if (sectionFilter !== 'all' && sec !== sectionFilter) return false;
      if (search.trim() && !r.key.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });

    return (
      <div className="space-y-4">
        {renderStatus()}
        <div className={`${cardClass} grid grid-cols-1 sm:grid-cols-3 gap-2.5`}>
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search revisions by section or version..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} w-full pl-8`}
            />
          </div>
          <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className={inputClass}>
            <option value="all">All Sections</option>
            {sections.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className={`${cardClass} space-y-2`}>
          <div className="text-sm font-bold">Content Revisions ({filteredRevs.length})</div>
          {filteredRevs.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">No archived revisions found.</div>
          ) : (
            filteredRevs.slice(0, 50).map((r) => (
              <div key={r.key} className="p-3 rounded-lg border border-slate-200 dark:border-[#243B32] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-mono font-semibold">{r.key}</div>
                  <div className="text-slate-500">{Math.max(1, Math.round(r.size / 1024))} KB • {new Date(r.uploaded).toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewRevisionKey(r.key)}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#243B32] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspect</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {previewRevisionKey && (
          <div onClick={() => setPreviewRevisionKey(null)} className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-xl border p-5 space-y-3 ${isDark ? 'bg-[#13201B] border-[#243B32] text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold">{previewRevisionKey}</span>
                <button type="button" onClick={() => setPreviewRevisionKey(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <p className="text-xs text-slate-500">
                Section: <strong>{previewRevisionKey.split('/')[1] || previewRevisionKey.split(':')[1]}</strong>. Read-only archived snapshot of this section&apos;s previous version.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // WEBSITE SETTINGS & SYSTEM HEALTH
  // =========================================================================
  const settingTabs = [
    { id: 'storage', label: 'Storage & Health' },
    { id: 'general', label: 'General' },
    { id: 'academic', label: 'Academic Year' },
    { id: 'contact', label: 'Contact' },
    { id: 'languages', label: 'Languages' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'media', label: 'Media' },
    { id: 'security', label: 'Security' },
    { id: 'backups', label: 'Backups' },
  ] as const;

  return (
    <div className="space-y-4">
      {renderStatus()}
      <div className="flex flex-wrap gap-1.5">
        {settingTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSettingsTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              settingsTab === t.id
                ? 'bg-[#133829] text-white'
                : isDark
                ? 'bg-[#13201B] border border-[#243B32] text-slate-300'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {settingsTab === 'storage' && (
        <div className={`${cardClass} space-y-4`}>
          <div className="flex items-center gap-2 text-sm font-bold">
            <Server className="w-4 h-4 text-[#D97706]" />
            <span>System &amp; Storage Health Monitor</span>
          </div>
          {health ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#243B32]">
                <div className="text-slate-500">Environment Mode</div>
                <div className="font-bold mt-1 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>{health.isProductionCloudflare ? 'Cloudflare Workers KV Production' : 'Local Dev KV Adapter'}</span>
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#243B32]">
                <div className="text-slate-500">Workers KV Binding</div>
                <div className="font-bold mt-1">{health.kvConnected ? 'Connected (OTS_KV)' : 'Missing OTS_KV'}</div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#243B32]">
                <div className="text-slate-500">KV Backups Stored</div>
                <div className="font-bold mt-1">{health.totalBackups}</div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#243B32]">
                <div className="text-slate-500">Auth Secrets</div>
                <div className="font-bold mt-1">{health.authConfigured ? 'Configured' : 'Missing Secrets'}</div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#243B32]">
                <div className="text-slate-500">Last Backup</div>
                <div className="font-bold mt-1">{health.lastBackupAt ? new Date(health.lastBackupAt).toLocaleString() : 'None yet'}</div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#243B32]">
                <div className="text-slate-500">Audit Events Stored</div>
                <div className="font-bold mt-1">{health.recentAuditCount}</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">Checking API health...</div>
          )}
        </div>
      )}

      {settingsTab !== 'storage' && (
        <div className={`${cardClass} text-xs sm:text-sm space-y-2`}>
          <div className="font-bold capitalize">{settingsTab} Configuration</div>
          <p className="text-slate-500 text-xs">
            {settingsTab === 'academic' && `Current Academic Year: ${siteConfig.admissionYear} (${siteConfig.yearsOfExcellence} Years).`}
            {settingsTab === 'contact' && `Primary Desk: ${siteConfig.primaryPhone} • ${siteConfig.email}.`}
            {settingsTab === 'languages' && 'Supported languages: English (en), Tamil (ta), Urdu (ur, RTL).'}
            {settingsTab === 'appearance' && 'Admin dashboard light/dark theme is stored independently from the public site.'}
            {settingsTab === 'media' && 'KV media limits: Images (JPEG/PNG/WebP, 2 MB, magic-byte checked), PDFs (5 MB).'}
            {settingsTab === 'security' && 'PBKDF2-SHA256 (100k), HMAC-SHA256 HttpOnly sessions, CSRF tokens, server-side logout revocation.'}
            {settingsTab === 'backups' && 'v2 manifests + per-asset media snapshots stored in Workers KV with SHA-256 verification and overwrite conflict detection.'}
            {settingsTab === 'general' && `Brochure URL: ${siteConfig.brochureUrl || '/assets/brochure/olive-tree-school-brochure-2026.pdf'}`}
          </p>
          <div className="pt-2">
            {settingsTab === 'academic' && <button type="button" onClick={() => onNavigate('brochure')} className="text-xs font-semibold text-[#D97706] hover:underline cursor-pointer">Open Academic Year &amp; Brochure →</button>}
            {settingsTab === 'contact' && <button type="button" onClick={() => onNavigate('contact')} className="text-xs font-semibold text-[#D97706] hover:underline cursor-pointer">Open Contact Editor →</button>}
            {settingsTab === 'languages' && <button type="button" onClick={() => onNavigate('translations')} className="text-xs font-semibold text-[#D97706] hover:underline cursor-pointer">Open Translation Manager →</button>}
            {settingsTab === 'media' && <button type="button" onClick={() => onNavigate('media')} className="text-xs font-semibold text-[#D97706] hover:underline cursor-pointer">Open Media Library →</button>}
            {settingsTab === 'backups' && <button type="button" onClick={() => onNavigate('backups')} className="text-xs font-semibold text-[#D97706] hover:underline cursor-pointer">Open Backup &amp; Restore →</button>}
          </div>
        </div>
      )}

      {/* Guarded Reset */}
      <div className={cardClass}>
        {!showResetConfirm ? (
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
          >
            Reset Public Content to Verified Defaults
          </button>
        ) : (
          <div className="space-y-2.5 text-xs">
            <div className="font-bold text-rose-700">Confirm Reset to Verified Defaults?</div>
            <p className="text-slate-600 dark:text-slate-300">
              Resets site config, notices, and gallery to default values. Enquiries, uploaded media files, and backups in KV are preserved.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await resetDemoData();
                  setBusy(false);
                  setShowResetConfirm(false);
                  setStatusMsg({ type: 'ok', text: 'Public content reset to defaults. Enquiries, media, and backups preserved.' });
                }}
                className="px-4 py-2 rounded-lg bg-rose-700 text-white font-semibold cursor-pointer"
              >
                {busy ? 'Resetting...' : 'Yes, Reset Content'}
              </button>
              <button type="button" onClick={() => setShowResetConfirm(false)} className="px-4 py-2 rounded-lg border font-semibold cursor-pointer">
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

