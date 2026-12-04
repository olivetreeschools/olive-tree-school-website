import React, { useCallback, useEffect, useState } from 'react';
import {
  Upload,
  Grid,
  List,
  Search,
  Copy,
  Trash2,
  Eye,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { MediaStorageService } from '../../services';
import type { MediaAssetInfo } from '../../types';
import { ConfirmDialog } from './ConfirmDialog';

interface MediaLibraryProps {
  isDark: boolean;
}

export const MediaLibrary: React.FC<MediaLibraryProps> = ({ isDark }) => {
  const [items, setItems] = useState<MediaAssetInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [folderFilter, setFolderFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [uploadFolder, setUploadFolder] = useState<'gallery' | 'brochures' | 'notices' | 'branding'>('gallery');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewItem, setPreviewItem] = useState<MediaAssetInfo | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{
    asset: MediaAssetInfo;
    force: boolean;
    message: string;
  } | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const res = await MediaStorageService.list(folderFilter);
      setItems(res.items || []);
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Failed to load media library.' });
    } finally {
      setLoading(false);
    }
  }, [folderFilter]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setStatusMsg(null);
    let uploadedCount = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        setUploadProgress(`Uploading ${i + 1} of ${files.length}: ${f.name}`);
        await MediaStorageService.uploadFile(f, uploadFolder);
        uploadedCount++;
      }
      await loadMedia();
      setStatusMsg({ type: 'ok', text: `Uploaded ${uploadedCount} file(s) to Cloudflare KV (${uploadFolder}).` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Upload failed.' });
    } finally {
      setUploading(false);
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const handleDelete = (asset: MediaAssetInfo) => {
    setDeleteDialog({
      asset,
      force: false,
      message: `Delete "${asset.name}" permanently from Cloudflare KV storage?`,
    });
  };

  const confirmDeleteAsset = async () => {
    const current = deleteDialog;
    if (!current) return;
    setDeleteDialog(null);
    try {
      await MediaStorageService.deleteMedia(current.asset.url, current.force);
      await loadMedia();
      setStatusMsg({ type: 'ok', text: `Deleted ${current.asset.name}.` });
    } catch (err: any) {
      if (err?.code === 'MEDIA_IN_USE' && !current.force) {
        setDeleteDialog({
          asset: current.asset,
          force: true,
          message: `${err.message} Force deleting will leave a broken reference until updated.`,
        });
      } else {
        setStatusMsg({ type: 'err', text: err?.message || 'Delete failed.' });
      }
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setStatusMsg({ type: 'ok', text: `Copied URL: ${url}` });
    } catch {
      setStatusMsg({ type: 'err', text: 'Clipboard copy not permitted.' });
    }
  };

  const filtered = items.filter((item) =>
    !search.trim() ? true : `${item.name} ${item.folder} ${item.contentType}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const cardClass = `rounded-xl border p-4 sm:p-5 ${
    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
  }`;

  const inputClass = `px-3 py-2 rounded-lg border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
    isDark ? 'bg-[#0B120F] border-[#243B32] text-slate-100' : 'bg-white border-slate-300 text-slate-900'
  }`;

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

      {/* Upload & Filter Bar */}
      <div className={`${cardClass} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select value={uploadFolder} onChange={(e) => setUploadFolder(e.target.value as any)} className={inputClass}>
              <option value="gallery">Folder: gallery</option>
              <option value="brochures">Folder: brochures</option>
              <option value="notices">Folder: notices</option>
              <option value="branding">Folder: branding</option>
            </select>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#133829] hover:bg-[#194734] text-white text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#D97706]" />
              <span>{uploading ? uploadProgress || 'Uploading...' : 'Upload Files (Image / PDF)'}</span>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" disabled={uploading} onChange={handleMultiUpload} className="hidden" />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 rounded-lg border cursor-pointer ${viewMode === 'grid' ? 'bg-[#133829] text-white border-[#133829]' : 'border-slate-300 dark:border-[#243B32]'}`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-2 rounded-lg border cursor-pointer ${viewMode === 'list' ? 'bg-[#133829] text-white border-[#133829]' : 'border-slate-300 dark:border-[#243B32]'}`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search KV media by filename or type..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} w-full pl-8`}
            />
          </div>
          <select value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)} className={inputClass}>
            <option value="all">All Folders</option>
            <option value="gallery">Gallery</option>
            <option value="brochures">Brochures</option>
            <option value="notices">Notices</option>
            <option value="branding">Branding</option>
          </select>
        </div>
      </div>

      {/* Asset Browser */}
      <div className={cardClass}>
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Loading KV media objects...</div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">No media assets found in KV.</div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filtered.map((item) => (
              <div key={item.key} className="rounded-xl border border-slate-200 dark:border-[#243B32] overflow-hidden flex flex-col">
                <div className="h-32 bg-slate-100 dark:bg-[#0B120F] flex items-center justify-center overflow-hidden">
                  {item.contentType.startsWith('image/') ? (
                    <img src={item.url} alt={item.name} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <FileText className="w-10 h-10 text-[#D97706]" />
                  )}
                </div>
                <div className="p-3 flex-1 flex flex-col justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold truncate" title={item.name}>{item.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {item.folder} • {Math.max(1, Math.round(item.size / 1024))} KB
                    </div>
                    {item.referencedBy.length > 0 && (
                      <div className="mt-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 truncate" title={item.referencedBy.join(', ')}>
                        Used in: {item.referencedBy[0]}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#243B32]">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => setPreviewItem(item)} className="p-1.5 rounded border border-slate-200 dark:border-[#243B32] cursor-pointer" title="Preview">
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => void handleCopyUrl(item.url)} className="p-1.5 rounded border border-slate-200 dark:border-[#243B32] cursor-pointer" title="Copy URL">
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button type="button" onClick={() => void handleDelete(item)} className="p-1.5 rounded border border-rose-200 text-rose-600 cursor-pointer" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#243B32] text-xs">
            {filtered.map((item) => (
              <div key={item.key} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold truncate">{item.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {item.folder} • {item.contentType} • {Math.max(1, Math.round(item.size / 1024))} KB
                    {item.referencedBy.length > 0 && ` • Used in: ${item.referencedBy.join(', ')}`}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => setPreviewItem(item)} className="px-2.5 py-1 rounded border cursor-pointer">Preview</button>
                  <button type="button" onClick={() => void handleCopyUrl(item.url)} className="px-2.5 py-1 rounded border cursor-pointer">Copy URL</button>
                  <button type="button" onClick={() => void handleDelete(item)} className="px-2.5 py-1 rounded border border-rose-200 text-rose-600 cursor-pointer">Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewItem && (
        <div onClick={() => setPreviewItem(null)} className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl rounded-2xl border p-5 space-y-3 ${
              isDark ? 'bg-[#13201B] border-[#243B32] text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm truncate">{previewItem.name}</div>
              <button type="button" onClick={() => setPreviewItem(null)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {previewItem.contentType.startsWith('image/') ? (
              <img src={previewItem.url} alt={previewItem.name} className="w-full max-h-96 object-contain rounded-lg bg-slate-100 dark:bg-[#0B120F]" />
            ) : (
              <a href={previewItem.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#133829] text-white text-xs font-semibold">
                <FileText className="w-4 h-4 text-[#D97706]" />
                <span>Open PDF in New Tab ↗</span>
              </a>
            )}
            <div className="text-xs text-slate-500 break-all">
              Public URL: <code>{previewItem.url}</code>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteDialog)}
        title={deleteDialog?.force ? 'File Is Currently In Use' : 'Delete Media Asset?'}
        message={deleteDialog?.message || ''}
        confirmLabel={deleteDialog?.force ? 'Force Delete' : 'Delete File'}
        isDark={isDark}
        onConfirm={() => void confirmDeleteAsset()}
        onCancel={() => setDeleteDialog(null)}
      />
    </div>
  );
};

