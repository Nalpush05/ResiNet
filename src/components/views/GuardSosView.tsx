import React, { useState } from 'react';
import {
  AlertOctagon,
  ArrowUpRight,
  CheckCircle2,
  Flame,
  HeartPulse,
  Lock,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  DEFAULT_GUARD_STATIONS,
  RESINET_IMAGES,
  selectNearestAndBackupGuards,
} from '../../lib/seedData';
import {
  FIELD_LIMITS,
  GuardStation,
  SOCIETY_ID,
  SosAlert,
  SosAlertType,
  SosStatus,
  UserProfile,
  UserRoleView,
  cleanId,
} from '../../types/resinet';

interface GuardSosViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  activeRoleView: UserRoleView;
  guards: GuardStation[];
  sosAlerts: SosAlert[];
}

const ALERT_TYPES: { id: SosAlertType; label: string; icon: React.ReactNode }[] = [
  { id: 'medical', label: 'Medical Emergency', icon: <HeartPulse className="w-4 h-4" /> },
  { id: 'security', label: 'Intrusion / Security', icon: <Lock className="w-4 h-4" /> },
  { id: 'fire', label: 'Fire / Smoke', icon: <Flame className="w-4 h-4" /> },
  { id: 'lift_stuck', label: 'Elevator Stuck', icon: <AlertOctagon className="w-4 h-4" /> },
  {
    id: 'suspicious_activity',
    label: 'Suspicious Activity',
    icon: <ShieldAlert className="w-4 h-4" />,
  },
];

export const GuardSosView: React.FC<GuardSosViewProps> = ({
  profile,
  isAdmin,
  activeRoleView,
  guards,
  sosAlerts,
}) => {
  const isAdminMode = isAdmin && activeRoleView === 'admin';
  const activeStations = guards.length > 0 ? guards : DEFAULT_GUARD_STATIONS;
  const { nearest, backup } = selectNearestAndBackupGuards(profile.tower, activeStations);

  const [alertType, setAlertType] = useState<SosAlertType>('security');
  const [note, setNote] = useState('');
  const [sendingSos, setSendingSos] = useState(false);

  const handleTriggerSos = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingSos(true);
    const id = `sos-${cleanId()}`;
    try {
      await setDoc(doc(db, 'sosAlerts', id), {
        reporterUid: profile.uid,
        societyId: SOCIETY_ID,
        tower: profile.tower,
        flatNumber: profile.flatNumber,
        alertType,
        note: note.trim().slice(0, FIELD_LIMITS.sosNoteMax),
        nearestGuardId: nearest.id,
        nearestGuardName: nearest.name,
        backupGuardId: backup.id,
        backupGuardName: backup.name,
        escalatedToBackup: false,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNote('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `sosAlerts/${id}`);
    } finally {
      setSendingSos(false);
    }
  };

  const handleEscalateToBackup = async (alert: SosAlert) => {
    try {
      await updateDoc(doc(db, 'sosAlerts', alert.id), {
        escalatedToBackup: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sosAlerts/${alert.id}`);
    }
  };

  const handleUpdateAlertStatus = async (alert: SosAlert, status: SosStatus) => {
    try {
      await updateDoc(doc(db, 'sosAlerts', alert.id), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sosAlerts/${alert.id}`);
    }
  };

  const handleToggleGuardStatus = async (
    guard: GuardStation,
    nextStatus: GuardStation['status']
  ) => {
    if (!isAdmin) return;
    try {
      await setDoc(doc(db, 'guards', guard.id), {
        societyId: SOCIETY_ID,
        name: guard.name,
        post: guard.post,
        primaryTower: guard.primaryTower,
        status: nextStatus,
        responseTimeSec: guard.responseTimeSec,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `guards/${guard.id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Direct Guard Routing Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs font-semibold text-red-600 mb-1">
              Direct Nearest-Guard Routing · Zero Committee Relay
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Nearest Guard SOS Alert
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Alerts route straight to{' '}
              <strong className="text-slate-900">
                {nearest.name} ({nearest.post})
              </strong>{' '}
              with automatic fallback escalation to{' '}
              <strong className="text-slate-900">
                {backup.name} ({backup.post})
              </strong>
              .
            </p>
          </div>

          <form onSubmit={handleTriggerSos} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALERT_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAlertType(t.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    alertType === t.id
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.icon}
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Optional Location / Emergency Note ({profile.tower} · Flat {profile.flatNumber})
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.sosNoteMax}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Lobby lift stopped on 4th floor / Urgent medical help needed"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              />
            </div>

            <button
              type="submit"
              disabled={sendingSos}
              className="w-full py-3.5 px-5 flex items-center justify-center gap-2.5 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-5 h-5" />
              {sendingSos
                ? 'Dispatching Alert...'
                : `Send Direct SOS to ${nearest.name} (${nearest.post})`}
            </button>
          </form>
        </div>

        {/* Right: Gatehouse Visual + Live Guard Posts */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="h-44 bg-slate-100 relative">
            <img
              src={RESINET_IMAGES.guardStation}
              alt="Oakwood Residences Main Gate Guard Station"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
            <div className="absolute bottom-3 left-5 right-5 text-white">
              <p className="text-xs text-emerald-300 font-medium">Live Guard Station Network</p>
              <p className="text-sm font-semibold">
                {activeStations.filter((g) => g.status === 'online').length} of{' '}
                {activeStations.length} Guard Posts Online
              </p>
            </div>
          </div>

          <div className="p-5 divide-y divide-slate-100 flex-1">
            {activeStations.map((guard) => (
              <div key={guard.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{guard.name}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {guard.post} · {guard.primaryTower} ·{' '}
                    <span className="font-mono tabular-nums">{guard.responseTimeSec}s</span>
                  </p>
                </div>
                {isAdminMode ? (
                  <select
                    aria-label={`Status for ${guard.name}`}
                    value={guard.status}
                    onChange={(e) =>
                      handleToggleGuardStatus(guard, e.target.value as GuardStation['status'])
                    }
                    className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md bg-slate-50"
                  >
                    <option value="online">Online</option>
                    <option value="busy">Busy</option>
                    <option value="offline">Offline</option>
                  </select>
                ) : (
                  <span
                    className={`text-xs font-semibold capitalize ${
                      guard.status === 'online'
                        ? 'text-emerald-700'
                        : guard.status === 'busy'
                        ? 'text-amber-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {guard.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SOS Dispatch History & Active Alerts */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {isAdminMode ? 'Society SOS Dispatch Log' : 'Your Flat SOS Alerts'}
            </h2>
            <p className="text-xs text-slate-500">
              Track guard acknowledgement or escalate immediately to the backup guard station.
            </p>
          </div>
        </div>

        {sosAlerts.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <Radio className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">No SOS alerts triggered.</p>
            <p className="text-xs text-slate-500">
              Your flat is directly linked to {nearest.post} with backup routing to {backup.post}.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sosAlerts.map((alert) => (
              <div
                key={alert.id}
                className="p-5 sm:px-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-semibold uppercase ${
                        alert.status === 'resolved'
                          ? 'text-emerald-700'
                          : alert.status === 'dispatched'
                          ? 'text-amber-700'
                          : 'text-red-600'
                      }`}
                    >
                      {alert.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {alert.tower} · {alert.flatNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize text-slate-600">
                      {alert.alertType.replace('_', ' ')}
                    </span>
                    {alert.escalatedToBackup && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-red-700">
                          Escalated to Backup ({alert.backupGuardName})
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-slate-800">
                    {alert.note || 'Immediate assistance requested at flat.'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Primary Guard: {alert.nearestGuardName} · Backup Guard: {alert.backupGuardName}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {alert.status !== 'resolved' && !alert.escalatedToBackup && (
                    <button
                      type="button"
                      onClick={() => handleEscalateToBackup(alert)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      Escalate to Backup
                    </button>
                  )}
                  {isAdminMode && alert.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => handleUpdateAlertStatus(alert, 'dispatched')}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                    >
                      Dispatch Guard
                    </button>
                  )}
                  {alert.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => handleUpdateAlertStatus(alert, 'resolved')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
