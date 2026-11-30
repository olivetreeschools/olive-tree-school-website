import type React from 'react';
import {
  LayoutDashboard,
  Home,
  Megaphone,
  BellRing,
  Images,
  HelpCircle,
  BookOpen,
  GraduationCap,
  Sun,
  Languages,
  FileText,
  Phone,
  ClipboardList,
  CalendarCheck,
  FolderOpen,
  Users,
  Activity,
  DatabaseBackup,
  History,
  Settings,
  SearchCheck,
} from 'lucide-react';
import type { AdminRole } from '../../types';

export type AdminSectionId =
  | 'overview'
  | 'homepage'
  | 'announcements'
  | 'notices'
  | 'gallery'
  | 'faqs'
  | 'curriculum'
  | 'grades'
  | 'islamic'
  | 'translations'
  | 'seo'
  | 'brochure'
  | 'contact'
  | 'admissions'
  | 'visits'
  | 'media'
  | 'staff'
  | 'activity'
  | 'backups'
  | 'revisions'
  | 'settings';

export type AdminGroupId =
  | 'OVERVIEW'
  | 'WEBSITE MANAGEMENT'
  | 'ADMISSIONS'
  | 'MEDIA'
  | 'SYSTEM';

export interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  group: AdminGroupId;
  icon: React.FC<{ className?: string }>;
  allowedRoles: AdminRole[];
  description: string;
}

export const ADMIN_NAV_GROUPS: AdminGroupId[] = [
  'OVERVIEW',
  'WEBSITE MANAGEMENT',
  'ADMISSIONS',
  'MEDIA',
  'SYSTEM',
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: 'overview',
    label: 'Dashboard',
    group: 'OVERVIEW',
    icon: LayoutDashboard,
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
    description: 'Real-time KPIs, enquiry trends, recent activity, and quick actions.',
  },
  {
    id: 'homepage',
    label: 'Homepage',
    group: 'WEBSITE MANAGEMENT',
    icon: Home,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Edit Hero admissions pill, subheadline, and primary calls-to-action.',
  },
  {
    id: 'announcements',
    label: 'Announcements',
    group: 'WEBSITE MANAGEMENT',
    icon: Megaphone,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Manage scrolling TopBar announcements in English, Tamil, and Urdu.',
  },
  {
    id: 'notices',
    label: 'Notice Board',
    group: 'WEBSITE MANAGEMENT',
    icon: BellRing,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Publish, schedule, expire, archive, and attach PDFs to circulars.',
  },
  {
    id: 'gallery',
    label: 'Gallery',
    group: 'WEBSITE MANAGEMENT',
    icon: Images,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Upload campus photos, edit trilingual captions, reorder, and feature.',
  },
  {
    id: 'faqs',
    label: 'FAQs',
    group: 'WEBSITE MANAGEMENT',
    icon: HelpCircle,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Manage parent questions and admissions assistance copy across 3 languages.',
  },
  {
    id: 'curriculum',
    label: 'Curriculum',
    group: 'WEBSITE MANAGEMENT',
    icon: BookOpen,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Edit academic curriculum headings and descriptions in EN, TA, and UR.',
  },
  {
    id: 'grades',
    label: 'Grades',
    group: 'WEBSITE MANAGEMENT',
    icon: GraduationCap,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Update Pre-KG, LKG, UKG, and Primary grade descriptions.',
  },
  {
    id: 'islamic',
    label: 'Islamic Education',
    group: 'WEBSITE MANAGEMENT',
    icon: Sun,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Manage Islamic Tarbiyah titles and descriptions independently.',
  },
  {
    id: 'translations',
    label: 'Translations',
    group: 'WEBSITE MANAGEMENT',
    icon: Languages,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Customize navigation and UI labels independently per language.',
  },
  {
    id: 'seo',
    label: 'SEO Management',
    group: 'WEBSITE MANAGEMENT',
    icon: SearchCheck,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Configure search metadata, social Open Graph cards, sitemap, robots, and JSON-LD.',
  },
  {
    id: 'brochure',
    label: 'Academic Year & Brochure',
    group: 'WEBSITE MANAGEMENT',
    icon: FileText,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Update admission year, excellence badge, and official PDF brochure.',
  },
  {
    id: 'contact',
    label: 'Contact Information',
    group: 'WEBSITE MANAGEMENT',
    icon: Phone,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Manage school phones, WhatsApp desk, email, office hours, and address.',
  },
  {
    id: 'admissions',
    label: 'Admission Enquiries',
    group: 'ADMISSIONS',
    icon: ClipboardList,
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
    description: 'Search, filter, update status, record follow-ups, and export CSV.',
  },
  {
    id: 'visits',
    label: 'Campus Visits',
    group: 'ADMISSIONS',
    icon: CalendarCheck,
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
    description: 'Manage parent campus tour requests, dates, notes, and CSV exports.',
  },
  {
    id: 'media',
    label: 'Media Library',
    group: 'MEDIA',
    icon: FolderOpen,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Centralized R2 asset browser with usage checks and safe deletion.',
  },
  {
    id: 'staff',
    label: 'Staff Management',
    group: 'SYSTEM',
    icon: Users,
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
    description: 'Active session, role permissions matrix, and Cloudflare Secrets setup.',
  },
  {
    id: 'activity',
    label: 'Activity Logs',
    group: 'SYSTEM',
    icon: Activity,
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
    description: 'Searchable audit trail of logins, edits, uploads, and restorations.',
  },
  {
    id: 'backups',
    label: 'Backup & Restore',
    group: 'SYSTEM',
    icon: DatabaseBackup,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Create R2 snapshots, inspect sections, download, import, and restore.',
  },
  {
    id: 'revisions',
    label: 'Revision History',
    group: 'SYSTEM',
    icon: History,
    allowedRoles: ['super_admin', 'editor'],
    description: 'Filter past section snapshots, preview old JSON, and restore safely.',
  },
  {
    id: 'settings',
    label: 'Website Settings',
    group: 'SYSTEM',
    icon: Settings,
    allowedRoles: ['super_admin', 'editor', 'admissions_staff'],
    description: 'System health monitor, storage diagnostics, and guarded defaults reset.',
  },
];

export function navigateTo(path: string): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname === path) return;
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function getInitialAdminTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return localStorage.getItem('ots_admin_theme') === 'dark' ? 'dark' : 'light';
}

