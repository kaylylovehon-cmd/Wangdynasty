export type AppViewName = 'home' | 'wangdynasty' | 'shop' | 'quest' | 'stock' | 'member' | 'member_portal' | 'pnl' | 'admin';

export type WangdynastyTab =
  | 'payroll'
  | 'summary'
  | 'attendance'
  | 'ls_stock'
  | 'role_rules'
  | 'gold_taels'
  | 'customer_accumulation'
  | 'reward_redemptions';
export type PayoutStatusFilter = 'all' | 'paid' | 'unpaid';
export type ShopSubTab = 'order' | 'kitchen';
export type StockHistoryFilter = 'mine' | 'all';
export type MemberStatusFilter = 'all' | 'active' | 'expired';
export type MemberTierId = 'VVIP' | 'SILVER' | 'GOLD' | 'RED' | 'BLACK';
export type PnLDatePreset = 'all' | 'today' | '7d' | 'month';
export type RolePaymentCalcMode = 'proportional_cap' | 'hourly' | 'min_max_avg';
export type QuestDateScope = 'today' | 'week' | 'month' | 'all' | 'custom';

export interface StoreQuestConfig {
  storeId: string;
  storeName: string;
  enabled: boolean;
  targetAmount: number;
  title?: string;
  dateScope: QuestDateScope;
  startDate?: string;
  endDate?: string;
  updatedBy?: string;
  updatedAtIso?: string;
}

export type GoldTaelQuestType = 'daily' | 'cycle';

export interface GoldTaelQuestItem {
  id: string;
  title: string;
  description?: string;
  questType: GoldTaelQuestType;
  targetSpendBaht: number;
  rewardName: string;
  rewardTaels?: number;
  rewardImageUrl?: string;
  allowPhotoUpload?: boolean;
  requireAdminApproval?: boolean;
  enabled: boolean;
  updatedAtIso?: string;
}

export interface GoldTaelRewardItem {
  id: string;
  name: string;
  taelsRequired: number;
  stockQty?: number | null;
  imageUrl?: string;
  description?: string;
  enabled: boolean;
  updatedAtIso?: string;
}

export interface GoldTaelConfig {
  bahtPerTael: number;
  taelMultiplier?: number;
  tierMultipliers?: Partial<Record<MemberTierId, number>>;
  dailySpendLimitBaht?: number | null;
  rewards: GoldTaelRewardItem[];
  quests?: GoldTaelQuestItem[];
  posterUrls?: string[];
  activeCycleStartIso?: string;
  lastResetMonthKey?: string;
  lastResetBy?: string;
  lastResetAtIso?: string;
  updatedBy?: string;
  updatedAtIso?: string;
}

export type GoldTaelQuestSubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface GoldTaelQuestSubmission {
  id: number;
  questId: string;
  questTitle: string;
  questType: GoldTaelQuestType;
  periodKey: string;
  memberId: number;
  memberName: string;
  memberCode: string;
  photoDataUrl?: string;
  note?: string;
  status: GoldTaelQuestSubmissionStatus;
  submittedAt: string;
  submittedAtIso?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewedAtIso?: string;
  reviewNote?: string;
}

export interface GoldTaelResetLog {
  id: number;
  cycleMonthKey: string;
  cycleMonthLabel: string;
  resetAtIso: string;
  resetAtDisplay: string;
  confirmedBy: string;
  affectedMembers: number;
  clearedTaels: number;
  note?: string;
}

export type AdminNotificationType =
  | 'member_pin_reset'
  | 'stock_delete_request'
  | 'pos_delete_request'
  | 'quest_submission_review';

export interface AdminNotification {
  id: number;
  type: AdminNotificationType;
  title: string;
  message: string;
  memberId?: number;
  memberName?: string;
  memberCode?: string;
  targetId?: number;
  storeId?: string;
  storeName?: string;
  billNo?: string;
  requestedBy: string;
  requestedAt: string;
  isResolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface GoldTaelRedemption {
  id: number;
  memberId: number;
  memberName: string;
  memberCode: string;
  rewardId: string;
  rewardName: string;
  taelsSpent: number;
  redeemedBy: string;
  redeemedAt: string;
  redeemedAtIso?: string;
  note?: string;
  isFulfilled?: boolean;
  fulfilledBy?: string;
  fulfilledAt?: string;
  fulfilledAtIso?: string;
}

export interface GoldTaelQuestClaim {
  id: number;
  questId: string;
  questTitle: string;
  questType: GoldTaelQuestType;
  targetSpendBaht: number;
  rewardName: string;
  rewardTaels: number;
  rewardImageUrl?: string;
  claimPeriodKey: string;
  memberId: number;
  memberName: string;
  memberCode: string;
  claimedBy: string;
  claimedAt: string;
  claimedAtIso?: string;
  note?: string;
  isFulfilled?: boolean;
  fulfilledBy?: string;
  fulfilledAt?: string;
  fulfilledAtIso?: string;
}

export interface RolePaymentRule {
  roleName: string;
  enabled: boolean;
  calcMode: RolePaymentCalcMode;
  baseSalary: number;
  requiredHours: number;
  hourlyRate: number;
  minHours: number;
  minSalary: number;
  maxSalary: number;
  belowMinMode: 'zero' | 'prorate';
}

export interface RoleCalculationAverageRow {
  roleName: string;
  employeeCount: number;
  totalHours: number;
  avgHoursPerPerson: number;
  totalPay: number;
  avgPayPerPerson: number;
  avgPayPerHour: number;
  actualMinPay: number;
  actualMaxPay: number;
  configuredMin: number;
  configuredMax: number;
  configuredMidpointAvg: number;
}

export interface PayrollCalculationSummary {
  calculatedAt: string;
  rangeLabel: string;
  employeeCount: number;
  totalHours: number;
  avgHoursPerPerson: number;
  totalBaseSalary: number;
  avgBaseSalaryPerPerson: number;
  avgHourlyRate: number;
  createdCount: number;
  updatedCount: number;
  roleAverages: RoleCalculationAverageRow[];
}

export interface StaffUser {
  id: number | string;
  name: string;
  role: string;
  pin?: string;
  accessType?: 'full_admin' | 'pnl_store' | string;
  allowedStore?: string;
  allowedStores?: string[];
  accessLabel?: string;
}

export interface AttendanceLog {
  id: number;
  userName: string;
  role: string;
  action: string;
  timestamp: string;
  isoTime: string;
}

export interface PayoutCancelLog {
  id: number;
  timestamp: string;
  adminId: string;
  adminName: string;
  employeeName: string;
  amount: number;
}

export interface SalaryRecord {
  id: number;
  employeeName: string;
  role: string;
  hours: number;
  baseSalary: number;
  incentive: number;
  amount: number;
  isPaid: boolean;
  paidAt: string;
  date: string;
  sentToSummary?: boolean;
}

export interface PendingAiSalaryItem {
  employeeName: string;
  role: string;
  hours: number;
  baseSalary: number;
  incentive: number;
}

export interface OpenShopSession {
  storeId: string;
  staffName: string;
  openedAt: string;
}

export interface StoreDef {
  id: string;
  name: string;
  icon: string;
  logo: string;
  desc: string;
  vatExempt: boolean;
}

export interface StockItem {
  id: string;
  name: string;
  price: number;
  category: string;
  icon: string;
  storeId?: string;
  isCustom?: boolean;
}

export interface CombinedStockItem extends StockItem {
  menuQty: number;
  extraQty: number;
  qty: number;
  lineTotal: number;
}

export interface MenuItem {
  id: string;
  name: string;
  type: 'food' | 'drink';
  price?: number;
  image: string;
  recipe: Record<string, number>;
  storeId?: string;
  isCustom?: boolean;
}

export interface TropicalSetMenu {
  id: string;
  code: string;
  name: string;
  price: number;
  image?: string;
  isCustomWelcomeSet?: boolean;
  summary: string;
  items: { name: string; qty: number }[];
  storeId?: string;
  isCustom?: boolean;
}

export interface ShopCartItem {
  uid: number;
  menuId: string;
  name: string;
  image: string;
  qty: number;
  unitPrice: number;
  isSet: boolean;
  subItems: { name: string; qty: number }[];
}

export interface ShopDiscountState {
  preset: string;
  percent: number;
  staffPercent: number;
}

export interface ShopChecklistItem {
  id: number;
  label: string;
  done: boolean;
}

export interface ShopOrder {
  id: number;
  billNo: string;
  storeId: string;
  storeName: string;
  customerName: string;
  memberId: string | number;
  items: ShopCartItem[];
  checklist: ShopChecklistItem[];
  discountPercent: number;
  discountLabel: string;
  subtotal: number;
  discountAmount: number;
  grandTotal: number;
  bagCount?: number;
  bagCost?: number;
  status: 'kitchen' | 'cooked' | 'served' | 'paid';
  createdAt: string;
  createdTime: string;
  paidAt?: string;
  staffName: string;
  pendingDelete?: boolean;
  deleteRequestedBy?: string;
  deleteRequestedAt?: string;
  accumulationDeleted?: boolean;
  accumulationDeletedBy?: string;
  accumulationDeletedAt?: string;
}

export interface BagLog {
  id: number;
  storeId: string;
  storeName: string;
  bagCount: number;
  unitPrice: number;
  totalCost: number;
  dateKey: string;
  note: string;
  recordedBy: string;
}

export interface WeeklyProfitShareRecipientRule {
  name: string;
  percent: number;
}

export interface WeeklyProfitShareRuleConfig {
  storeId: string;
  storeName: string;
  isEqualSplit: boolean;
  recipients: WeeklyProfitShareRecipientRule[];
}

export interface WeeklyProfitShareRecipientBreakdown {
  name: string;
  percent: number;
  amount: number;
}

export interface WeeklyProfitShareStoreEntry {
  storeId: string;
  storeName: string;
  posRevenue: number;
  stockCost: number;
  bagCost: number;
  bagCount: number;
  totalCost: number;
  netProfit: number;
  divisor: number;
  sharePerPerson: number;
  recipients: string[];
  isEqualSplit?: boolean;
  recipientShares?: WeeklyProfitShareRecipientBreakdown[];
}

export interface WeeklyProfitShareRecipientTotal {
  name: string;
  totalShare: number;
  breakdown: {
    storeId: string;
    storeName: string;
    amount: number;
  }[];
}

export interface WeeklyProfitShare {
  id: number;
  startDate: string;
  endDate: string;
  rangeLabel: string;
  stores: WeeklyProfitShareStoreEntry[];
  recipientTotals: WeeklyProfitShareRecipientTotal[];
  totalPosRevenue: number;
  totalStockCost: number;
  totalBagCost: number;
  totalNetProfit: number;
  confirmedBy: string;
  confirmedAt: string;
  isDeleted?: boolean;
  deletedBy?: string;
  deletedAt?: string;
}

export interface WeeklyPosSaleStoreEntry {
  storeId: string;
  storeName: string;
  billCount: number;
  posStoreRevenue: number;
  memberRevenue: number;
  discountAmount: number;
  bagCount: number;
  bagCost: number;
  grandTotal: number;
}

export interface WeeklyPosSaleSubmission {
  id: number;
  weekLabel: string;
  startDate: string;
  endDate: string;
  storeId: string;
  storeName: string;
  orderIds: number[];
  billNos: string[];
  billCount: number;
  posStoreRevenue: number;
  memberRevenue: number;
  discountAmount: number;
  bagCount: number;
  bagCost: number;
  grandTotal: number;
  storeBreakdown: WeeklyPosSaleStoreEntry[];
  note?: string;
  hasAdditionalBills?: boolean;
  submittedBy: string;
  submittedAt: string;
  submittedAtIso?: string;
  lastAddedBy?: string;
  lastAddedAt?: string;
}

export interface StockLogItem extends StockItem {
  qty: number;
  lineTotal: number;
}

export interface StockLog {
  id: number;
  storeId: string;
  storeName: string;
  vatExempt: boolean;
  requester: string;
  dateTime: string;
  createdAt: string;
  items: StockLogItem[];
  totalPieces: number;
  grandTotal: number;
  pendingDelete: boolean;
  isEventPurchase?: boolean;
  receiptDataUrl?: string;
}

export interface StockDeleteLog {
  id: number;
  stockLogId: number;
  storeId: string;
  storeName: string;
  requester: string;
  dateTime: string;
  totalPieces: number;
  grandTotal: number;
  cancelledBy: string;
  note: string;
  cancelledAt: string;
}

export interface Member {
  id: number;
  code: string;
  name: string;
  phone: string;
  tier: MemberTierId;
  expiresAt: string;
  pin?: string;
}

export interface MemberTierDef {
  id: MemberTierId;
  label: string;
  discount: number;
  badgeBg: string;
  cardDarkBg: string;
  avatarDarkBg: string;
  nameBg: string;
  subTextDark: string;
  pickerCardBg: string;
  pickerSubText: string;
}

export interface AiModalItem {
  uid: number;
  itemId: string;
  qty: number;
}

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

export interface AppState {
  currentUser: { name: string } | null;
  activeRole: string;
  roles: string[];
  users: StaffUser[];
  attendanceLogs: AttendanceLog[];
  activeWangdynastyTab: WangdynastyTab;
  payoutStatusFilter: PayoutStatusFilter;
  payoutCancelLogs: PayoutCancelLog[];
  salaryRecords: SalaryRecord[];
  activeShopStore: string;
  openShopSessions: Record<string, OpenShopSession>;
  shopSidebarOpen: boolean;
  activeShopSubTab: ShopSubTab;
  shopCarts: Record<string, ShopCartItem[]>;
  shopDiscounts: Record<string, ShopDiscountState>;
  shopSelectedMemberByStore: Record<string, string | number>;
  editingShopOrderId: number | null;
  shopOrders: ShopOrder[];
  activeStockStore: string;
  stockSidebarOpen: boolean;
  stockQuantities: Record<string, Record<string, number>>;
  stockMenuCounts: Record<string, Record<string, number>>;
  stockLogs: StockLog[];
  stockDeleteLogs: StockDeleteLog[];
  bagLogs: BagLog[];
  weeklyProfitShares: WeeklyProfitShare[];
  weeklyPosSaleSubmissions: WeeklyPosSaleSubmission[];
  weeklyShareRules: WeeklyProfitShareRuleConfig[];
  rolePaymentRules: RolePaymentRule[];
  questConfigs: StoreQuestConfig[];
  goldTaelConfig: GoldTaelConfig;
  goldTaelRedemptions: GoldTaelRedemption[];
  goldTaelQuestClaims: GoldTaelQuestClaim[];
  goldTaelQuestSubmissions: GoldTaelQuestSubmission[];
  goldTaelResetLogs: GoldTaelResetLog[];
  stockHistoryFilter: StockHistoryFilter;
  lsInventoryBalances: Record<string, number>;
  customMenus: MenuItem[];
  customSetMenus: TropicalSetMenu[];
  customStockItems: StockItem[];
  menuPriceOverrides: Record<string, number>;
  members: Member[];
  memberStatusFilter: MemberStatusFilter;
  adminNotifications: AdminNotification[];
  pnlDatePreset: PnLDatePreset;
}
