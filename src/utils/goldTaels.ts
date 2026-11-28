import { splitShopOrderRevenue } from '../data/catalogs';
import type {
  GoldTaelConfig,
  GoldTaelQuestClaim,
  GoldTaelQuestItem,
  GoldTaelQuestSubmission,
  GoldTaelQuestType,
  GoldTaelRedemption,
  Member,
  MemberTierId,
  ShopOrder,
} from '../types';
import {
  formatThaiDateFromDateKey,
  getPreviousSunSatWeekBounds,
  getSunSatWeekBounds,
  toLocalDateStr,
} from './payroll';

export type CustomerAccumulationPeriodPreset =
  | 'all'
  | 'today'
  | 'this_week'
  | 'prev_week'
  | 'month'
  | 'custom';

export interface MemberPeriodOrderDetail {
  order: ShopOrder;
  posSpend: number;
  excludedMemberFee: number;
  dateKey: string;
  timestampMs: number;
}

export interface MemberStoreBreakdownRow {
  storeId: string;
  storeName: string;
  orderCount: number;
  totalSpend: number;
}

export interface MemberAccumulationRow {
  rank: number;
  member: Member;
  periodPosSpend: number;
  periodExcludedMemberFee: number;
  periodOrderCount: number;
  periodEarnedTaels: number;
  periodOrders: MemberPeriodOrderDetail[];
  periodStoreBreakdown: MemberStoreBreakdownRow[];
  lastOrderIso: string;
  rawLifetimePosSpend: number;
  lifetimePosSpend: number;
  lifetimeOrderCount: number;
  posEarnedTaels: number;
  questBonusTaels: number;
  lifetimeEarnedTaels: number;
  redeemedTaels: number;
  remainingTaels: number;
  remainderBahtTowardNextTael: number;
  bahtNeededForNextTael: number;
  todayRawPosSpend: number;
  todayQualifyingPosSpend: number;
  dailySpendLimitBaht: number | null;
  todayRemainingLimitBaht: number | null;
  isDailyLimitReached: boolean;
  effectiveTaelMultiplier: number;
}

export function resolveAccumulationPeriodBounds(
  preset: CustomerAccumulationPeriodPreset,
  customStart: string,
  customEnd: string
): { startDate: string; endDate: string; label: string } {
  const now = new Date();
  const todayStr = toLocalDateStr(now);

  if (preset === 'today') {
    return {
      startDate: todayStr,
      endDate: todayStr,
      label: `วันนี้ (${formatThaiDateFromDateKey(todayStr)})`,
    };
  }
  if (preset === 'this_week') {
    const wb = getSunSatWeekBounds(now);
    return {
      startDate: wb.startKey,
      endDate: wb.endKey,
      label: `สัปดาห์นี้ (${wb.thaiRangeLabel})`,
    };
  }
  if (preset === 'prev_week') {
    const pb = getPreviousSunSatWeekBounds(now);
    return {
      startDate: pb.startKey,
      endDate: pb.endKey,
      label: `สัปดาห์ก่อน (${pb.thaiRangeLabel})`,
    };
  }
  if (preset === 'month') {
    const firstDay = toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
    return {
      startDate: firstDay,
      endDate: todayStr,
      label: `เดือนนี้ (${formatThaiDateFromDateKey(firstDay)} - ${formatThaiDateFromDateKey(todayStr)})`,
    };
  }
  if (preset === 'custom') {
    const start = customStart || '';
    const end = customEnd || '';
    const label =
      start && end
        ? `${formatThaiDateFromDateKey(start)} - ${formatThaiDateFromDateKey(end)}`
        : start
          ? `ตั้งแต่ ${formatThaiDateFromDateKey(start)}`
          : end
            ? `ถึง ${formatThaiDateFromDateKey(end)}`
            : 'กำหนดช่วงวันที่เอง (ทั้งหมด)';
    return { startDate: start, endDate: end, label };
  }

  return {
    startDate: '',
    endDate: '',
    label: 'สะสมทั้งหมดทุกช่วงเวลา',
  };
}

export function getOrderDateKeyAndMs(ord: Pick<ShopOrder, 'paidAt' | 'createdAt'>): {
  dateKey: string;
  timestampMs: number;
} {
  const iso = ord.paidAt || ord.createdAt;
  if (!iso) return { dateKey: '', timestampMs: 0 };
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return { dateKey: '', timestampMs: 0 };
  return {
    dateKey: toLocalDateStr(parsed),
    timestampMs: parsed.getTime(),
  };
}

export function isDateKeyInPeriod(
  dateKey: string,
  startDate: string,
  endDate: string
): boolean {
  if (!startDate && !endDate) return true;
  if (!dateKey) return false;
  if (startDate && dateKey < startDate) return false;
  if (endDate && dateKey > endDate) return false;
  return true;
}

export function matchOrderToMember(
  order: Pick<ShopOrder, 'memberId' | 'customerName'>,
  members: Member[]
): Member | null {
  if (!members || members.length === 0) return null;
  const rawMemberId = String(order.memberId ?? '').trim();
  if (rawMemberId) {
    const byId = members.find((m) => String(m.id) === rawMemberId);
    if (byId) return byId;
  }
  const cleanCustomer = String(order.customerName || '')
    .trim()
    .toLowerCase();
  if (!cleanCustomer) return null;

  const byName = members.find(
    (m) => String(m.name || '').trim().toLowerCase() === cleanCustomer
  );
  if (byName) return byName;

  const byCode = members.find(
    (m) => String(m.code || '').trim().toLowerCase() === cleanCustomer
  );
  return byCode || null;
}

export function sanitizeGoldTaelMultiplier(rawMultiplier: unknown): number {
  const num = Number(rawMultiplier);
  if (!Number.isFinite(num) || num < 0.1) return 1;
  return Math.min(1000, Math.round(num * 100) / 100);
}

export function resolveMemberTaelMultiplier(
  config?: Pick<GoldTaelConfig, 'taelMultiplier' | 'tierMultipliers'> | null,
  memberTier?: MemberTierId | string | null
): number {
  const defaultMult = sanitizeGoldTaelMultiplier(config?.taelMultiplier);
  const cleanTier = String(memberTier || '').trim().toUpperCase() as MemberTierId;
  const tierMap = config?.tierMultipliers;
  if (cleanTier && tierMap && typeof tierMap === 'object') {
    const rawTierMult = tierMap[cleanTier];
    if (
      rawTierMult !== undefined &&
      rawTierMult !== null &&
      String(rawTierMult).trim() !== ''
    ) {
      const num = Number(rawTierMult);
      if (Number.isFinite(num) && num >= 0.1) {
        return Math.min(1000, Math.round(num * 100) / 100);
      }
    }
  }
  return defaultMult;
}

export function compressImageFileToDataUrl(
  file: File,
  maxDimension = 1080,
  maxDataUrlLength = 250000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width || maxDimension;
        let height = img.naturalHeight || img.height || maxDimension;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.max(1, Math.round((height * maxDimension) / width));
            width = maxDimension;
          } else {
            width = Math.max(1, Math.round((width * maxDimension) / height));
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('ไม่สามารถประมวลผลรูปภาพได้'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const qualities = [0.82, 0.7, 0.56, 0.42];
        let result = '';
        for (const q of qualities) {
          result = canvas.toDataURL('image/jpeg', q);
          if (result.length <= maxDataUrlLength) break;
        }

        if (result.length > maxDataUrlLength) {
          const scale = Math.sqrt(maxDataUrlLength / result.length) * 0.9;
          const smallerW = Math.max(240, Math.round(width * scale));
          const smallerH = Math.max(240, Math.round(height * scale));
          canvas.width = smallerW;
          canvas.height = smallerH;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, smallerW, smallerH);
          ctx.drawImage(img, 0, 0, smallerW, smallerH);
          result = canvas.toDataURL('image/jpeg', 0.45);
        }

        URL.revokeObjectURL(objectUrl);
        if (!result || result.length > 340000) {
          reject(new Error('ไฟล์รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกรูปอื่นที่มีขนาดเล็กลง'));
          return;
        }
        resolve(result);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err instanceof Error ? err : new Error('ไม่สามารถย่อขนาดรูปภาพได้'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ไฟล์รูปภาพไม่ถูกต้องหรือเปิดอ่านไม่ได้'));
    };
    img.src = objectUrl;
  });
}

export function calculateEarnedTaels(
  spendAmount: number,
  bahtPerTael: number,
  taelMultiplier = 1
): number {
  const rate = Math.max(1, Math.round(Number(bahtPerTael) || 1000));
  const multiplier = sanitizeGoldTaelMultiplier(taelMultiplier);
  const safeSpend = Math.max(0, Number(spendAmount) || 0);
  const effectiveSpend = Math.round(safeSpend * multiplier * 1000) / 1000;
  return Math.floor((effectiveSpend + 1e-9) / rate);
}

export function sanitizeDailySpendLimitBaht(rawLimit: unknown): number | null {
  if (rawLimit === null || rawLimit === undefined || String(rawLimit).trim() === '') {
    return null;
  }
  const num = Number(rawLimit);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.min(100000000, Math.round(num));
}

export function getActiveQuestCyclePeriodKey(config?: GoldTaelConfig | null): string {
  const rawIso = String(config?.activeCycleStartIso || '').trim();
  if (!rawIso) return 'cycle_initial';
  return `cycle_${rawIso.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 56)}`;
}

export function getQuestPeriodKey(
  questType: GoldTaelQuestType,
  config?: GoldTaelConfig | null,
  nowDateKey?: string
): string {
  if (questType === 'daily') {
    return nowDateKey || toLocalDateStr(new Date());
  }
  return getActiveQuestCyclePeriodKey(config);
}

export function getCountdownToMidnightText(now = new Date()): string {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')} ชม. ${String(minutes).padStart(2, '0')} นาที`;
}

export interface MemberQuestProgressInfo {
  quest: GoldTaelQuestItem;
  periodKey: string;
  currentSpendBaht: number;
  targetSpendBaht: number;
  spendProgressPct: number;
  isSpendMet: boolean;
  allowPhotoUpload: boolean;
  requireAdminApproval: boolean;
  submission: GoldTaelQuestSubmission | null;
  hasValidPhoto: boolean;
  isSubmissionPending: boolean;
  isSubmissionApproved: boolean;
  isSubmissionRejected: boolean;
  progressPct: number;
  isCompleted: boolean;
  existingClaim: GoldTaelQuestClaim | null;
  isClaimed: boolean;
  canClaim: boolean;
}

export function evaluateMemberQuestProgress(params: {
  quest: GoldTaelQuestItem;
  memberRow: Pick<MemberAccumulationRow, 'member' | 'todayQualifyingPosSpend' | 'lifetimePosSpend'>;
  goldTaelConfig: GoldTaelConfig;
  questClaims: GoldTaelQuestClaim[];
  questSubmissions?: GoldTaelQuestSubmission[];
  nowDateKey?: string;
}): MemberQuestProgressInfo {
  const {
    quest,
    memberRow,
    goldTaelConfig,
    questClaims,
    questSubmissions = [],
    nowDateKey,
  } = params;
  const periodKey = getQuestPeriodKey(quest.questType, goldTaelConfig, nowDateKey);
  const allowPhotoUpload = Boolean(quest.allowPhotoUpload);
  const requireAdminApproval = Boolean(quest.requireAdminApproval);
  const target = allowPhotoUpload
    ? Math.max(0, Math.round(Number(quest.targetSpendBaht || 0)))
    : Math.max(1, Math.round(Number(quest.targetSpendBaht || 1)));
  const currentSpendBaht =
    quest.questType === 'daily'
      ? Math.max(0, Number(memberRow.todayQualifyingPosSpend || 0))
      : Math.max(0, Number(memberRow.lifetimePosSpend || 0));
  const spendProgressPct =
    target <= 0
      ? 100
      : Math.min(100, Math.round((currentSpendBaht / target) * 100));
  const isSpendMet = target <= 0 || currentSpendBaht >= target;

  const submission =
    (questSubmissions || []).find(
      (s) =>
        Number(s.memberId) === Number(memberRow.member.id) &&
        String(s.questId) === String(quest.id) &&
        String(s.periodKey) === String(periodKey)
    ) || null;
  const hasValidPhoto =
    Boolean(submission?.photoDataUrl) && submission?.status !== 'rejected';
  const isSubmissionPending = submission?.status === 'pending';
  const isSubmissionApproved = submission?.status === 'approved';
  const isSubmissionRejected = submission?.status === 'rejected';

  const existingClaim =
    (questClaims || []).find(
      (c) =>
        Number(c.memberId) === Number(memberRow.member.id) &&
        String(c.questId) === String(quest.id) &&
        String(c.claimPeriodKey) === String(periodKey)
    ) || null;
  const isClaimed = Boolean(existingClaim);

  const isCompleted =
    isSpendMet &&
    (!allowPhotoUpload || hasValidPhoto) &&
    (!requireAdminApproval || isSubmissionApproved);

  let progressPct = 0;
  if (isClaimed || isCompleted) {
    progressPct = 100;
  } else if (target <= 0) {
    if (requireAdminApproval && isSubmissionPending) {
      progressPct = 50;
    } else if (allowPhotoUpload && hasValidPhoto && !requireAdminApproval) {
      progressPct = 100;
    } else {
      progressPct = 0;
    }
  } else {
    progressPct = isSpendMet ? 99 : Math.min(99, spendProgressPct);
  }

  const canClaim = Boolean(quest.enabled) && isCompleted && !isClaimed;

  return {
    quest,
    periodKey,
    currentSpendBaht,
    targetSpendBaht: target,
    spendProgressPct,
    isSpendMet,
    allowPhotoUpload,
    requireAdminApproval,
    submission,
    hasValidPhoto,
    isSubmissionPending,
    isSubmissionApproved,
    isSubmissionRejected,
    progressPct,
    isCompleted,
    existingClaim,
    isClaimed,
    canClaim,
  };
}

export function buildMemberPosAccumulations(params: {
  members: Member[];
  shopOrders: ShopOrder[];
  redemptions: GoldTaelRedemption[];
  questClaims?: GoldTaelQuestClaim[];
  goldTaelConfig: GoldTaelConfig;
  startDate: string;
  endDate: string;
  storeId?: string;
  nowDateKey?: string;
}): MemberAccumulationRow[] {
  const {
    members,
    shopOrders,
    redemptions,
    questClaims = [],
    goldTaelConfig,
    startDate,
    endDate,
    storeId = 'all',
    nowDateKey,
  } = params;

  const todayDateKey = nowDateKey || toLocalDateStr(new Date());
  const rate = Math.max(1, Math.round(Number(goldTaelConfig?.bahtPerTael) || 1000));
  const dailySpendLimitBaht = sanitizeDailySpendLimitBaht(
    goldTaelConfig?.dailySpendLimitBaht
  );
  const cycleStartMsRaw = goldTaelConfig?.activeCycleStartIso
    ? new Date(goldTaelConfig.activeCycleStartIso).getTime()
    : 0;
  const cycleStartMs = Number.isFinite(cycleStartMsRaw) ? cycleStartMsRaw : 0;

  const redeemedByMemberId = new Map<number, number>();
  (redemptions || []).forEach((r) => {
    const mid = Number(r.memberId);
    if (!Number.isFinite(mid)) return;
    if (cycleStartMs > 0) {
      const rIso = String(r.redeemedAtIso || '');
      const rMs = rIso ? new Date(rIso).getTime() : 0;
      if (rMs > 0 && rMs < cycleStartMs) return;
      if (!rIso && Number(r.id) > 0 && Number(r.id) < cycleStartMs * 1000) return;
    }
    redeemedByMemberId.set(
      mid,
      (redeemedByMemberId.get(mid) || 0) + Math.max(0, Number(r.taelsSpent || 0))
    );
  });

  const questBonusByMemberId = new Map<number, number>();
  (questClaims || []).forEach((c) => {
    const mid = Number(c.memberId);
    if (!Number.isFinite(mid)) return;
    const bonus = Math.max(0, Number(c.rewardTaels || 0));
    if (bonus <= 0) return;
    if (cycleStartMs > 0) {
      const cIso = String(c.claimedAtIso || '');
      const cMs = cIso ? new Date(cIso).getTime() : 0;
      if (cMs > 0 && cMs < cycleStartMs) return;
      if (!cIso && Number(c.id) > 0 && Number(c.id) < cycleStartMs * 1000) return;
    }
    questBonusByMemberId.set(mid, (questBonusByMemberId.get(mid) || 0) + bonus);
  });

  const statsMap = new Map<
    number,
    {
      member: Member;
      periodPosSpend: number;
      periodExcludedMemberFee: number;
      periodOrderCount: number;
      periodOrders: MemberPeriodOrderDetail[];
      storeMap: Map<string, MemberStoreBreakdownRow>;
      lastOrderIso: string;
      lastOrderMs: number;
      rawLifetimePosSpend: number;
      lifetimeOrderCount: number;
      cycleDailyRawMap: Map<string, number>;
      todayRawPosSpend: number;
    }
  >();

  (members || []).forEach((m) => {
    statsMap.set(m.id, {
      member: m,
      periodPosSpend: 0,
      periodExcludedMemberFee: 0,
      periodOrderCount: 0,
      periodOrders: [],
      storeMap: new Map(),
      lastOrderIso: '',
      lastOrderMs: 0,
      rawLifetimePosSpend: 0,
      lifetimeOrderCount: 0,
      cycleDailyRawMap: new Map(),
      todayRawPosSpend: 0,
    });
  });

  (shopOrders || []).forEach((ord) => {
    if (ord.status !== 'paid') return;
    if (ord.accumulationDeleted) return;
    const matchedMember = matchOrderToMember(ord, members);
    if (!matchedMember) return;
    const bucket = statsMap.get(matchedMember.id);
    if (!bucket) return;

    const split = splitShopOrderRevenue(ord);
    const posSpend = Math.max(0, Number(split.posStoreRevenue || 0));
    const excludedMemberFee = Math.max(0, Number(split.memberTotalRevenue || 0));

    const { dateKey, timestampMs } = getOrderDateKeyAndMs(ord);

    // Current-cycle totals for Gold Tael balance (resets on Admin-confirmed monthly reset)
    if (posSpend > 0 && (cycleStartMs <= 0 || timestampMs >= cycleStartMs)) {
      bucket.rawLifetimePosSpend += posSpend;
      bucket.lifetimeOrderCount += 1;
      const dayBucketKey = dateKey || 'unknown';
      bucket.cycleDailyRawMap.set(
        dayBucketKey,
        (bucket.cycleDailyRawMap.get(dayBucketKey) || 0) + posSpend
      );
    }

    // Today's POS spend (resets automatically every day at 00:00 local time)
    if (
      posSpend > 0 &&
      dateKey === todayDateKey &&
      (cycleStartMs <= 0 || timestampMs >= cycleStartMs)
    ) {
      bucket.todayRawPosSpend += posSpend;
    }

    if (storeId !== 'all' && ord.storeId !== storeId) return;

    if (!isDateKeyInPeriod(dateKey, startDate, endDate)) return;

    if (posSpend > 0) {
      bucket.periodPosSpend += posSpend;
      bucket.periodOrderCount += 1;
    }
    bucket.periodExcludedMemberFee += excludedMemberFee;

    bucket.periodOrders.push({
      order: ord,
      posSpend,
      excludedMemberFee,
      dateKey,
      timestampMs,
    });

    if (posSpend > 0) {
      const existingStore = bucket.storeMap.get(ord.storeId);
      if (existingStore) {
        existingStore.orderCount += 1;
        existingStore.totalSpend += posSpend;
      } else {
        bucket.storeMap.set(ord.storeId, {
          storeId: ord.storeId,
          storeName: ord.storeName || ord.storeId,
          orderCount: 1,
          totalSpend: posSpend,
        });
      }
    }

    if (timestampMs >= bucket.lastOrderMs) {
      bucket.lastOrderMs = timestampMs;
      bucket.lastOrderIso = ord.paidAt || ord.createdAt || '';
    }
  });

  const rows: MemberAccumulationRow[] = Array.from(statsMap.values()).map((b) => {
    // Apply daily purchase limit cap per day when dailySpendLimitBaht > 0
    let cappedCycleSpend = 0;
    if (dailySpendLimitBaht !== null) {
      b.cycleDailyRawMap.forEach((daySpend) => {
        cappedCycleSpend += Math.min(daySpend, dailySpendLimitBaht);
      });
    } else {
      cappedCycleSpend = b.rawLifetimePosSpend;
    }

    const todayQualifyingPosSpend =
      dailySpendLimitBaht !== null
        ? Math.min(b.todayRawPosSpend, dailySpendLimitBaht)
        : b.todayRawPosSpend;
    const todayRemainingLimitBaht =
      dailySpendLimitBaht !== null
        ? Math.max(0, dailySpendLimitBaht - b.todayRawPosSpend)
        : null;
    const isDailyLimitReached =
      dailySpendLimitBaht !== null && b.todayRawPosSpend >= dailySpendLimitBaht;

    const memberMultiplier = resolveMemberTaelMultiplier(
      goldTaelConfig,
      b.member.tier
    );

    const posEarnedTaels = calculateEarnedTaels(
      cappedCycleSpend,
      rate,
      memberMultiplier
    );
    const questBonusTaels = questBonusByMemberId.get(b.member.id) || 0;
    const lifetimeEarnedTaels = posEarnedTaels + questBonusTaels;
    const periodEarnedTaels = calculateEarnedTaels(
      b.periodPosSpend,
      rate,
      memberMultiplier
    );
    const redeemedTaels = redeemedByMemberId.get(b.member.id) || 0;
    const remainingTaels = Math.max(0, lifetimeEarnedTaels - redeemedTaels);
    const effectiveLifetimeSpend =
      Math.round(cappedCycleSpend * memberMultiplier * 1000) / 1000;
    const remainderBahtTowardNextTael = Math.max(
      0,
      effectiveLifetimeSpend - posEarnedTaels * rate
    );
    const bahtNeededForNextTael =
      remainderBahtTowardNextTael <= 0
        ? Math.ceil(rate / memberMultiplier)
        : Math.max(1, Math.ceil((rate - remainderBahtTowardNextTael) / memberMultiplier));

    b.periodOrders.sort((x, y) => y.timestampMs - x.timestampMs);
    const periodStoreBreakdown = Array.from(b.storeMap.values()).sort(
      (x, y) => y.totalSpend - x.totalSpend
    );

    return {
      rank: 0,
      member: b.member,
      periodPosSpend: b.periodPosSpend,
      periodExcludedMemberFee: b.periodExcludedMemberFee,
      periodOrderCount: b.periodOrderCount,
      periodEarnedTaels,
      periodOrders: b.periodOrders,
      periodStoreBreakdown,
      lastOrderIso: b.lastOrderIso,
      rawLifetimePosSpend: b.rawLifetimePosSpend,
      lifetimePosSpend: cappedCycleSpend,
      lifetimeOrderCount: b.lifetimeOrderCount,
      posEarnedTaels,
      questBonusTaels,
      lifetimeEarnedTaels,
      redeemedTaels,
      remainingTaels,
      remainderBahtTowardNextTael,
      bahtNeededForNextTael,
      todayRawPosSpend: b.todayRawPosSpend,
      todayQualifyingPosSpend,
      dailySpendLimitBaht,
      todayRemainingLimitBaht,
      isDailyLimitReached,
      effectiveTaelMultiplier: memberMultiplier,
    };
  });

  // Sort by periodPosSpend desc, then periodOrderCount desc, then lifetimePosSpend desc, then name asc
  rows.sort((a, b) => {
    if (b.periodPosSpend !== a.periodPosSpend) {
      return b.periodPosSpend - a.periodPosSpend;
    }
    if (b.periodOrderCount !== a.periodOrderCount) {
      return b.periodOrderCount - a.periodOrderCount;
    }
    if (b.lifetimePosSpend !== a.lifetimePosSpend) {
      return b.lifetimePosSpend - a.lifetimePosSpend;
    }
    return String(a.member.name || '').localeCompare(
      String(b.member.name || ''),
      'th'
    );
  });

  rows.forEach((r, idx) => {
    r.rank = idx + 1;
  });

  return rows;
}
