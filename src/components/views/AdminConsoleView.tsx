import React, { useState } from 'react';
import { Check, Plus, ShieldCheck, Users, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  AdminRequest,
  BulkServiceCategory,
  SOCIETY_ID,
  UserProfile,
  cleanId,
  formatInr,
} from '../../types/resinet';

interface AdminConsoleViewProps {
  profile: UserProfile;
  allUsers: UserProfile[];
  adminRequests: AdminRequest[];
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  profile,
  allUsers,
  adminRequests,
}) => {
  const [showBulkForm, setShowBulkForm] = useState(false);
  const [vendorName, setVendorName] = useState('');
  const [serviceTitle, setServiceTitle] = useState('');
  const [category, setCategory] = useState<BulkServiceCategory>('ac_service');
  const [regularPrice, setRegularPrice] = useState(900);
  const [bulkPrice, setBulkPrice] = useState(500);
  const [targetFlats, setTargetFlats] = useState(15);
  const [scheduledDate, setScheduledDate] = useState('2026-12-22');
  const [savingBulk, setSavingBulk] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const pendingRequests = adminRequests.filter((r) => r.status === 'pending');

  const handleApproveAdmin = async (req: AdminRequest) => {
    try {
      const batch = writeBatch(db);
      const userMatch = allUsers.find((u) => u.uid === req.uid);
      batch.set(doc(db, 'admins', req.uid), {
        uid: req.uid,
        email: userMatch?.email || '',
        grantedBy: profile.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'adminRequests', req.uid), {
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setFeedback(`Granted Society Admin privileges to ${req.displayName} (${req.flatNumber}).`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${req.uid}`);
    }
  };

  const handleRejectAdmin = async (req: AdminRequest) => {
    try {
      await updateDoc(doc(db, 'adminRequests', req.uid), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `adminRequests/${req.uid}`);
    }
  };

  const handleCreateBulkService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim() || !serviceTitle.trim()) return;
    setSavingBulk(true);
    const id = `bulk-${cleanId()}`;
    try {
      await setDoc(doc(db, 'bulkServices', id), {
        societyId: SOCIETY_ID,
        vendorName: vendorName.trim().slice(0, 80),
        serviceTitle: serviceTitle.trim().slice(0, 100),
        category,
        regularPrice: Math.max(1, Number(regularPrice) || 500),
        bulkPrice: Math.max(1, Number(bulkPrice) || 350),
        targetFlats: Math.max(1, Number(targetFlats) || 10),
        joinedCount: 0,
        scheduledDate: scheduledDate.trim(),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setVendorName('');
      setServiceTitle('');
      setShowBulkForm(false);
      setFeedback('Published new bulk vendor service campaign to residents.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `bulkServices/${id}`);
    } finally {
      setSavingBulk(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700 mb-1">
            Committee &amp; Credential Controls
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Admin Operations &amp; Resident Directory
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Approve committee admin requests, inspect flat assignments, and launch bulk vendor
            campaigns.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowBulkForm((p) => !p)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Bulk Service Deal
        </button>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      {showBulkForm && (
        <form
          onSubmit={handleCreateBulkService}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900">
            Launch Aggregated Bulk Vendor Service
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Service Title</label>
              <input
                type="text"
                required
                value={serviceTitle}
                onChange={(e) => setServiceTitle(e.target.value)}
                placeholder="Deep AC Jet Wash & Gas Check"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Vendor Name</label>
              <input
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="CoolAir Certified Techs"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BulkServiceCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="ac_service">AC Service</option>
                <option value="car_wash">Car Wash</option>
                <option value="pest_control">Pest Control</option>
                <option value="appliance_repair">Appliance Repair</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Regular Rate ({formatInr(regularPrice)})
              </label>
              <input
                type="number"
                min={1}
                value={regularPrice}
                onChange={(e) => setRegularPrice(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Group Bulk Rate ({formatInr(bulkPrice)})
              </label>
              <input
                type="number"
                min={1}
                value={bulkPrice}
                onChange={(e) => setBulkPrice(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Flats / Date
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={targetFlats}
                  onChange={(e) => setTargetFlats(Number(e.target.value))}
                  className="w-24 px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowBulkForm(false)}
              className="px-4 py-2 text-xs text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingBulk}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg cursor-pointer"
            >
              {savingBulk ? 'Publishing...' : 'Launch Campaign'}
            </button>
          </div>
        </form>
      )}

      {/* Pending Admin Requests */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            Admin Access Requests ({pendingRequests.length})
          </h2>
        </div>
        {pendingRequests.length === 0 ? (
          <p className="p-6 text-xs text-slate-500">No pending committee access requests.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingRequests.map((req) => (
              <div
                key={req.uid}
                className="p-5 px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {req.displayName} · <span className="font-mono">{req.flatNumber}</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{req.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleApproveAdmin(req)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectAdmin(req)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verified Resident Directory */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <Users className="w-4 h-4 text-slate-700" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            Registered Society Flats ({allUsers.length})
          </h2>
        </div>
        {allUsers.length === 0 ? (
          <p className="p-6 text-xs text-slate-500">No resident profiles registered yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-6 font-medium">Resident</th>
                  <th className="py-3 px-4 font-medium">Tower &amp; Flat</th>
                  <th className="py-3 px-4 font-medium">Verification</th>
                  <th className="py-3 px-6 font-medium">Chat Alias</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {allUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6">
                      <p className="font-medium text-slate-900">{u.displayName}</p>
                      <p className="text-xs text-slate-500">{u.email || u.phone}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-800">
                      {u.tower} · {u.flatNumber}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 capitalize">
                      {u.authMethod === 'google' ? 'Google SSO' : 'Phone OTP'}
                    </td>
                    <td className="py-3.5 px-6 text-xs text-slate-500">{u.anonymousAlias}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
