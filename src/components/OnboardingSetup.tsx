import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Building2, ShieldCheck } from 'lucide-react';
import { db, handleFirestoreError, OperationType, signOutResinet } from '../lib/firebase';
import {
  FIELD_LIMITS,
  SOCIETY_ID,
  SOCIETY_NAME,
  TOWERS,
  TowerName,
  UserProfile,
  UserRoleView,
} from '../types/resinet';

interface OnboardingSetupProps {
  firebaseUser: User;
  roleIntent: UserRoleView;
  isVerifiedAdmin: boolean;
  onProfileCreated: (profile: UserProfile) => void;
}

export const OnboardingSetup: React.FC<OnboardingSetupProps> = ({
  firebaseUser,
  roleIntent,
  isVerifiedAdmin,
  onProfileCreated,
}) => {
  const defaultAlias = `Maple-${Math.floor(100 + Math.random() * 899)}`;
  const [displayName, setDisplayName] = useState(
    firebaseUser.displayName || (firebaseUser.phoneNumber ? 'Resident Member' : 'Society Member')
  );
  const [tower, setTower] = useState<TowerName>('Tower A');
  const [flatNumber, setFlatNumber] = useState('A-402');
  const [anonymousAlias, setAnonymousAlias] = useState(defaultAlias);
  const [adminReason, setAdminReason] = useState('Committee Treasurer / Tower Representative');
  const [requestAdminAccess, setRequestAdminAccess] = useState(
    roleIntent === 'admin' && !isVerifiedAdmin
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const authMethod = firebaseUser.phoneNumber ? 'phone' : 'google';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = displayName.trim().slice(0, FIELD_LIMITS.displayNameMax);
    const trimmedFlat = flatNumber.trim().toUpperCase().slice(0, FIELD_LIMITS.flatNumberMax);
    const trimmedAlias = anonymousAlias.trim().slice(0, FIELD_LIMITS.aliasMax);

    if (trimmedName.length < 1 || trimmedFlat.length < 2 || trimmedAlias.length < 3) {
      setError('Please enter your name, flat number, and an anonymous chat alias.');
      return;
    }

    setSaving(true);
    try {
      const profilePayload = {
        uid: firebaseUser.uid,
        displayName: trimmedName,
        email: firebaseUser.email || '',
        phone: firebaseUser.phoneNumber || '',
        authMethod,
        societyId: SOCIETY_ID,
        tower,
        flatNumber: trimmedFlat,
        anonymousAlias: trimmedAlias,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'users', firebaseUser.uid), profilePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
      }

      if (requestAdminAccess && !isVerifiedAdmin && adminReason.trim().length >= 4) {
        try {
          await setDoc(doc(db, 'adminRequests', firebaseUser.uid), {
            uid: firebaseUser.uid,
            displayName: trimmedName,
            flatNumber: trimmedFlat,
            reason: adminReason.trim().slice(0, 240),
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `adminRequests/${firebaseUser.uid}`);
        }
      }

      onProfileCreated({
        uid: firebaseUser.uid,
        displayName: trimmedName,
        email: firebaseUser.email || '',
        phone: firebaseUser.phoneNumber || '',
        authMethod,
        societyId: SOCIETY_ID,
        tower,
        flatNumber: trimmedFlat,
        anonymousAlias: trimmedAlias,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save flat profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-7 sm:p-8">
        <div className="flex items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Complete Flat Registration
              </h1>
              <p className="text-xs text-slate-500">
                {SOCIETY_NAME} · {firebaseUser.email || firebaseUser.phoneNumber}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOutResinet()}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            Sign Out
          </button>
        </div>

        {isVerifiedAdmin && (
          <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              Verified Society Admin credentials detected. Completing registration will open your
              Admin &amp; Resident workspaces.
            </span>
          </div>
        )}

        {error && (
          <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Full Name (Private to you &amp; society admin)
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tower</label>
              <select
                value={tower}
                onChange={(e) => {
                  const nextTower = e.target.value as TowerName;
                  setTower(nextTower);
                  const letter = nextTower.replace('Tower ', '');
                  setFlatNumber(`${letter}-402`);
                }}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {TOWERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Flat Number</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.flatNumberMax}
                value={flatNumber}
                onChange={(e) => setFlatNumber(e.target.value)}
                placeholder="A-402"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Anonymous Chat Alias (Shown in resident chat instead of your name/phone)
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.aliasMax}
              value={anonymousAlias}
              onChange={(e) => setAnonymousAlias(e.target.value)}
              placeholder="Maple-402"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          {!isVerifiedAdmin && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestAdminAccess}
                  onChange={(e) => setRequestAdminAccess(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                Request Society Admin Committee Access
              </label>
              {requestAdminAccess && (
                <input
                  type="text"
                  maxLength={240}
                  value={adminReason}
                  onChange={(e) => setAdminReason(e.target.value)}
                  placeholder="Committee role or verification note"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900"
                />
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 px-4 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? 'Saving Flat Profile...' : 'Enter RESINET Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
