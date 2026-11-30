import React, { useState } from 'react';
import { Lock, ShieldCheck, AlertCircle, ArrowLeft, Sun, Moon } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { getInitialAdminTheme, navigateTo } from './adminTypes';

export const AdminLoginPage: React.FC = () => {
  const { loginAdmin, authConfigured, storageMode } = useSchool();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(getInitialAdminTheme);

  const toggleAdminTheme = () => {
    const next = adminTheme === 'light' ? 'dark' : 'light';
    setAdminTheme(next);
    localStorage.setItem('ots_admin_theme', next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    const res = await loginAdmin(username, password);
    setSubmitting(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Invalid username or password.');
    }
  };

  const isDark = adminTheme === 'dark';

  return (
    <div
      className={`min-h-screen flex flex-col justify-between transition-colors ${
        isDark ? 'bg-[#0B120F] text-slate-100' : 'bg-[#F4F6F5] text-slate-900'
      }`}
    >
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigateTo('/')}
          className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
            isDark
              ? 'border-[#243B32] bg-[#13201B] text-slate-200 hover:bg-[#1A2C25]'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Public Website</span>
        </button>

        <button
          type="button"
          onClick={toggleAdminTheme}
          aria-label="Toggle admin theme"
          className={`p-2 rounded-lg border transition-colors cursor-pointer ${
            isDark
              ? 'border-[#243B32] bg-[#13201B] text-amber-400 hover:bg-[#1A2C25]'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div
          className={`w-full max-w-md rounded-2xl border p-6 sm:p-8 shadow-sm ${
            isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl bg-[#133829] text-[#D97706] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Olive Tree School CMS</h1>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Staff &amp; Administrator Portal
              </p>
            </div>
          </div>

          {!authConfigured && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-amber-900 text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Server authentication secrets (<code>ADMIN_PASSWORD_HASH</code> /{' '}
                <code>AUTH_SECRET</code>) are not configured.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5" htmlFor="admin-login-user">
                Staff Username
              </label>
              <input
                id="admin-login-user"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
                  isDark
                    ? 'bg-[#0B120F] border-[#243B32] text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5" htmlFor="admin-login-pass">
                Password
              </label>
              <input
                id="admin-login-pass"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#133829] ${
                  isDark
                    ? 'bg-[#0B120F] border-[#243B32] text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-[#133829] hover:bg-[#194734] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#D97706]" />
              <span>{submitting ? 'Verifying session...' : 'Sign In to CMS'}</span>
            </button>
          </form>

          <div
            className={`mt-6 pt-4 border-t text-[11px] flex items-center justify-between ${
              isDark ? 'border-[#243B32] text-slate-400' : 'border-slate-100 text-slate-500'
            }`}
          >
            <span>HttpOnly HMAC + CSRF</span>
            <span className="font-mono">{storageMode}</span>
          </div>
        </div>
      </main>

      <footer
        className={`py-4 text-center text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}
      >
        Olive Tree Nursery &amp; Primary School • Vellore
      </footer>
    </div>
  );
};

