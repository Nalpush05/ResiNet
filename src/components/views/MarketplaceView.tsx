import React, { useState } from 'react';
import { Building2, MessageCircle, Plus, Trash2 } from 'lucide-react';
import {
  deleteDoc,
  doc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { RESINET_IMAGES } from '../../lib/seedData';
import {
  BhkType,
  FIELD_LIMITS,
  FlatListing,
  ListingImageKey,
  ListingType,
  SOCIETY_ID,
  TOWERS,
  TowerName,
  UserProfile,
  cleanId,
  formatInr,
} from '../../types/resinet';

interface MarketplaceViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  listings: FlatListing[];
}

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  profile,
  isAdmin,
  listings,
}) => {
  const [filterType, setFilterType] = useState<'all' | ListingType>('all');
  const [showPostForm, setShowPostForm] = useState(false);

  const [listingType, setListingType] = useState<ListingType>('sell');
  const [title, setTitle] = useState('');
  const [tower, setTower] = useState<TowerName>(profile.tower);
  const [flatNumber, setFlatNumber] = useState(profile.flatNumber);
  const [bhk, setBhk] = useState<BhkType>('3BHK');
  const [areaSqFt, setAreaSqFt] = useState(1650);
  const [priceInr, setPriceInr] = useState(16500000);
  const [floor, setFloor] = useState(6);
  const [facing, setFacing] = useState('East Facing');
  const [description, setDescription] = useState('');
  const [imageKey, setImageKey] = useState<ListingImageKey>('flat_3bhk');
  const [submitting, setSubmitting] = useState(false);

  const [inquiryTarget, setInquiryTarget] = useState<FlatListing | null>(null);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [offeredPrice, setOfferedPrice] = useState(0);
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<string | null>(null);

  const filtered = listings.filter((l) =>
    filterType === 'all' ? true : l.listingType === filterType
  );

  const resolveImageSrc = (key: ListingImageKey) => {
    if (key === 'flat_3bhk') return RESINET_IMAGES.flat3bhk;
    if (key === 'flat_2bhk') return RESINET_IMAGES.flat2bhk;
    return RESINET_IMAGES.welcomeHero;
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 4 || description.trim().length < 10) return;
    setSubmitting(true);
    const id = `lst-${cleanId()}`;
    try {
      await setDoc(doc(db, 'listings', id), {
        sellerUid: profile.uid,
        societyId: SOCIETY_ID,
        tower,
        flatNumber: flatNumber.trim().toUpperCase().slice(0, FIELD_LIMITS.flatNumberMax),
        listingType,
        title: title.trim().slice(0, FIELD_LIMITS.listingTitleMax),
        bhk,
        areaSqFt: Math.max(200, Math.min(15000, Number(areaSqFt) || 1200)),
        priceInr: Math.max(5000, Math.min(500000000, Number(priceInr) || 100000)),
        floor: Math.max(0, Math.min(99, Number(floor) || 1)),
        facing: facing.trim().slice(0, 30) || 'East',
        description: description.trim().slice(0, FIELD_LIMITS.listingDescMax),
        imageKey,
        status: 'available',
        inquiryCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setDescription('');
      setShowPostForm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `listings/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryTarget || inquiryMessage.trim().length < 4) return;
    setSendingInquiry(true);
    const inquiryId = `inq-${cleanId()}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'listings', inquiryTarget.id, 'inquiries', inquiryId), {
        buyerUid: profile.uid,
        buyerFlat: `${profile.tower} · ${profile.flatNumber}`,
        message: inquiryMessage.trim().slice(0, FIELD_LIMITS.inquiryMsgMax),
        offeredPrice: Math.max(0, Number(offeredPrice) || inquiryTarget.priceInr),
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'listings', inquiryTarget.id), {
        inquiryCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setInquiryFeedback(
        `Inquiry sent for ${inquiryTarget.flatNumber}. Your message has been logged privately.`
      );
      setInquiryMessage('');
      setInquiryTarget(null);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `listings/${inquiryTarget.id}/inquiries/${inquiryId}`
      );
    } finally {
      setSendingInquiry(false);
    }
  };

  const handleToggleClosed = async (item: FlatListing) => {
    const nextStatus = item.status === 'closed' ? 'available' : 'closed';
    try {
      await updateDoc(doc(db, 'listings', item.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `listings/${item.id}`);
    }
  };

  const handleDelete = async (item: FlatListing) => {
    try {
      await deleteDoc(doc(db, 'listings', item.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `listings/${item.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700 mb-1">
            Zero-Brokerage Society Exchange
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Flat Buy, Sell &amp; Rental Board
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Verified resident-to-resident flat listings and buyer requests inside Oakwood
            Residences.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPostForm((p) => !p)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {showPostForm ? 'Close Form' : 'Post Flat Listing'}
        </button>
      </div>

      {inquiryFeedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
          {inquiryFeedback}
        </div>
      )}

      {showPostForm && (
        <form
          onSubmit={handleCreateListing}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900">
            Create Verified Flat Listing
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Listing Type</label>
              <select
                value={listingType}
                onChange={(e) => setListingType(e.target.value as ListingType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="sell">Flat For Sale</option>
                <option value="rent">Flat For Rent</option>
                <option value="buy_request">Looking to Buy</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Headline Title
              </label>
              <input
                type="text"
                required
                minLength={4}
                maxLength={FIELD_LIMITS.listingTitleMax}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Corner 3BHK with Park Balcony"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Configuration</label>
              <select
                value={bhk}
                onChange={(e) => setBhk(e.target.value as BhkType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="1BHK">1BHK</option>
                <option value="2BHK">2BHK</option>
                <option value="3BHK">3BHK</option>
                <option value="4BHK">4BHK</option>
                <option value="Penthouse">Penthouse</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tower</label>
              <select
                value={tower}
                onChange={(e) => setTower(e.target.value as TowerName)}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Flat Number</label>
              <input
                type="text"
                required
                value={flatNumber}
                onChange={(e) => setFlatNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {listingType === 'rent' ? 'Monthly Rent (INR)' : 'Asking Price (INR)'}
              </label>
              <input
                type="number"
                min={5000}
                value={priceInr}
                onChange={(e) => setPriceInr(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Carpet / Super Area (sq ft)
              </label>
              <input
                type="number"
                min={200}
                value={areaSqFt}
                onChange={(e) => setAreaSqFt(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Floor</label>
              <input
                type="number"
                min={0}
                max={99}
                value={floor}
                onChange={(e) => setFloor(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Facing</label>
              <input
                type="text"
                required
                value={facing}
                onChange={(e) => setFacing(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Interior Preview
              </label>
              <select
                value={imageKey}
                onChange={(e) => setImageKey(e.target.value as ListingImageKey)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="flat_3bhk">Bright Living &amp; Balcony</option>
                <option value="flat_2bhk">Modern Travertine Kitchen</option>
                <option value="community">Society Courtyard View</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Description (min 10 chars)
              </label>
              <textarea
                rows={2}
                required
                minLength={10}
                maxLength={FIELD_LIMITS.listingDescMax}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Parking slots, sunlight, furnishing status, and preferred handover date..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowPostForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish Listing'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(
          [
            { id: 'all', label: 'All Flats' },
            { id: 'sell', label: 'For Sale' },
            { id: 'rent', label: 'For Rent' },
            { id: 'buy_request', label: 'Buy Requests' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterType(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filterType === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Listings Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-800">No listings in this category yet.</p>
          <p className="text-xs text-slate-500">
            Post a flat for sale, rental availability, or a buyer request directly to neighbors.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((item) => {
            const isOwner = item.sellerUid === profile.uid;
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                  <img
                    src={resolveImageSrc(item.imageKey)}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 text-white flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs text-emerald-300 font-medium">
                        {item.listingType === 'sell'
                          ? 'For Sale'
                          : item.listingType === 'rent'
                          ? 'For Rent'
                          : 'Buy Request'}{' '}
                        · {item.tower} · Flat {item.flatNumber}
                      </p>
                      <p className="font-mono text-xl font-bold tabular-nums mt-0.5">
                        {formatInr(item.priceInr)}
                        {item.listingType === 'rent' ? ' / mo' : ''}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-200 capitalize">
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{item.bhk}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.areaSqFt} sq ft</span>
                      <span aria-hidden="true">·</span>
                      <span>Floor {item.floor}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.facing}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {item.inquiryCount} inquir{item.inquiryCount === 1 ? 'y' : 'ies'}
                    </span>

                    <div className="flex items-center gap-2">
                      {(isOwner || isAdmin) && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleClosed(item)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                          >
                            {item.status === 'closed' ? 'Reopen' : 'Mark Closed'}
                          </button>
                          <button
                            type="button"
                            aria-label="Delete listing"
                            onClick={() => handleDelete(item)}
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      {item.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => {
                            setInquiryTarget(item);
                            setOfferedPrice(item.priceInr);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Send Inquiry
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inquiry Modal */}
      {inquiryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50">
          <form
            onSubmit={handleSubmitInquiry}
            className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div>
              <p className="text-xs font-medium text-emerald-700">
                {inquiryTarget.tower} · Flat {inquiryTarget.flatNumber}
              </p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-1">
                Inquire About {inquiryTarget.bhk} Listing
              </h3>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Offered Price / Budget (INR)
              </label>
              <input
                type="number"
                min={0}
                value={offeredPrice}
                onChange={(e) => setOfferedPrice(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Message to Owner
              </label>
              <textarea
                rows={3}
                required
                minLength={4}
                maxLength={FIELD_LIMITS.inquiryMsgMax}
                value={inquiryMessage}
                onChange={(e) => setInquiryMessage(e.target.value)}
                placeholder="Interested in scheduling a flat visit this weekend..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setInquiryTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingInquiry}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                {sendingInquiry ? 'Sending...' : 'Send Verified Inquiry'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
