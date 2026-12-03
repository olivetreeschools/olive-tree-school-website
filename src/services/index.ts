import type {
  AdminUser,
  AuditLogEntry,
  BackupObjectInfo,
  ContentSectionKey,
  EnquiryRecord,
  GalleryPhoto,
  MediaAssetInfo,
  NoticeItem,
  SeoConfig,
  SiteConfig,
  StorageMode,
  VersionedDoc,
} from '../types';
import { apiRequest, setCsrfToken } from './apiClient';

export interface SessionResponse {
  authenticated: boolean;
  user: AdminUser | null;
  csrfToken: string | null;
  storageMode: StorageMode;
  authConfigured: boolean;
}

export const AuthenticationService = {
  async getSession(): Promise<SessionResponse> {
    const res = await apiRequest<SessionResponse>('/api/auth/session');
    if (res.csrfToken) setCsrfToken(res.csrfToken);
    return res;
  },

  async login(
    username: string,
    password: string
  ): Promise<{ success: boolean; user: AdminUser; csrfToken: string; storageMode: StorageMode }> {
    const res = await apiRequest<{
      success: boolean;
      user: AdminUser;
      csrfToken: string;
      storageMode: StorageMode;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (res.csrfToken) setCsrfToken(res.csrfToken);
    return res;
  },

  async logout(): Promise<void> {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setCsrfToken('');
  },
};

function createSectionService<T>(section: ContentSectionKey) {
  return {
    async get(): Promise<VersionedDoc<T> | { section: ContentSectionKey; version: number; data: null }> {
      return apiRequest(`/api/content/${section}`);
    },
    async save(payload: {
      data?: T;
      draftData?: T;
      status: 'draft' | 'published';
      expectedVersion?: number;
    }): Promise<{ success: boolean; storageMode: StorageMode; doc: VersionedDoc<T> }> {
      return apiRequest(`/api/content/${section}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    },
  };
}

export const SiteConfigService = createSectionService<SiteConfig>('siteConfig');
export const HomepageService = createSectionService<Record<string, unknown>>('homepage');
export const AnnouncementService = createSectionService<Pick<SiteConfig, 'tickerAnnouncementEn' | 'tickerAnnouncementTa' | 'tickerAnnouncementUr'>>('announcements');
export const NoticeService = createSectionService<NoticeItem[]>('notices');
export const GalleryService = createSectionService<GalleryPhoto[]>('gallery');
export const FAQService = createSectionService<Record<string, unknown>>('faqs');
export const CurriculumService = createSectionService<Record<string, unknown>>('curriculum');
export const GradeService = createSectionService<Record<string, unknown>>('grades');
export const IslamicContentService = createSectionService<Record<string, unknown>>('islamic');
export const ContactService = createSectionService<Record<string, unknown>>('contact');
export const TranslationService = createSectionService<Record<string, unknown>>('translations');
export const SeoService = createSectionService<SeoConfig>('seo');

export async function loadAllPublicContent(): Promise<{
  success: boolean;
  storageMode: StorageMode;
  sections: Partial<Record<ContentSectionKey, VersionedDoc<any>>>;
}> {
  return apiRequest('/api/content/all');
}

export const MediaStorageService = {
  async optimizeImageFile(file: File, maxWidth = 1400, maxHeight = 1050, quality = 0.84): Promise<File> {
    if (!file.type.startsWith('image/')) return file;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(file);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve(file);
                return;
              }
              const outName = file.name.replace(/\.[^.]+$/, '.webp');
              resolve(new File([blob], outName, { type: 'image/webp' }));
            },
            'image/webp',
            quality
          );
        };
        img.onerror = () => reject(new Error('Failed to decode image'));
        img.src = ev.target?.result as string;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  },

  async uploadFile(
    file: File,
    folder: 'gallery' | 'brochures' | 'notices' | 'branding' = 'gallery'
  ): Promise<{ success: boolean; key: string; url: string; contentType: string; size: number }> {
    const prepared = file.type.startsWith('image/')
      ? await this.optimizeImageFile(file)
      : file;
    const formData = new FormData();
    formData.append('file', prepared);
    formData.append('folder', folder);
    return apiRequest('/api/media/upload', {
      method: 'POST',
      body: formData,
    });
  },

  async list(folder = 'all'): Promise<{ success: boolean; items: MediaAssetInfo[] }> {
    return apiRequest(`/api/media/list?folder=${encodeURIComponent(folder)}`);
  },

  async deleteMedia(urlOrKey: string, force = false): Promise<void> {
    const path = urlOrKey.replace(/^\/api\/media\//, '').replace(/^media\//, '');
    await apiRequest(`/api/media/${path}${force ? '?force=1' : ''}`, { method: 'DELETE' });
  },
};

export const AdmissionEnquiryService = {
  async submit(payload: {
    studentName: string;
    age: string;
    grade: string;
    academicYear: string;
    parentName: string;
    phone: string;
    message?: string;
  }): Promise<{ success: boolean; id: string }> {
    return apiRequest('/api/enquiries', {
      method: 'POST',
      body: JSON.stringify({ ...payload, type: 'admission' }),
    });
  },
  async list(params?: {
    search?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    sort?: 'newest' | 'oldest';
    page?: number;
    pageSize?: number;
  }): Promise<{ success: boolean; total?: number; records: EnquiryRecord[] }> {
    const qs = new URLSearchParams({ type: 'admission' });
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params?.dateTo) qs.set('dateTo', params.dateTo);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
    return apiRequest(`/api/enquiries?${qs.toString()}`);
  },
  async updateStatus(
    id: string,
    status: EnquiryRecord['status'],
    notes?: string,
    followUpDate?: string
  ): Promise<{ success: boolean; record: EnquiryRecord }> {
    return apiRequest('/api/enquiries', {
      method: 'PATCH',
      body: JSON.stringify({ id, type: 'admission', status, notes, followUpDate }),
    });
  },
  async bulkUpdateStatus(
    ids: string[],
    status: EnquiryRecord['status']
  ): Promise<{ success: boolean; updatedCount: number }> {
    return apiRequest('/api/enquiries', {
      method: 'PATCH',
      body: JSON.stringify({ ids, type: 'admission', status }),
    });
  },
  async delete(id: string): Promise<{ success: boolean; deleted: string }> {
    return apiRequest(`/api/enquiries?type=admission&id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  getCsvExportUrl(): string {
    return '/api/enquiries?type=admission&format=csv';
  },
};

export const CampusVisitService = {
  async submit(payload: {
    parentName: string;
    phone: string;
    preferredDate?: string;
    timeSlot?: string;
  }): Promise<{ success: boolean; id: string }> {
    return apiRequest('/api/enquiries', {
      method: 'POST',
      body: JSON.stringify({ ...payload, type: 'visit' }),
    });
  },
  async list(params?: {
    search?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    sort?: 'newest' | 'oldest';
    page?: number;
    pageSize?: number;
  }): Promise<{ success: boolean; total?: number; records: EnquiryRecord[] }> {
    const qs = new URLSearchParams({ type: 'visit' });
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params?.dateTo) qs.set('dateTo', params.dateTo);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
    return apiRequest(`/api/enquiries?${qs.toString()}`);
  },
  async updateStatus(
    id: string,
    status: EnquiryRecord['status'],
    notes?: string,
    followUpDate?: string
  ): Promise<{ success: boolean; record: EnquiryRecord }> {
    return apiRequest('/api/enquiries', {
      method: 'PATCH',
      body: JSON.stringify({ id, type: 'visit', status, notes, followUpDate }),
    });
  },
  async bulkUpdateStatus(
    ids: string[],
    status: EnquiryRecord['status']
  ): Promise<{ success: boolean; updatedCount: number }> {
    return apiRequest('/api/enquiries', {
      method: 'PATCH',
      body: JSON.stringify({ ids, type: 'visit', status }),
    });
  },
  async delete(id: string): Promise<{ success: boolean; deleted: string }> {
    return apiRequest(`/api/enquiries?type=visit&id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  getCsvExportUrl(): string {
    return '/api/enquiries?type=visit&format=csv';
  },
};

export interface BackupInspection {
  schemaVersion: number;
  createdAt: string;
  createdBy: string;
  sections: string[];
  sectionCount: number;
  mediaCount: number;
  totalMediaBytes: number;
  valid: boolean;
  newerSections: Array<{ section: string; currentVersion: number; backupVersion: number }>;
  collidingMedia: string[];
  requiredMediaForSelected: string[];
}

export interface RestoreResult {
  success: boolean;
  schemaVersion?: number;
  restoredSections: string[];
  restoredMedia?: string[];
  verified?: boolean;
  rolledBack?: string[];
  unresolved?: string[];
}

export const BackupService = {
  async list(): Promise<{
    success: boolean;
    backups: Array<
      BackupObjectInfo & {
        schemaVersion?: number;
        sectionCount?: number;
        mediaCount?: number;
        totalMediaBytes?: number;
        validated?: boolean;
      }
    >;
    revisions: BackupObjectInfo[];
  }> {
    return apiRequest('/api/backups');
  },
  async createBackup(): Promise<{
    success: boolean;
    key: string;
    schemaVersion?: number;
    sectionCount?: number;
    mediaCount?: number;
    totalMediaBytes?: number;
  }> {
    return apiRequest('/api/backups', {
      method: 'POST',
      body: JSON.stringify({ action: 'create' }),
    });
  },
  async inspectBackup(params: {
    key?: string;
    bundle?: unknown;
    selectedSections?: string[];
  }): Promise<{ success: boolean; inspection: BackupInspection }> {
    return apiRequest('/api/backups', {
      method: 'POST',
      body: JSON.stringify({ action: 'inspect', ...params }),
    });
  },
  async restoreBackup(
    key: string,
    confirmOverwrite = false,
    selectedSections?: string[]
  ): Promise<RestoreResult> {
    return apiRequest('/api/backups', {
      method: 'POST',
      body: JSON.stringify({ action: 'restore_backup', key, confirmOverwrite, selectedSections }),
    });
  },
  async restoreRevision(key: string): Promise<{ success: boolean; restored: ContentSectionKey }> {
    return apiRequest('/api/backups', {
      method: 'POST',
      body: JSON.stringify({ action: 'restore_revision', key }),
    });
  },
  async importBundle(
    bundle: unknown,
    confirmOverwrite = false,
    selectedSections?: string[]
  ): Promise<RestoreResult> {
    return apiRequest('/api/backups', {
      method: 'POST',
      body: JSON.stringify({ action: 'import', bundle, confirmOverwrite, selectedSections }),
    });
  },
  async deleteBackup(key: string): Promise<{ success: boolean; deleted: string }> {
    return apiRequest(`/api/backups?key=${encodeURIComponent(key)}`, { method: 'DELETE' });
  },
  getExportUrl(key?: string): string {
    return key
      ? `/api/backups?export=backup&key=${encodeURIComponent(key)}`
      : '/api/backups?export=all';
  },
  async getAuditLogs(params?: {
    search?: string;
    action?: string;
    sort?: 'newest' | 'oldest';
    page?: number;
    pageSize?: number;
  }): Promise<{
    success: boolean;
    storageMode: StorageMode;
    logs: AuditLogEntry[];
    total?: number;
    page?: number;
    pageSize?: number;
    totalPages?: number;
    actions?: string[];
  }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.action && params.action !== 'all') qs.set('action', params.action);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.pageSize) qs.set('pageSize', String(params.pageSize));
    const query = qs.toString();
    return apiRequest(query ? `/api/audit?${query}` : '/api/audit');
  },
};

export interface HealthStatus {
  storageMode: StorageMode;
  isProductionCloudflare: boolean;
  kvConnected?: boolean;
  kvConfigured: boolean;
  authConfigured: boolean;
  lastBackupAt: string | null;
  totalBackups: number;
  recentAuditCount: number;
  storageError: string | null;
  checkedAt: string;
}

export interface GlobalSearchResult {
  category: 'notices' | 'faqs' | 'gallery' | 'media' | 'admissions' | 'visits';
  id: string;
  title: string;
  subtitle: string;
  targetTab: string;
}

export const SystemService = {
  async getHealth(): Promise<{ success: boolean; health: HealthStatus }> {
    return apiRequest('/api/health');
  },
  async globalSearch(q: string): Promise<{ success: boolean; results: GlobalSearchResult[] }> {
    return apiRequest(`/api/search?q=${encodeURIComponent(q)}`);
  },
};

