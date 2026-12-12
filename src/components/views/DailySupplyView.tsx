import React, { useState } from 'react';
import {
  CheckCircle2,
  Milk,
  Newspaper,
  PauseCircle,
  PlayCircle,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { RESINET_IMAGES } from '../../lib/seedData';
import {
  DailySupply,
  FIELD_LIMITS,
  SOCIETY_ID,
  SupplyCategory,
  SupplySchedule,
  TOWERS,
  TowerName,
  UserProfile,
  UserRoleView,
  cleanId,
  formatInr,
} from '../../types/resinet';

interface DailySupplyViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  activeRoleView: UserRoleView;
  supplies: DailySupply[];
}

export const DailySupplyView: React.FC<DailySupplyViewProps> = ({
  profile,
  isAdmin,
  activeRoleView,
  supplies,
}) => {
  const isAdminMode = isAdmin && activeRoleView === 'admin';
  const [categoryFilter, setCategoryFilter] = useState<'all' | SupplyCategory>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const [category, setCategory] = useState<SupplyCategory>('milk');
  const [itemName, setItemName] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState(80);
  const [schedule, setSchedule] = useState<SupplySchedule>('daily');
  const [targetTower, setTargetTower] = useState<TowerName>(profile.tower);
  const [targetFlat, setTargetFlat] = useState(profile.flatNumber);
  const [submitting, setSubmitting] = useState(false);

  const filtered = supplies.filter((s) =>
    categoryFilter === 'all' ? true : s.category === categoryFilter
  );

  const monthlyProjected = filtered
    .filter((s) => s.status !== 'paused')
    .reduce((sum, s) => {
      const days =
        s.schedule === 'daily'
          ? 30
          : s.schedule === 'alternate'
          ? 15
          : s.schedule === 'weekdays'
          ? 22
          : 8;
      return sum + s.quantity * s.unitPrice * days;
    }, 0);

  const handleAddSupply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !vendorName.trim()) return;
    setSubmitting(true);
    const id = `sup-${cleanId()}`;
    try {
      await setDoc(doc(db, 'dailySupplies', id), {
        ownerId: profile.uid,
        societyId: SOCIETY_ID,
        tower: isAdminMode ? targetTower : profile.tower,
        flatNumber: isAdminMode ? targetFlat.trim().toUpperCase() : profile.flatNumber,
        category,
        itemName: itemName.trim().slice(0, FIELD_LIMITS.supplyItemMax),
        vendorName: vendorName.trim().slice(0, FIELD_LIMITS.vendorNameMax),
        quantity: Math.max(1, Math.min(20, Number(quantity) || 1)),
        unitPrice: Math.max(1, Math.min(10000, Number(unitPrice) || 50)),
        schedule,
        status: 'active',
        lastDeliveredDate: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setItemName('');
      setVendorName('');
      setQuantity(1);
      setShowAddForm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `dailySupplies/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePause = async (item: DailySupply) => {
    const nextStatus = item.status === 'paused' ? 'active' : 'paused';
    try {
      await updateDoc(doc(db, 'dailySupplies', item.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `dailySupplies/${item.id}`);
    }
  };

  const handleAdjustQuantity = async (item: DailySupply, delta: number) => {
    const nextQty = Math.max(1, Math.min(20, item.quantity + delta));
    if (nextQty === item.quantity) return;
    try {
      await updateDoc(doc(db, 'dailySupplies', item.id), {
        quantity: nextQty,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `dailySupplies/${item.id}`);
    }
  };

  const handleMarkDelivered = async (item: DailySupply) => {
    if (!isAdmin) return;
    const today = new Date().toISOString().slice(0, 10);
    try {
      await updateDoc(doc(db, 'dailySupplies', item.id), {
        status: 'delivered',
        lastDeliveredDate: today,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `dailySupplies/${item.id}`);
    }
  };

  const handleDelete = async (item: DailySupply) => {
    try {
      await deleteDoc(doc(db, 'dailySupplies', item.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `dailySupplies/${item.id}`);
    }
  };

  const CategoryIcon = ({ cat }: { cat: SupplyCategory }) => {
    if (cat === 'milk') return <Milk className="w-4 h-4 text-emerald-700" />;
    if (cat === 'newspaper') return <Newspaper className="w-4 h-4 text-slate-700" />;
    return <ShoppingBasket className="w-4 h-4 text-amber-600" />;
  };

  return (
    <div className="space-y-6">
      {/* Header + Hero Strip */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-700 mb-1">
              {isAdminMode ? 'Society-Wide Delivery Log' : `Flat ${profile.flatNumber} Doorstep Tracker`}
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Daily Milk, Newspaper &amp; Grocery Supplies
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 max-w-xl">
              Manage recurring morning deliveries, adjust daily quantities, pause when away, or
              reconcile vendor drops across flats.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-6 text-xs text-slate-600">
              <span>
                Active Items:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {filtered.filter((s) => s.status !== 'paused').length}
                </strong>
              </span>
              <span>
                Projected Monthly:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {formatInr(monthlyProjected)}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showAddForm ? 'Close Form' : 'Add Supply Subscription'}
            </button>
          </div>
        </div>
        <div className="lg:col-span-4 h-44 lg:h-auto bg-slate-100">
          <img
            src={RESINET_IMAGES.dailySupply}
            alt="Daily milk, newspaper, and grocery doorstep basket"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Add Supply Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSupply}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900">
            New Doorstep Supply Schedule
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupplyCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="milk">Milk &amp; Dairy</option>
                <option value="newspaper">Newspaper &amp; Magazines</option>
                <option value="groceries">Fresh Groceries</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Item Name</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.supplyItemMax}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="A2 Cow Milk (1L)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Vendor Name</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.vendorNameMax}
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="GreenPasture Dairy"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                max={20}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unit Price (INR)
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                value={unitPrice}
                onChange={(e) => setUnitPrice(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Schedule</label>
              <select
                value={schedule}
                onChange={(e) => setSchedule(e.target.value as SupplySchedule)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="daily">Daily</option>
                <option value="alternate">Alternate Days</option>
                <option value="weekdays">Weekdays Only</option>
                <option value="weekends">Weekends Only</option>
              </select>
            </div>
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
                    maxLength={FIELD_LIMITS.flatNumberMax}
                    value={targetFlat}
                    onChange={(e) => setTargetFlat(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono uppercase"
                  />
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Subscription'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'all', label: 'All Supplies' },
              { id: 'milk', label: 'Milk' },
              { id: 'newspaper', label: 'Newspapers' },
              { id: 'groceries', label: 'Groceries' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                categoryFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Supply Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">No supplies in this category.</p>
            <p className="text-xs text-slate-500">
              Click &ldquo;Add Supply Subscription&rdquo; above to schedule milk, newspapers, or
              groceries.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-5 font-medium">Item &amp; Vendor</th>
                  {isAdminMode && <th className="py-3 px-4 font-medium">Flat</th>}
                  <th className="py-3 px-4 font-medium">Schedule</th>
                  <th className="py-3 px-4 font-medium text-right">Unit Price</th>
                  <th className="py-3 px-4 font-medium text-center">Qty</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <CategoryIcon cat={item.category} />
                        <div>
                          <p className="font-medium text-slate-900">{item.itemName}</p>
                          <p className="text-xs text-slate-500">
                            {item.vendorName}
                            {item.lastDeliveredDate ? ` · Last drop ${item.lastDeliveredDate}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    {isAdminMode && (
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                        {item.tower} · {item.flatNumber}
                      </td>
                    )}
                    <td className="py-3.5 px-4 text-xs text-slate-600 capitalize">
                      {item.schedule}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {formatInr(item.unitPrice)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAdjustQuantity(item, -1)}
                          className="w-7 h-7 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-mono cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-mono text-xs font-semibold w-5 text-center tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustQuantity(item, 1)}
                          className="w-7 h-7 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-mono cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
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
                          : 'Active'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {isAdminMode && item.status !== 'delivered' && (
                          <button
                            type="button"
                            onClick={() => handleMarkDelivered(item)}
                            title="Mark delivered today"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Delivered
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTogglePause(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                        >
                          {item.status === 'paused' ? (
                            <>
                              <PlayCircle className="w-3.5 h-3.5" />
                              Resume
                            </>
                          ) : (
                            <>
                              <PauseCircle className="w-3.5 h-3.5" />
                              Pause
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.itemName}`}
                          onClick={() => handleDelete(item)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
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
