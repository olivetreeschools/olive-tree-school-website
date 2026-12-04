import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Sparkles,
  CalendarCheck,
  BellRing,
  Images,
  GraduationCap,
  Home,
  Megaphone,
  FileText,
  ArrowRight,
  Activity,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { AdmissionEnquiryService, BackupService, CampusVisitService } from '../../services';
import type { AuditLogEntry, EnquiryRecord } from '../../types';
import type { AdminSectionId } from './adminTypes';

interface AdminOverviewProps {
  onNavigate: (tab: AdminSectionId) => void;
  isDark: boolean;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({ onNavigate, isDark }) => {
  const { siteConfig, notices, galleryPhotos } = useSchool();
  const [admissions, setAdmissions] = useState<EnquiryRecord[]>([]);
  const [visits, setVisits] = useState<EnquiryRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const [admRes, visRes, audRes] = await Promise.allSettled([
        AdmissionEnquiryService.list({ pageSize: 250 }),
        CampusVisitService.list({ pageSize: 250 }),
        BackupService.getAuditLogs(),
      ]);
      if (!active) return;
      if (admRes.status === 'fulfilled') setAdmissions(admRes.value.records || []);
      if (visRes.status === 'fulfilled') setVisits(visRes.value.records || []);
      if (audRes.status === 'fulfilled') setAuditLogs(audRes.value.logs || []);
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const newAdmissionsCount = admissions.filter((r) => r.status === 'new').length;
  const pendingVisitsCount = visits.filter((r) => r.status === 'new' || r.status === 'scheduled').length;
  const publishedNoticesCount = notices.filter((n) => n.isPublished !== false && !n.isArchived).length;

  const [now] = useState(() => new Date());

  // Last 7 days daily counts from actual stored records
  const dailySeries = useMemo(() => {
    const days: Array<{ label: string; iso: string; admissions: number; visits: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      days.push({
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        iso,
        admissions: admissions.filter((a) => (a.createdAt || '').slice(0, 10) === iso).length,
        visits: visits.filter((v) => (v.createdAt || '').slice(0, 10) === iso).length,
      });
    }
    return days;
  }, [admissions, visits, now]);

  // Monthly trend (last 6 months)
  const monthlySeries = useMemo(() => {
    const months: Array<{ label: string; ym: string; count: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      const count =
        admissions.filter((a) => (a.createdAt || '').startsWith(ym)).length +
        visits.filter((v) => (v.createdAt || '').startsWith(ym)).length;
      months.push({ label, ym, count });
    }
    return months;
  }, [admissions, visits, now]);

  const statusBreakdown = useMemo(() => {
    const all = [...admissions, ...visits];
    const counts: Record<string, number> = {
      new: 0,
      contacted: 0,
      follow_up_required: 0,
      scheduled: 0,
      enrolled: 0,
      not_interested: 0,
      archived: 0,
    };
    for (const r of all) {
      counts[r.status] = (counts[r.status] || 0) + 1;
    }
    return [
      { key: 'new', label: 'New', count: counts.new, color: '#D97706' },
      { key: 'contacted', label: 'Contacted', count: counts.contacted, color: '#0EA5E9' },
      { key: 'follow_up_required', label: 'Follow-up', count: counts.follow_up_required, color: '#8B5CF6' },
      { key: 'scheduled', label: 'Scheduled', count: counts.scheduled, color: '#10B981' },
      { key: 'enrolled', label: 'Enrolled', count: counts.enrolled, color: '#133829' },
      { key: 'archived', label: 'Archived / Closed', count: counts.archived + counts.not_interested, color: '#64748B' },
    ];
  }, [admissions, visits]);

  const cardClass = `rounded-xl border p-4 transition-colors ${
    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
  }`;

  const maxDaily = Math.max(1, ...dailySeries.map((d) => Math.max(d.admissions, d.visits)));
  const maxMonthly = Math.max(1, ...monthlySeries.map((m) => m.count));
  const totalEnq = admissions.length + visits.length;

  const kpis = [
    { label: 'Total Admission Enquiries', value: loading ? '—' : admissions.length, icon: ClipboardList, tab: 'admissions' as AdminSectionId },
    { label: 'New Admission Enquiries', value: loading ? '—' : newAdmissionsCount, icon: Sparkles, tab: 'admissions' as AdminSectionId },
    { label: 'Pending Campus Visits', value: loading ? '—' : pendingVisitsCount, icon: CalendarCheck, tab: 'visits' as AdminSectionId },
    { label: 'Published Notices', value: publishedNoticesCount, icon: BellRing, tab: 'notices' as AdminSectionId },
    { label: 'Gallery Images', value: galleryPhotos.length, icon: Images, tab: 'gallery' as AdminSectionId },
    { label: 'Academic Year', value: siteConfig.admissionYear, icon: GraduationCap, tab: 'brochure' as AdminSectionId },
  ];

  const quickActions: Array<{ label: string; tab: AdminSectionId; icon: React.FC<{ className?: string }> }> = [
    { label: 'Edit Homepage', tab: 'homepage', icon: Home },
    { label: 'Add Announcement', tab: 'announcements', icon: Megaphone },
    { label: 'Publish Notice', tab: 'notices', icon: BellRing },
    { label: 'Upload Gallery Image', tab: 'gallery', icon: Images },
    { label: 'View New Enquiries', tab: 'admissions', icon: ClipboardList },
    { label: 'Upload Brochure', tab: 'brochure', icon: FileText },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigate(kpi.tab)}
              className={`${cardClass} text-start hover:border-[#133829] dark:hover:border-[#D97706] cursor-pointer`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {kpi.label}
                </span>
                <Icon className="w-4 h-4 text-[#D97706] shrink-0" />
              </div>
              <div className="text-2xl font-bold tracking-tight">{kpi.value}</div>
            </button>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className={cardClass}>
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          Quick Actions
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.label}
                type="button"
                onClick={() => onNavigate(qa.tab)}
                className={`px-3 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  isDark
                    ? 'border-[#243B32] bg-[#0B120F] hover:border-[#D97706] text-slate-200'
                    : 'border-slate-200 bg-slate-50 hover:border-[#133829] text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                <span className="truncate">{qa.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Analytics Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 7-Day Admissions & Visits Chart */}
        <div className={cardClass}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold">7-Day Enquiries &amp; Visits</h3>
              <p className="text-[11px] text-slate-500">Live KV enquiry timestamps</p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#133829] inline-block" /> Admissions
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706] inline-block" /> Visits
              </span>
            </div>
          </div>
          {totalEnq === 0 && !loading ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-500 border border-dashed rounded-lg border-slate-200 dark:border-[#243B32]">
              No enquiry records in KV yet.
            </div>
          ) : (
            <svg viewBox="0 0 280 120" className="w-full h-36" role="img" aria-label="7-Day Enquiries Chart">
              {dailySeries.map((d, idx) => {
                const x = idx * 38 + 14;
                const admH = (d.admissions / maxDaily) * 80;
                const visH = (d.visits / maxDaily) * 80;
                return (
                  <g key={d.iso}>
                    <rect x={x} y={92 - admH} width={11} height={Math.max(2, admH)} rx={2} fill="#133829" />
                    <rect x={x + 13} y={92 - visH} width={11} height={Math.max(2, visH)} rx={2} fill="#D97706" />
                    <text x={x + 12} y={110} textAnchor="middle" fontSize="9" fill="#64748B">
                      {d.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Status Distribution */}
        <div className={cardClass}>
          <h3 className="text-sm font-bold mb-1">Enquiry Status Distribution</h3>
          <p className="text-[11px] text-slate-500 mb-3">Combined admissions &amp; campus visits</p>
          {totalEnq === 0 && !loading ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-500 border border-dashed rounded-lg border-slate-200 dark:border-[#243B32]">
              No status data available yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {statusBreakdown.map((st) => {
                const pct = totalEnq > 0 ? Math.round((st.count / totalEnq) * 100) : 0;
                return (
                  <div key={st.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{st.label}</span>
                      <span className="font-mono font-semibold">{st.count} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#0B120F] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: st.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Monthly Trend */}
        <div className={cardClass}>
          <h3 className="text-sm font-bold mb-1">6-Month Enquiry Trend</h3>
          <p className="text-[11px] text-slate-500 mb-3">Monthly combined volume</p>
          <svg viewBox="0 0 260 120" className="w-full h-36" role="img" aria-label="Monthly Enquiry Trend">
            {monthlySeries.map((m, idx) => {
              const x = idx * 42 + 16;
              const h = (m.count / maxMonthly) * 78;
              return (
                <g key={m.ym}>
                  <rect x={x} y={92 - h} width={22} height={Math.max(2, h)} rx={3} fill="#D97706" />
                  <text x={x + 11} y={88 - h} textAnchor="middle" fontSize="9" fill="#64748B">
                    {m.count}
                  </text>
                  <text x={x + 11} y={110} textAnchor="middle" fontSize="9" fill="#64748B">
                    {m.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Recent Activity */}
      <div className={cardClass}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#D97706]" />
            <h3 className="text-sm font-bold">Recent Administrative Activity</h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('activity')}
            className="text-xs font-semibold text-[#D97706] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>View Full Audit Log</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {auditLogs.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            No administrative events recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#243B32]">
            {auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold">{log.action.replace(/_/g, ' ')}</span>
                  <span className="text-slate-500"> → </span>
                  <code className="text-[11px]">{log.target}</code>
                  {log.details && <span className="text-slate-500"> ({log.details})</span>}
                </div>
                <div className="text-[11px] text-slate-400">
                  {log.actor} • {new Date(log.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
