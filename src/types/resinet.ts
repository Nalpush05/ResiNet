import { Timestamp } from 'firebase/firestore';

export const SOCIETY_ID = 'oakwood-resinet' as const;
export const SOCIETY_NAME = 'Oakwood Residences' as const;
export const TOWERS = ['Tower A', 'Tower B', 'Tower C', 'Tower D'] as const;
export const TARGET_TOWERS = ['All Towers', 'Tower A', 'Tower B', 'Tower C', 'Tower D'] as const;

export type TowerName = (typeof TOWERS)[number];
export type TargetTowerName = (typeof TARGET_TOWERS)[number];
export type AuthMethod = 'google' | 'phone';
export type UserRoleView = 'resident' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  authMethod: AuthMethod;
  societyId: string;
  tower: TowerName;
  flatNumber: string;
  anonymousAlias: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminRequest {
  uid: string;
  displayName: string;
  flatNumber: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type SupplyCategory = 'milk' | 'newspaper' | 'groceries';
export type SupplySchedule = 'daily' | 'alternate' | 'weekdays' | 'weekends';
export type SupplyStatus = 'active' | 'paused' | 'delivered';

export interface DailySupply {
  id: string;
  ownerId: string;
  societyId: string;
  tower: TowerName;
  flatNumber: string;
  category: SupplyCategory;
  itemName: string;
  vendorName: string;
  quantity: number;
  unitPrice: number;
  schedule: SupplySchedule;
  status: SupplyStatus;
  lastDeliveredDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type BillCategory = 'maintenance' | 'water' | 'electricity' | 'supply_dues' | 'clubhouse';
export type BillStatus = 'pending' | 'paid' | 'overdue';
export type PaymentMethod = 'UPI' | 'Card' | 'NetBanking';

export interface FlatBill {
  id: string;
  residentUid: string;
  societyId: string;
  tower: TowerName;
  flatNumber: string;
  title: string;
  category: BillCategory;
  billingMonth: string;
  amount: number;
  dueDate: string;
  status: BillStatus;
  paidAt: string;
  paymentMethod: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ListingType = 'sell' | 'rent' | 'buy_request';
export type BhkType = '1BHK' | '2BHK' | '3BHK' | '4BHK' | 'Penthouse';
export type ListingImageKey = 'flat_3bhk' | 'flat_2bhk' | 'community';
export type ListingStatus = 'available' | 'under_offer' | 'closed';

export interface FlatListing {
  id: string;
  sellerUid: string;
  societyId: string;
  tower: TowerName;
  flatNumber: string;
  listingType: ListingType;
  title: string;
  bhk: BhkType;
  areaSqFt: number;
  priceInr: number;
  floor: number;
  facing: string;
  description: string;
  imageKey: ListingImageKey;
  status: ListingStatus;
  inquiryCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ListingInquiry {
  id: string;
  buyerUid: string;
  buyerFlat: string;
  message: string;
  offeredPrice: number;
  createdAt?: Timestamp;
}

export interface GuardStation {
  id: string;
  societyId: string;
  name: string;
  post: string;
  primaryTower: TargetTowerName;
  status: 'online' | 'busy' | 'offline';
  responseTimeSec: number;
  updatedAt?: Timestamp;
}

export type SosAlertType = 'medical' | 'security' | 'fire' | 'lift_stuck' | 'suspicious_activity';
export type SosStatus = 'active' | 'acknowledged' | 'dispatched' | 'resolved';

export interface SosAlert {
  id: string;
  reporterUid: string;
  societyId: string;
  tower: TowerName;
  flatNumber: string;
  alertType: SosAlertType;
  note: string;
  nearestGuardId: string;
  nearestGuardName: string;
  backupGuardId: string;
  backupGuardName: string;
  escalatedToBackup: boolean;
  status: SosStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type NoticePriority = 'normal' | 'important' | 'urgent';
export type NoticeCategory = 'maintenance' | 'water_supply' | 'security' | 'event' | 'general';

export interface SocietyNotice {
  id: string;
  authorUid: string;
  societyId: string;
  targetTower: TargetTowerName;
  priority: NoticePriority;
  category: NoticeCategory;
  title: string;
  body: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ChatChannel = 'general' | 'tower' | 'vendors' | 'safety';

export interface ChatMessage {
  id: string;
  senderUid: string;
  societyId: string;
  tower: TowerName;
  anonymousAlias: string;
  channel: ChatChannel;
  body: string;
  createdAt?: Timestamp;
}

export type BulkServiceCategory = 'ac_service' | 'car_wash' | 'pest_control' | 'appliance_repair';

export interface BulkService {
  id: string;
  societyId: string;
  vendorName: string;
  serviceTitle: string;
  category: BulkServiceCategory;
  regularPrice: number;
  bulkPrice: number;
  targetFlats: number;
  joinedCount: number;
  scheduledDate: string;
  status: 'open' | 'confirmed' | 'completed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LostFoundItem {
  id: string;
  reporterUid: string;
  societyId: string;
  kind: 'lost' | 'found';
  title: string;
  location: string;
  description: string;
  anonymousContact: string;
  status: 'open' | 'claimed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const FIELD_LIMITS = {
  displayNameMax: 80,
  flatNumberMax: 16,
  aliasMax: 40,
  supplyItemMax: 80,
  vendorNameMax: 60,
  billTitleMax: 100,
  listingTitleMax: 100,
  listingDescMax: 600,
  inquiryMsgMax: 400,
  sosNoteMax: 280,
  noticeTitleMax: 120,
  noticeBodyMax: 800,
  chatBodyMax: 500,
  lostTitleMax: 80,
  lostDescMax: 360,
} as const;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function cleanId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
