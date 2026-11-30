import React, { useEffect, useState, useCallback } from 'react';
import { Bell, CheckCheck, ClipboardList, CalendarCheck, Activity } from 'lucide-react';
import { AdmissionEnquiryService, BackupService, CampusVisitService } from '../../services';
import type { AdminSectionId } from './adminTypes';

export interface AdminNotificationItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  targetTab: AdminSectionId;
  kind: 'admission' | 'visit' | 'audit';
}

interface NotificationCenterProps {
  isDark: boolean;
  onNavigate: (tab: AdminSectionId) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ isDark, onNavigate }) => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotificationItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('ots_admin_notifs_read');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const loadNotifications = useCallback(async () => {
    try {
      const [admRes, visRes, audRes] = await Promise.allSettled([
        AdmissionEnquiryService.list({ status: 'new', pageSize: 5 }),
        CampusVisitService.list({ status: 'new', pageSize: 5 }),
        BackupService.getAuditLogs(),
      ]);

      const next: AdminNotificationItem[] = [];
      if (admRes.status === 'fulfilled') {
        for (const r of admRes.value.records || []) {
          next.push({
            id: `adm-${r.id}`,
            title: `New Admission Enquiry`,
            detail: `${r.studentName || 'Student'} (${r.grade || 'Grade'}) • ${r.parentName}`,
            timestamp: r.createdAt,
            targetTab: 'admissions',
            kind: 'admission',
          });
        }
      }
      if (visRes.status === 'fulfilled') {
        for (const r of visRes.value.records || []) {
          next.push({
            id: `vis-${r.id}`,
            title: `New Campus Visit Request`,
            detail: `${r.parentName}${r.preferredDate ? ` • ${r.preferredDate}` : ''}`,
            timestamp: r.createdAt,
            targetTab: 'visits',
            kind: 'visit',
          });
        }
      }
      if (audRes.status === 'fulfilled') {
        for (const log of (audRes.value.logs || []).slice(0, 5)) {
          next.push({
            id: `aud-${log.id}`,
            title: log.action.replace(/_/g, ' '),
            detail: `${log.actor} → ${log.target}`,
            timestamp: log.timestamp,
            targetTab: 'activity',
            kind: 'audit',
          });
        }
      }

      next.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      setItems(next.slice(0, 12));
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    const initial = setTimeout(() => {
      void loadNotifications();
    }, 0);
    const timer = setInterval(() => {
      void loadNotifications();
    }, 60000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [loadNotifications]);

  const unreadCount = items.filter((i) => !readIds.includes(i.id)).length;

  const markRead = (id: string) => {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev;
      const updated = [id, ...prev].slice(0, 100);
      localStorage.setItem('ots_admin_notifs_read', JSON.stringify(updated));
      return updated;
    });
  };

  const markAllRead = () => {
    const all = Array.from(new Set([...items.map((i) => i.id), ...readIds])).slice(0, 100);
    setReadIds(all);
    localStorage.setItem('ots_admin_notifs_read', JSON.stringify(all));
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        className={`relative p-2 rounded-lg border transition-colors cursor-pointer ${
          isDark
            ? 'border-[#243B32] bg-[#13201B] text-slate-200 hover:bg-[#1A2C25]'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D97706] text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 rounded-xl border shadow-lg z-40 overflow-hidden ${
            isDark
              ? 'bg-[#13201B] border-[#243B32] text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div
            className={`px-4 py-3 border-b flex items-center justify-between ${
              isDark ? 'border-[#243B32]' : 'border-slate-100'
            }`}
          >
            <span className="text-xs font-bold uppercase tracking-wider">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-semibold text-[#D97706] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-[#243B32]">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No recent enquiries or activity events yet.
              </div>
            ) : (
              items.map((item) => {
                const isRead = readIds.includes(item.id);
                const Icon =
                  item.kind === 'admission'
                    ? ClipboardList
                    : item.kind === 'visit'
                    ? CalendarCheck
                    : Activity;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      markRead(item.id);
                      setOpen(false);
                      onNavigate(item.targetTab);
                    }}
                    className={`w-full text-start px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      isRead
                        ? 'opacity-70 hover:opacity-100'
                        : isDark
                        ? 'bg-[#182922]'
                        : 'bg-amber-50/40'
                    }`}
                  >
                    <Icon className="w-4 h-4 mt-0.5 text-[#D97706] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">{item.detail}</div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {new Date(item.timestamp).toLocaleString()}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
