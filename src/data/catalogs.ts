import type {
  GoldTaelConfig,
  GoldTaelQuestItem,
  GoldTaelRewardItem,
  MemberTierDef,
  MemberTierId,
  MenuItem,
  QuestDateScope,
  RolePaymentRule,
  ShopCartItem,
  ShopOrder,
  StaffUser,
  StockItem,
  StockLogItem,
  StoreDef,
  StoreQuestConfig,
  TropicalSetMenu,
  WeeklyProfitShareRuleConfig,
} from '../types';

export const STORAGE_KEY = 'wangdynasty_mgmt_v4';

export interface JobRoleConfig {
  id: string;
  name: string;
  type: 'proportional_cap' | 'hourly';
  baseSalary?: number;
  requiredHours?: number;
  maxSalary?: number;
  hourlyRate?: number;
  ruleLabel: string;
}

export const EMPLOYEE_JOB_ROLES: JobRoleConfig[] = [
  {
    id: 'bodyguard',
    name: 'บอดี้การ์ด',
    type: 'proportional_cap',
    baseSalary: 50000,
    requiredHours: 4,
    maxSalary: 150000,
    ruleLabel: 'ฐาน 50,000 / 4 ชม. (สูงสุด 150,000)',
  },
  {
    id: 'restaurant',
    name: 'ร้านอาหาร',
    type: 'proportional_cap',
    baseSalary: 30000,
    requiredHours: 4,
    maxSalary: 90000,
    ruleLabel: 'ฐาน 30,000 / 4 ชม. (สูงสุด 90,000)',
  },
  {
    id: 'ls_garage',
    name: 'อู่ LS',
    type: 'hourly',
    hourlyRate: 2000,
    ruleLabel: 'ชั่วโมงทำงาน 2,000 / ชม.',
  },
  {
    id: 'singer',
    name: 'นักร้อง',
    type: 'proportional_cap',
    baseSalary: 50000,
    requiredHours: 4,
    maxSalary: 150000,
    ruleLabel: 'ฐาน 50,000 / 4 ชม. (สูงสุด 150,000)',
  },
];

export const BAG_UNIT_PRICE = 200;

export const MEMBER_NEW_MENU_ID = 'pos_member_new';
export const MEMBER_NEW_PRICE = 30000;
export const MEMBER_RENEW_MENU_ID = 'pos_member_renew';
export const MEMBER_RENEW_PRICE = 20000;

export interface PosMemberMenuDef {
  id: typeof MEMBER_NEW_MENU_ID | typeof MEMBER_RENEW_MENU_ID;
  kind: 'new' | 'renew';
  name: string;
  price: number;
  desc: string;
}

export const POS_MEMBER_MENUS: PosMemberMenuDef[] = [
  {
    id: MEMBER_NEW_MENU_ID,
    kind: 'new',
    name: 'Member ใหม่',
    price: MEMBER_NEW_PRICE,
    desc: 'สมัครสมาชิกใหม่ (ไม่นับรวมยอด POS ร้าน & Quest)',
  },
  {
    id: MEMBER_RENEW_MENU_ID,
    kind: 'renew',
    name: 'ต่ออายุ Member',
    price: MEMBER_RENEW_PRICE,
    desc: 'ต่ออายุบัตรสมาชิก (ไม่นับรวมยอด POS ร้าน & Quest)',
  },
];

export function getMemberPosItemKind(
  item: Pick<ShopCartItem, 'menuId' | 'name'> | null | undefined
): 'new' | 'renew' | null {
  if (!item) return null;
  const id = String(item.menuId || '').trim();
  const name = String(item.name || '').trim();
  if (id === MEMBER_NEW_MENU_ID || name === 'Member ใหม่') return 'new';
  if (id === MEMBER_RENEW_MENU_ID || name === 'ต่ออายุ Member') return 'renew';
  return null;
}

export function isMemberPosCartItem(
  item: Pick<ShopCartItem, 'menuId' | 'name'> | null | undefined
): boolean {
  return getMemberPosItemKind(item) !== null;
}

export interface SplitShopOrderRevenueResult {
  posStoreRevenue: number;
  memberNewRevenue: number;
  memberRenewRevenue: number;
  memberTotalRevenue: number;
  memberNewCount: number;
  memberRenewCount: number;
}

export function splitShopOrderRevenue(
  order: Pick<ShopOrder, 'items' | 'grandTotal'>
): SplitShopOrderRevenueResult {
  let memberNewRevenue = 0;
  let memberRenewRevenue = 0;
  let memberNewCount = 0;
  let memberRenewCount = 0;

  (order.items || []).forEach((item) => {
    const kind = getMemberPosItemKind(item);
    if (!kind) return;
    const qty = Math.max(0, Number(item.qty || 0));
    const lineTotal = Math.max(0, Number(item.unitPrice || 0)) * qty;
    if (kind === 'new') {
      memberNewRevenue += lineTotal;
      memberNewCount += qty;
    } else if (kind === 'renew') {
      memberRenewRevenue += lineTotal;
      memberRenewCount += qty;
    }
  });

  const memberTotalRevenue = memberNewRevenue + memberRenewRevenue;
  const posStoreRevenue = Math.max(
    0,
    Number(order.grandTotal || 0) - memberTotalRevenue
  );

  return {
    posStoreRevenue,
    memberNewRevenue,
    memberRenewRevenue,
    memberTotalRevenue,
    memberNewCount,
    memberRenewCount,
  };
}

export interface WeeklyProfitShareRule {
  storeId: string;
  storeName: string;
  recipients: string[];
}

export const WEEKLY_PROFIT_SHARE_RULES: WeeklyProfitShareRule[] = [
  {
    storeId: 'triad',
    storeName: 'Triad',
    recipients: ['Jacky Wang', 'Arthur Wang', 'Daruma Wang', 'Garret Wallenka'],
  },
  {
    storeId: 'wigwam',
    storeName: 'WigWam',
    recipients: ['Jacky Wang', 'Breeze OceanSpring', 'PaoPei Wang', 'Arthur Wang'],
  },
  {
    storeId: 'momo',
    storeName: 'MoMo',
    recipients: ['Jacky Wang', 'Alan Hawkins pinpolar'],
  },
  {
    storeId: 'bean_machine',
    storeName: 'Bean Machine',
    recipients: ['Jacky Wang', 'Meanarin Wang', 'Kato Hoshi'],
  },
];

export function buildEqualSplitPercents(count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor((100 / count) * 100) / 100;
  const percents = Array.from({ length: count }, () => base);
  const currentSum = Math.round(base * count * 100) / 100;
  const diff = Math.round((100 - currentSum) * 100) / 100;
  if (diff !== 0) {
    percents[count - 1] = Math.round((percents[count - 1] + diff) * 100) / 100;
  }
  return percents;
}

export function getDefaultWeeklyShareRuleConfigs(): WeeklyProfitShareRuleConfig[] {
  return WEEKLY_PROFIT_SHARE_RULES.map((rule) => {
    const percents = buildEqualSplitPercents(rule.recipients.length);
    return {
      storeId: rule.storeId,
      storeName: rule.storeName,
      isEqualSplit: true,
      recipients: rule.recipients.map((name, idx) => ({
        name,
        percent: percents[idx] ?? 0,
      })),
    };
  });
}

export function normalizeAllowedStores(
  rawAllowedStores?: unknown,
  rawAllowedStore?: unknown
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  if (Array.isArray(rawAllowedStores)) {
    rawAllowedStores.forEach((entry) => {
      const id = String(entry || '').trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        result.push(id);
      }
    });
  }
  const single = String(rawAllowedStore || '').trim();
  if (single && !seen.has(single)) {
    seen.add(single);
    result.push(single);
  }
  return result;
}

export function formatAllowedStoresLabel(storeIds: string[]): string {
  if (!storeIds || storeIds.length === 0) return '';
  const names = storeIds.map(
    (id) => STOCK_STORES.find((s) => s.id === id)?.name || id
  );
  return `ดูงบกำไรขาดทุน ${names.join(', ')}`.slice(0, 120);
}

export const PRESET_STAFF_DIRECTORY: Omit<StaffUser, 'id'>[] = [
  {
    name: 'Alan Hawkins pinpolar',
    role: 'ร้านอาหาร',
    pin: '2323',
    accessType: 'pnl_store',
    allowedStore: 'momo',
    accessLabel: 'ดูงบกำไรขาดทุน MoMo',
  },
  { name: 'Alessandra Montoy', role: 'ร้านอาหาร' },
  { name: 'Anchen De Morcerf', role: 'ร้านอาหาร' },
  { name: 'Apollow Genozide', role: 'ร้านอาหาร' },
  {
    name: 'Arthur Wang',
    role: 'Admin',
    pin: '2323',
    accessType: 'full_admin',
    accessLabel: 'เทียบเท่าแอดมิน (ทุกระบบ)',
  },
  { name: 'August Reed', role: 'ร้านอาหาร' },
  { name: 'Austin henderson', role: 'ร้านอาหาร' },
  {
    name: 'Bram Wang',
    role: 'Admin',
    pin: '2323',
    accessType: 'full_admin',
    accessLabel: 'เทียบเท่าแอดมิน (ทุกระบบ)',
  },
  {
    name: 'Breeze OceanSpring',
    role: 'ร้านอาหาร',
    pin: '2323',
    accessType: 'pnl_store',
    allowedStore: 'wigwam',
    accessLabel: 'ดูงบกำไรขาดทุน WigWam',
  },
  { name: 'Carlo De Franco', role: 'ร้านอาหาร' },
  { name: 'Casper Prescott', role: 'ร้านอาหาร' },
  { name: 'Cherryn Wyndermoor', role: 'ร้านอาหาร' },
  { name: 'Clare Lucie', role: 'ร้านอาหาร' },
  {
    name: 'Daruma Wang',
    role: 'Admin',
    pin: '2323',
    accessType: 'full_admin',
    accessLabel: 'เทียบเท่าแอดมิน (ทุกระบบ)',
  },
  { name: 'Dwight Nolan', role: 'ร้านอาหาร' },
  { name: 'Francesco Ross', role: 'ร้านอาหาร' },
  { name: 'Frederick Cherman', role: 'ร้านอาหาร' },
  {
    name: 'Garret Wallenka',
    role: 'ร้านอาหาร',
    pin: '2323',
    accessType: 'pnl_store',
    allowedStore: 'triad',
    accessLabel: 'ดูงบกำไรขาดทุน Triad',
  },
  { name: 'Giselle Ho', role: 'ร้านอาหาร' },
  { name: 'Hughie Lunaris', role: 'ร้านอาหาร' },
  {
    name: 'Jacky Wang',
    role: 'Admin',
    pin: '2323',
    accessType: 'full_admin',
    accessLabel: 'เทียบเท่าแอดมิน (ทุกระบบ)',
  },
  { name: 'Jacob Hawkins', role: 'ร้านอาหาร' },
  { name: 'Joel Prince Castano', role: 'ร้านอาหาร' },
  {
    name: 'Kato Hoshi',
    role: 'ร้านอาหาร',
    pin: '2323',
    accessType: 'pnl_store',
    allowedStore: 'bean_machine',
    accessLabel: 'ดูงบกำไรขาดทุน Bean Machine',
  },
  { name: 'Ken Burton', role: 'ร้านอาหาร' },
  {
    name: 'Kenzo Wang',
    role: 'Admin',
    pin: '2323',
    accessType: 'full_admin',
    accessLabel: 'เทียบเท่าแอดมิน (ทุกระบบ)',
  },
  { name: 'Kieran Collins', role: 'ร้านอาหาร' },
  { name: 'Kusunoki Karen', role: 'ร้านอาหาร' },
  { name: 'Lionel Hawkins', role: 'ร้านอาหาร' },
  { name: 'Luna Quior', role: 'ร้านอาหาร' },
  { name: 'Matthew Westwood', role: 'ร้านอาหาร' },
  {
    name: 'Meanarin Wang',
    role: 'Admin',
    pin: '2323',
    accessType: 'full_admin',
    accessLabel: 'เทียบเท่าแอดมิน (ทุกระบบ)',
  },
  {
    name: 'Mingming Wang',
    role: 'ร้านอาหาร',
    pin: '2323',
    accessType: 'pnl_store',
    allowedStore: 'wigwam',
    accessLabel: 'ดูงบกำไรขาดทุน WigWam',
  },
  { name: 'Mingrou Zhao', role: 'ร้านอาหาร' },
  { name: 'Morgan Wideland', role: 'ร้านอาหาร' },
  { name: 'Mui Soramori', role: 'ร้านอาหาร' },
  { name: 'Natee Benford', role: 'ร้านอาหาร' },
  { name: 'PaoPei Wang', role: 'ร้านอาหาร' },
  { name: 'Phineas Hammerington', role: 'ร้านอาหาร' },
  { name: 'Raito Karen', role: 'ร้านอาหาร' },
  { name: 'Ravik Dorne', role: 'ร้านอาหาร' },
  { name: 'Rika Karen', role: 'ร้านอาหาร' },
  { name: 'Rinka Kurenai', role: 'ร้านอาหาร' },
  { name: 'Ryo Karen phatmala', role: 'ร้านอาหาร' },
  { name: 'Ryujin Patrick Karen', role: 'ร้านอาหาร' },
  { name: 'Sanite Gabriella', role: 'ร้านอาหาร' },
  { name: 'Shalnark Morow', role: 'ร้านอาหาร' },
  { name: 'Sierra Henderson', role: 'ร้านอาหาร' },
  { name: 'Sofia rocketsime', role: 'ร้านอาหาร' },
  { name: 'Sylvia Henderson', role: 'ร้านอาหาร' },
  { name: 'Teeraphat Boonruang', role: 'ร้านอาหาร' },
  { name: 'Varrick dxtsosadth', role: 'ร้านอาหาร' },
  { name: 'Victor', role: 'ร้านอาหาร' },
];

export function getDefaultRolePaymentRules(): RolePaymentRule[] {
  return [
    {
      roleName: 'บอดี้การ์ด',
      enabled: true,
      calcMode: 'proportional_cap',
      baseSalary: 50000,
      requiredHours: 4,
      hourlyRate: 12500,
      minHours: 0,
      minSalary: 0,
      maxSalary: 150000,
      belowMinMode: 'prorate',
    },
    {
      roleName: 'ร้านอาหาร',
      enabled: true,
      calcMode: 'proportional_cap',
      baseSalary: 30000,
      requiredHours: 4,
      hourlyRate: 7500,
      minHours: 0,
      minSalary: 0,
      maxSalary: 90000,
      belowMinMode: 'prorate',
    },
    {
      roleName: 'อู่ LS',
      enabled: true,
      calcMode: 'hourly',
      baseSalary: 0,
      requiredHours: 1,
      hourlyRate: 2000,
      minHours: 0,
      minSalary: 0,
      maxSalary: 0,
      belowMinMode: 'prorate',
    },
    {
      roleName: 'นักร้อง',
      enabled: true,
      calcMode: 'proportional_cap',
      baseSalary: 50000,
      requiredHours: 4,
      hourlyRate: 12500,
      minHours: 0,
      minSalary: 0,
      maxSalary: 150000,
      belowMinMode: 'prorate',
    },
    {
      roleName: 'Admin',
      enabled: false,
      calcMode: 'proportional_cap',
      baseSalary: 0,
      requiredHours: 4,
      hourlyRate: 0,
      minHours: 0,
      minSalary: 0,
      maxSalary: 0,
      belowMinMode: 'prorate',
    },
  ];
}

export function buildDefaultRuleForRole(roleName: string): RolePaymentRule {
  const clean = String(roleName || '').trim();
  const defaults = getDefaultRolePaymentRules();
  const preset = defaults.find(
    (r) => r.roleName.toLowerCase() === clean.toLowerCase()
  );
  if (preset) return { ...preset };
  const isAdmin = clean.toLowerCase() === 'admin' || clean === 'แอดมิน';
  return {
    roleName: clean,
    enabled: !isAdmin,
    calcMode: 'proportional_cap',
    baseSalary: isAdmin ? 0 : 30000,
    requiredHours: 4,
    hourlyRate: isAdmin ? 0 : 7500,
    minHours: 0,
    minSalary: 0,
    maxSalary: isAdmin ? 0 : 90000,
    belowMinMode: 'prorate',
  };
}

export function sanitizeRolePaymentRule(raw: Partial<RolePaymentRule> & { roleName: string }): RolePaymentRule {
  const fallback = buildDefaultRuleForRole(raw.roleName);
  const num = (v: unknown, def: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : def;
  };
  const calcMode =
    raw.calcMode === 'hourly' ||
    raw.calcMode === 'min_max_avg' ||
    raw.calcMode === 'proportional_cap'
      ? raw.calcMode
      : fallback.calcMode;
  return {
    roleName: String(raw.roleName || fallback.roleName).trim(),
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : fallback.enabled,
    calcMode,
    baseSalary: Math.round(num(raw.baseSalary, fallback.baseSalary)),
    requiredHours: Math.max(0.5, num(raw.requiredHours, fallback.requiredHours || 4)),
    hourlyRate: Math.round(num(raw.hourlyRate, fallback.hourlyRate)),
    minHours: num(raw.minHours, fallback.minHours),
    minSalary: Math.round(num(raw.minSalary, fallback.minSalary)),
    maxSalary: Math.round(num(raw.maxSalary, fallback.maxSalary)),
    belowMinMode: raw.belowMinMode === 'zero' ? 'zero' : 'prorate',
  };
}

export function mergeRolePaymentRules(
  roles: string[] = [],
  savedRules: RolePaymentRule[] = []
): RolePaymentRule[] {
  const defaultList = getDefaultRolePaymentRules();
  const allRoleNames = Array.from(
    new Set([
      ...defaultList.map((r) => r.roleName),
      ...(roles || []).map((r) => String(r || '').trim()).filter(Boolean),
      ...(savedRules || []).map((r) => String(r?.roleName || '').trim()).filter(Boolean),
    ])
  );

  const savedMap = new Map<string, RolePaymentRule>();
  (savedRules || []).forEach((r) => {
    const clean = String(r?.roleName || '').trim();
    if (clean) {
      savedMap.set(clean.toLowerCase(), sanitizeRolePaymentRule({ ...r, roleName: clean }));
    }
  });

  return allRoleNames.map((name) => {
    const found = savedMap.get(name.toLowerCase());
    return found ? found : buildDefaultRuleForRole(name);
  });
}

export function getRuleMidpointAverage(rule: RolePaymentRule): number {
  const minPay = Math.max(0, Number(rule.minSalary) || 0);
  const maxPay = Math.max(0, Number(rule.maxSalary) || 0);
  if (maxPay > 0) {
    const upper = Math.max(minPay, maxPay);
    return Math.round((minPay + upper) / 2);
  }
  if (minPay > 0) return Math.round(minPay);
  if (rule.calcMode === 'hourly') return Math.round(Number(rule.hourlyRate) || 0);
  return Math.round(Number(rule.baseSalary) || 0);
}

export function getRuleHourlyAverage(rule: RolePaymentRule): number {
  if (!rule.enabled) return 0;
  if (rule.calcMode === 'hourly') {
    return Math.round((Number(rule.hourlyRate) || 0) * 100) / 100;
  }
  if (rule.calcMode === 'min_max_avg') {
    const mid = getRuleMidpointAverage(rule);
    const hrs = Math.max(1, Number(rule.minHours) || Number(rule.requiredHours) || 4);
    return Math.round((mid / hrs) * 100) / 100;
  }
  const req = Math.max(0.5, Number(rule.requiredHours) || 4);
  return Math.round(((Number(rule.baseSalary) || 0) / req) * 100) / 100;
}

export function formatRoleRuleSummaryLabel(rule: RolePaymentRule): string {
  if (!rule.enabled) return 'ปิดคำนวณเงินเดือน';
  const minTxt = rule.minSalary > 0 ? `ขั้นต่ำ ${rule.minSalary.toLocaleString('th-TH')}` : 'ไม่มีขั้นต่ำ';
  const maxTxt = rule.maxSalary > 0 ? `สูงสุด ${rule.maxSalary.toLocaleString('th-TH')}` : 'ไม่จำกัดสูงสุด';
  const midAvg = getRuleMidpointAverage(rule);
  if (rule.calcMode === 'min_max_avg') {
    return `เฉลี่ยช่วง (${minTxt} · ${maxTxt}) = ${midAvg.toLocaleString('th-TH')} ฿`;
  }
  if (rule.calcMode === 'hourly') {
    return `${rule.hourlyRate.toLocaleString('th-TH')} ฿/ชม. (${minTxt} · ${maxTxt})`;
  }
  return `ฐาน ${rule.baseSalary.toLocaleString('th-TH')} / ${rule.requiredHours} ชม. (${minTxt} · ${maxTxt})`;
}

export function resolveRolePaymentRule(
  roleNameOrId: string,
  rolePaymentRules?: RolePaymentRule[]
): RolePaymentRule | null {
  const raw = String(roleNameOrId || '').trim();
  if (!raw) return null;
  const legacyCfg = EMPLOYEE_JOB_ROLES.find(
    (r) => r.name.toLowerCase() === raw.toLowerCase() || r.id.toLowerCase() === raw.toLowerCase()
  );
  const lookupName = legacyCfg ? legacyCfg.name : raw;
  const rules =
    rolePaymentRules && rolePaymentRules.length > 0
      ? rolePaymentRules
      : getDefaultRolePaymentRules();
  const matched = rules.find(
    (r) => r.roleName.trim().toLowerCase() === lookupName.toLowerCase()
  );
  if (matched) return matched;
  if (legacyCfg) return buildDefaultRuleForRole(legacyCfg.name);
  return null;
}

export function getJobRoleConfig(roleNameOrId: string): JobRoleConfig {
  const val = String(roleNameOrId || '').trim();
  return EMPLOYEE_JOB_ROLES.find((r) => r.name === val || r.id === val) || EMPLOYEE_JOB_ROLES[0];
}

export function calculateWeeklyBaseSalary(
  roleNameOrId: string,
  hoursWorked: number,
  rolePaymentRules?: RolePaymentRule[]
): number {
  const hrs = Math.max(0, Number(hoursWorked) || 0);
  if (hrs <= 0) return 0;

  const rule = resolveRolePaymentRule(roleNameOrId, rolePaymentRules);
  if (!rule) {
    // Fallback for unknown legacy calls when custom rules list doesn't include role
    const roleCfg = getJobRoleConfig(roleNameOrId);
    if (roleCfg.type === 'hourly') {
      return Math.round(hrs * (roleCfg.hourlyRate ?? 2000));
    }
    const req = roleCfg.requiredHours ?? 4;
    const base = roleCfg.baseSalary ?? 50000;
    const max = roleCfg.maxSalary ?? 150000;
    return Math.round(Math.min(max, (hrs / req) * base));
  }

  if (!rule.enabled) return 0;

  const minHours = Math.max(0, Number(rule.minHours) || 0);
  const minPay = Math.max(0, Number(rule.minSalary) || 0);
  const maxPayRaw = Math.max(0, Number(rule.maxSalary) || 0);
  const effectiveMax = maxPayRaw > 0 ? Math.max(minPay, maxPayRaw) : 0;

  const computeRaw = (): number => {
    if (rule.calcMode === 'hourly') {
      return hrs * Math.max(0, Number(rule.hourlyRate) || 0);
    }
    if (rule.calcMode === 'min_max_avg') {
      const mid =
        effectiveMax > 0 ? (minPay + effectiveMax) / 2 : minPay;
      if (minHours > 0 && hrs < minHours) {
        return (hrs / minHours) * mid;
      }
      return mid;
    }
    const req = Math.max(0.5, Number(rule.requiredHours) || 4);
    const base = Math.max(0, Number(rule.baseSalary) || 0);
    return (hrs / req) * base;
  };

  if (minHours > 0 && hrs < minHours) {
    if (rule.belowMinMode === 'zero') {
      return 0;
    }
    const prorated = computeRaw();
    const capped = effectiveMax > 0 ? Math.min(effectiveMax, prorated) : prorated;
    return Math.round(Math.max(0, capped));
  }

  const rawPay = computeRaw();
  let bounded = Math.max(minPay, rawPay);
  if (effectiveMax > 0) {
    bounded = Math.min(effectiveMax, bounded);
  }
  return Math.round(Math.max(0, bounded));
}

export const STOCK_STORES: StoreDef[] = [
  {
    id: 'tropical_heights',
    name: 'Tropical Heights',
    icon: '🌴',
    logo: 'https://i.postimg.cc/1RLYp1V2/1.png',
    desc: 'ร้านอาหาร & บาร์เขตร้อน',
    vatExempt: false,
  },
  {
    id: 'tiki_bar',
    name: 'Tiki Bar',
    icon: '🍹',
    logo: 'https://i.postimg.cc/HWfPQ18f/2.png',
    desc: 'ค็อกเทล & บาร์ริมหาด',
    vatExempt: false,
  },
  {
    id: 'ls_customs',
    name: 'LS Customs',
    icon: '🔧',
    logo: 'https://i.postimg.cc/tRLmhGVb/3.png',
    desc: 'อู่ซ่อมรถและแต่งรถ (ยกเว้น Vat 5% ทุกชิ้น)',
    vatExempt: true,
  },
  {
    id: 'triad',
    name: 'Triad',
    icon: '🐉',
    logo: 'https://i.postimg.cc/NGWP1vrs/5.png',
    desc: 'ภัตตาคารอาหารจีน & เหล้าชั้นเลิศ',
    vatExempt: false,
  },
  {
    id: 'momo',
    name: 'MoMo',
    icon: '🥞',
    logo: 'https://i.postimg.cc/zD9PnYRJ/4.png',
    desc: 'คาเฟ่เบเกอรี่ & อาหารเช้า',
    vatExempt: false,
  },
  {
    id: 'wigwam',
    name: 'WigWam',
    icon: '🍔',
    logo: 'https://i.postimg.cc/3rPbgQDJ/6.png',
    desc: 'เบอร์เกอร์ ไก่ทอด & เครื่องดื่มโซดา',
    vatExempt: false,
  },
  {
    id: 'bean_machine',
    name: 'Bean Machine',
    icon: '☕',
    logo: 'https://i.postimg.cc/FF2njXJK/7.png',
    desc: 'ร้านกาแฟ เบเกอรี่ & ชาผลไม้',
    vatExempt: false,
  },
  {
    id: 'wang_cafe',
    name: 'Wang Cafe',
    icon: '🏮',
    logo: 'https://i.postimg.cc/MZhryJfC/image.png',
    desc: 'คาเฟ่ซิกเนเจอร์ Wangdynasty',
    vatExempt: false,
  },
];

export function buildDefaultQuestConfigForStore(store: StoreDef): StoreQuestConfig {
  return {
    storeId: store.id,
    storeName: store.name,
    enabled: false,
    targetAmount: 100000,
    title: 'เป้าหมายยอดขายหน้าร้าน POS',
    dateScope: 'week',
    startDate: '',
    endDate: '',
    updatedBy: '',
    updatedAtIso: '',
  };
}

export function sanitizeStoreQuestConfig(
  raw: Partial<StoreQuestConfig> & { storeId: string }
): StoreQuestConfig {
  const storeObj =
    STOCK_STORES.find((s) => s.id === raw.storeId) || {
      id: raw.storeId,
      name: raw.storeName || raw.storeId,
      icon: '🏪',
      logo: '',
      desc: '',
      vatExempt: false,
    };
  const scopeRaw = raw.dateScope;
  const validScope: QuestDateScope =
    scopeRaw === 'today' ||
    scopeRaw === 'week' ||
    scopeRaw === 'month' ||
    scopeRaw === 'all' ||
    scopeRaw === 'custom'
      ? scopeRaw
      : 'week';

  const targetNum = Number(raw.targetAmount);
  const safeTarget =
    Number.isFinite(targetNum) && targetNum >= 0
      ? Math.min(1000000000, Math.round(targetNum))
      : 100000;

  return {
    storeId: storeObj.id,
    storeName: String(raw.storeName || storeObj.name).trim().slice(0, 120),
    enabled: Boolean(raw.enabled),
    targetAmount: safeTarget,
    title:
      String(raw.title || 'เป้าหมายยอดขายหน้าร้าน POS').trim().slice(0, 120) ||
      'เป้าหมายยอดขายหน้าร้าน POS',
    dateScope: validScope,
    startDate: String(raw.startDate || '').slice(0, 32),
    endDate: String(raw.endDate || '').slice(0, 32),
    updatedBy: String(raw.updatedBy || '').slice(0, 120),
    updatedAtIso: String(raw.updatedAtIso || '').slice(0, 64),
  };
}

export function getDefaultQuestConfigs(): StoreQuestConfig[] {
  return STOCK_STORES.map((s) => buildDefaultQuestConfigForStore(s));
}

export function mergeQuestConfigs(
  savedConfigs: Partial<StoreQuestConfig>[] = []
): StoreQuestConfig[] {
  const savedMap = new Map<string, StoreQuestConfig>();
  (savedConfigs || []).forEach((cfg) => {
    const sid = String(cfg?.storeId || '').trim();
    if (sid) {
      savedMap.set(sid, sanitizeStoreQuestConfig({ ...cfg, storeId: sid }));
    }
  });
  return STOCK_STORES.map(
    (s) => savedMap.get(s.id) || buildDefaultQuestConfigForStore(s)
  );
}

export function getDefaultGoldTaelRewards(): GoldTaelRewardItem[] {
  return [
    {
      id: 'reward_discount_500',
      name: 'คูปองเงินสด / ส่วนลดพิเศษ',
      taelsRequired: 5,
      stockQty: 10,
      imageUrl: '',
      description: 'ใช้แลกสิทธิพิเศษหน้าร้านเครือ Wangdynasty',
      enabled: true,
      updatedAtIso: '',
    },
    {
      id: 'reward_premium_set',
      name: 'เซ็ตอาหารเครื่องดื่มพรีเมียมฟรี',
      taelsRequired: 15,
      stockQty: 10,
      imageUrl: '',
      description: 'เลือกรับเซ็ตเมนูพิเศษได้ 1 เซ็ตที่หน้าร้าน',
      enabled: true,
      updatedAtIso: '',
    },
    {
      id: 'reward_vip_gift',
      name: 'ของรางวัลระดับ VIP ประจำเดือน',
      taelsRequired: 30,
      stockQty: 5,
      imageUrl: '',
      description: 'ของสมนาคุณพิเศษสำหรับสมาชิกที่สะสมครบตามกำหนด',
      enabled: true,
      updatedAtIso: '',
    },
  ];
}

export function isSafeHttpUrl(rawUrl: unknown): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizePosterUrls(rawList: unknown): string[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of rawList) {
    const clean = String(item || '').trim().slice(0, 500);
    if (!clean || !isSafeHttpUrl(clean) || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 10) break;
  }
  return out;
}

export function isValidFourDigitPin(rawPin: unknown): boolean {
  return /^\d{4}$/.test(String(rawPin || '').trim());
}

const VALID_MEMBER_TIER_IDS: MemberTierId[] = [
  'VVIP',
  'SILVER',
  'GOLD',
  'RED',
  'BLACK',
];

export function sanitizeTierMultipliers(
  raw: unknown
): Partial<Record<MemberTierId, number>> {
  const out: Partial<Record<MemberTierId, number>> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const obj = raw as Record<string, unknown>;
  VALID_MEMBER_TIER_IDS.forEach((tier) => {
    const val = obj[tier];
    if (val === undefined || val === null || String(val).trim() === '') return;
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0.1 && num <= 1000) {
      out[tier] = Math.round(num * 100) / 100;
    }
  });
  return out;
}

export function getDefaultGoldTaelConfig(): GoldTaelConfig {
  return {
    bahtPerTael: 1000,
    taelMultiplier: 1,
    tierMultipliers: {},
    dailySpendLimitBaht: null,
    rewards: getDefaultGoldTaelRewards(),
    quests: [],
    posterUrls: [],
    activeCycleStartIso: '',
    lastResetMonthKey: '',
    lastResetBy: '',
    lastResetAtIso: '',
    updatedBy: '',
    updatedAtIso: '',
  };
}

export function sanitizeGoldTaelQuest(
  raw: Partial<GoldTaelQuestItem>,
  fallbackIdx = 0
): GoldTaelQuestItem {
  const cleanId =
    String(raw.id || `quest_${Date.now()}_${fallbackIdx}`)
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 64) || `quest_${fallbackIdx}`;
  const cleanTitle =
    String(raw.title || '').trim().slice(0, 120) || 'เควสสะสมตำลึงทอง';
  const allowPhotoUpload = Boolean(raw.allowPhotoUpload);
  const requireAdminApproval = Boolean(raw.requireAdminApproval);
  const targetNum = Number(raw.targetSpendBaht);
  const safeTargetSpendBaht = allowPhotoUpload
    ? Number.isFinite(targetNum) && targetNum >= 0
      ? Math.min(100000000, Math.round(targetNum))
      : 0
    : Number.isFinite(targetNum) && targetNum >= 1
      ? Math.min(100000000, Math.round(targetNum))
      : 1000;
  const cleanRewardName =
    String(raw.rewardName || '').trim().slice(0, 120) || 'ของรางวัลพิเศษจากเควส';
  const taelsNum = Number(raw.rewardTaels);
  const safeRewardTaels =
    Number.isFinite(taelsNum) && taelsNum >= 0
      ? Math.min(100000, Math.round(taelsNum))
      : 0;
  const rawImg = String(raw.rewardImageUrl || '').trim().slice(0, 500);
  const safeRewardImageUrl = rawImg && isSafeHttpUrl(rawImg) ? rawImg : '';

  return {
    id: cleanId,
    title: cleanTitle,
    description: String(raw.description || '').trim().slice(0, 200),
    questType: raw.questType === 'daily' ? 'daily' : 'cycle',
    targetSpendBaht: safeTargetSpendBaht,
    rewardName: cleanRewardName,
    rewardTaels: safeRewardTaels,
    rewardImageUrl: safeRewardImageUrl,
    allowPhotoUpload,
    requireAdminApproval,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    updatedAtIso: String(raw.updatedAtIso || '').slice(0, 64),
  };
}

export function sanitizeGoldTaelReward(
  raw: Partial<GoldTaelRewardItem>,
  fallbackIdx = 0
): GoldTaelRewardItem {
  const cleanId =
    String(raw.id || `reward_${Date.now()}_${fallbackIdx}`)
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 64) || `reward_${fallbackIdx}`;
  const cleanName =
    String(raw.name || '').trim().slice(0, 120) || 'ของรางวัลพิเศษ';
  const reqNum = Number(raw.taelsRequired);
  const safeTaels =
    Number.isFinite(reqNum) && reqNum >= 1
      ? Math.min(1000000, Math.round(reqNum))
      : 1;
  let safeStockQty: number | null = null;
  if (
    raw.stockQty !== undefined &&
    raw.stockQty !== null &&
    String(raw.stockQty) !== ''
  ) {
    const stockNum = Number(raw.stockQty);
    if (Number.isFinite(stockNum)) {
      safeStockQty = Math.max(0, Math.min(1000000, Math.round(stockNum)));
    }
  }
  const rawImg = String(raw.imageUrl || '').trim().slice(0, 500);
  const safeImageUrl = rawImg && isSafeHttpUrl(rawImg) ? rawImg : '';

  return {
    id: cleanId,
    name: cleanName,
    taelsRequired: safeTaels,
    stockQty: safeStockQty,
    imageUrl: safeImageUrl,
    description: String(raw.description || '').trim().slice(0, 200),
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    updatedAtIso: String(raw.updatedAtIso || '').slice(0, 64),
  };
}

export function sanitizeGoldTaelConfig(
  raw?: Partial<GoldTaelConfig> | null
): GoldTaelConfig {
  const fallback = getDefaultGoldTaelConfig();
  if (!raw || typeof raw !== 'object') return fallback;
  const rateNum = Number(raw.bahtPerTael);
  const safeBahtPerTael =
    Number.isFinite(rateNum) && rateNum >= 1
      ? Math.min(100000000, Math.round(rateNum))
      : fallback.bahtPerTael;
  const multNum = Number(raw.taelMultiplier);
  const safeMultiplier =
    Number.isFinite(multNum) && multNum >= 0.1
      ? Math.min(1000, Math.round(multNum * 100) / 100)
      : 1;
  let safeDailyLimit: number | null = null;
  if (
    raw.dailySpendLimitBaht !== undefined &&
    raw.dailySpendLimitBaht !== null &&
    String(raw.dailySpendLimitBaht) !== ''
  ) {
    const limitNum = Number(raw.dailySpendLimitBaht);
    if (Number.isFinite(limitNum) && limitNum > 0) {
      safeDailyLimit = Math.min(100000000, Math.round(limitNum));
    }
  }
  const rewards = Array.isArray(raw.rewards)
    ? raw.rewards
        .slice(0, 50)
        .map((r, idx) => sanitizeGoldTaelReward(r || {}, idx))
    : fallback.rewards;
  const quests = Array.isArray(raw.quests)
    ? raw.quests
        .slice(0, 30)
        .map((q, idx) => sanitizeGoldTaelQuest(q || {}, idx))
    : [];
  const posterUrls = sanitizePosterUrls(raw.posterUrls);
  const tierMultipliers = sanitizeTierMultipliers(raw.tierMultipliers);
  return {
    bahtPerTael: safeBahtPerTael,
    taelMultiplier: safeMultiplier,
    tierMultipliers,
    dailySpendLimitBaht: safeDailyLimit,
    rewards,
    quests,
    posterUrls,
    activeCycleStartIso: String(raw.activeCycleStartIso || '').trim().slice(0, 64),
    lastResetMonthKey: String(raw.lastResetMonthKey || '').trim().slice(0, 20),
    lastResetBy: String(raw.lastResetBy || '').trim().slice(0, 120),
    lastResetAtIso: String(raw.lastResetAtIso || '').trim().slice(0, 64),
    updatedBy: String(raw.updatedBy || '').trim().slice(0, 120),
    updatedAtIso: String(raw.updatedAtIso || '').trim().slice(0, 64),
  };
}

export const STOCK_CATALOG: StockItem[] = [
  { id: 'fresh_meat_pack', name: 'Fresh Meat Pack', price: 200, category: 'เนื้อสัตว์', icon: '🥩' },
  { id: 'fish_meat', name: 'Fish Meat', price: 180, category: 'เนื้อสัตว์', icon: '🐟' },
  { id: 'beetroot', name: 'Beetroot', price: 60, category: 'ผัก', icon: '🍠' },
  { id: 'cabbage', name: 'Cabbage', price: 60, category: 'ผัก', icon: '🥬' },
  { id: 'carrot', name: 'Carrot', price: 60, category: 'ผัก', icon: '🥕' },
  { id: 'corn', name: 'Corn', price: 60, category: 'ผัก', icon: '🌽' },
  { id: 'cucumber', name: 'Cucumber', price: 60, category: 'ผัก', icon: '🥒' },
  { id: 'garlic', name: 'Garlic', price: 60, category: 'ผัก', icon: '🧄' },
  { id: 'onion', name: 'Onion', price: 60, category: 'ผัก', icon: '🧅' },
  { id: 'pumkin', name: 'Pumkin', price: 60, category: 'ผัก', icon: '🎃' },
  { id: 'radish', name: 'Radish', price: 60, category: 'ผัก', icon: '🌱' },
  { id: 'tomato', name: 'Tomato', price: 60, category: 'ผัก', icon: '🍅' },
  { id: 'watermelon', name: 'Watermelon', price: 60, category: 'ผัก', icon: '🍉' },
  { id: 'wheat', name: 'Wheat', price: 60, category: 'ผัก', icon: '🌾' },
  { id: 'potato', name: 'Potato', price: 60, category: 'ผัก', icon: '🥔' },
  { id: 'bordeaux_blend', name: 'BORDEAUX BLEND', price: 260, category: 'ไวน์', icon: '🍷' },
  { id: 'rhone_blend', name: 'RHONE BLEND', price: 260, category: 'ไวน์', icon: '🍷' },
  { id: 'sparkling_blend', name: 'SPARKLING BLEND', price: 260, category: 'ไวน์', icon: '🥂' },
  { id: 'white_blend', name: 'WHITE BLEND', price: 260, category: 'ไวน์', icon: '🍾' },
  { id: 'cabernet_sauvignon', name: 'CABERNET SAUVIGNON', price: 160, category: 'ไวน์', icon: '🍷' },
  { id: 'garnacha', name: 'GARNACHA', price: 160, category: 'ไวน์', icon: '🍷' },
  { id: 'merlot', name: 'MERLOT', price: 160, category: 'ไวน์', icon: '🍷' },
  { id: 'pinot_noir', name: 'PINOT NOIR', price: 160, category: 'ไวน์', icon: '🍷' },
  { id: 'syrah', name: 'SYRAH', price: 160, category: 'ไวน์', icon: '🍷' },
  { id: 'chardonnay', name: 'CHARDONNAY', price: 160, category: 'ไวน์', icon: '🥂' },
  { id: 'sauvignon', name: 'SAUVIGNON', price: 160, category: 'ไวน์', icon: '🍾' },
];

export const LS_CUSTOMS_CATALOG: StockItem[] = [
  { id: 'ls_air_filter', name: 'Air Filter', price: 600, category: 'อะไหล่ซ่อมบำรุง', icon: '🌀' },
  { id: 'ls_engine_oil', name: 'Engine Oil', price: 400, category: 'อะไหล่ซ่อมบำรุง', icon: '🛢️' },
  { id: 'ls_spark_plug', name: 'Spark Plug', price: 200, category: 'อะไหล่ซ่อมบำรุง', icon: '⚡' },
  { id: 'ls_brakepad', name: 'Brakepad Replacement', price: 600, category: 'อะไหล่ซ่อมบำรุง', icon: '🛑' },
  { id: 'ls_clutch', name: 'Clutch Replacement', price: 600, category: 'อะไหล่ซ่อมบำรุง', icon: '⚙️' },
  { id: 'ls_suspension_parts', name: 'Suspension Parts', price: 600, category: 'อะไหล่ซ่อมบำรุง', icon: '🔩' },
  { id: 'ls_tyre_rep', name: 'Tyre Replacement', price: 400, category: 'อะไหล่ซ่อมบำรุง', icon: '🛞' },
  { id: 'ls_repair_kit', name: 'Repair Kit', price: 400, category: 'อะไหล่ซ่อมบำรุง', icon: '🧰' },
  { id: 'ls_cleaning_kit', name: 'Cleaning Kit', price: 400, category: 'อะไหล่ซ่อมบำรุง', icon: '🧽' },
  { id: 'ls_cosmetic', name: 'Cosmetic Parts', price: 600, category: 'ชุดแต่ง & ล้อ', icon: '✨' },
  { id: 'ls_extras', name: 'Extras Kit', price: 800, category: 'ชุดแต่ง & ล้อ', icon: '🎁' },
  { id: 'ls_lighting', name: 'Lighting Controller', price: 800, category: 'ชุดแต่ง & ล้อ', icon: '💡' },
  { id: 'ls_respray', name: 'Respray Kit', price: 400, category: 'ชุดแต่ง & ล้อ', icon: '🎨' },
  { id: 'ls_stancer', name: 'Stancer Kit', price: 1200, category: 'ชุดแต่ง & ล้อ', icon: '📐' },
  { id: 'ls_tyre_smoke', name: 'Tyre Smoke Kit', price: 400, category: 'ชุดแต่ง & ล้อ', icon: '💨' },
  { id: 'ls_wheels', name: 'Vehicle Wheels Set', price: 600, category: 'ชุดแต่ง & ล้อ', icon: '⭕' },
  { id: 'ls_offroad_tyres', name: 'Offroad Tyres', price: 400, category: 'ชุดแต่ง & ล้อ', icon: '🛞' },
  { id: 'ls_semi_slick', name: 'Semi Slick Tyres', price: 400, category: 'ชุดแต่ง & ล้อ', icon: '🛞' },
  { id: 'ls_slick_tyres', name: 'Slick Tyres', price: 400, category: 'ชุดแต่ง & ล้อ', icon: '🏎️' },
  { id: 'ls_ev_battery', name: 'EV Battery', price: 600, category: 'ระบบ EV', icon: '🔋' },
  { id: 'ls_ev_coolant', name: 'EV Coolant', price: 600, category: 'ระบบ EV', icon: '❄️' },
  { id: 'ls_ev_motor', name: 'EV Motor', price: 600, category: 'ระบบ EV', icon: '🔌' },
  { id: 'ls_eng_0', name: 'Engine — Stock Plus Lv.0', price: 5000, category: 'อัปเกรดสมรรถนะ', icon: '🔧' },
  { id: 'ls_eng_1', name: 'Engine — Street Lv.1', price: 10000, category: 'อัปเกรดสมรรถนะ', icon: '🔧' },
  { id: 'ls_eng_2', name: 'Engine — Sport Lv.2', price: 15000, category: 'อัปเกรดสมรรถนะ', icon: '🔥' },
  { id: 'ls_eng_3', name: 'Engine — Race Lv.3', price: 20000, category: 'อัปเกรดสมรรถนะ', icon: '🚀' },
  { id: 'ls_brk_1', name: 'Brake — Street Lv.1', price: 10000, category: 'อัปเกรดสมรรถนะ', icon: '🛑' },
  { id: 'ls_brk_2', name: 'Brake — Race Lv.2', price: 20000, category: 'อัปเกรดสมรรถนะ', icon: '🛑' },
  { id: 'ls_sus_1', name: 'Suspension — Lowered Lv.1', price: 10000, category: 'อัปเกรดสมรรถนะ', icon: '⬇️' },
  { id: 'ls_sus_2', name: 'Suspension — Street Lv.2', price: 15000, category: 'อัปเกรดสมรรถนะ', icon: '⬇️' },
  { id: 'ls_sus_3', name: 'Suspension — Sport Lv.3', price: 20000, category: 'อัปเกรดสมรรถนะ', icon: '⬇️' },
  { id: 'ls_trn_1', name: 'Transmission — Street Lv.1', price: 10000, category: 'อัปเกรดสมรรถนะ', icon: '⚙️' },
  { id: 'ls_trn_2', name: 'Transmission — Race Lv.2', price: 20000, category: 'อัปเกรดสมรรถนะ', icon: '⚙️' },
  { id: 'ls_turbo', name: 'Turbo', price: 20000, category: 'อัปเกรดสมรรถนะ', icon: '🌪️' },
  { id: 'ls_arm_20', name: 'Armor — 20%', price: 5000, category: 'เกราะป้องกัน', icon: '🛡️' },
  { id: 'ls_arm_40', name: 'Armor — 40%', price: 10000, category: 'เกราะป้องกัน', icon: '🛡️' },
  { id: 'ls_arm_60', name: 'Armor — 60%', price: 15000, category: 'เกราะป้องกัน', icon: '🛡️' },
  { id: 'ls_arm_100', name: 'Armor — 100%', price: 20000, category: 'เกราะป้องกัน', icon: '🛡️' },
];

export const STORE_MENUS: Record<string, MenuItem[]> = {
  tropical_heights: [
    { id: 'th_tataki', name: 'First Class Tataki', type: 'food', image: 'https://i.postimg.cc/90M8ydrC/12.png', recipe: { fresh_meat_pack: 2, cabbage: 1, potato: 1 } },
    { id: 'th_steak', name: 'Tropical Smoked Steak', type: 'food', image: 'https://i.postimg.cc/2yb0YQ6K/2.png', recipe: { fresh_meat_pack: 2, garlic: 1, onion: 1 } },
    { id: 'th_lobster', name: 'Golden Lobster Tail', type: 'food', image: 'https://i.postimg.cc/hPc8Sbmy/Moon-Heights-Set-3-500-LSD-(3)-Photoroom.png', recipe: { fresh_meat_pack: 2, cabbage: 1, potato: 1 } },
    { id: 'th_crayfish', name: 'Golden Crayfish', type: 'food', image: 'https://i.postimg.cc/W1scXHdm/Moon-Heights-Set-3-500-LSD-(2)-Photoroom.png', recipe: { fresh_meat_pack: 2, garlic: 1, onion: 1 } },
    { id: 'th_oysters', name: 'Oysters Rockefeller', type: 'food', image: 'https://i.postimg.cc/8k7GcxrD/3.png', recipe: { fresh_meat_pack: 1, cabbage: 1, potato: 1 } },
    { id: 'th_calamari', name: 'Calamari', type: 'food', image: 'https://i.postimg.cc/yY9zX9PX/4.png', recipe: { fresh_meat_pack: 1, garlic: 1, onion: 1 } },
    { id: 'th_scallops', name: 'Bacon wrapped scallops', type: 'food', image: 'https://i.postimg.cc/Ls4KpWMN/5.png', recipe: { fresh_meat_pack: 1, garlic: 1, potato: 1 } },
    { id: 'th_golden_hour', name: 'Golden Hour Tropics', type: 'drink', image: 'https://i.postimg.cc/FzmSHNYP/23-Photoroom.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, tomato: 1, wheat: 1, pumkin: 1, watermelon: 1, corn: 1 } },
    { id: 'th_sunset_mojito', name: 'Sunset Mojito', type: 'drink', image: 'https://i.postimg.cc/FR1MfJzf/6.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, tomato: 1, wheat: 1, pumkin: 1, watermelon: 1, corn: 1 } },
    { id: 'th_aurora', name: 'Tropical Aurora', type: 'drink', image: 'https://i.postimg.cc/mkHKjf7K/7.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, wheat: 1, radish: 1, pumkin: 1, watermelon: 1, corn: 1 } },
    { id: 'th_blueberry', name: 'Blueberry Soda', type: 'drink', image: 'https://i.postimg.cc/J0Jp919F/24-Photoroom.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, wheat: 1, radish: 1, pumkin: 1, watermelon: 1, corn: 1 } },
    { id: 'th_margarita', name: 'Classsic Margarita', type: 'drink', image: 'https://i.postimg.cc/bN1K2PyR/8.png', recipe: { cucumber: 1, carrot: 1, merlot: 1 } },
    { id: 'th_whiskey', name: 'Whiskey on the Rocks', type: 'drink', image: 'https://i.postimg.cc/4xZj60nG/9.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, chardonnay: 1, garnacha: 1 } },
    { id: 'th_blackout', name: 'BlackOut FinalShot', type: 'drink', image: 'https://i.postimg.cc/bJ8dqTrs/Moon-Heights-Set-3-500-LSD-Photoroom.png', recipe: { merlot: 1, chardonnay: 1, garnacha: 1 } },
  ],
  triad: [
    { id: 'tr_noodle', name: 'หนี่ฮ่าวเหล่ากง - บะหมี่ฮ่องกง', type: 'food', image: 'https://i.postimg.cc/9FnVYV4S/3.png', recipe: { fresh_meat_pack: 2, cabbage: 1, potato: 1 } },
    { id: 'tr_duck', name: 'หงส์ฟ้าเริงระบำ - เป็ดปักกิ่ง', type: 'food', image: 'https://i.postimg.cc/yYbByBgq/6.png', recipe: { fresh_meat_pack: 2, garlic: 1, onion: 1 } },
    { id: 'tr_mantou', name: 'ขันทีขี่ม้า - หมั่วโถว', type: 'food', image: 'https://i.postimg.cc/SNvqfqX3/5.png', recipe: { fresh_meat_pack: 1, cabbage: 1, potato: 1 } },
    { id: 'tr_xiaolongbao', name: 'หยาดสวรรค์ - เสี่ยวหลงเปา', type: 'food', image: 'https://i.postimg.cc/PrRhQhLg/4.png', recipe: { fresh_meat_pack: 1, garlic: 1, onion: 1 } },
    { id: 'tr_herbal', name: 'กงกงซื่อ - จับเลี้ยง', type: 'drink', image: 'https://i.postimg.cc/KYzJmScQ/18.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, radish: 1, wheat: 1, pumkin: 1, watermelon: 1, corn: 1 } },
    { id: 'tr_oolong', name: 'อู่หลงปลงใจ - ชาอู่หลง', type: 'drink', image: 'https://i.postimg.cc/RVD9L965/7.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, tomato: 1, wheat: 1, pumkin: 1, watermelon: 1, corn: 1 } },
    { id: 'tr_baijiu', name: 'ฮ่องเต้เซฮาย - เหล้าไป้จิ๋ว', type: 'drink', image: 'https://i.postimg.cc/DzWtfbB7/16.png', recipe: { cucumber: 1, carrot: 1, merlot: 1 } },
    { id: 'tr_huangjiu', name: 'ฮองเฮาเขย่าบัลลังก์ - เหล้าหวงจิ๋ว', type: 'drink', image: 'https://i.postimg.cc/DzM4sRrd/17.png', recipe: { merlot: 1, chardonnay: 1, garnacha: 1 } },
    { id: 'tr_shaoxing', name: 'กุ้ยเฟ่ยเริงร่า-เหล้าเซ้าซิ่ง', type: 'drink', image: 'https://i.postimg.cc/g2TNkzSY/pink-gold-transparent-100x100.png', recipe: { carrot: 1, chardonnay: 1, garnacha: 1 } },
    { id: 'tr_suckling', name: 'หมูหัน - หมูหันจักรพรรดิทองคำ', type: 'food', image: 'https://i.postimg.cc/gJFN6VX4/30.png', recipe: { fresh_meat_pack: 2, cabbage: 1, potato: 1 } },
    { id: 'tr_malatang', name: 'หมาล่าถัง - หมาล่าถังมังกรเพลิง', type: 'food', image: 'https://i.postimg.cc/9M5JqdRb/31.png', recipe: { fresh_meat_pack: 2, garlic: 1, onion: 1 } },
    { id: 'tr_mungbean', name: 'ขนมถั่วเขียว - หยกมรกตตำหนักหลวง', type: 'food', image: 'https://i.postimg.cc/HxDB7wcw/26.png', recipe: { fresh_meat_pack: 1, cabbage: 1, potato: 1 } },
    { id: 'tr_dimsum', name: 'ติ่มซำ - ติ่มซำตำหนักมังกร', type: 'food', image: 'https://i.postimg.cc/ZRtVy8BF/28.png', recipe: { fresh_meat_pack: 1, garlic: 1, onion: 1 } },
    { id: 'tr_lotus', name: 'ขนมดอกบัว - บัวสวรรค์วังบุปผา', type: 'food', image: 'https://i.postimg.cc/vBF36rgt/29.png', recipe: { fresh_meat_pack: 1, cabbage: 1, potato: 1 } },
    { id: 'tr_soymilk', name: 'น้ำเต้าหู้ - น้ำนมหยกขาว', type: 'drink', image: 'https://i.postimg.cc/MT2dj7MY/27.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, tomato: 1, wheat: 1, pumkin: 1, watermelon: 1, corn: 1 } },
  ],
  bean_machine: [
    { id: 'bm_brownie', name: 'Fox Love Brownie', type: 'food', image: 'https://r2.fivemanage.com/gCxGUSxrWXV8umU1JSKYC/8.png', recipe: { fresh_meat_pack: 1, onion: 1, cabbage: 1 } },
    { id: 'bm_cheesecake', name: 'Little Fox CheeseCake', type: 'food', image: 'https://r2.fivemanage.com/gCxGUSxrWXV8umU1JSKYC/5.png', recipe: { fresh_meat_pack: 1, onion: 1, cabbage: 1 } },
    { id: 'bm_croffle', name: 'Fox Tail Croffle', type: 'food', image: 'https://r2.fivemanage.com/gCxGUSxrWXV8umU1JSKYC/2.png', recipe: { fresh_meat_pack: 1, garlic: 1, potato: 1 } },
    { id: 'bm_croissant', name: 'Ham Cheese Croissant', type: 'food', image: 'https://r2.fivemanage.com/gCxGUSxrWXV8umU1JSKYC/HamCheeseCroissant.png', recipe: { fresh_meat_pack: 2, garlic: 1, potato: 1 } },
    { id: 'bm_sandwich', name: 'Shirmp Roe Sandwich', type: 'food', image: 'https://r2.fivemanage.com/gCxGUSxrWXV8umU1JSKYC/ShirmpRoeSandwich.png', recipe: { fresh_meat_pack: 2, onion: 1, cabbage: 1 } },
    { id: 'bm_timbiling', name: 'Strawberry Timbiling', type: 'food', image: 'https://r2.fivemanage.com/gCxGUSxrWXV8umU1JSKYC/StrawberryTimbiling.png', recipe: { fresh_meat_pack: 2, garlic: 1, potato: 1 } },
    { id: 'bm_peachtea', name: 'Sunset Peach Tea', type: 'drink', image: 'https://r2.fivemanage.com/gCxGUSxrWXV8umU1JSKYC/4.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, tomato: 1, wheat: 1, pumkin: 1, watermelon: 1, corn: 1 } },
    { id: 'bm_bluesoda', name: 'Ocean Blue Soda', type: 'drink', image: 'https://r2.fivemanage.com/gCxGUSxrWXV8umU1JSKYC/7.png', recipe: { cucumber: 1, beetroot: 1, carrot: 1, tomato: 1, wheat: 1, pumkin: 1, watermelon: 1, corn: 1 } },
  ],
  momo: [
    { id: 'mm_cornpie', name: 'Breakfast CornPie', type: 'food', image: 'https://placehold.co/120x120/fef3c7/92400e?text=CornPie', recipe: { fresh_meat_pack: 1, cabbage: 1, garlic: 1, onion: 1 } },
    { id: 'mm_english', name: 'Full English Breakfast', type: 'food', image: 'https://placehold.co/120x120/fee2e2/991b1b?text=Breakfast', recipe: { fresh_meat_pack: 1, tomato: 1, pumkin: 1, radish: 1 } },
    { id: 'mm_pancake', name: 'MOMO pancake BUDDY', type: 'food', image: 'https://placehold.co/120x120/ffedd5/9a3412?text=Pancake', recipe: { fish_meat: 1, watermelon: 1, corn: 1, carrot: 1 } },
    { id: 'mm_carameltea', name: 'MOMO’S MORNING caramel TEA', type: 'drink', image: 'https://placehold.co/120x120/fef9c3/854d0e?text=CaramelTea', recipe: { cucumber: 1, beetroot: 1, tomato: 1, wheat: 1, pumkin: 1 } },
    { id: 'mm_sunrise', name: 'BRITISH SUNRISE', type: 'drink', image: 'https://placehold.co/120x120/fce7f3/9d174d?text=Sunrise', recipe: { cucumber: 1, beetroot: 1, radish: 1, wheat: 1, pumkin: 1 } },
    { id: 'mm_wellington', name: 'MOMO Reindeer Wellington', type: 'food', image: 'https://placehold.co/120x120/e0e7ff/3730a3?text=Wellington', recipe: { fresh_meat_pack: 1, cabbage: 1, potato: 1, onion: 1 } },
    { id: 'mm_benedict', name: 'MOMO Eggs Benedict', type: 'food', image: 'https://placehold.co/120x120/fef3c7/b45309?text=Benedict', recipe: { fresh_meat_pack: 1, tomato: 1, garlic: 1, radish: 1 } },
    { id: 'mm_santapancake', name: 'MOMO SANTA pancake', type: 'food', image: 'https://placehold.co/120x120/fee2e2/b91c1c?text=SantaCake', recipe: { fish_meat: 1, watermelon: 1, corn: 1, carrot: 1 } },
    { id: 'mm_mulledwine', name: 'MOMO SANTY Mulled Wine', type: 'drink', image: 'https://placehold.co/120x120/f3e8ff/6b21a8?text=MulledWine', recipe: { cucumber: 1, beetroot: 1, tomato: 1, wheat: 1, pumkin: 1, carrot: 1 } },
  ],
  wigwam: [
    { id: 'ww_burger', name: 'Wigwam Classic Burger', type: 'food', image: 'https://i.postimg.cc/KjZWKcH7/wigwam-classic-burger.png', recipe: { fresh_meat_pack: 2, cabbage: 1, potato: 1 } },
    { id: 'ww_wrap', name: 'Crispy Chicken Larb Wrap', type: 'food', image: 'https://i.postimg.cc/fTVK80m4/crispy-chicken-larb-wrap.png', recipe: { fresh_meat_pack: 2, garlic: 1, onion: 1 } },
    { id: 'ww_chicken', name: 'Crispy Fried Chicken', type: 'food', image: 'https://i.postimg.cc/cH8wGPMJ/crispy-fried-chicken.png', recipe: { fresh_meat_pack: 1, garlic: 1, onion: 1 } },
    { id: 'ww_fries', name: 'French Fries', type: 'food', image: 'https://i.postimg.cc/NMhLmFmH/french-fries.png', recipe: { fresh_meat_pack: 1, cabbage: 1, potato: 1 } },
    { id: 'ww_nuggets', name: 'Chicken Nuggets', type: 'food', image: 'https://i.postimg.cc/bNFy1dfF/chicken-nuggets.png', recipe: { fresh_meat_pack: 1, cabbage: 1, potato: 1 } },
    { id: 'ww_hotdog', name: 'HotDog', type: 'food', image: 'https://i.postimg.cc/MHJqtZ0B/Wig-Wam-Loaded-Sausage-Sandwich-Mascot.png', recipe: { fresh_meat_pack: 2, garlic: 1, onion: 1 } },
    { id: 'ww_vanilla', name: 'Vanilla Cone', type: 'food', image: 'https://i.postimg.cc/hjjgJq3S/vanilla-cone.png', recipe: { fresh_meat_pack: 1, garlic: 1, onion: 1 } },
    { id: 'ww_choco', name: 'Chocolate Cone', type: 'food', image: 'https://i.postimg.cc/63mKn1Dy/chocolate-cone.png', recipe: { fresh_meat_pack: 1, cabbage: 1, potato: 1 } },
    { id: 'ww_bluesoda', name: 'Blue Ocean Soda', type: 'drink', image: 'https://i.postimg.cc/bv6ffBY3/blue-ocean-soda.png', recipe: { wheat: 1, beetroot: 1, radish: 1, watermelon: 1, cucumber: 1, carrot: 1, pumkin: 1, corn: 1 } },
    { id: 'ww_strawsoda', name: 'Strawberry Soda', type: 'drink', image: 'https://i.postimg.cc/dQrN8fPc/strawberry-soda.png', recipe: { wheat: 1, beetroot: 1, radish: 1, watermelon: 1, cucumber: 1, carrot: 1, pumkin: 1, tomato: 1 } },
    { id: 'ww_peachsoda', name: 'Peach Soda', type: 'drink', image: 'https://i.postimg.cc/W1FkkQxc/peach-soda.png', recipe: { corn: 1, beetroot: 1, radish: 1, watermelon: 1, cucumber: 1, carrot: 1, pumkin: 1, tomato: 1 } },
  ],
};

export const TROPICAL_SET_MENUS: TropicalSetMenu[] = [
  {
    id: 'set_01',
    code: 'SET 01',
    name: 'Glow Heights Set',
    price: 5000,
    summary: '1 × First Class Tataki · 1 × Bacon wrapped scallops · 1 × Sunset Mojito · 1 × Classsic Margarita',
    items: [
      { name: 'First Class Tataki', qty: 1 },
      { name: 'Bacon wrapped scallops', qty: 1 },
      { name: 'Sunset Mojito', qty: 1 },
      { name: 'Classsic Margarita', qty: 1 },
    ],
  },
  {
    id: 'set_02',
    code: 'SET 02',
    name: 'Moon Heights Set',
    price: 10000,
    summary: '1 × First Class Tataki · 1 × Tropical Smoked Steak · 1 × Oysters Rockefeller · 1 × Golden Hour Tropics · 2 × Classsic Margarita',
    items: [
      { name: 'First Class Tataki', qty: 1 },
      { name: 'Tropical Smoked Steak', qty: 1 },
      { name: 'Oysters Rockefeller', qty: 1 },
      { name: 'Golden Hour Tropics', qty: 1 },
      { name: 'Classsic Margarita', qty: 2 },
    ],
  },
  {
    id: 'set_03',
    code: 'SET 03',
    name: 'Prime Heights Set',
    price: 15000,
    summary: '2 × First Class Tataki · 2 × Tropical Smoked Steak · 1 × Calamari · 2 × Tropical Aurora · 2 × Whiskey on the Rocks',
    items: [
      { name: 'First Class Tataki', qty: 2 },
      { name: 'Tropical Smoked Steak', qty: 2 },
      { name: 'Calamari', qty: 1 },
      { name: 'Tropical Aurora', qty: 2 },
      { name: 'Whiskey on the Rocks', qty: 2 },
    ],
  },
  {
    id: 'set_04',
    code: 'SET 04',
    name: 'Golden Set',
    price: 5000,
    summary: '1 × Golden Lobster Tail · 1 × Golden Crayfish · 1 × Golden Hour Tropics · 1 × Blueberry Soda',
    items: [
      { name: 'Golden Lobster Tail', qty: 1 },
      { name: 'Golden Crayfish', qty: 1 },
      { name: 'Golden Hour Tropics', qty: 1 },
      { name: 'Blueberry Soda', qty: 1 },
    ],
  },
  {
    id: 'set_05',
    code: 'SET 05',
    name: 'Alcoholic Golden Set',
    price: 10000,
    summary: '2 × Oysters Rockefeller · 2 × Calamari · 2 × Bacon wrapped scallops · 2 × Whiskey on the Rocks · 2 × BlackOut FinalShot',
    items: [
      { name: 'Oysters Rockefeller', qty: 2 },
      { name: 'Calamari', qty: 2 },
      { name: 'Bacon wrapped scallops', qty: 2 },
      { name: 'Whiskey on the Rocks', qty: 2 },
      { name: 'BlackOut FinalShot', qty: 2 },
    ],
  },
  {
    id: 'set_06',
    code: 'SET 06',
    name: 'Welcome Set (WANG MEMBER)',
    price: 0,
    isCustomWelcomeSet: true,
    summary: 'เลือกอาหาร x 1 เครื่องดื่ม x 1',
    items: [],
  },
];

export const MEMBER_TIERS: MemberTierDef[] = [
  {
    id: 'VVIP',
    label: 'VVIP MEMBER',
    discount: 10,
    badgeBg: 'bg-amber-600 text-white border-amber-400/70',
    cardDarkBg: 'bg-[#2a1c10] border-amber-500/60',
    avatarDarkBg: 'bg-amber-600/35 border-amber-400/60 text-amber-100',
    nameBg: 'bg-amber-600 text-white border border-amber-400/60',
    subTextDark: 'text-amber-200/80',
    pickerCardBg: 'bg-amber-100 border-amber-300 hover:border-amber-500 hover:bg-amber-200/80 text-amber-950',
    pickerSubText: 'text-amber-900/75',
  },
  {
    id: 'SILVER',
    label: 'SILVER MEMBER',
    discount: 15,
    badgeBg: 'bg-slate-300 text-slate-900 border-slate-100',
    cardDarkBg: 'bg-[#1e2631] border-slate-400/60',
    avatarDarkBg: 'bg-slate-400/30 border-slate-300/60 text-slate-100',
    nameBg: 'bg-slate-200 text-slate-900 border border-slate-300',
    subTextDark: 'text-slate-300/85',
    pickerCardBg: 'bg-slate-200 border-slate-300 hover:border-slate-500 hover:bg-slate-300/80 text-slate-900',
    pickerSubText: 'text-slate-600',
  },
  {
    id: 'GOLD',
    label: 'GOLD MEMBER',
    discount: 20,
    badgeBg: 'bg-yellow-400 text-slate-950 border-yellow-200',
    cardDarkBg: 'bg-[#2b2209] border-yellow-400/70',
    avatarDarkBg: 'bg-yellow-400/30 border-yellow-300/70 text-yellow-100',
    nameBg: 'bg-yellow-400 text-slate-950 border border-yellow-300',
    subTextDark: 'text-yellow-200/85',
    pickerCardBg: 'bg-yellow-100 border-yellow-400 hover:border-yellow-600 hover:bg-yellow-200/90 text-yellow-950',
    pickerSubText: 'text-yellow-900/75',
  },
  {
    id: 'RED',
    label: 'RED MEMBER',
    discount: 25,
    badgeBg: 'bg-rose-600 text-white border-rose-400/70',
    cardDarkBg: 'bg-[#2e0f19] border-rose-500/70',
    avatarDarkBg: 'bg-rose-500/35 border-rose-400/70 text-rose-100',
    nameBg: 'bg-rose-600 text-white border border-rose-400/70',
    subTextDark: 'text-rose-200/85',
    pickerCardBg: 'bg-rose-100 border-rose-300 hover:border-rose-500 hover:bg-rose-200/80 text-rose-950',
    pickerSubText: 'text-rose-800/80',
  },
  {
    id: 'BLACK',
    label: 'BLACK MEMBER',
    discount: 30,
    badgeBg: 'bg-neutral-950 text-white border-neutral-500',
    cardDarkBg: 'bg-[#09090b] border-neutral-500/75',
    avatarDarkBg: 'bg-neutral-800 border-neutral-500/70 text-white',
    nameBg: 'bg-neutral-950 text-white border border-neutral-500',
    subTextDark: 'text-neutral-300',
    pickerCardBg: 'bg-neutral-900 border-neutral-700 hover:border-neutral-400 hover:bg-neutral-800 text-white',
    pickerSubText: 'text-neutral-300',
  },
];

export function getStoreObj(storeId: string): StoreDef {
  return STOCK_STORES.find((s) => s.id === storeId) || STOCK_STORES[0];
}

export function getActiveStockCatalog(storeId: string): StockItem[] {
  return storeId === 'ls_customs' ? LS_CUSTOMS_CATALOG : STOCK_CATALOG;
}

export function getMergedStockCatalog(
  storeId: string,
  customStockItems: StockItem[] = []
): StockItem[] {
  const base = getActiveStockCatalog(storeId);
  const filteredCustom = customStockItems
    .filter(
      (it) =>
        it.storeId === storeId ||
        (storeId !== 'ls_customs' && it.storeId === 'restaurant_all')
    )
    .map((it) => ({ ...it, isCustom: true }));

  const mergedMap = new Map<string, StockItem>();
  base.forEach((it) => mergedMap.set(it.id, it));
  filteredCustom.forEach((it) => mergedMap.set(it.id, it));
  return Array.from(mergedMap.values());
}

export function getMergedStoreMenus(
  storeId: string,
  customMenus: MenuItem[] = [],
  menuPriceOverrides: Record<string, number> = {}
): MenuItem[] {
  const base = STORE_MENUS[storeId] || [];
  const storeCustom = customMenus
    .filter((m) => m.storeId === storeId)
    .map((m) => ({ ...m, isCustom: true }));

  const mergedMap = new Map<string, MenuItem>();
  base.forEach((m) => mergedMap.set(m.id, { ...m }));
  storeCustom.forEach((m) => {
    const existing = mergedMap.get(m.id);
    mergedMap.set(m.id, existing ? { ...existing, ...m, isCustom: true } : m);
  });

  return Array.from(mergedMap.values()).map((m) => {
    const overridePrice = menuPriceOverrides[m.id];
    const effectivePrice =
      overridePrice !== undefined ? Number(overridePrice) : Number(m.price || 0);
    return {
      ...m,
      price: Math.max(0, effectivePrice),
    };
  });
}

export function getMergedStoreSetMenus(
  storeId: string,
  customSetMenus: TropicalSetMenu[] = [],
  menuPriceOverrides: Record<string, number> = {}
): TropicalSetMenu[] {
  const base = storeId === 'tropical_heights' ? TROPICAL_SET_MENUS : [];
  const storeCustom = customSetMenus
    .filter((s) => s.storeId === storeId)
    .map((s) => ({ ...s, isCustom: true }));

  const mergedMap = new Map<string, TropicalSetMenu>();
  base.forEach((s) => mergedMap.set(s.id, { ...s }));
  storeCustom.forEach((s) => {
    const existing = mergedMap.get(s.id);
    mergedMap.set(s.id, existing ? { ...existing, ...s, isCustom: true } : s);
  });

  return Array.from(mergedMap.values()).map((s) => {
    const overridePrice = menuPriceOverrides[s.id];
    return {
      ...s,
      price:
        overridePrice !== undefined
          ? Math.max(0, Number(overridePrice))
          : Number(s.price || 0),
    };
  });
}

export function getMemberDaysRemaining(expiresAtIso: string): number {
  const exp = new Date(expiresAtIso).getTime();
  const now = Date.now();
  return Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
}

export function formatThaiDateShort(isoStr: string): string {
  try {
    return new Date(isoStr).toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '-';
  }
}

export function calculateStockTaxSummary(
  subtotal: number,
  vatExempt: boolean
): { subtotal: number; vatAmount: number; grandTotal: number } {
  const safeSubtotal = Math.max(0, Math.round(Number(subtotal || 0)));
  const vatAmount = vatExempt ? 0 : Math.round(safeSubtotal * 0.05);
  return {
    subtotal: safeSubtotal,
    vatAmount,
    grandTotal: safeSubtotal + vatAmount,
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const raw = String(text || '');
  if (ctx.measureText(raw).width <= maxWidth) return raw;
  let trimmed = raw;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export function buildStockReceiptCanvasDataUrl(payload: {
  id?: number;
  storeName: string;
  requester: string;
  dateTime: string;
  items: StockLogItem[];
  totalPieces: number;
  subtotal?: number;
  vatAmount?: number;
  grandTotal: number;
  vatExempt: boolean;
  isEventPurchase?: boolean;
}): string {
  const items = payload.items || [];
  const itemsSubtotal = items.reduce(
    (sum, it) => sum + Number(it.lineTotal || 0),
    0
  );
  const subtotal =
    typeof payload.subtotal === 'number' ? payload.subtotal : itemsSubtotal;
  const vatAmount = payload.vatExempt
    ? 0
    : typeof payload.vatAmount === 'number'
      ? payload.vatAmount
      : Math.max(0, Number(payload.grandTotal || 0) - subtotal);

  const fontSans = '"Plus Jakarta Sans", "Noto Sans Thai", system-ui, sans-serif';
  const fontMono = '"JetBrains Mono", "Plus Jakarta Sans", "Noto Sans Thai", monospace';

  const width = 920;
  const outerPad = 24;
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = width - outerPad * 2;
  const innerX = cardX + 34;
  const innerW = cardW - 68;

  const headerH = 148;
  const metaH = 104;
  const tableHeaderH = 54;
  const rowH = 70;
  const rowsCount = Math.max(1, items.length);
  const itemsSectionH = rowsCount * rowH;
  const summaryTopGap = 22;
  const summaryCardH = 194;
  const footerNoteH = 44;

  const cardH =
    headerH +
    metaH +
    tableHeaderH +
    itemsSectionH +
    summaryTopGap +
    summaryCardH +
    footerNoteH;
  const height = cardH + outerPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Outer Imperial Backdrop
  ctx.fillStyle = '#1b0505';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative warm glow inside backdrop
  const bgGlow = ctx.createLinearGradient(0, 0, width, height);
  bgGlow.addColorStop(0, 'rgba(153, 27, 27, 0.28)');
  bgGlow.addColorStop(0.5, 'rgba(217, 119, 6, 0.08)');
  bgGlow.addColorStop(1, 'rgba(69, 10, 10, 0.35)');
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Main Porcelain Ivory Receipt Card
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 26);
  ctx.fillStyle = '#fffdf8';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
  ctx.stroke();

  // Clip Header inside rounded card top
  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 26);
  ctx.clip();

  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  headerGrad.addColorStop(0, '#450a0a');
  headerGrad.addColorStop(0.65, '#2b0606');
  headerGrad.addColorStop(1, '#1a0404');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Gold bottom accent bar on header
  ctx.fillStyle = '#d97706';
  ctx.fillRect(cardX, cardY + headerH - 4, cardW, 4);

  // Monogram emblem box
  drawRoundedRectPath(ctx, innerX, cardY + 32, 76, 76, 18);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = `900 28px ${fontSans}`;
  ctx.fillText('WD', innerX + 38, cardY + 71);

  // Header brand kicker + Store Title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = payload.isEventPurchase ? '#fca5a5' : '#fbbf24';
  ctx.font = `800 17px ${fontSans}`;
  ctx.fillText(
    payload.isEventPurchase
      ? 'WANGDYNASTY · ใบเบิกซื้อวัตถุดิบ STOCK (ซื้อออก EVENT)'
      : 'WANGDYNASTY · ใบเบิกซื้อวัตถุดิบ STOCK',
    innerX + 98,
    cardY + 56
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 34px ${fontSans}`;
  const fittedStoreName = fitCanvasText(ctx, payload.storeName || '-', innerW - 350);
  ctx.fillText(fittedStoreName, innerX + 98, cardY + 102);

  // Top-right VAT status pill badge
  const vatBadgeText = payload.vatExempt ? 'ยกเว้น VAT 5% (LS)' : 'รวมภาษี VAT 5%';
  ctx.font = `800 17px ${fontSans}`;
  const badgeTextW = ctx.measureText(vatBadgeText).width;
  const badgeW = badgeTextW + 34;
  const badgeH = 42;
  const badgeX = cardX + cardW - 34 - badgeW;
  const badgeY = cardY + 50;

  drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 12);
  ctx.fillStyle = payload.vatExempt
    ? 'rgba(16, 185, 129, 0.18)'
    : 'rgba(245, 158, 11, 0.18)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = payload.vatExempt
    ? 'rgba(52, 211, 153, 0.6)'
    : 'rgba(251, 191, 36, 0.7)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = payload.vatExempt ? '#6ee7b7' : '#fde68a';
  ctx.fillText(vatBadgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);

  // Metadata Strip
  const metaY = cardY + headerH;
  ctx.fillStyle = '#faf4e8';
  ctx.fillRect(cardX, metaY, cardW, metaH);
  ctx.fillStyle = '#e7dcc8';
  ctx.fillRect(cardX, metaY + metaH - 1.5, cardW, 1.5);

  const col1X = innerX;
  const col2X = innerX + Math.round(innerW * 0.42);
  const col3X = innerX + Math.round(innerW * 0.77);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Vertical subtle separators in metadata strip
  ctx.fillStyle = '#e2d5be';
  ctx.fillRect(col2X - 24, metaY + 20, 1.5, metaH - 40);
  ctx.fillRect(col3X - 24, metaY + 20, 1.5, metaH - 40);

  // Meta Col 1: Requester
  ctx.fillStyle = '#9a3412';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('ผู้เบิกซื้อ', col1X, metaY + 36);
  ctx.fillStyle = '#1c1917';
  ctx.font = `800 23px ${fontSans}`;
  ctx.fillText(fitCanvasText(ctx, payload.requester || '-', col2X - col1X - 42), col1X, metaY + 72);

  // Meta Col 2: Date & Time
  ctx.fillStyle = '#9a3412';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('วันที่และเวลา', col2X, metaY + 36);
  ctx.fillStyle = '#1c1917';
  ctx.font = `800 21px ${fontSans}`;
  ctx.fillText(fitCanvasText(ctx, payload.dateTime || '-', col3X - col2X - 40), col2X, metaY + 72);

  // Meta Col 3: Summary Count
  ctx.fillStyle = '#9a3412';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('สรุปจำนวน', col3X, metaY + 36);
  ctx.fillStyle = '#7f1d1d';
  ctx.font = `800 21px ${fontSans}`;
  ctx.fillText(`${items.length} รายการ · ${Number(payload.totalPieces || 0)} ชิ้น`, col3X, metaY + 72);

  // Table Column Header
  let y = metaY + metaH;
  ctx.fillStyle = '#f5efe2';
  ctx.fillRect(cardX, y, cardW, tableHeaderH);
  ctx.fillStyle = '#e2d5be';
  ctx.fillRect(cardX, y + tableHeaderH - 1.5, cardW, 1.5);

  const qtyColCenterX = innerX + innerW - 220;
  const totalColRightX = innerX + innerW;

  ctx.fillStyle = '#78350f';
  ctx.font = `800 17px ${fontSans}`;
  ctx.textAlign = 'left';
  ctx.fillText('ลำดับ / รายการวัตถุดิบ', innerX, y + 34);
  ctx.textAlign = 'center';
  ctx.fillText('จำนวน', qtyColCenterX, y + 34);
  ctx.textAlign = 'right';
  ctx.fillText('รวมเงิน (฿)', totalColRightX, y + 34);

  y += tableHeaderH;

  // Item Rows
  if (items.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#78716c';
    ctx.font = `700 20px ${fontSans}`;
    ctx.fillText('ไม่มีรายการวัตถุดิบ', cardX + cardW / 2, y + rowH / 2 + 6);
    y += rowH;
  } else {
    items.forEach((it, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#faf6ed';
        ctx.fillRect(cardX, y, cardW, rowH);
      }

      // Subtle row divider
      ctx.fillStyle = '#efe7d6';
      ctx.fillRect(innerX, y + rowH - 1, innerW, 1);

      // Row Number Pill Badge
      const badgeSize = 38;
      const numBadgeY = y + Math.round((rowH - badgeSize) / 2);
      drawRoundedRectPath(ctx, innerX, numBadgeY, badgeSize, badgeSize, 10);
      ctx.fillStyle = '#fee2e2';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fca5a5';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7f1d1d';
      ctx.font = `800 18px ${fontMono}`;
      ctx.fillText(String(idx + 1).padStart(2, '0'), innerX + badgeSize / 2, numBadgeY + badgeSize / 2 + 1);

      // Item Name + Unit Price Subtext
      const textStartX = innerX + badgeSize + 18;
      const maxNameWidth = qtyColCenterX - textStartX - 74;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      const unitPrice = Number(it.price || 0);
      if (unitPrice > 0) {
        ctx.fillStyle = '#1c1917';
        ctx.font = `800 22px ${fontSans}`;
        ctx.fillText(fitCanvasText(ctx, it.name || '-', maxNameWidth), textStartX, y + 33);

        ctx.fillStyle = '#78716c';
        ctx.font = `600 15px ${fontSans}`;
        ctx.fillText(
          `ราคาต่อหน่วย ${unitPrice.toLocaleString('th-TH')} ฿`,
          textStartX,
          y + 56
        );
      } else {
        ctx.fillStyle = '#1c1917';
        ctx.font = `800 23px ${fontSans}`;
        ctx.fillText(fitCanvasText(ctx, it.name || '-', maxNameWidth), textStartX, y + 43);
      }

      // Quantity Badge
      const qtyStr = `× ${Number(it.qty || 0)}`;
      ctx.font = `800 21px ${fontMono}`;
      const qtyTextW = ctx.measureText(qtyStr).width;
      const qtyPillW = Math.max(82, qtyTextW + 26);
      const qtyPillH = 40;
      const qtyPillX = qtyColCenterX - qtyPillW / 2;
      const qtyPillY = y + Math.round((rowH - qtyPillH) / 2);

      drawRoundedRectPath(ctx, qtyPillX, qtyPillY, qtyPillW, qtyPillH, 11);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fcd34d';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#78350f';
      ctx.fillText(qtyStr, qtyColCenterX, qtyPillY + qtyPillH / 2 + 1);

      // Line Total (Right-Aligned)
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1c1917';
      ctx.font = `800 24px ${fontMono}`;
      ctx.fillText(
        `${Number(it.lineTotal || 0).toLocaleString('th-TH')} ฿`,
        totalColRightX,
        y + rowH / 2 + 1
      );

      y += rowH;
    });
  }

  // Dark Crimson Executive Summary Panel
  y += summaryTopGap;
  const sumX = innerX;
  const sumW = innerW;
  drawRoundedRectPath(ctx, sumX, y, sumW, summaryCardH, 20);
  const sumGrad = ctx.createLinearGradient(sumX, y, sumX + sumW, y + summaryCardH);
  sumGrad.addColorStop(0, '#2c0707');
  sumGrad.addColorStop(1, '#1a0404');
  ctx.fillStyle = sumGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.stroke();

  const sumLeftX = sumX + 30;
  const sumRightX = sumX + sumW - 30;
  let sy = y + 46;

  ctx.textBaseline = 'alphabetic';

  if (payload.vatExempt) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde68a';
    ctx.font = `700 20px ${fontSans}`;
    ctx.fillText(`ยอดรวมสินค้า (${Number(payload.totalPieces || 0)} ชิ้น)`, sumLeftX, sy);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 22px ${fontMono}`;
    ctx.fillText(`${Number(subtotal).toLocaleString('th-TH')} ฿`, sumRightX, sy);

    sy += 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a7f3d0';
    ctx.font = `700 19px ${fontSans}`;
    ctx.fillText('สิทธิพิเศษร้าน LS', sumLeftX, sy);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#34d399';
    ctx.font = `800 20px ${fontSans}`;
    ctx.fillText('ยกเว้นภาษี 5% ทุกชิ้น', sumRightX, sy);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e7e5e4';
    ctx.font = `700 20px ${fontSans}`;
    ctx.fillText(
      `ยอดรวมสินค้าก่อนภาษี (${Number(payload.totalPieces || 0)} ชิ้น)`,
      sumLeftX,
      sy
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 22px ${fontMono}`;
    ctx.fillText(`${Number(subtotal).toLocaleString('th-TH')} ฿`, sumRightX, sy);

    sy += 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fcd34d';
    ctx.font = `700 20px ${fontSans}`;
    ctx.fillText('ภาษีมูลค่าเพิ่ม (VAT 5%)', sumLeftX, sy);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.font = `800 22px ${fontMono}`;
    ctx.fillText(`+${Number(vatAmount).toLocaleString('th-TH')} ฿`, sumRightX, sy);

    sy += 28;
    // Extra breathing line when VAT is present
  }

  // Gold hairline inside Summary Panel
  const divY = payload.vatExempt ? sy + 22 : sy - 6;
  ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.fillRect(sumLeftX, divY, sumW - 60, 1.5);

  const grandY = divY + 52;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef3c7';
  ctx.font = `800 26px ${fontSans}`;
  ctx.fillText('ยอดรวมสุทธิ', sumLeftX, grandY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = `800 40px ${fontMono}`;
  ctx.fillText(
    `${Number(payload.grandTotal || 0).toLocaleString('th-TH')} ฿`,
    sumRightX,
    grandY + 2
  );

  // Clean Footer Caption
  const footerY = y + summaryCardH + 28;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9a3412';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText(
    payload.isEventPurchase
      ? 'WANGDYNASTY MANAGEMENT SYSTEM · บิลซื้อออก EVENT (ไม่คำนวณเข้าต้นทุนร้าน)'
      : 'WANGDYNASTY MANAGEMENT SYSTEM · เอกสารสรุปการเบิกซื้อวัตถุดิบ',
    cardX + cardW / 2,
    footerY
  );

  ctx.restore();

  return canvas.toDataURL('image/png');
}

export function buildWeeklyPosSaleReceiptCanvasDataUrl(payload: {
  weekLabel: string;
  storeName: string;
  submittedBy: string;
  submittedAt: string;
  billCount: number;
  billNos: string[];
  posStoreRevenue: number;
  memberRevenue: number;
  discountAmount: number;
  bagCount: number;
  bagCost: number;
  grandTotal: number;
  note?: string;
  hasAdditionalBills?: boolean;
  storeBreakdown: Array<{
    storeId: string;
    storeName: string;
    billCount: number;
    posStoreRevenue: number;
    memberRevenue: number;
    grandTotal: number;
  }>;
}): string {
  if (typeof document === 'undefined') return '';
  const stores = Array.isArray(payload.storeBreakdown) ? payload.storeBreakdown : [];
  const canvasW = 1040;
  const cardX = 36;
  const cardY = 36;
  const cardW = canvasW - cardX * 2;
  const innerX = cardX + 36;
  const innerW = cardW - 72;

  const headerH = 132;
  const metaH = 108;
  const tableHeaderH = 50;
  const rowH = 64;
  const rowsBlockH = Math.max(1, stores.length) * rowH;
  const billsStripH = 74;
  const hasNote = Boolean(String(payload.note || '').trim());
  const noteStripH = hasNote ? 48 : 0;
  const summaryLines =
    2 +
    (Number(payload.memberRevenue || 0) > 0 ? 1 : 0) +
    (Number(payload.discountAmount || 0) > 0 ? 1 : 0) +
    (Number(payload.bagCost || 0) > 0 ? 1 : 0);
  const summaryCardH = 110 + summaryLines * 36;
  const cardH =
    headerH +
    metaH +
    tableHeaderH +
    rowsBlockH +
    billsStripH +
    noteStripH +
    20 +
    summaryCardH +
    52;
  const canvasH = cardH + cardY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const fontSans =
    "'Noto Sans Thai', 'Inter', system-ui, -apple-system, sans-serif";
  const fontMono =
    "'JetBrains Mono', 'Noto Sans Thai', 'Inter', monospace";

  ctx.fillStyle = '#180505';
  ctx.fillRect(0, 0, canvasW, canvasH);

  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = '#fffdf8';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
  ctx.stroke();

  ctx.beginPath();
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.clip();

  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  headerGrad.addColorStop(0, '#5a0909');
  headerGrad.addColorStop(0.55, '#3b0707');
  headerGrad.addColorStop(1, '#240505');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(cardX, cardY + headerH - 4, cardW, 4);

  const emblemX = innerX;
  const emblemY = cardY + 28;
  drawRoundedRectPath(ctx, emblemX, emblemY, 74, 74, 18);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde68a';
  ctx.font = `800 28px ${fontSans}`;
  ctx.fillText('POS', emblemX + 37, emblemY + 38);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fbbf24';
  ctx.font = `800 16px ${fontSans}`;
  ctx.fillText(
    payload.hasAdditionalBills
      ? 'WANGDYNASTY · สรุปส่งยอดขาย POS ประจำสัปดาห์ (รวมบิลส่งเพิ่มเติม)'
      : 'WANGDYNASTY · สรุปส่งยอดขาย POS ประจำสัปดาห์',
    innerX + 94,
    cardY + 54
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 30px ${fontSans}`;
  ctx.fillText(
    fitCanvasText(ctx, payload.weekLabel || 'ยอดขาย POS ประจำสัปดาห์', innerW - 310),
    innerX + 94,
    cardY + 98
  );

  const countBadge = `${Number(payload.billCount || 0)} บิล`;
  ctx.font = `800 18px ${fontSans}`;
  const bw = Math.max(118, ctx.measureText(countBadge).width + 38);
  const bh = 42;
  const bx = cardX + cardW - 34 - bw;
  const by = cardY + 46;
  drawRoundedRectPath(ctx, bx, by, bw, bh, 12);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6ee7b7';
  ctx.fillText(countBadge, bx + bw / 2, by + bh / 2 + 1);

  const metaY = cardY + headerH;
  ctx.fillStyle = '#faf4e8';
  ctx.fillRect(cardX, metaY, cardW, metaH);
  ctx.fillStyle = '#e7dcc8';
  ctx.fillRect(cardX, metaY + metaH - 1.5, cardW, 1.5);

  const col1X = innerX;
  const col2X = innerX + Math.round(innerW * 0.36);
  const col3X = innerX + Math.round(innerW * 0.68);
  ctx.fillStyle = '#e2d5be';
  ctx.fillRect(col2X - 20, metaY + 20, 1.5, metaH - 40);
  ctx.fillRect(col3X - 20, metaY + 20, 1.5, metaH - 40);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9a3412';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('ผู้ส่งยอด', col1X, metaY + 36);
  ctx.fillStyle = '#1c1917';
  ctx.font = `800 21px ${fontSans}`;
  ctx.fillText(fitCanvasText(ctx, payload.submittedBy || '-', col2X - col1X - 36), col1X, metaY + 72);

  ctx.fillStyle = '#9a3412';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('ขอบเขตร้านค้า', col2X, metaY + 36);
  ctx.fillStyle = '#1c1917';
  ctx.font = `800 20px ${fontSans}`;
  ctx.fillText(fitCanvasText(ctx, payload.storeName || '-', col3X - col2X - 36), col2X, metaY + 72);

  ctx.fillStyle = '#9a3412';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText('วันเวลาที่ส่ง', col3X, metaY + 36);
  ctx.fillStyle = '#7f1d1d';
  ctx.font = `800 19px ${fontSans}`;
  ctx.fillText(fitCanvasText(ctx, payload.submittedAt || '-', innerX + innerW - col3X), col3X, metaY + 72);

  let y = metaY + metaH;
  ctx.fillStyle = '#f5efe2';
  ctx.fillRect(cardX, y, cardW, tableHeaderH);
  ctx.fillStyle = '#e2d5be';
  ctx.fillRect(cardX, y + tableHeaderH - 1.5, cardW, 1.5);

  const midColX = innerX + Math.round(innerW * 0.56);
  const posColX = innerX + Math.round(innerW * 0.78);
  const rightColX = innerX + innerW;

  ctx.fillStyle = '#78350f';
  ctx.font = `800 16px ${fontSans}`;
  ctx.textAlign = 'left';
  ctx.fillText('ร้านค้า', innerX, y + 32);
  ctx.textAlign = 'center';
  ctx.fillText('จำนวนบิล', midColX, y + 32);
  ctx.textAlign = 'right';
  ctx.fillText('ยอด POS ร้าน', posColX, y + 32);
  ctx.fillText('ยอดรวมสุทธิ', rightColX, y + 32);
  y += tableHeaderH;

  if (stores.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#78716c';
    ctx.font = `700 18px ${fontSans}`;
    ctx.fillText('ไม่มีรายการร้านค้า', cardX + cardW / 2, y + rowH / 2 + 5);
    y += rowH;
  } else {
    stores.forEach((st, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = '#faf6ed';
        ctx.fillRect(cardX, y, cardW, rowH);
      }
      ctx.fillStyle = '#efe7d6';
      ctx.fillRect(innerX, y + rowH - 1, innerW, 1);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1c1917';
      ctx.font = `800 20px ${fontSans}`;
      ctx.fillText(fitCanvasText(ctx, st.storeName || st.storeId, midColX - innerX - 70), innerX, y + rowH / 2);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#78350f';
      ctx.font = `800 18px ${fontMono}`;
      ctx.fillText(`${Number(st.billCount || 0)} บิล`, midColX, y + rowH / 2);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#047857';
      ctx.font = `800 19px ${fontMono}`;
      ctx.fillText(`${Number(st.posStoreRevenue || 0).toLocaleString('th-TH')} ฿`, posColX, y + rowH / 2);

      ctx.fillStyle = '#1c1917';
      ctx.font = `800 20px ${fontMono}`;
      ctx.fillText(`${Number(st.grandTotal || 0).toLocaleString('th-TH')} ฿`, rightColX, y + rowH / 2);
      y += rowH;
    });
  }

  // Bills preview strip
  ctx.fillStyle = '#fdf8ee';
  ctx.fillRect(cardX, y, cardW, billsStripH);
  ctx.fillStyle = '#e7dcc8';
  ctx.fillRect(innerX, y + billsStripH - 1, innerW, 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9a3412';
  ctx.font = `700 14px ${fontSans}`;
  ctx.fillText('เลขบิลที่รวมในการส่งยอด:', innerX, y + 26);

  const billPreviewList = (payload.billNos || []).slice(0, 8);
  const extraBillCount = Math.max(0, (payload.billNos || []).length - billPreviewList.length);
  const billSummaryText =
    billPreviewList.join(', ') +
    (extraBillCount > 0 ? ` ... (+อีก ${extraBillCount} บิล)` : '');
  ctx.fillStyle = '#1c1917';
  ctx.font = `700 16px ${fontMono}`;
  ctx.fillText(fitCanvasText(ctx, billSummaryText || '-', innerW), innerX, y + 54);
  y += billsStripH;

  if (hasNote) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(cardX, y, cardW, noteStripH);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#92400e';
    ctx.font = `700 16px ${fontSans}`;
    ctx.fillText(
      fitCanvasText(ctx, `หมายเหตุ: ${String(payload.note || '').trim()}`, innerW),
      innerX,
      y + noteStripH / 2
    );
    y += noteStripH;
  }

  y += 20;
  const sumX = innerX;
  const sumW = innerW;
  drawRoundedRectPath(ctx, sumX, y, sumW, summaryCardH, 20);
  const sumGrad = ctx.createLinearGradient(sumX, y, sumX + sumW, y + summaryCardH);
  sumGrad.addColorStop(0, '#2c0707');
  sumGrad.addColorStop(1, '#1a0404');
  ctx.fillStyle = sumGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.stroke();

  const sumLeftX = sumX + 30;
  const sumRightX = sumX + sumW - 30;
  let sy = y + 42;
  ctx.textBaseline = 'alphabetic';

  const drawSummaryRow = (label: string, value: string, valColor = '#ffffff') => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde68a';
    ctx.font = `700 19px ${fontSans}`;
    ctx.fillText(label, sumLeftX, sy);
    ctx.textAlign = 'right';
    ctx.fillStyle = valColor;
    ctx.font = `800 21px ${fontMono}`;
    ctx.fillText(value, sumRightX, sy);
    sy += 36;
  };

  drawSummaryRow(
    `ยอดขาย POS ร้าน (${Number(payload.billCount || 0)} บิล)`,
    `${Number(payload.posStoreRevenue || 0).toLocaleString('th-TH')} ฿`,
    '#34d399'
  );
  if (Number(payload.memberRevenue || 0) > 0) {
    drawSummaryRow(
      'ยอด Member แยกบัญชี',
      `${Number(payload.memberRevenue || 0).toLocaleString('th-TH')} ฿`,
      '#fcd34d'
    );
  }
  if (Number(payload.discountAmount || 0) > 0) {
    drawSummaryRow(
      'ส่วนลดรวมในบิล',
      `-${Number(payload.discountAmount || 0).toLocaleString('th-TH')} ฿`,
      '#fda4af'
    );
  }
  if (Number(payload.bagCost || 0) > 0) {
    drawSummaryRow(
      `ต้นทุนถุงจาก POS (${Number(payload.bagCount || 0)} ใบ)`,
      `-${Number(payload.bagCost || 0).toLocaleString('th-TH')} ฿`,
      '#fdba74'
    );
  }

  ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.fillRect(sumLeftX, sy - 10, sumW - 60, 1.5);

  const grandY = sy + 36;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef3c7';
  ctx.font = `800 25px ${fontSans}`;
  ctx.fillText('รวมยอดบิลชำระสุทธิทั้งหมด', sumLeftX, grandY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fbbf24';
  ctx.font = `800 38px ${fontMono}`;
  ctx.fillText(
    `${Number(payload.grandTotal || 0).toLocaleString('th-TH')} ฿`,
    sumRightX,
    grandY + 2
  );

  const footerY = y + summaryCardH + 28;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9a3412';
  ctx.font = `700 15px ${fontSans}`;
  ctx.fillText(
    'WANGDYNASTY MANAGEMENT SYSTEM · รายงานส่งยอดขาย POS ประจำสัปดาห์',
    cardX + cardW / 2,
    footerY
  );

  ctx.restore();
  return canvas.toDataURL('image/png');
}

export async function copyImageDataUrlToClipboard(dataUrl: string): Promise<boolean> {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    if (navigator.clipboard && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const tempDiv = document.createElement('div');
    tempDiv.style.position = 'fixed';
    tempDiv.style.left = '-9999px';
    const img = document.createElement('img');
    img.src = dataUrl;
    tempDiv.appendChild(img);
    document.body.appendChild(tempDiv);
    const range = document.createRange();
    range.selectNode(tempDiv);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    const ok = document.execCommand('copy');
    window.getSelection()?.removeAllRanges();
    tempDiv.remove();
    return ok;
  } catch {
    return false;
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function runWithAudioContext(fn: (ctx: AudioContext) => void): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          fn(ctx);
        })
        .catch(() => {});
      return;
    }
    fn(ctx);
  } catch {
    // ignore audio error
  }
}

export function playSoftClickSound(): void {
  runWithAudioContext((ctx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.035);
    gain.gain.setValueAtTime(0.03, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  });
}

export function unlockAudioContext(): void {
  getAudioContext();
}

export function playKitchenOrderChime(): void {
  runWithAudioContext((ctx) => {
    // Clear 3-note restaurant kitchen bell chime (E5 -> G5 -> C6)
    const notes = [659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = ctx.currentTime + idx * 0.13;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.52);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  });
}

export function playPosOrderSentChime(): void {
  runWithAudioContext((ctx) => {
    // Crisp 3-note POS order confirmation bell chime (G5 -> B5 -> D6)
    const notes = [783.99, 987.77, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const start = ctx.currentTime + idx * 0.11;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  });
}
