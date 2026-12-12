import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  Building2,
  CreditCard,
  Database,
  Milk,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  RESINET_IMAGES,
  seedAdminSocietyData,
  seedResidentSampleData,
  selectNearestAndBackupGuards,
} from '../../lib/seedData';
import {
  BulkService,
  DailySupply,
  FlatBill,
  FlatListing,
  GuardStation,
  SocietyNotice,
  SosAlert,
  UserProfile,
  UserRoleView,
  formatInr,
} from '../../types/resinet';
import { WorkspaceTab } from '../AppShell';

interface DashboardOverviewProps {
  profile: UserProfile;
  isAdmin: boolean;
  activeRoleView: UserRoleView;
  supplies: DailySupply[];
  bills: FlatBill[];
  notices: SocietyNotice[];
  listings: FlatListing[];
  guards: GuardStation[];
  sosAlerts: SosAlert[];
  bulkServices: BulkService[];
  onNavigate: (tab: WorkspaceTab) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  profile,
  isAdmin,
  activeRoleView,
  supplies,
  bills,
  notices,
  listings,
  guards,
  sosAlerts,
  bulkServices,
  onNavigate,
}) => {
  const [seeding, setSeeding] = useState(false);
  const [seedDoneMsg, setSeedDoneMsg] = useState<string | null>(null);

  const isAdminMode = isAdmin && activeRoleView === 'admin';

  const activeSupplies = supplies.filter((s) => s.status !== 'paused');
  const pendingBills = bills.filter((b) => b.status === 'pending' || b.status === 'overdue');
  const pendingAmount = pendingBills.reduce((acc, b) => acc + b.amount, 0);
  const collectedAmount = bills
    .filter((b) => b.status === 'paid')
    .reduce((acc, b) => acc + b.amount, 0);
  const relevantNotices = notices
    .filter((n) => n.targetTower === 'All Towers' || n.targetTower === profile.tower)
    .slice(0, 3);
  const openSos = sosAlerts.filter((a) => a.status !== 'resolved');
  const { nearest, backup } = selectNearestAndBackupGuards(profile.tower, guards);

  const handleLoadResidentSample = async () => {
    setSeeding(true);
    setSeedDoneMsg(null);
    try {
      await seedResidentSampleData(profile);
      setSeedDoneMsg('Sample daily milk, newspaper, grocery schedules, and flat dues loaded.');
    } finally {
      setSeeding(false);
    }
  };

  const handleInitSocietyData = async () => {
    setSeeding(true);
    setSeedDoneMsg(null);
    try {
      await seedAdminSocietyData(profile);
      await seedResidentSampleData(profile);
      setSeedDoneMsg(
        'Oakwood Residences guards, notices, bulk vendor deals, flat listings, and sample flat data initialized.'
      );
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-emerald-700">
            {isAdminMode
              ? 'Society Administrator Console'
              : `${profile.tower} · Flat ${profile.flatNumber}`}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {isAdminMode
              ? `Welcome back, ${profile.displayName}`
              : `Good morning, ${profile.displayName}`}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {isAdminMode
              ? 'Monitor society-wide daily milk, paper, and grocery deliveries, maintenance collections, live guard posts, and incoming SOS alerts.'
              : 'Track your morning deliveries, pay maintenance dues, coordinate privately with neighbors, or alert your nearest tower guard in one tap.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isAdminMode ? (
            <button
              type="button"
              disabled={seeding}
              onClick={handleInitSocietyData}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Initializing Society...' : 'Initialize Society Sample Data'}
            </button>
          ) : (
            supplies.length === 0 &&
            bills.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleLoadResidentSample}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {seeding ? 'Loading Sample Data...' : 'Load Sample Flat Schedule & Bills'}
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => onNavigate('sos')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4" />
            Trigger Guard SOS
          </button>
        </div>
      </div>

      {seedDoneMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
          {seedDoneMsg}
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <button
          type="button"
          onClick={() => onNavigate('supplies')}
          className="p-6 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{isAdminMode ? 'Tracked Flat Supplies' : 'Active Daily Supplies'}</span>
            <Milk className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {activeSupplies.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {supplies.filter((s) => s.status === 'delivered').length} marked delivered today
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('bills')}
          className="p-6 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{isAdminMode ? 'Pending Society Dues' : 'Your Pending Dues'}</span>
            <CreditCard className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatInr(pendingAmount)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {pendingBills.length} open invoice{pendingBills.length === 1 ? '' : 's'}
            {isAdminMode ? ` · ${formatInr(collectedAmount)} collected` : ''}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sos')}
          className="p-6 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Nearest Guard Post</span>
            <ShieldAlert className="w-4 h-4 text-red-600" />
          </div>
          <p className="font-mono text-lg font-semibold text-slate-900 truncate">
            {nearest.post}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {nearest.name} · ~{nearest.responseTimeSec}s · {openSos.length} active SOS
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('marketplace')}
          className="p-6 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Buy / Sell &amp; Bulk Deals</span>
            <Building2 className="w-4 h-4 text-slate-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {listings.filter((l) => l.status !== 'closed').length} Flats
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {bulkServices.filter((b) => b.status === 'open').length} bulk vendor group offers
          </p>
        </button>
      </div>

      {/* Main Split: Daily Supply Preview + Tower Notices & Guard Routing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Morning Supply & Dues Summary */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Daily Doorstep Supply Schedule
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Milk, newspapers, and groceries tracked for {isAdminMode ? 'all flats' : profile.flatNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('supplies')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
            >
              Manage Supplies
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {supplies.length === 0 ? (
            <div className="py-10 text-center space-y-3 border-t border-slate-100">
              <p className="text-sm font-medium text-slate-700">
                No daily supply subscriptions configured yet.
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Add your morning milk, newspaper, or grocery delivery—or load sample schedules to
                test pause and delivery tracking.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('supplies')}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Add Daily Supply
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-slate-100">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-500">
                    <th className="py-3 font-medium">Item</th>
                    <th className="py-3 font-medium">Category</th>
                    {isAdminMode && <th className="py-3 font-medium">Flat</th>}
                    <th className="py-3 font-medium text-right">Qty</th>
                    <th className="py-3 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {supplies.slice(0, 5).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">{item.itemName}</p>
                        <p className="text-xs text-slate-500">
                          {item.vendorName} · {item.schedule}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-600 capitalize">
                        {item.category}
                      </td>
                      {isAdminMode && (
                        <td className="py-3 pr-3 font-mono text-xs text-slate-700">
                          {item.flatNumber}
                        </td>
                      )}
                      <td className="py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-3 text-right text-xs font-medium">
                        <span
                          className={
                            item.status === 'delivered'
                              ? 'text-emerald-700'
                              : item.status === 'paused'
                              ? 'text-amber-600'
                              : 'text-slate-700'
                          }
                        >
                          {item.status === 'delivered'
                            ? 'Delivered'
                            : item.status === 'paused'
                            ? 'Paused'
                            : 'Scheduled'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Tower Notices & Direct Guard Fallback */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-slate-700" />
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Tower Digital Notices
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('community')}
                className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>

            {relevantNotices.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 border-t border-slate-100">
                No notices posted for {profile.tower} yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {relevantNotices.map((notice) => (
                  <div key={notice.id} className="py-3.5 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className={
                          notice.priority === 'urgent'
                            ? 'font-semibold text-red-600'
                            : notice.priority === 'important'
                            ? 'font-semibold text-amber-700'
                            : 'text-slate-600'
                        }
                      >
                        {notice.priority.toUpperCase()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{notice.targetTower}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                    <p className="text-xs text-slate-600 line-clamp-2">{notice.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Nearest Guard Routing Visual Card */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="h-36 bg-slate-100 relative">
              <img
                src={RESINET_IMAGES.guardStation}
                alt="Nearest security guard station"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-xs text-emerald-300 font-medium">
                  Direct SOS Routing · {profile.tower}
                </p>
                <p className="text-sm font-semibold">
                  Primary: {nearest.name} ({nearest.post})
                </p>
              </div>
            </div>
            <div className="p-4 flex items-center justify-between gap-4 text-xs">
              <span className="text-slate-600">
                Fallback guard: <strong className="text-slate-900">{backup.name}</strong>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('sos')}
                className="font-semibold text-red-600 hover:text-red-700 whitespace-nowrap cursor-pointer"
              >
                Open SOS Desk →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
