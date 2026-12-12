import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { GuardStation, SOCIETY_ID, TowerName, UserProfile } from '../types/resinet';

export const RESINET_IMAGES = {
  welcomeHero: '/src/assets/images/resinet_welcome_hero_1797069383067.jpg',
  flat3bhk: '/src/assets/images/flat_3bhk_listing_1797069381814.jpg',
  flat2bhk: '/src/assets/images/flat_2bhk_listing_1797069381319.jpg',
  guardStation: '/src/assets/images/guard_station_security_1797069381681.jpg',
  dailySupply: '/src/assets/images/daily_supply_morning_1797069382763.jpg',
} as const;

export const DEFAULT_GUARD_STATIONS: GuardStation[] = [
  {
    id: 'guard-tower-ab',
    societyId: SOCIETY_ID,
    name: 'Rajesh Verma',
    post: 'Tower A & B Lobby Desk',
    primaryTower: 'Tower A',
    status: 'online',
    responseTimeSec: 40,
  },
  {
    id: 'guard-tower-b',
    societyId: SOCIETY_ID,
    name: 'Vikram Singh',
    post: 'Tower B East Gate',
    primaryTower: 'Tower B',
    status: 'online',
    responseTimeSec: 45,
  },
  {
    id: 'guard-tower-cd',
    societyId: SOCIETY_ID,
    name: 'Manoj Tiwari',
    post: 'Tower C & D Courtyard',
    primaryTower: 'Tower C',
    status: 'online',
    responseTimeSec: 50,
  },
  {
    id: 'guard-main-gate',
    societyId: SOCIETY_ID,
    name: 'Suresh Nair',
    post: 'Main Gate Command',
    primaryTower: 'All Towers',
    status: 'online',
    responseTimeSec: 75,
  },
];

export function selectNearestAndBackupGuards(
  tower: TowerName,
  stations: GuardStation[]
): { nearest: GuardStation; backup: GuardStation } {
  const pool = stations.length > 0 ? stations : DEFAULT_GUARD_STATIONS;
  const onlinePool = pool.filter((g) => g.status === 'online');
  const activePool = onlinePool.length > 0 ? onlinePool : pool;

  const towerMatch =
    activePool.find((g) => g.primaryTower === tower) ||
    activePool.find((g) =>
      tower === 'Tower B' ? g.primaryTower === 'Tower A' : tower === 'Tower D' ? g.primaryTower === 'Tower C' : false
    ) ||
    activePool[0];

  const backupMatch =
    activePool.find((g) => g.id !== towerMatch.id && g.primaryTower === 'All Towers') ||
    pool.find((g) => g.id !== towerMatch.id) ||
    towerMatch;

  return { nearest: towerMatch, backup: backupMatch };
}

export async function seedResidentSampleData(profile: UserProfile) {
  const batch = writeBatch(db);
  const today = new Date().toISOString().slice(0, 10);

  const supplies = [
    {
      id: `sup-milk-${profile.uid.slice(0, 8)}`,
      category: 'milk',
      itemName: 'A2 Desi Cow Milk (1 Litre)',
      vendorName: 'GreenPasture Dairy',
      quantity: 2,
      unitPrice: 82,
      schedule: 'daily',
      status: 'active',
    },
    {
      id: `sup-paper-${profile.uid.slice(0, 8)}`,
      category: 'newspaper',
      itemName: 'The Morning Chronicle + Business',
      vendorName: 'Metro News Agency',
      quantity: 1,
      unitPrice: 12,
      schedule: 'daily',
      status: 'active',
    },
    {
      id: `sup-groc-${profile.uid.slice(0, 8)}`,
      category: 'groceries',
      itemName: 'Seasonal Organic Produce Basket',
      vendorName: 'Oakwood Fresh Mart',
      quantity: 1,
      unitPrice: 340,
      schedule: 'alternate',
      status: 'active',
    },
  ];

  for (const s of supplies) {
    batch.set(doc(db, 'dailySupplies', s.id), {
      ownerId: profile.uid,
      societyId: SOCIETY_ID,
      tower: profile.tower,
      flatNumber: profile.flatNumber,
      category: s.category,
      itemName: s.itemName,
      vendorName: s.vendorName,
      quantity: s.quantity,
      unitPrice: s.unitPrice,
      schedule: s.schedule,
      status: s.status,
      lastDeliveredDate: today,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const bills = [
    {
      id: `bill-maint-${profile.uid.slice(0, 8)}`,
      title: 'December 2026 Society Maintenance & Water',
      category: 'maintenance',
      billingMonth: '2026-12',
      amount: 4250,
      dueDate: '2026-12-20',
      status: 'pending',
    },
    {
      id: `bill-supply-${profile.uid.slice(0, 8)}`,
      title: 'Daily Milk, Paper & Grocery Consolidated Dues',
      category: 'supply_dues',
      billingMonth: '2026-12',
      amount: 2890,
      dueDate: '2026-12-18',
      status: 'pending',
    },
  ];

  for (const b of bills) {
    batch.set(doc(db, 'bills', b.id), {
      residentUid: profile.uid,
      societyId: SOCIETY_ID,
      tower: profile.tower,
      flatNumber: profile.flatNumber,
      title: b.title,
      category: b.category,
      billingMonth: b.billingMonth,
      amount: b.amount,
      dueDate: b.dueDate,
      status: b.status,
      paidAt: '',
      paymentMethod: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'dailySupplies/bills');
  }
}

export async function seedAdminSocietyData(profile: UserProfile) {
  const batch = writeBatch(db);

  for (const g of DEFAULT_GUARD_STATIONS) {
    batch.set(doc(db, 'guards', g.id), {
      societyId: SOCIETY_ID,
      name: g.name,
      post: g.post,
      primaryTower: g.primaryTower,
      status: g.status,
      responseTimeSec: g.responseTimeSec,
      updatedAt: serverTimestamp(),
    });
  }

  const notices = [
    {
      id: 'notice-water-tank',
      targetTower: 'Tower B',
      priority: 'urgent',
      category: 'water_supply',
      title: 'Overhead Tank Cleaning — Tower B',
      body: 'Scheduled overhead tank sanitization for Tower B on Sunday 10:00 AM to 1:30 PM. Please store drinking water in advance.',
    },
    {
      id: 'notice-gate-rfid',
      targetTower: 'All Towers',
      priority: 'important',
      category: 'security',
      title: 'RFID Fast-Tag Verification at Main Gate',
      body: 'Residents with secondary vehicles can register RFID stickers at Main Gate Command between 9 AM and 7 PM this week.',
    },
    {
      id: 'notice-winter-market',
      targetTower: 'All Towers',
      priority: 'normal',
      category: 'event',
      title: 'Sunday Farmers Courtyard Market',
      body: 'Local organic milk, cold-pressed oils, and artisan bread stalls will be set up in the Central Courtyard from 7:30 AM.',
    },
  ];

  for (const n of notices) {
    batch.set(doc(db, 'notices', n.id), {
      authorUid: profile.uid,
      societyId: SOCIETY_ID,
      targetTower: n.targetTower,
      priority: n.priority,
      category: n.category,
      title: n.title,
      body: n.body,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const bulkServices = [
    {
      id: 'bulk-ac-wash',
      vendorName: 'CoolAir Certified Techs',
      serviceTitle: 'Split AC Jet Foam Deep Wash (Group Slot)',
      category: 'ac_service',
      regularPrice: 899,
      bulkPrice: 499,
      targetFlats: 15,
      joinedCount: 0,
      scheduledDate: '2026-12-19',
      status: 'open',
    },
    {
      id: 'bulk-car-wash',
      vendorName: 'EcoSteam Basement Care',
      serviceTitle: 'Waterless Steam Car Wash & Interior Vacuum',
      category: 'car_wash',
      regularPrice: 650,
      bulkPrice: 350,
      targetFlats: 20,
      joinedCount: 0,
      scheduledDate: '2026-12-20',
      status: 'open',
    },
  ];

  for (const bs of bulkServices) {
    batch.set(doc(db, 'bulkServices', bs.id), {
      societyId: SOCIETY_ID,
      vendorName: bs.vendorName,
      serviceTitle: bs.serviceTitle,
      category: bs.category,
      regularPrice: bs.regularPrice,
      bulkPrice: bs.bulkPrice,
      targetFlats: bs.targetFlats,
      joinedCount: bs.joinedCount,
      scheduledDate: bs.scheduledDate,
      status: bs.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const listings = [
    {
      id: 'listing-b904',
      tower: 'Tower B',
      flatNumber: 'B-904',
      listingType: 'sell',
      title: 'Sunlit 3BHK Corner Residence Overlooking Courtyard',
      bhk: '3BHK',
      areaSqFt: 1840,
      priceInr: 18500000,
      floor: 9,
      facing: 'East Facing',
      description:
        'Well-ventilated corner 3BHK with two covered basement parking bays, modular kitchen, and unobstructed park view. Zero brokerage direct owner sale.',
      imageKey: 'flat_3bhk',
    },
    {
      id: 'listing-a302',
      tower: 'Tower A',
      flatNumber: 'A-302',
      listingType: 'rent',
      title: 'Contemporary 2BHK with Travertine Island Kitchen',
      bhk: '2BHK',
      areaSqFt: 1320,
      priceInr: 42000,
      floor: 3,
      facing: 'North-East',
      description:
        'Semi-furnished 2BHK available for families or working professionals from January 1. Includes split ACs, wardrobes, and clubhouse access.',
      imageKey: 'flat_2bhk',
    },
  ];

  for (const l of listings) {
    batch.set(doc(db, 'listings', l.id), {
      sellerUid: profile.uid,
      societyId: SOCIETY_ID,
      tower: l.tower,
      flatNumber: l.flatNumber,
      listingType: l.listingType,
      title: l.title,
      bhk: l.bhk,
      areaSqFt: l.areaSqFt,
      priceInr: l.priceInr,
      floor: l.floor,
      facing: l.facing,
      description: l.description,
      imageKey: l.imageKey,
      status: 'available',
      inquiryCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'lostFound', 'lost-car-key'), {
    reporterUid: profile.uid,
    societyId: SOCIETY_ID,
    kind: 'found',
    title: 'Silver Keychain with Two Brass Keys',
    location: 'Tower A Lift Lobby',
    description: 'Found near the Tower A ground floor notice board at 8:15 AM. Handed over safely.',
    anonymousContact: 'Main Gate Security Desk',
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'society-seed');
  }
}
