export type AppViewName = 'home' | 'wangdynasty' | 'shop' | 'stock' | 'member' | 'pnl' | 'admin';

export type WangdynastyTab = 'payroll' | 'summary' | 'attendance' | 'ls_stock';
export type PayoutStatusFilter = 'all' | 'paid' | 'unpaid';
export type ShopSubTab = 'order' | 'kitchen';
export type StockHistoryFilter = 'mine' | 'all';
export type MemberStatusFilter = 'all' | 'active' | 'expired';
export type MemberTierId = 'VVIP' | 'SILVER' | 'GOLD' | 'RED' | 'BLACK';
export type PnLDatePreset = 'all' | 'today' | '7d' | 'month';

export interface StaffUser {
  id: number | string;
  name: string;
  role: string;
  pin?: string;
  accessType?: 'full_admin' | 'pnl_store' | string;
  allowedStore?: string;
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
  status: 'kitchen' | 'cooked' | 'served' | 'paid';
  createdAt: string;
  createdTime: string;
  paidAt?: string;
  staffName: string;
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
  stockHistoryFilter: StockHistoryFilter;
  lsInventoryBalances: Record<string, number>;
  customMenus: MenuItem[];
  customSetMenus: TropicalSetMenu[];
  customStockItems: StockItem[];
  menuPriceOverrides: Record<string, number>;
  members: Member[];
  memberStatusFilter: MemberStatusFilter;
  pnlDatePreset: PnLDatePreset;
}
