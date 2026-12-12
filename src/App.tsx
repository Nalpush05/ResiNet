import { useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AppShell, WorkspaceTab } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OnboardingSetup } from './components/OnboardingSetup';
import { WelcomeBoard } from './components/WelcomeBoard';
import { AdminConsoleView } from './components/views/AdminConsoleView';
import { BillsDuesView } from './components/views/BillsDuesView';
import { CommunityHubView } from './components/views/CommunityHubView';
import { DailySupplyView } from './components/views/DailySupplyView';
import { DashboardOverview } from './components/views/DashboardOverview';
import { GuardSosView } from './components/views/GuardSosView';
import { MarketplaceView } from './components/views/MarketplaceView';
import { SocietyAssistantView } from './components/views/SocietyAssistantView';
import { Bot, X } from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from './lib/firebase';
import {
  AdminRequest,
  BulkService,
  ChatMessage,
  DailySupply,
  FlatBill,
  FlatListing,
  GuardStation,
  LostFoundItem,
  SOCIETY_ID,
  SocietyNotice,
  SosAlert,
  UserProfile,
  UserRoleView,
} from './types/resinet';

function ResinetPortal() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [roleIntent, setRoleIntent] = useState<UserRoleView>('resident');
  const [activeRoleView, setActiveRoleView] = useState<UserRoleView>('resident');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [assistantDrawerOpen, setAssistantDrawerOpen] = useState(false);

  const [supplies, setSupplies] = useState<DailySupply[]>([]);
  const [bills, setBills] = useState<FlatBill[]>([]);
  const [listings, setListings] = useState<FlatListing[]>([]);
  const [guards, setGuards] = useState<GuardStation[]>([]);
  const [sosAlerts, setSosAlerts] = useState<SosAlert[]>([]);
  const [notices, setNotices] = useState<SocietyNotice[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [bulkServices, setBulkServices] = useState<BulkService[]>([]);
  const [lostFoundItems, setLostFoundItems] = useState<LostFoundItem[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [adminRequests, setAdminRequests] = useState<AdminRequest[]>([]);

  // 1. Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setProfile(null);
        setIsAdmin(false);
        setActiveRoleView('resident');
        setActiveTab('overview');
        return;
      }

      setProfileLoading(true);
      try {
        const isBootstrapped =
          user.email === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified === true;

        let hasAdminDoc = false;
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          hasAdminDoc = adminSnap.exists();
        } catch {
          hasAdminDoc = false;
        }

        const resolvedAdmin = isBootstrapped || hasAdminDoc;
        setIsAdmin(resolvedAdmin);
        setActiveRoleView(resolvedAdmin ? 'admin' : 'resident');

        try {
          const userSnap = await getDoc(doc(db, 'users', user.uid));
          if (userSnap.exists()) {
            setProfile(userSnap.data() as UserProfile);
          } else {
            setProfile(null);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
      } finally {
        setProfileLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  // 2. Scoped & Bounded Firestore Listeners
  const uid = firebaseUser?.uid;
  const profileReady = Boolean(profile);
  const isAdminMode = isAdmin && activeRoleView === 'admin';

  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    const unsubscribers: (() => void)[] = [];

    // Daily Supplies (Admin sees society; Resident sees own)
    const suppliesQuery = isAdminMode
      ? query(collection(db, 'dailySupplies'), where('societyId', '==', SOCIETY_ID), limit(50))
      : query(collection(db, 'dailySupplies'), where('ownerId', '==', uid), limit(50));

    unsubscribers.push(
      onSnapshot(
        suppliesQuery,
        (snap) => {
          setSupplies(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DailySupply));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'dailySupplies')
      )
    );

    // Bills (Admin sees society; Resident sees own)
    const billsQuery = isAdminMode
      ? query(collection(db, 'bills'), where('societyId', '==', SOCIETY_ID), limit(50))
      : query(collection(db, 'bills'), where('residentUid', '==', uid), limit(50));

    unsubscribers.push(
      onSnapshot(
        billsQuery,
        (snap) => {
          setBills(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as FlatBill));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bills')
      )
    );

    // SOS Alerts (Admin sees society; Resident sees own)
    const sosQuery = isAdminMode
      ? query(collection(db, 'sosAlerts'), where('societyId', '==', SOCIETY_ID), limit(50))
      : query(collection(db, 'sosAlerts'), where('reporterUid', '==', uid), limit(50));

    unsubscribers.push(
      onSnapshot(
        sosQuery,
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SosAlert);
          rows.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
          setSosAlerts(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'sosAlerts')
      )
    );

    // Society-wide scoped collections
    const listingsQuery = query(
      collection(db, 'listings'),
      where('societyId', '==', SOCIETY_ID),
      limit(50)
    );
    unsubscribers.push(
      onSnapshot(
        listingsQuery,
        (snap) => setListings(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as FlatListing)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'listings')
      )
    );

    const guardsQuery = query(
      collection(db, 'guards'),
      where('societyId', '==', SOCIETY_ID),
      limit(20)
    );
    unsubscribers.push(
      onSnapshot(
        guardsQuery,
        (snap) => setGuards(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as GuardStation)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'guards')
      )
    );

    const noticesQuery = query(
      collection(db, 'notices'),
      where('societyId', '==', SOCIETY_ID),
      limit(50)
    );
    unsubscribers.push(
      onSnapshot(
        noticesQuery,
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SocietyNotice);
          rows.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
          setNotices(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notices')
      )
    );

    const chatQuery = query(
      collection(db, 'chatMessages'),
      where('societyId', '==', SOCIETY_ID),
      limit(50)
    );
    unsubscribers.push(
      onSnapshot(
        chatQuery,
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ChatMessage);
          rows.sort((a, b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0));
          setChatMessages(rows);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'chatMessages')
      )
    );

    const bulkQuery = query(
      collection(db, 'bulkServices'),
      where('societyId', '==', SOCIETY_ID),
      limit(30)
    );
    unsubscribers.push(
      onSnapshot(
        bulkQuery,
        (snap) => setBulkServices(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BulkService)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'bulkServices')
      )
    );

    const lostQuery = query(
      collection(db, 'lostFound'),
      where('societyId', '==', SOCIETY_ID),
      limit(50)
    );
    unsubscribers.push(
      onSnapshot(
        lostQuery,
        (snap) =>
          setLostFoundItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as LostFoundItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'lostFound')
      )
    );

    // Admin-only Directory & Requests
    if (isAdmin) {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'users'), limit(50)),
          (snap) => setAllUsers(snap.docs.map((d) => d.data() as UserProfile)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'adminRequests'), limit(50)),
          (snap) => setAdminRequests(snap.docs.map((d) => d.data() as AdminRequest)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'adminRequests')
        )
      );
    }

    return () => {
      unsubscribers.forEach((u) => u());
    };
  }, [authReady, uid, profileReady, isAdmin, isAdminMode]);

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl px-8 py-6 text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900">RESINET</p>
          <p className="text-xs text-slate-500">Connecting to society workspace...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <WelcomeBoard
        selectedRoleIntent={roleIntent}
        onSelectRoleIntent={(role) => setRoleIntent(role)}
      />
    );
  }

  if (!profile) {
    return (
      <OnboardingSetup
        firebaseUser={firebaseUser}
        roleIntent={roleIntent}
        isVerifiedAdmin={isAdmin}
        onProfileCreated={(created) => setProfile(created)}
      />
    );
  }

  const activeSosCount = sosAlerts.filter((a) => a.status !== 'resolved').length;

  return (
    <AppShell
      profile={profile}
      isAdmin={isAdmin}
      activeRoleView={activeRoleView}
      onChangeRoleView={setActiveRoleView}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      activeSosCount={activeSosCount}
    >
      {activeTab === 'overview' && (
        <DashboardOverview
          profile={profile}
          isAdmin={isAdmin}
          activeRoleView={activeRoleView}
          supplies={supplies}
          bills={bills}
          notices={notices}
          listings={listings}
          guards={guards}
          sosAlerts={sosAlerts}
          bulkServices={bulkServices}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'supplies' && (
        <DailySupplyView
          profile={profile}
          isAdmin={isAdmin}
          activeRoleView={activeRoleView}
          supplies={supplies}
        />
      )}

      {activeTab === 'bills' && (
        <BillsDuesView
          profile={profile}
          isAdmin={isAdmin}
          activeRoleView={activeRoleView}
          bills={bills}
          allUsers={allUsers}
        />
      )}

      {activeTab === 'marketplace' && (
        <MarketplaceView profile={profile} isAdmin={isAdmin} listings={listings} />
      )}

      {activeTab === 'sos' && (
        <GuardSosView
          profile={profile}
          isAdmin={isAdmin}
          activeRoleView={activeRoleView}
          guards={guards}
          sosAlerts={sosAlerts}
        />
      )}

      {activeTab === 'community' && (
        <CommunityHubView
          profile={profile}
          isAdmin={isAdmin}
          activeRoleView={activeRoleView}
          chatMessages={chatMessages}
          notices={notices}
          bulkServices={bulkServices}
          lostFoundItems={lostFoundItems}
        />
      )}

      {activeTab === 'assistant' && (
        <SocietyAssistantView
          profile={profile}
          isAdmin={isAdmin}
          activeRoleView={activeRoleView}
          supplies={supplies}
          bills={bills}
          notices={notices}
          guards={guards}
          listings={listings}
          bulkServices={bulkServices}
        />
      )}

      {activeTab === 'admin' && isAdmin && activeRoleView === 'admin' && (
        <AdminConsoleView
          profile={profile}
          allUsers={allUsers}
          adminRequests={adminRequests}
        />
      )}

      {/* Quick Society Assistant Drawer & Trigger (hidden when already on assistant tab) */}
      {activeTab !== 'assistant' && !assistantDrawerOpen && (
        <button
          type="button"
          onClick={() => setAssistantDrawerOpen(true)}
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-3 text-xs font-semibold text-white bg-slate-900 rounded-xl shadow-lg hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Bot className="w-4 h-4 text-emerald-400" />
          Society Assistant
        </button>
      )}

      {assistantDrawerOpen && activeTab !== 'assistant' && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/35"
            onClick={() => setAssistantDrawerOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-emerald-700" />
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">
                    RESINET Society Assistant
                  </p>
                  <p className="text-xs text-slate-500">
                    {isAdminMode ? 'Admin Mode' : `Flat ${profile.flatNumber}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAssistantDrawerOpen(false);
                    setActiveTab('assistant');
                  }}
                  className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                >
                  Expand
                </button>
                <button
                  type="button"
                  aria-label="Close Society Assistant"
                  onClick={() => setAssistantDrawerOpen(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 flex flex-col">
              <SocietyAssistantView
                profile={profile}
                isAdmin={isAdmin}
                activeRoleView={activeRoleView}
                supplies={supplies}
                bills={bills}
                notices={notices}
                guards={guards}
                listings={listings}
                bulkServices={bulkServices}
                compact
              />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ResinetPortal />
    </ErrorBoundary>
  );
}
