import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  Wrench,
} from 'lucide-react';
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
import {
  BulkService,
  ChatChannel,
  ChatMessage,
  FIELD_LIMITS,
  LostFoundItem,
  NoticeCategory,
  NoticePriority,
  SOCIETY_ID,
  SocietyNotice,
  TARGET_TOWERS,
  TargetTowerName,
  UserProfile,
  UserRoleView,
  cleanId,
  formatInr,
} from '../../types/resinet';

interface CommunityHubViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  activeRoleView: UserRoleView;
  chatMessages: ChatMessage[];
  notices: SocietyNotice[];
  bulkServices: BulkService[];
  lostFoundItems: LostFoundItem[];
}

export const CommunityHubView: React.FC<CommunityHubViewProps> = ({
  profile,
  isAdmin,
  activeRoleView,
  chatMessages,
  notices,
  bulkServices,
  lostFoundItems,
}) => {
  const isAdminMode = isAdmin && activeRoleView === 'admin';
  const [subTab, setSubTab] = useState<'chat' | 'notices' | 'bulk' | 'lostfound'>('chat');

  // Chat state
  const [channel, setChannel] = useState<ChatChannel>('general');
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  // Notice state
  const [noticeTowerFilter, setNoticeTowerFilter] = useState<TargetTowerName>('All Towers');
  const [showNoticeForm, setShowNoticeForm] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeTower, setNoticeTower] = useState<TargetTowerName>('All Towers');
  const [noticePriority, setNoticePriority] = useState<NoticePriority>('normal');
  const [noticeCategory, setNoticeCategory] = useState<NoticeCategory>('general');

  // Lost & Found state
  const [showLostForm, setShowLostForm] = useState(false);
  const [lfKind, setLfKind] = useState<'lost' | 'found'>('found');
  const [lfTitle, setLfTitle] = useState('');
  const [lfLocation, setLfLocation] = useState('');
  const [lfDescription, setLfDescription] = useState('');
  const [lfContact, setLfContact] = useState('Main Gate Security Desk');

  // Bulk service join tracking
  const [joinedServiceIds, setJoinedServiceIds] = useState<Record<string, boolean>>({});
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  const visibleMessages = chatMessages.filter((m) =>
    channel === 'tower' ? m.channel === 'tower' && m.tower === profile.tower : m.channel === channel
  );

  const visibleNotices = notices.filter((n) =>
    noticeTowerFilter === 'All Towers' ? true : n.targetTower === noticeTowerFilter || n.targetTower === 'All Towers'
  );

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setSendingChat(true);
    const id = `msg-${cleanId()}`;
    try {
      await setDoc(doc(db, 'chatMessages', id), {
        senderUid: profile.uid,
        societyId: SOCIETY_ID,
        tower: profile.tower,
        anonymousAlias: profile.anonymousAlias,
        channel,
        body: chatText.trim().slice(0, FIELD_LIMITS.chatBodyMax),
        createdAt: serverTimestamp(),
      });
      setChatText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `chatMessages/${id}`);
    } finally {
      setSendingChat(false);
    }
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || noticeTitle.trim().length < 3 || noticeBody.trim().length < 5) return;
    const id = `ntc-${cleanId()}`;
    try {
      await setDoc(doc(db, 'notices', id), {
        authorUid: profile.uid,
        societyId: SOCIETY_ID,
        targetTower: noticeTower,
        priority: noticePriority,
        category: noticeCategory,
        title: noticeTitle.trim().slice(0, FIELD_LIMITS.noticeTitleMax),
        body: noticeBody.trim().slice(0, FIELD_LIMITS.noticeBodyMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNoticeTitle('');
      setNoticeBody('');
      setShowNoticeForm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `notices/${id}`);
    }
  };

  const handleJoinBulkService = async (service: BulkService) => {
    setBulkFeedback(null);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'bulkServices', service.id, 'bookings', profile.uid), {
        uid: profile.uid,
        tower: profile.tower,
        flatNumber: profile.flatNumber,
        slotTime: 'Morning 10:00 AM',
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'bulkServices', service.id), {
        joinedCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setJoinedServiceIds((prev) => ({ ...prev, [service.id]: true }));
      setBulkFeedback(`Booked group slot for ${service.serviceTitle} (Flat ${profile.flatNumber}).`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('Missing or insufficient permissions') || msg.includes('already exists')) {
        setJoinedServiceIds((prev) => ({ ...prev, [service.id]: true }));
        setBulkFeedback(`Your flat is already booked for ${service.serviceTitle}.`);
      } else {
        handleFirestoreError(error, OperationType.WRITE, `bulkServices/${service.id}/bookings`);
      }
    }
  };

  const handleCreateLostFound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lfTitle.trim().length < 3) return;
    const id = `lf-${cleanId()}`;
    try {
      await setDoc(doc(db, 'lostFound', id), {
        reporterUid: profile.uid,
        societyId: SOCIETY_ID,
        kind: lfKind,
        title: lfTitle.trim().slice(0, FIELD_LIMITS.lostTitleMax),
        location: lfLocation.trim().slice(0, 80) || 'Society Courtyard',
        description: lfDescription.trim().slice(0, FIELD_LIMITS.lostDescMax) || 'Reported via RESINET.',
        anonymousContact: lfContact.trim().slice(0, 60) || 'Main Gate Security Desk',
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLfTitle('');
      setLfLocation('');
      setLfDescription('');
      setShowLostForm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `lostFound/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700 mb-1">
            Privacy-First Resident Coordination
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Community Chat, Tower Notices &amp; Group Services
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Converse anonymously as <strong className="text-slate-900">{profile.anonymousAlias}</strong>{' '}
            without exposing your name or phone number.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'chat', label: 'Anonymous Chat' },
              { id: 'notices', label: 'Tower Notices' },
              { id: 'bulk', label: 'Bulk Services' },
              { id: 'lostfound', label: 'Lost & Found' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                subTab === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Anonymous Resident Chat */}
      {subTab === 'chat' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {(
                [
                  { id: 'general', label: 'Society General' },
                  { id: 'tower', label: profile.tower },
                  { id: 'vendors', label: 'Vendors & Milk' },
                  { id: 'safety', label: 'Safety Watch' },
                ] as const
              ).map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannel(ch.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    channel === ch.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Lock className="w-3.5 h-3.5 text-emerald-700" />
              Identity &amp; phone hidden · Posting as {profile.anonymousAlias}
            </span>
          </div>

          <div className="p-6 space-y-4 min-h-[320px] max-h-[460px] overflow-y-auto">
            {visibleMessages.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <MessageSquare className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">No messages in this channel yet.</p>
                <p className="text-xs text-slate-500">
                  Start a neighbor conversation without sharing personal contact details.
                </p>
              </div>
            ) : (
              visibleMessages.map((msg) => {
                const isMine = msg.senderUid === profile.uid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                      <span className="font-medium text-slate-700">{msg.anonymousAlias}</span>
                      <span aria-hidden="true">·</span>
                      <span>{msg.tower}</span>
                      {(isMine || isAdminMode) && (
                        <button
                          type="button"
                          aria-label="Delete message"
                          onClick={async () => {
                            try {
                              await deleteDoc(doc(db, 'chatMessages', msg.id));
                            } catch (error) {
                              handleFirestoreError(error, OperationType.DELETE, `chatMessages/${msg.id}`);
                            }
                          }}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div
                      className={`max-w-lg px-4 py-2.5 rounded-xl text-sm ${
                        isMine
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      {msg.body}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSendChat}
            className="p-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3"
          >
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.chatBodyMax}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={`Message #${channel} anonymously as ${profile.anonymousAlias}...`}
              className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={sendingChat}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      )}

      {/* 2. Tower Digital Notices */}
      {subTab === 'notices' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {TARGET_TOWERS.map((tw) => (
                <button
                  key={tw}
                  type="button"
                  onClick={() => setNoticeTowerFilter(tw)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    noticeTowerFilter === tw
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tw}
                </button>
              ))}
            </div>
            {isAdminMode && (
              <button
                type="button"
                onClick={() => setShowNoticeForm((p) => !p)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Publish Tower Notice
              </button>
            )}
          </div>

          {showNoticeForm && isAdminMode && (
            <form
              onSubmit={handlePublishNotice}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target Tower
                  </label>
                  <select
                    value={noticeTower}
                    onChange={(e) => setNoticeTower(e.target.value as TargetTowerName)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {TARGET_TOWERS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={noticePriority}
                    onChange={(e) => setNoticePriority(e.target.value as NoticePriority)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="normal">Normal</option>
                    <option value="important">Important</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={noticeCategory}
                    onChange={(e) => setNoticeCategory(e.target.value as NoticeCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="general">General</option>
                    <option value="water_supply">Water Supply</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="security">Security</option>
                    <option value="event">Community Event</option>
                  </select>
                </div>
              </div>
              <input
                type="text"
                required
                minLength={3}
                maxLength={FIELD_LIMITS.noticeTitleMax}
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="Notice headline"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={FIELD_LIMITS.noticeBodyMax}
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
                placeholder="Full announcement details..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowNoticeForm(false)}
                  className="px-4 py-2 text-xs text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg cursor-pointer"
                >
                  Publish Notice
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {visibleNotices.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <Bell className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">No digital notices posted.</p>
              </div>
            ) : (
              visibleNotices.map((n) => (
                <div key={n.id} className="p-6 flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className={
                          n.priority === 'urgent'
                            ? 'font-semibold text-red-600 uppercase'
                            : n.priority === 'important'
                            ? 'font-semibold text-amber-700 uppercase'
                            : 'text-slate-600 uppercase'
                        }
                      >
                        {n.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{n.targetTower}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{n.category.replace('_', ' ')}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {n.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{n.body}</p>
                  </div>
                  {isAdminMode && (
                    <button
                      type="button"
                      aria-label="Delete notice"
                      onClick={async () => {
                        try {
                          await deleteDoc(doc(db, 'notices', n.id));
                        } catch (error) {
                          handleFirestoreError(error, OperationType.DELETE, `notices/${n.id}`);
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. Bulk Vendor Service Aggregation */}
      {subTab === 'bulk' && (
        <div className="space-y-4">
          {bulkFeedback && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
              {bulkFeedback}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {bulkServices.length === 0 ? (
              <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
                <Wrench className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">
                  No bulk vendor campaigns active right now.
                </p>
                <p className="text-xs text-slate-500">
                  Society admins can launch group AC wash, car wash, or pest control deals.
                </p>
              </div>
            ) : (
              bulkServices.map((bs) => {
                const pct = Math.min(100, Math.round((bs.joinedCount / bs.targetFlats) * 100));
                const joined = Boolean(joinedServiceIds[bs.id]);
                return (
                  <div
                    key={bs.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{bs.vendorName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{bs.scheduledDate}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-slate-900">
                        {bs.serviceTitle}
                      </h3>
                      <div className="flex items-baseline gap-3 pt-1">
                        <span className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                          {formatInr(bs.bulkPrice)}
                        </span>
                        <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                          {formatInr(bs.regularPrice)}
                        </span>
                        <span className="text-xs font-medium text-emerald-700">
                          Group Society Rate
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="font-mono tabular-nums">
                          {bs.joinedCount} / {bs.targetFlats} flats joined
                        </span>
                        <span className="font-mono tabular-nums">{pct}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={joined || bs.status !== 'open'}
                        onClick={() => handleJoinBulkService(bs)}
                        className="w-full py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:bg-emerald-700 cursor-pointer"
                      >
                        {joined ? 'Slot Reserved for Your Flat' : 'Join Bulk Booking'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 4. Lost & Found */}
      {subTab === 'lostfound' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowLostForm((p) => !p)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Report Lost or Found Item
            </button>
          </div>

          {showLostForm && (
            <form
              onSubmit={handleCreateLostFound}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={lfKind}
                    onChange={(e) => setLfKind(e.target.value as 'lost' | 'found')}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="found">Found Item</option>
                    <option value="lost">Lost Item</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Item Title
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={FIELD_LIMITS.lostTitleMax}
                    value={lfTitle}
                    onChange={(e) => setLfTitle(e.target.value)}
                    placeholder="Car key fob / Kid's cycle helmet"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                  <input
                    type="text"
                    required
                    value={lfLocation}
                    onChange={(e) => setLfLocation(e.target.value)}
                    placeholder="Tower B Lobby"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={FIELD_LIMITS.lostDescMax}
                  value={lfDescription}
                  onChange={(e) => setLfDescription(e.target.value)}
                  placeholder="Short description..."
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={lfContact}
                  onChange={(e) => setLfContact(e.target.value)}
                  placeholder="Pickup desk (e.g., Main Gate Security Desk)"
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowLostForm(false)}
                  className="px-4 py-2 text-xs text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg cursor-pointer"
                >
                  Post Item
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {lostFoundItems.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <Search className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">No open lost or found items.</p>
              </div>
            ) : (
              lostFoundItems.map((item) => (
                <div
                  key={item.id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className={`font-semibold uppercase ${
                          item.kind === 'lost' ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {item.kind}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.location}</span>
                      <span aria-hidden="true">·</span>
                      <span>Contact: {item.anonymousContact}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600">{item.description}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status === 'claimed' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Claimed
                      </span>
                    ) : (
                      (item.reporterUid === profile.uid || isAdminMode) && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateDoc(doc(db, 'lostFound', item.id), {
                                status: 'claimed',
                                updatedAt: serverTimestamp(),
                              });
                            } catch (error) {
                              handleFirestoreError(error, OperationType.UPDATE, `lostFound/${item.id}`);
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                        >
                          Mark Claimed
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
