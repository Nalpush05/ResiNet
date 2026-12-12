import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Plus, Receipt } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  BillCategory,
  BillStatus,
  FIELD_LIMITS,
  FlatBill,
  PaymentMethod,
  SOCIETY_ID,
  TOWERS,
  TowerName,
  UserProfile,
  UserRoleView,
  cleanId,
  formatInr,
} from '../../types/resinet';

interface BillsDuesViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  activeRoleView: UserRoleView;
  bills: FlatBill[];
  allUsers: UserProfile[];
}

export const BillsDuesView: React.FC<BillsDuesViewProps> = ({
  profile,
  isAdmin,
  activeRoleView,
  bills,
  allUsers,
}) => {
  const isAdminMode = isAdmin && activeRoleView === 'admin';
  const [statusFilter, setStatusFilter] = useState<'all' | BillStatus>('all');
  const [payingBill, setPayingBill] = useState<FlatBill | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [processingPay, setProcessingPay] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [targetUid, setTargetUid] = useState(profile.uid);
  const [targetTower, setTargetTower] = useState<TowerName>(profile.tower);
  const [targetFlat, setTargetFlat] = useState(profile.flatNumber);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BillCategory>('maintenance');
  const [billingMonth, setBillingMonth] = useState('2026-12');
  const [amount, setAmount] = useState(4200);
  const [dueDate, setDueDate] = useState('2026-12-25');
  const [creating, setCreating] = useState(false);

  const filtered = bills.filter((b) =>
    statusFilter === 'all' ? true : b.status === statusFilter
  );

  const totalPending = bills
    .filter((b) => b.status === 'pending' || b.status === 'overdue')
    .reduce((sum, b) => sum + b.amount, 0);
  const totalPaid = bills
    .filter((b) => b.status === 'paid')
    .reduce((sum, b) => sum + b.amount, 0);

  const handleConfirmPayment = async () => {
    if (!payingBill) return;
    setProcessingPay(true);
    try {
      await updateDoc(doc(db, 'bills', payingBill.id), {
        status: 'paid',
        paidAt: new Date().toISOString().slice(0, 10),
        paymentMethod,
        updatedAt: serverTimestamp(),
      });
      setPayingBill(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bills/${payingBill.id}`);
    } finally {
      setProcessingPay(false);
    }
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    const id = `bill-${cleanId()}`;
    try {
      await setDoc(doc(db, 'bills', id), {
        residentUid: isAdminMode ? targetUid : profile.uid,
        societyId: SOCIETY_ID,
        tower: isAdminMode ? targetTower : profile.tower,
        flatNumber: isAdminMode ? targetFlat.trim().toUpperCase() : profile.flatNumber,
        title: title.trim().slice(0, FIELD_LIMITS.billTitleMax),
        category,
        billingMonth: billingMonth.trim(),
        amount: Math.max(1, Math.min(500000, Number(amount) || 1000)),
        dueDate: dueDate.trim(),
        status: 'pending',
        paidAt: '',
        paymentMethod: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setShowCreateForm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `bills/${id}`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Totals */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-emerald-700 mb-1">
            {isAdminMode ? 'Society Billing & Dues Ledger' : `Flat ${profile.flatNumber} Ledger`}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Flats Bill Payments &amp; Maintenance Dues
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review monthly maintenance charges, utility bills, and consolidated supply dues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs text-slate-500">Outstanding Dues</p>
            <p className="font-mono text-xl font-semibold text-red-600 tabular-nums">
              {formatInr(totalPending)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Paid Total</p>
            <p className="font-mono text-xl font-semibold text-emerald-700 tabular-nums">
              {formatInr(totalPaid)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((p) => !p)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {isAdminMode ? 'Issue Flat Bill' : 'Log Supply / Flat Bill'}
          </button>
        </div>
      </div>

      {/* Create Bill Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateBill}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900">
            {isAdminMode ? 'Issue Maintenance or Utility Invoice' : 'Add Pending Flat Bill'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {isAdminMode && allUsers.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Resident Account
                </label>
                <select
                  value={targetUid}
                  onChange={(e) => {
                    const selected = allUsers.find((u) => u.uid === e.target.value);
                    setTargetUid(e.target.value);
                    if (selected) {
                      setTargetTower(selected.tower);
                      setTargetFlat(selected.flatNumber);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  {allUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.flatNumber} · {u.displayName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {isAdminMode && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tower</label>
                  <select
                    value={targetTower}
                    onChange={(e) => setTargetTower(e.target.value as TowerName)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    {TOWERS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Flat Number
                  </label>
                  <input
                    type="text"
                    required
                    value={targetFlat}
                    onChange={(e) => setTargetFlat(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono uppercase"
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bill Title</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.billTitleMax}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="December 2026 Society Maintenance"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BillCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="maintenance">Maintenance</option>
                <option value="water">Water Supply</option>
                <option value="electricity">Common / DG Backup</option>
                <option value="supply_dues">Milk &amp; Paper Dues</option>
                <option value="clubhouse">Clubhouse &amp; Amenities</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Amount (INR)
              </label>
              <input
                type="number"
                min={1}
                max={500000}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Billing Month
              </label>
              <input
                type="text"
                required
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              {creating ? 'Creating Invoice...' : 'Create Invoice'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(
          [
            { id: 'all', label: 'All Bills' },
            { id: 'pending', label: 'Pending' },
            { id: 'overdue', label: 'Overdue' },
            { id: 'paid', label: 'Paid Receipts' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Bills Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">No bills match this filter.</p>
            <p className="text-xs text-slate-500">
              All clear on your maintenance and utility dues.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-5 font-medium">Invoice Details</th>
                  {isAdminMode && <th className="py-3 px-4 font-medium">Flat</th>}
                  <th className="py-3 px-4 font-medium">Due Date</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-slate-900">{bill.title}</p>
                      <p className="text-xs text-slate-500 capitalize">
                        {bill.category.replace('_', ' ')} · Month {bill.billingMonth}
                      </p>
                    </td>
                    {isAdminMode && (
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                        {bill.tower} · {bill.flatNumber}
                      </td>
                    )}
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                      {bill.dueDate}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatInr(bill.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      {bill.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Paid ({bill.paymentMethod || 'UPI'})
                        </span>
                      ) : bill.status === 'overdue' ? (
                        <span className="text-red-600 font-semibold">Overdue</span>
                      ) : (
                        <span className="text-amber-700">Pending</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      {bill.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-mono">
                          <Receipt className="w-3.5 h-3.5" />
                          {bill.paidAt}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPayingBill(bill)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Pay Now
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Confirmation Modal */}
      {payingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-emerald-700">Flat {payingBill.flatNumber}</p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-1">
                Pay {payingBill.title}
              </h3>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-2">
                {formatInr(payingBill.amount)}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">Payment Method</label>
              <div className="grid grid-cols-3 gap-2">
                {(['UPI', 'Card', 'NetBanking'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      paymentMethod === method
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPayingBill(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingPay}
                onClick={handleConfirmPayment}
                className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
              >
                {processingPay ? 'Recording Payment...' : `Confirm ${paymentMethod} Payment`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
