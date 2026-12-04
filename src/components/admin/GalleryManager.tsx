import React, { useState } from 'react';
import { Upload, ArrowUp, ArrowDown, Star, Edit3, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { GalleryService, MediaStorageService } from '../../services';
import type { GalleryPhoto } from '../../types';
import { ConfirmDialog } from './ConfirmDialog';

interface GalleryManagerProps {
  isDark: boolean;
}

export const GalleryManager: React.FC<GalleryManagerProps> = ({ isDark }) => {
  const { galleryPhotos, sectionVersions, refreshPublicContent } = useSchool();
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [gCategory, setGCategory] = useState<GalleryPhoto['category']>('classrooms');
  const [gCaptionEn, setGCaptionEn] = useState('');
  const [gCaptionTa, setGCaptionTa] = useState('');
  const [gCaptionUr, setGCaptionUr] = useState('');

  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [editPhotoCat, setEditPhotoCat] = useState<GalleryPhoto['category']>('classrooms');
  const [editPhotoEn, setEditPhotoEn] = useState('');
  const [editPhotoTa, setEditPhotoTa] = useState('');
  const [editPhotoUr, setEditPhotoUr] = useState('');
  const [editPhotoAltEn, setEditPhotoAltEn] = useState('');
  const [editPhotoTitle, setEditPhotoTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<GalleryPhoto | null>(null);

  const inputClass = `w-full px-3 py-2 rounded-lg border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
    isDark ? 'bg-[#0B120F] border-[#243B32] text-slate-100' : 'bg-white border-slate-300 text-slate-900'
  }`;

  const cardClass = `rounded-xl border p-4 sm:p-5 ${
    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
  }`;

  const saveGallery = async (updated: GalleryPhoto[], msg: string): Promise<boolean> => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await GalleryService.save({
        data: updated,
        status: 'published',
        expectedVersion: sectionVersions.gallery ?? 0,
      });
      await refreshPublicContent();
      setStatusMsg({ type: 'ok', text: msg });
      return true;
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Gallery update failed.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const uploadedPhotos: GalleryPhoto[] = [];
      for (const file of files) {
        const res = await MediaStorageService.uploadFile(file, 'gallery');
        uploadedPhotos.push({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url: res.url,
          captionEn: gCaptionEn.trim() || file.name.replace(/\.[^.]+$/, ''),
          captionTa: gCaptionTa.trim() || gCaptionEn.trim() || 'பள்ளி வளாகப் படம்',
          captionUr: gCaptionUr.trim() || gCaptionEn.trim() || 'اسکول کیمپس کی تصویر',
          category: gCategory,
          date: new Date().toISOString().slice(0, 10),
          featured: false,
        });
      }
      const saved = await saveGallery(
        [...uploadedPhotos, ...galleryPhotos],
        `Uploaded ${uploadedPhotos.length} photo(s) to Cloudflare KV.`
      );
      if (saved) {
        setGCaptionEn('');
        setGCaptionTa('');
        setGCaptionUr('');
      }
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err?.message || 'Upload failed.' });
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= galleryPhotos.length) return;
    const copy = [...galleryPhotos];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    void saveGallery(copy, 'Gallery order saved.');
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

      <div className={`${cardClass} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-bold">Upload Campus Photographs (Auto-optimized WebP)</div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
            {galleryPhotos.length} Photos
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select value={gCategory} onChange={(e) => setGCategory(e.target.value as GalleryPhoto['category'])} className={inputClass}>
            <option value="classrooms">Classrooms</option>
            <option value="tarbiyah">Islamic Tarbiyah</option>
            <option value="activities">Sports &amp; Activities</option>
          </select>
          <input type="text" placeholder="Caption (English)" value={gCaptionEn} onChange={(e) => setGCaptionEn(e.target.value)} className={inputClass} />
          <input type="text" placeholder="Caption (Tamil)" value={gCaptionTa} onChange={(e) => setGCaptionTa(e.target.value)} className={inputClass} />
          <input type="text" dir="rtl" placeholder="کیپشن (اردو)" value={gCaptionUr} onChange={(e) => setGCaptionUr(e.target.value)} className={inputClass} />
        </div>
        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#133829] hover:bg-[#194734] text-white text-xs sm:text-sm font-semibold cursor-pointer">
          <Upload className="w-4 h-4 text-[#D97706]" />
          <span>{busy ? 'Uploading...' : 'Select Multiple Images (JPEG/PNG/WebP)'}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={handleMultiUpload} className="hidden" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {galleryPhotos.map((p, idx) => (
          <div key={p.id} className={`${cardClass} p-0 overflow-hidden flex flex-col`}>
            <img src={p.url} alt={p.captionEn} className="w-full h-36 object-cover" loading="lazy" />
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
              {editingPhotoId === p.id ? (
                <div className="space-y-2 text-xs">
                  <select value={editPhotoCat} onChange={(e) => setEditPhotoCat(e.target.value as GalleryPhoto['category'])} className={inputClass}>
                    <option value="classrooms">Classrooms</option>
                    <option value="tarbiyah">Islamic Tarbiyah</option>
                    <option value="activities">Sports &amp; Activities</option>
                  </select>
                  <input type="text" value={editPhotoEn} onChange={(e) => setEditPhotoEn(e.target.value)} placeholder="Caption (EN)" className={inputClass} />
                  <input type="text" value={editPhotoTa} onChange={(e) => setEditPhotoTa(e.target.value)} placeholder="Caption (TA)" className={inputClass} />
                  <input type="text" dir="rtl" value={editPhotoUr} onChange={(e) => setEditPhotoUr(e.target.value)} placeholder="کیپشن (UR)" className={inputClass} />
                  <input type="text" value={editPhotoAltEn} onChange={(e) => setEditPhotoAltEn(e.target.value)} placeholder="SEO Alt Text (optional)" className={inputClass} />
                  <input type="text" value={editPhotoTitle} onChange={(e) => setEditPhotoTitle(e.target.value)} placeholder="Image Title Attribute (optional)" className={inputClass} />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await saveGallery(
                          galleryPhotos.map((x) =>
                            x.id === p.id
                              ? {
                                  ...x,
                                  category: editPhotoCat,
                                  captionEn: editPhotoEn.trim() || x.captionEn,
                                  captionTa: editPhotoTa.trim() || x.captionTa,
                                  captionUr: editPhotoUr.trim() || x.captionUr,
                                  altEn: editPhotoAltEn.trim() || undefined,
                                  title: editPhotoTitle.trim() || undefined,
                                }
                              : x
                          ),
                          'Photo caption, SEO alt text & category updated.'
                        );
                        setEditingPhotoId(null);
                      }}
                      className="px-3 py-1 rounded bg-[#133829] text-white font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                    <button type="button" onClick={() => setEditingPhotoId(null)} className="px-3 py-1 rounded border font-semibold cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <span className="text-[11px] font-bold uppercase text-[#D97706]">
                    {p.category} {p.featured ? '• ★ Featured' : ''}
                  </span>
                  <div className="text-xs font-semibold line-clamp-2 mt-0.5">{p.captionEn}</div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#243B32]">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPhotoId(p.id);
                      setEditPhotoCat(p.category);
                      setEditPhotoEn(p.captionEn);
                      setEditPhotoTa(p.captionTa);
                      setEditPhotoUr(p.captionUr);
                      setEditPhotoAltEn(p.altEn || '');
                      setEditPhotoTitle(p.title || '');
                    }}
                    className="p-1.5 rounded border border-slate-200 dark:border-[#243B32] cursor-pointer"
                    title="Edit Caption & Category"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => movePhoto(idx, -1)} className="p-1.5 rounded border border-slate-200 dark:border-[#243B32] cursor-pointer" title="Move Up">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => movePhoto(idx, 1)} className="p-1.5 rounded border border-slate-200 dark:border-[#243B32] cursor-pointer" title="Move Down">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveGallery(
                        galleryPhotos.map((x) => (x.id === p.id ? { ...x, featured: !x.featured } : x)),
                        'Featured photo updated.'
                      )
                    }
                    className={`p-1.5 rounded border cursor-pointer ${p.featured ? 'text-[#D97706] border-amber-400' : 'border-slate-200 dark:border-[#243B32]'}`}
                    title="Toggle Featured"
                  >
                    <Star className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(p)}
                  className="p-1.5 rounded border border-rose-200 text-rose-600 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Gallery Photo?"
        message={`Remove "${deleteTarget?.captionEn || ''}" from the school gallery?`}
        confirmLabel="Remove Photo"
        isDark={isDark}
        onConfirm={async () => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (!target) return;
          await saveGallery(galleryPhotos.filter((x) => x.id !== target.id), 'Photo removed from gallery.');
          if (target.url.startsWith('/api/media/')) {
            await MediaStorageService.deleteMedia(target.url, true).catch(() => {});
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

