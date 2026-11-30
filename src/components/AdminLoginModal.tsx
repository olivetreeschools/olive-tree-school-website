import React, { useState, useEffect } from 'react';
import { X, Lock, AlertCircle, ShieldCheck } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { navigateTo } from './admin/adminTypes';

export const AdminLoginModal: React.FC = () => {
  const { isAdminLoginModalOpen, closeAdminLoginModal, loginAdmin, authConfigured } =
    useSchool();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isAdminLoginModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAdminLoginModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAdminLoginModalOpen, closeAdminLoginModal]);

  if (!isAdminLoginModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    const res = await loginAdmin(username, password);
    setIsSubmitting(false);

    if (res.success) {
      setErrorMsg(null);
      setUsername('');
      setPassword('');
      closeAdminLoginModal();
      navigateTo('/admin');
    } else {
      setErrorMsg(res.error || 'Invalid username or password.');
    }
  };

  return (
    <div
      id="admin-login-modal-overlay"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        closeAdminLoginModal();
      }}
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#16241F] text-slate-900 dark:text-[#F3F7F4] rounded-3xl max-w-sm w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-[#243B32] relative my-auto max-h-[92dvh] sm:max-h-[88dvh] overflow-y-auto modal-scroll-hidden animate-in fade-in zoom-in-95 duration-150 text-start cursor-default"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        <div className="sticky top-0 z-20 flex justify-end pointer-events-none -mb-9">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              closeAdminLoginModal();
            }}
            className="pointer-events-auto w-10 h-10 rounded-full bg-rose-100 hover:bg-rose-600 text-rose-700 hover:text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-center mb-6 pt-1">
          <div className="w-14 h-14 rounded-2xl bg-emerald-700 text-[#F59E0B] mx-auto flex items-center justify-center mb-3 shadow-xs">
            <Lock className="w-7 h-7 text-[#F59E0B]" />
          </div>
          <h3 className="font-editorial text-2xl font-extrabold text-slate-900 dark:text-white">
            Staff &amp; Admin Portal
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#9DB0A6] mt-1">
            Server-verified session authentication
          </p>
        </div>

        {!authConfigured && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Server authentication secrets (<code>ADMIN_PASSWORD_HASH</code> /{' '}
              <code>AUTH_SECRET</code>) are not configured on this environment.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-[#D93829]/10 border border-[#D93829]/30 flex items-center gap-2 text-[#D93829] text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="ots-label text-slate-700 dark:text-slate-200">Username</label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter staff username"
              className="ots-input border border-slate-300 dark:border-[#243B32] bg-white dark:bg-[#0E1714] text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-700 outline-none"
            />
          </div>

          <div>
            <label className="ots-label text-slate-700 dark:text-slate-200">Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="ots-input border border-slate-300 dark:border-[#243B32] bg-white dark:bg-[#0E1714] text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-700 outline-none"
            />
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={closeAdminLoginModal}
              className="w-1/3 py-3.5 rounded-2xl border border-slate-200 dark:border-[#243B32] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-3.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-sm transition-colors shadow-md cursor-pointer flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isSubmitting ? 'Verifying...' : 'Sign In →'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
