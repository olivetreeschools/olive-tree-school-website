import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Edit3,
  BellRing,
  Image as ImageIcon,
  RotateCcw,
  LogOut,
  ChevronUp,
  ChevronDown,
  Settings,
  X,
  Save,
  Check,
  LayoutDashboard,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { navigateTo } from './admin/adminTypes';

export const AdminCommandDock: React.FC = () => {
  const {
    isAdminAuthenticated,
    liveEditMode,
    setLiveEditMode,
    resetDemoData,
    logoutAdmin,
    siteConfig,
    saveSchoolConfig,
  } = useSchool();

  const [minimized, setMinimized] = useState(false);
  const [isQuickConfigOpen, setIsQuickConfigOpen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isQuickConfigOpen && !showResetConfirm) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsQuickConfigOpen(false);
        setShowResetConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isQuickConfigOpen, showResetConfirm]);

  // Quick config modal temporary form state
  const [tempAdmissionYear, setTempAdmissionYear] = useState(siteConfig.admissionYear);
  const [tempYearsExcellence, setTempYearsExcellence] = useState(siteConfig.yearsOfExcellence);
  const [tempPhone1, setTempPhone1] = useState(siteConfig.primaryPhone);
  const [tempPhone2, setTempPhone2] = useState(siteConfig.secondaryPhone);
  const [tempPhone3, setTempPhone3] = useState(siteConfig.altPhone);
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isAdminAuthenticated) return null;

  const handleOpenConfig = () => {
    setTempAdmissionYear(siteConfig.admissionYear);
    setTempYearsExcellence(siteConfig.yearsOfExcellence);
    setTempPhone1(siteConfig.primaryPhone);
    setTempPhone2(siteConfig.secondaryPhone);
    setTempPhone3(siteConfig.altPhone);
    setErrorMessage(null);
    setSavedSuccess(false);
    setIsSaving(false);
    setIsQuickConfigOpen(true);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validation
    const cleanYear = tempAdmissionYear.trim();
    if (!cleanYear || cleanYear.length < 4) {
      setErrorMessage('Admission Year is required (e.g. 2027-2028).');
      return;
    }

    const cleanExcellence = tempYearsExcellence.trim();
    if (!cleanExcellence) {
      setErrorMessage('Years of Excellence is required (e.g. 13+).');
      return;
    }

    const digits1 = tempPhone1.replace(/\D/g, '');
    if (digits1.length < 10) {
      setErrorMessage('Primary Phone must contain at least 10 digits.');
      return;
    }

    setIsSaving(true);

    try {
      const res = await saveSchoolConfig({
        admissionYear: cleanYear,
        yearsOfExcellence: cleanExcellence,
        primaryPhone: tempPhone1.trim(),
        secondaryPhone: tempPhone2.trim(),
        altPhone: tempPhone3.trim(),
      });

      if (res.success) {
        setSavedSuccess(true);
        setTimeout(() => {
          setSavedSuccess(false);
          setIsQuickConfigOpen(false);
        }, 1200);
      } else {
        setErrorMessage(res.error || 'Failed to save configuration.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred while saving.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {/* Floating Bottom Admin Dock */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-max max-w-[calc(100vw-1rem)] sm:max-w-[calc(100vw-9.5rem)] xl:max-w-[96vw]">
        <div
          className="bg-[#133829]/95 text-[#FBF9F5] rounded-2xl sm:rounded-3xl px-2 py-1.5 sm:px-3.5 sm:py-2 shadow-2xl border border-[#E59A23]/30 backdrop-blur-md flex items-center gap-1.5 sm:gap-2 text-xs w-full overflow-x-auto modal-scroll-hidden whitespace-nowrap"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {/* Admin Identity Badge */}
          <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 pr-1 sm:pr-2 border-r border-white/15 shrink-0">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl bg-gradient-to-tr from-[#E59A23] to-amber-200 text-[#133829] flex items-center justify-center font-black shadow-xs shrink-0">
              <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" /> Live Admin
              </div>
              <div className="text-[10px] text-emerald-200/70 font-serif">Olive Tree School</div>
            </div>
          </div>

          {!minimized ? (
            <>
              {/* Open Full Admin CMS (/admin) */}
              <button
                type="button"
                onClick={() => navigateTo('/admin')}
                className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl font-bold bg-[#E59A23] text-[#133829] hover:bg-amber-300 transition-colors cursor-pointer shadow-xs shrink-0"
                title="Open Admin CMS (/admin)"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin CMS</span>
              </button>

              {/* Toggle Live Edit Mode */}
              <button
                type="button"
                onClick={() => setLiveEditMode(!liveEditMode)}
                className={`flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 ${
                  liveEditMode
                    ? 'bg-[#E59A23] text-[#133829] shadow-md shadow-[#E59A23]/25'
                    : 'bg-white/10 text-white/90 hover:bg-white/15'
                }`}
                title="Toggle On-Page Live Editing"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Live Edit:</span>
                <span>{liveEditMode ? 'ON' : 'OFF'}</span>
              </button>

              {/* Notice Board Manager Button */}
              <button
                type="button"
                onClick={() => document.getElementById('notices')?.scrollIntoView({ behavior: 'smooth' })}
                className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl font-bold bg-[#123524] hover:bg-[#1a4b33] text-white transition-colors border border-emerald-600/40 cursor-pointer shadow-xs shrink-0"
                title="Scroll to Notice Board to Publish/Manage Circulars"
                aria-label="Notice Board"
              >
                <BellRing className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden xs:inline">Notices</span>
              </button>

              {/* Campus Gallery Manager Button */}
              <button
                type="button"
                onClick={() => document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' })}
                className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-xl font-bold bg-[#1E3A8A] hover:bg-[#1e40af] text-white transition-colors border border-blue-500/40 cursor-pointer shadow-xs shrink-0"
                title="Scroll to Campus Gallery to Add/Manage Photos"
                aria-label="Campus Gallery"
              >
                <ImageIcon className="w-3.5 h-3.5 text-blue-200" />
                <span className="hidden xs:inline">Gallery</span>
              </button>

              {/* Quick Config Modal Trigger */}
              <button
                type="button"
                onClick={handleOpenConfig}
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl font-semibold bg-white/10 hover:bg-white/15 text-white/90 transition-colors cursor-pointer shrink-0"
                title="Quick Edit Admissions Year & Phones"
                aria-label="Settings"
              >
                <Settings className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden md:inline">Numbers & Year</span>
              </button>

              {/* Reset to Verified Defaults Button */}
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-semibold bg-white/10 hover:bg-white/15 text-white/80 transition-colors cursor-pointer shrink-0"
                title="Reset local configuration to verified defaults"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                <span>Reset Defaults</span>
              </button>

              {/* Logout Button */}
              <button
                type="button"
                onClick={logoutAdmin}
                className="p-1.5 rounded-xl text-white/70 hover:text-rose-300 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                title="Logout from Admin Mode"
                aria-label="Logout"
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </>
          ) : (
            <span className="text-[11px] text-slate-300 font-medium px-2">Dock Minimized</span>
          )}

          {/* Minimize / Expand Toggle */}
          <button
            type="button"
            onClick={() => setMinimized(!minimized)}
            className="p-1 text-slate-400 hover:text-white rounded-lg shrink-0 cursor-pointer"
            title={minimized ? "Expand Dock" : "Minimize Dock"}
          >
            {minimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Quick Config Modal */}
      {isQuickConfigOpen && (
        <div
          onClick={() => setIsQuickConfigOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FBF9F5] dark:bg-[#16241F] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 dark:border-[#243B32] text-stone-900 dark:text-[#FBF9F5] animate-in fade-in zoom-in-95 duration-150 relative my-auto max-h-[92dvh] sm:max-h-[88dvh] overflow-y-auto modal-scroll-hidden cursor-default"
            style={{
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
            }}
          >
            {/* High-Visibility Sticky Close Button (X) */}
            <button
              type="button"
              onClick={() => setIsQuickConfigOpen(false)}
              className="sticky top-1 float-right -mt-1 -me-1 z-20 w-8 h-8 rounded-full bg-rose-100 hover:bg-rose-600 text-rose-700 hover:text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-[#243B32]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#133829] text-[#E59A23] flex items-center justify-center">
                  <Settings className="w-4 h-4" />
                </div>
                <h3 className="font-editorial text-lg font-bold text-[#133829] dark:text-[#FBF9F5]">Quick School Settings</h3>
              </div>
            </div>

            <form onSubmit={handleSaveConfig} className="mt-4 space-y-3.5 text-xs">
              {errorMessage && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px] font-semibold leading-relaxed">
                  {errorMessage}
                </div>
              )}

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">Admission Year Pill</label>
                <input
                  type="text"
                  value={tempAdmissionYear}
                  onChange={(e) => setTempAdmissionYear(e.target.value)}
                  placeholder="2027-2028"
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 dark:border-[#243B32] bg-white dark:bg-[#0E1714] text-stone-900 dark:text-[#FBF9F5] text-xs focus:ring-2 focus:ring-[#133829] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Years of Excellence Badge
                </label>
                <input
                  type="text"
                  value={tempYearsExcellence}
                  onChange={(e) => setTempYearsExcellence(e.target.value)}
                  placeholder="13+"
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 dark:border-[#243B32] bg-white dark:bg-[#0E1714] text-stone-900 dark:text-[#FBF9F5] text-xs focus:ring-2 focus:ring-[#133829] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Primary Phone (WhatsApp Desk)
                </label>
                <input
                  type="text"
                  value={tempPhone1}
                  onChange={(e) => setTempPhone1(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-300 dark:border-[#243B32] bg-white dark:bg-[#0E1714] text-stone-900 dark:text-[#FBF9F5] text-xs focus:ring-2 focus:ring-[#133829] focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">Phone 2</label>
                  <input
                    type="text"
                    value={tempPhone2}
                    onChange={(e) => setTempPhone2(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-[#243B32] bg-white dark:bg-[#0E1714] text-stone-900 dark:text-[#FBF9F5] text-xs focus:ring-2 focus:ring-[#133829] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">Phone 3</label>
                  <input
                    type="text"
                    value={tempPhone3}
                    onChange={(e) => setTempPhone3(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-[#243B32] bg-white dark:bg-[#0E1714] text-stone-900 dark:text-[#FBF9F5] text-xs focus:ring-2 focus:ring-[#133829] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-stone-200 dark:border-[#243B32]">
                <button
                  type="button"
                  onClick={() => setIsQuickConfigOpen(false)}
                  className="px-3 py-1.5 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-white/10 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-[#D93829] hover:bg-[#b82e20] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...
                    </>
                  ) : savedSuccess ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Saved!
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" /> Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Confirmation Dialog */}
      {showResetConfirm && (
        <div
          onClick={() => setShowResetConfirm(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FBF9F5] dark:bg-[#16241F] rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-stone-200 dark:border-[#243B32] text-center animate-in fade-in zoom-in-95 duration-150 relative my-auto cursor-default"
          >
            <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 mx-auto flex items-center justify-center mb-3">
              <RotateCcw className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            </div>
            <h3 className="font-editorial text-lg font-bold text-[#133829] dark:text-[#FBF9F5] mb-1">
              Reset Configuration & Cache?
            </h3>
            <p className="text-xs text-stone-600 dark:text-stone-400 mb-6">
              This will restore official school numbers, clear custom notices, and reload verified photos.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setShowResetConfirm(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#D93829] hover:bg-[#b82e20] text-white shadow-sm transition-colors cursor-pointer"
              >
                Yes, Reset Defaults
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
