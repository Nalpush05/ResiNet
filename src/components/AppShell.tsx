import React, { useState } from 'react';
import {
  Bot,
  Building2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Milk,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { signOutResinet } from '../lib/firebase';
import { SOCIETY_NAME, UserProfile, UserRoleView } from '../types/resinet';

export type WorkspaceTab =
  | 'overview'
  | 'supplies'
  | 'bills'
  | 'marketplace'
  | 'sos'
  | 'community'
  | 'assistant'
  | 'admin';

interface AppShellProps {
  profile: UserProfile;
  isAdmin: boolean;
  activeRoleView: UserRoleView;
  onChangeRoleView: (role: UserRoleView) => void;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  activeSosCount: number;
  children: React.ReactNode;
}

const TAB_LABELS: Record<WorkspaceTab, string> = {
  overview: 'Overview',
  supplies: 'Daily Supply',
  bills: 'Bills & Dues',
  marketplace: 'Buy & Sell Flats',
  sos: 'Nearest Guard SOS',
  community: 'Community & Notices',
  assistant: 'Society Assistant',
  admin: 'Admin Operations',
};

export const AppShell: React.FC<AppShellProps> = ({
  profile,
  isAdmin,
  activeRoleView,
  onChangeRoleView,
  activeTab,
  onSelectTab,
  activeSosCount,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: WorkspaceTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'supplies', label: 'Daily Supply', icon: <Milk className="w-4 h-4" /> },
    { id: 'bills', label: 'Bills & Dues', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'marketplace', label: 'Buy & Sell Flats', icon: <Building2 className="w-4 h-4" /> },
    {
      id: 'sos',
      label: 'Guard SOS',
      icon: <ShieldAlert className="w-4 h-4" />,
      badge: activeSosCount > 0 ? activeSosCount : undefined,
    },
    { id: 'community', label: 'Community & Notices', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'assistant', label: 'Society Assistant', icon: <Bot className="w-4 h-4" /> },
  ];

  if (isAdmin && activeRoleView === 'admin') {
    navItems.push({
      id: 'admin',
      label: 'Admin Operations',
      icon: <ShieldCheck className="w-4 h-4" />,
    });
  }

  const handleNavClick = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 min-h-screen sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-slate-200">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900">
            RESINET
          </span>
          <p className="text-xs text-slate-500 mt-0.5 truncate">{SOCIETY_NAME}</p>
        </div>

        {/* Role Switcher for Admins */}
        {isAdmin && (
          <div className="px-4 pt-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  onChangeRoleView('admin');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeRoleView === 'admin'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeRoleView('resident');
                  if (activeTab === 'admin') onSelectTab('overview');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeRoleView === 'resident'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Resident
              </button>
            </div>
          </div>
        )}

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap truncate">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-red-300' : 'text-red-600 font-semibold'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-slate-900 truncate">{profile.displayName}</p>
            <p className="text-slate-500 mt-0.5">
              {profile.tower} · Flat {profile.flatNumber}
            </p>
            <p className="text-slate-400 mt-0.5 truncate">Alias: {profile.anonymousAlias}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOutResinet()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar with Breadcrumbs + Single Primary SOS Action */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="font-display font-bold text-slate-900 lg:hidden">RESINET</span>
              <span className="hidden sm:inline text-slate-400">{SOCIETY_NAME}</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-medium text-slate-900 truncate">{TAB_LABELS[activeTab]}</span>
              <span className="hidden md:inline text-slate-300">·</span>
              <span className="hidden md:inline text-xs text-slate-500">
                {activeRoleView === 'admin' ? 'Admin Mode' : `Flat ${profile.flatNumber}`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSelectTab('sos')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" />
              Nearest Guard SOS
            </button>
          </div>
        </header>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-display text-lg font-bold text-slate-900">RESINET</span>
                  <p className="text-xs text-slate-500">{SOCIETY_NAME}</p>
                </div>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {isAdmin && (
                <div className="px-4 pt-4">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => onChangeRoleView('admin')}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        activeRoleView === 'admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeRoleView('resident');
                        if (activeTab === 'admin') onSelectTab('overview');
                      }}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        activeRoleView === 'resident'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      Resident
                    </button>
                  </div>
                </div>
              )}

              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                        active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        {item.icon}
                        {item.label}
                      </span>
                      {item.badge !== undefined && (
                        <span className="font-mono text-xs text-red-500 font-semibold">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-slate-200 space-y-3">
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">{profile.displayName}</p>
                  <p className="text-slate-500">
                    {profile.tower} · Flat {profile.flatNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutResinet()}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
