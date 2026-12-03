import React, { useCallback, useEffect, useState } from 'react';
import {
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Moon,
  LogOut,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  getInitialAdminTheme,
  navigateTo,
  type AdminSectionId,
} from './adminTypes';
import { GlobalSearchModal } from './GlobalSearchModal';
import { NotificationCenter } from './NotificationCenter';
import { AdminOverview } from './AdminOverview';
import { ContentEditors, type ContentEditorSectionId } from './ContentEditors';
import { NoticeManager } from './NoticeManager';
import { GalleryManager } from './GalleryManager';
import { EnquiryManager } from './EnquiryManager';
import { MediaLibrary } from './MediaLibrary';
import { SeoManager } from './SeoManager';
import { SystemPages } from './SystemPages';

export const AdminLayout: React.FC = () => {
  const { adminUser, storageMode, logoutAdmin } = useSchool();
  const [activeTab, setActiveTab] = useState<AdminSectionId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(getInitialAdminTheme);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editorDirty, setEditorDirty] = useState(false);

  const isDark = adminTheme === 'dark';
  const role = adminUser?.role || 'super_admin';

  const toggleTheme = () => {
    const next = adminTheme === 'light' ? 'dark' : 'light';
    setAdminTheme(next);
    localStorage.setItem('ots_admin_theme', next);
  };

  const handleNavigate = useCallback(
    (nextTab: AdminSectionId) => {
      if (nextTab !== activeTab && editorDirty) {
        setEditorDirty(false);
      }
      setActiveTab(nextTab);
      setMobileDrawerOpen(false);
    },
    [activeTab, editorDirty]
  );

  // Ctrl+K / Cmd+K global search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleItems = ADMIN_NAV_ITEMS.filter(
    (item) =>
      item.allowedRoles.includes(role) &&
      (!navSearch.trim() || item.label.toLowerCase().includes(navSearch.trim().toLowerCase()))
  );

  const activeMeta = ADMIN_NAV_ITEMS.find((i) => i.id === activeTab) || ADMIN_NAV_ITEMS[0];

  const isContentEditor = (id: AdminSectionId): id is ContentEditorSectionId =>
    [
      'homepage',
      'announcements',
      'brochure',
      'contact',
      'faqs',
      'curriculum',
      'grades',
      'islamic',
      'translations',
    ].includes(id);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div
        className={`h-14 px-4 border-b flex items-center justify-between shrink-0 ${
          isDark ? 'border-[#243B32]' : 'border-slate-200'
        }`}
      >
        {(!sidebarCollapsed || isMobile) && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#133829] text-[#D97706] flex items-center justify-center font-bold text-xs shrink-0">
              OT
            </div>
            <div className="truncate">
              <div className="text-xs font-bold truncate">Olive Tree CMS</div>
              <div className="text-[10px] text-slate-500 font-mono truncate">{storageMode}</div>
            </div>
          </div>
        )}
        {isMobile ? (
          <button type="button" onClick={() => setMobileDrawerOpen(false)} aria-label="Close navigation" className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1A2C25] cursor-pointer mx-auto"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      {(!sidebarCollapsed || isMobile) && (
        <div className="p-3 border-b border-slate-200 dark:border-[#243B32]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Filter menu..."
              className={`w-full pl-8 pr-2.5 py-1.5 rounded-lg border text-xs outline-none ${
                isDark
                  ? 'bg-[#0B120F] border-[#243B32] text-slate-100'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto p-2.5 space-y-4" aria-label="Admin navigation">
        {ADMIN_NAV_GROUPS.map((group) => {
          const groupItems = visibleItems.filter((i) => i.group === group);
          if (groupItems.length === 0) return null;
          return (
            <div key={group}>
              {(!sidebarCollapsed || isMobile) && (
                <div className="px-2.5 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  {group}
                </div>
              )}
              <div className="space-y-0.5">
                {groupItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      title={sidebarCollapsed && !isMobile ? item.label : undefined}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#133829] text-white'
                          : isDark
                          ? 'text-slate-300 hover:bg-[#1A2C25]'
                          : 'text-slate-700 hover:bg-slate-100'
                      } ${sidebarCollapsed && !isMobile ? 'justify-center' : ''}`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D97706]' : ''}`} />
                      {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div
      className={`min-h-screen flex transition-colors ${
        isDark ? 'bg-[#0B120F] text-slate-100' : 'bg-[#F4F6F5] text-slate-900'
      }`}
    >
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r sticky top-0 h-screen transition-all duration-150 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        } ${isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'}`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileDrawerOpen && (
        <div onClick={() => setMobileDrawerOpen(false)} className="fixed inset-0 z-50 bg-black/50 lg:hidden flex">
          <aside
            onClick={(e) => e.stopPropagation()}
            className={`w-72 max-w-[85vw] h-full border-r ${
              isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
            }`}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header
          className={`h-14 px-4 sm:px-6 border-b sticky top-0 z-30 flex items-center justify-between gap-3 ${
            isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-[#243B32] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs truncate">
              <span className="text-slate-400 hidden sm:inline">{activeMeta.group}</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 hidden sm:inline shrink-0" />
              <span className="font-bold truncate">{activeMeta.label}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Search Trigger (Ctrl+K) */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer ${
                isDark
                  ? 'border-[#243B32] bg-[#0B120F] text-slate-300 hover:border-[#D97706]'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search...</span>
              <kbd className="hidden md:inline px-1.5 py-0.5 text-[10px] rounded bg-slate-200 dark:bg-[#1A2C25]">
                Ctrl+K
              </kbd>
            </button>

            <NotificationCenter isDark={isDark} onNavigate={handleNavigate} />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle admin light or dark mode"
              className={`p-2 rounded-lg border cursor-pointer ${
                isDark
                  ? 'border-[#243B32] bg-[#0B120F] text-amber-400'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  isDark ? 'border-[#243B32] bg-[#0B120F]' : 'border-slate-200 bg-white'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-[#133829] text-[#D97706] text-[10px] font-bold flex items-center justify-center uppercase">
                  {(adminUser?.username || 'A').slice(0, 1)}
                </span>
                <span className="hidden sm:inline">{adminUser?.username}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" />
              </button>

              {profileOpen && (
                <div
                  className={`absolute right-0 mt-2 w-56 rounded-xl border shadow-lg z-40 p-2 text-xs space-y-1 ${
                    isDark ? 'bg-[#13201B] border-[#243B32]' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="px-2.5 py-2 border-b border-slate-100 dark:border-[#243B32]">
                    <div className="font-bold">{adminUser?.username}</div>
                    <div className="text-[11px] text-slate-500 font-mono">Role: {adminUser?.role}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigateTo('/');
                    }}
                    className="w-full text-start px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1A2C25] flex items-center gap-2 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Public Website</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void logoutAdmin();
                    }}
                    className="w-full text-start px-2.5 py-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 font-semibold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Storage Mode Warning if Unconfigured */}
        {storageMode === 'unconfigured' && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Cloudflare Workers KV binding (<code>OTS_KV</code>) is not configured.</span>
          </div>
        )}

        {/* Section Header & Active View */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <div className="mb-5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{activeMeta.label}</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{activeMeta.description}</p>
          </div>

          {activeTab === 'overview' && <AdminOverview onNavigate={handleNavigate} isDark={isDark} />}
          {isContentEditor(activeTab) && (
            <ContentEditors
              key={activeTab}
              sectionId={activeTab}
              isDark={isDark}
              onDirtyChange={setEditorDirty}
            />
          )}
          {activeTab === 'notices' && <NoticeManager isDark={isDark} />}
          {activeTab === 'gallery' && <GalleryManager isDark={isDark} />}
          {activeTab === 'admissions' && <EnquiryManager key="admission" mode="admission" isDark={isDark} />}
          {activeTab === 'visits' && <EnquiryManager key="visit" mode="visit" isDark={isDark} />}
          {activeTab === 'media' && <MediaLibrary isDark={isDark} />}
          {activeTab === 'seo' && <SeoManager isDark={isDark} onDirtyChange={setEditorDirty} />}
          {(activeTab === 'staff' ||
            activeTab === 'activity' ||
            activeTab === 'backups' ||
            activeTab === 'revisions' ||
            activeTab === 'settings') && (
            <SystemPages key={activeTab} sectionId={activeTab} isDark={isDark} onNavigate={handleNavigate} />
          )}
        </main>
      </div>

      <GlobalSearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onNavigate={handleNavigate}
        userRole={role}
        isDark={isDark}
      />
    </div>
  );
};

