import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Gift,
  History,
  Image as ImageIcon,
  Lock,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  MEMBER_TIERS,
  STOCK_STORES,
  formatThaiDateShort,
  getMemberDaysRemaining,
  isSafeHttpUrl,
  sanitizeGoldTaelConfig,
  sanitizeGoldTaelReward,
} from '../data/catalogs';
import type {
  GoldTaelConfig,
  GoldTaelRedemption,
  GoldTaelResetLog,
  GoldTaelRewardItem,
  Member,
  ShopOrder,
} from '../types';
import {
  type CustomerAccumulationPeriodPreset,
  type MemberAccumulationRow,
  buildMemberPosAccumulations,
  getOrderDateKeyAndMs,
  isDateKeyInPeriod,
  matchOrderToMember,
  resolveAccumulationPeriodBounds,
} from '../utils/goldTaels';
import { formatThaiDateFromDateKey, getSunSatWeekBounds, toLocalDateStr } from '../utils/payroll';

interface GoldTaelsTabProps {
  isSupremeAdmin: boolean;
  goldTaelConfig: GoldTaelConfig;
  goldTaelRedemptions: GoldTaelRedemption[];
  goldTaelResetLogs: GoldTaelResetLog[];
  members: Member[];
  shopOrders: ShopOrder[];
  onSaveGoldTaelConfig: (nextConfig: GoldTaelConfig) => Promise<boolean>;
  onConfirmMonthlyGoldTaelReset: (payload: {
    cycleMonthKey: string;
    cycleMonthLabel: string;
    affectedMembers: number;
    clearedTaels: number;
    note?: string;
  }) => Promise<boolean>;
  onRedeemGoldTaelReward: (payload: {
    member: Member;
    reward: GoldTaelRewardItem;
    note?: string;
  }) => Promise<boolean>;
  onDeleteGoldTaelRedemption: (redemptionId: number) => Promise<void>;
}

export const GoldTaelsTabContent: React.FC<GoldTaelsTabProps> = ({
  isSupremeAdmin,
  goldTaelConfig,
  goldTaelRedemptions,
  goldTaelResetLogs,
  members,
  shopOrders,
  onSaveGoldTaelConfig,
  onConfirmMonthlyGoldTaelReset,
  onRedeemGoldTaelReward,
  onDeleteGoldTaelRedemption,
}) => {
  const sanitizedSaved = useMemo(
    () => sanitizeGoldTaelConfig(goldTaelConfig),
    [goldTaelConfig]
  );

  const [draftConfig, setDraftConfig] = useState<GoldTaelConfig>(sanitizedSaved);
  const [configDirty, setConfigDirty] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  // New reward form state
  const [newRewardName, setNewRewardName] = useState('');
  const [newRewardTaels, setNewRewardTaels] = useState('10');
  const [newRewardStock, setNewRewardStock] = useState('10');
  const [newRewardImageUrl, setNewRewardImageUrl] = useState('');
  const [newRewardDesc, setNewRewardDesc] = useState('');
  const [rewardFormError, setRewardFormError] = useState('');

  // Monthly reset confirmation modal state
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetNote, setResetNote] = useState('');
  const [isResettingMonthly, setIsResettingMonthly] = useState(false);

  // Poster URL form state
  const [newPosterUrl, setNewPosterUrl] = useState('');
  const [posterFormError, setPosterFormError] = useState('');

  // Member table search & filter
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | 'has_taels' | 'redeemable'>('all');

  // Redemption modal state
  const [redeemTarget, setRedeemTarget] = useState<MemberAccumulationRow | null>(null);
  const [selectedRewardId, setSelectedRewardId] = useState('');
  const [redeemNote, setRedeemNote] = useState('');
  const [isSubmittingRedeem, setIsSubmittingRedeem] = useState(false);
  const [confirmDeleteRedemption, setConfirmDeleteRedemption] =
    useState<GoldTaelRedemption | null>(null);

  useEffect(() => {
    if (!configDirty) {
      setDraftConfig(sanitizedSaved);
    }
  }, [sanitizedSaved, configDirty]);

  const activeConfigForPreview = configDirty ? draftConfig : sanitizedSaved;
  const activeRate = Math.max(1, Number(sanitizedSaved.bahtPerTael || 1000));
  const enabledRewards = useMemo(
    () => sanitizedSaved.rewards.filter((r) => r.enabled),
    [sanitizedSaved.rewards]
  );
  const availableRewardsForRedeem = useMemo(
    () =>
      enabledRewards.filter(
        (r) => r.stockQty === null || r.stockQty === undefined || r.stockQty > 0
      ),
    [enabledRewards]
  );
  const minRewardTaels = useMemo(() => {
    if (availableRewardsForRedeem.length === 0) return Infinity;
    return Math.min(...availableRewardsForRedeem.map((r) => Number(r.taelsRequired || 1)));
  }, [availableRewardsForRedeem]);

  const memberRows = useMemo(
    () =>
      buildMemberPosAccumulations({
        members,
        shopOrders,
        redemptions: goldTaelRedemptions,
        goldTaelConfig: sanitizedSaved,
        startDate: '',
        endDate: '',
        storeId: 'all',
      }),
    [members, shopOrders, goldTaelRedemptions, sanitizedSaved]
  );

  const filteredMemberRows = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return memberRows.filter((row) => {
      if (memberFilter === 'has_taels' && row.remainingTaels <= 0) return false;
      if (memberFilter === 'redeemable' && row.remainingTaels < minRewardTaels) {
        return false;
      }
      if (!q) return true;
      return (
        row.member.name.toLowerCase().includes(q) ||
        row.member.code.toLowerCase().includes(q) ||
        row.member.tier.toLowerCase().includes(q)
      );
    });
  }, [memberRows, memberSearch, memberFilter, minRewardTaels]);

  const summaryStats = useMemo(() => {
    let totalEarnedTaels = 0;
    let totalRedeemedTaels = 0;
    let totalRemainingTaels = 0;
    let totalMemberPosSpend = 0;
    let membersWithTaelsCount = 0;
    memberRows.forEach((r) => {
      totalEarnedTaels += r.lifetimeEarnedTaels;
      totalRedeemedTaels += r.redeemedTaels;
      totalRemainingTaels += r.remainingTaels;
      totalMemberPosSpend += r.lifetimePosSpend;
      if (r.remainingTaels > 0) membersWithTaelsCount += 1;
    });
    return {
      totalEarnedTaels,
      totalRedeemedTaels,
      totalRemainingTaels,
      totalMemberPosSpend,
      membersWithTaelsCount,
    };
  }, [memberRows]);

  const nowDate = new Date();
  const currentMonthKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthLabel = `รอบวันที่ 1 ${nowDate.toLocaleDateString('th-TH', {
    month: 'long',
    year: 'numeric',
  })}`;
  const isCurrentMonthResetConfirmed =
    sanitizedSaved.lastResetMonthKey === currentMonthKey;

  const handleAddReward = () => {
    if (!isSupremeAdmin) return;
    const cleanName = newRewardName.trim();
    const taels = Math.round(Number(newRewardTaels));
    const trimmedStock = newRewardStock.trim();
    const parsedStock =
      trimmedStock === '' ? null : Math.max(0, Math.round(Number(trimmedStock)));
    const trimmedImg = newRewardImageUrl.trim();
    if (!cleanName) {
      setRewardFormError('กรุณาระบุชื่อของรางวัล');
      return;
    }
    if (!Number.isFinite(taels) || taels < 1) {
      setRewardFormError('จำนวนตำลึงที่ใช้แลกต้องตั้งแต่ 1 ขึ้นไป');
      return;
    }
    if (trimmedStock !== '' && (!Number.isFinite(Number(trimmedStock)) || Number(trimmedStock) < 0)) {
      setRewardFormError('จำนวนของรางวัลต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป');
      return;
    }
    if (trimmedImg && !isSafeHttpUrl(trimmedImg)) {
      setRewardFormError('ลิงก์รูปของรางวัลต้องขึ้นต้นด้วย https:// หรือ http://');
      return;
    }
    if (draftConfig.rewards.length >= 50) {
      setRewardFormError('เพิ่มของรางวัลได้สูงสุด 50 รายการ');
      return;
    }
    const reward = sanitizeGoldTaelReward({
      id: `reward_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: cleanName,
      taelsRequired: taels,
      stockQty: parsedStock,
      imageUrl: trimmedImg,
      description: newRewardDesc.trim(),
      enabled: true,
      updatedAtIso: new Date().toISOString(),
    });
    setDraftConfig((prev) => ({
      ...prev,
      rewards: [...prev.rewards, reward],
    }));
    setConfigDirty(true);
    setNewRewardName('');
    setNewRewardTaels('10');
    setNewRewardStock('10');
    setNewRewardImageUrl('');
    setNewRewardDesc('');
    setRewardFormError('');
  };

  const handleUpdateReward = (
    rewardId: string,
    patch: Partial<GoldTaelRewardItem>
  ) => {
    if (!isSupremeAdmin) return;
    setDraftConfig((prev) => ({
      ...prev,
      rewards: prev.rewards.map((r) =>
        r.id === rewardId
          ? { ...r, ...patch, updatedAtIso: new Date().toISOString() }
          : r
      ),
    }));
    setConfigDirty(true);
  };

  const handleDeleteReward = (rewardId: string) => {
    if (!isSupremeAdmin) return;
    setDraftConfig((prev) => ({
      ...prev,
      rewards: prev.rewards.filter((r) => r.id !== rewardId),
    }));
    setConfigDirty(true);
  };

  const handleAddPosterUrl = () => {
    if (!isSupremeAdmin) return;
    const clean = newPosterUrl.trim().slice(0, 500);
    if (!clean) {
      setPosterFormError('กรุณากรอกลิงก์รูปภาพ Poster');
      return;
    }
    if (!isSafeHttpUrl(clean)) {
      setPosterFormError('ลิงก์ต้องขึ้นต้นด้วย https:// หรือ http:// เท่านั้น');
      return;
    }
    const currentList = draftConfig.posterUrls || [];
    if (currentList.includes(clean)) {
      setPosterFormError('มีลิงก์ Poster นี้อยู่แล้ว');
      return;
    }
    if (currentList.length >= 10) {
      setPosterFormError('เพิ่มลิงก์ Poster ได้สูงสุด 10 รูป');
      return;
    }
    setDraftConfig((prev) => ({
      ...prev,
      posterUrls: [...(prev.posterUrls || []), clean],
    }));
    setConfigDirty(true);
    setNewPosterUrl('');
    setPosterFormError('');
  };

  const handleUpdatePosterUrl = (idx: number, nextUrl: string) => {
    if (!isSupremeAdmin) return;
    setDraftConfig((prev) => ({
      ...prev,
      posterUrls: (prev.posterUrls || []).map((u, i) => (i === idx ? nextUrl : u)),
    }));
    setConfigDirty(true);
  };

  const handleRemovePosterUrl = (idx: number) => {
    if (!isSupremeAdmin) return;
    setDraftConfig((prev) => ({
      ...prev,
      posterUrls: (prev.posterUrls || []).filter((_, i) => i !== idx),
    }));
    setConfigDirty(true);
  };

  const handleSaveSettings = async () => {
    if (!isSupremeAdmin || isSavingConfig) return;
    setIsSavingConfig(true);
    try {
      const ok = await onSaveGoldTaelConfig(sanitizeGoldTaelConfig(draftConfig));
      if (ok) {
        setConfigDirty(false);
        setPosterFormError('');
      }
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleOpenRedeemModal = (row: MemberAccumulationRow) => {
    setRedeemTarget(row);
    const firstEligible =
      availableRewardsForRedeem.find((r) => row.remainingTaels >= r.taelsRequired) ||
      availableRewardsForRedeem[0];
    setSelectedRewardId(firstEligible?.id || '');
    setRedeemNote('');
  };

  const handleConfirmRedeem = async () => {
    if (!redeemTarget || !selectedRewardId || isSubmittingRedeem) return;
    const reward = enabledRewards.find((r) => r.id === selectedRewardId);
    if (!reward) return;
    const isOutOfStock =
      typeof reward.stockQty === 'number' && reward.stockQty <= 0;
    if (isOutOfStock || redeemTarget.remainingTaels < reward.taelsRequired) return;
    setIsSubmittingRedeem(true);
    try {
      const ok = await onRedeemGoldTaelReward({
        member: redeemTarget.member,
        reward,
        note: redeemNote.trim(),
      });
      if (ok) {
        setRedeemTarget(null);
        setRedeemNote('');
      }
    } finally {
      setIsSubmittingRedeem(false);
    }
  };

  const handleConfirmResetSubmit = async () => {
    if (!isSupremeAdmin || isResettingMonthly) return;
    setIsResettingMonthly(true);
    try {
      const ok = await onConfirmMonthlyGoldTaelReset({
        cycleMonthKey: currentMonthKey,
        cycleMonthLabel: currentMonthLabel,
        affectedMembers: summaryStats.membersWithTaelsCount,
        clearedTaels: summaryStats.totalRemainingTaels,
        note: resetNote.trim(),
      });
      if (ok) {
        setResetModalOpen(false);
        setResetNote('');
      }
    } finally {
      setIsResettingMonthly(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-5 shadow-xs">
          <p className="text-xs font-bold text-stone-500">อัตราแลกตำลึงทองปัจจุบัน</p>
          <p className="text-2xl font-extrabold text-red-950 mt-1 tabular-nums">
            {activeRate.toLocaleString('th-TH')} ฿ = 1 ตำลึง
          </p>
          <p className="text-[11px] text-amber-700 font-semibold mt-1">
            นับจากยอดซื้อ POS (Member) ที่ชำระเงินแล้ว
          </p>
        </div>

        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-5 shadow-xs">
          <p className="text-xs font-bold text-stone-500">ตำลึงที่สมาชิกสะสมได้รวม</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">
            {summaryStats.totalEarnedTaels.toLocaleString('th-TH')} ตำลึง
          </p>
          <p className="text-[11px] text-stone-500 font-semibold mt-1 tabular-nums">
            จากยอดซื้อ POS Member รวม {summaryStats.totalMemberPosSpend.toLocaleString('th-TH')} ฿
          </p>
        </div>

        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-5 shadow-xs">
          <p className="text-xs font-bold text-stone-500">ตำลึงคงเหลือรอแลกรางวัล</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {summaryStats.totalRemainingTaels.toLocaleString('th-TH')} ตำลึง
          </p>
          <p className="text-[11px] text-stone-500 font-semibold mt-1 tabular-nums">
            ใช้แลกไปแล้ว {summaryStats.totalRedeemedTaels.toLocaleString('th-TH')} ตำลึง
          </p>
        </div>

        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-5 shadow-xs">
          <p className="text-xs font-bold text-stone-500">ของรางวัลที่เปิดแลก</p>
          <p className="text-2xl font-extrabold text-red-800 mt-1 tabular-nums">
            {availableRewardsForRedeem.length} / {enabledRewards.length} รายการ
          </p>
          <p className="text-[11px] text-stone-500 font-semibold mt-1 tabular-nums">
            แลกรางวัลไปแล้วทั้งหมด {goldTaelRedemptions.length} ครั้ง
          </p>
        </div>
      </div>

      {/* Monthly Reset Confirmation Panel (Every 1st of the Month - Admin Confirmed) */}
      <div
        className={`rounded-3xl border p-5 sm:p-6 shadow-xs space-y-4 ${
          isCurrentMonthResetConfirmed
            ? 'bg-[#fffdf8] border-emerald-300'
            : 'bg-amber-50/85 border-amber-400'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                isCurrentMonthResetConfirmed
                  ? 'bg-emerald-700 text-white border-emerald-500'
                  : 'bg-[#240707] text-amber-300 border-amber-400/60'
              }`}
            >
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold text-red-950">
                  รีเซ็ทสะสมตำลึงทองประจำเดือน (ทุกวันที่ 1 ของเดือน)
                </h3>
                {isCurrentMonthResetConfirmed ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-extrabold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    ยืนยันรอบเดือนนี้แล้ว
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-900 border border-rose-300 text-[11px] font-extrabold">
                    รอยืนยันโดย Admin ({currentMonthLabel})
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-600 mt-0.5">
                {isCurrentMonthResetConfirmed
                  ? `ยืนยันรีเซ็ทรอบ ${currentMonthLabel} แล้วโดย ${sanitizedSaved.lastResetBy || 'Admin'} (${sanitizedSaved.lastResetAtIso ? formatThaiDateShort(sanitizedSaved.lastResetAtIso) : 'ล่าสุด'})`
                  : `ยอดตำลึงทองสะสมจะรีเซ็ทเป็น 0 ทุกวันที่ 1 ของเดือนเฉพาะเมื่อ Admin กดยืนยันเท่านั้น (ยังไม่มีผลจนกว่าจะยืนยัน)`}
              </p>
              {sanitizedSaved.activeCycleStartIso && (
                <p className="text-[11px] text-amber-900 font-bold mt-1">
                  เริ่มนับยอดสะสมรอบปัจจุบันตั้งแต่:{' '}
                  {new Date(sanitizedSaved.activeCycleStartIso).toLocaleString('th-TH', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </p>
              )}
            </div>
          </div>

          {isSupremeAdmin && (
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/60 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
            >
              <RotateCcw className="w-4 h-4 text-amber-300" />
              <span>
                {isCurrentMonthResetConfirmed
                  ? 'ยืนยันรีเซ็ทรอบใหม่ (Admin)'
                  : 'Admin ยืนยันรีเซ็ทสะสมตำลึงเดือนนี้'}
              </span>
            </button>
          )}
        </div>

        {/* Reset Audit Log History */}
        <div className="space-y-2 pt-2 border-t border-amber-200/70">
          <p className="text-xs font-extrabold text-red-950 flex items-center gap-1.5">
            <History className="w-4 h-4 text-red-700" />
            <span>ประวัติผู้กดยืนยันรีเซ็ทสะสมตำลึงทอง ({goldTaelResetLogs.length})</span>
          </p>
          {goldTaelResetLogs.length === 0 ? (
            <p className="text-xs text-stone-500 py-3 px-4 rounded-2xl bg-white/80 border border-dashed border-amber-200">
              ยังไม่มีประวัติการกดยืนยันรีเซ็ทสะสมตำลึงทอง
            </p>
          ) : (
            <div className="overflow-x-auto border border-amber-200 rounded-2xl bg-white max-h-52 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-amber-50/70 border-b border-amber-200 text-red-950 font-bold sticky top-0">
                    <th className="py-2 px-3">วัน/เวลาที่ยืนยัน</th>
                    <th className="py-2 px-3">รอบเดือน</th>
                    <th className="py-2 px-3">ผู้กดยืนยัน (Admin)</th>
                    <th className="py-2 px-3 text-right">สมาชิกที่รีเซ็ท</th>
                    <th className="py-2 px-3 text-right">ตำลึงคงเหลือก่อนรีเซ็ท</th>
                    <th className="py-2 px-3">หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {goldTaelResetLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-amber-50/40">
                      <td className="py-2 px-3 text-stone-600 whitespace-nowrap tabular-nums">
                        {log.resetAtDisplay}
                      </td>
                      <td className="py-2 px-3 font-bold text-red-950 whitespace-nowrap">
                        {log.cycleMonthLabel}
                      </td>
                      <td className="py-2 px-3 font-extrabold text-emerald-800 whitespace-nowrap">
                        {log.confirmedBy}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-stone-700 tabular-nums">
                        {Number(log.affectedMembers || 0).toLocaleString('th-TH')} คน
                      </td>
                      <td className="py-2 px-3 text-right font-extrabold text-amber-700 tabular-nums">
                        {Number(log.clearedTaels || 0).toLocaleString('th-TH')} ตำลึง
                      </td>
                      <td className="py-2 px-3 text-stone-500">{log.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Supreme Admin Configuration Panel */}
      <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-amber-200/70 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#240707] text-amber-300 border border-amber-400/60 flex items-center justify-center shrink-0">
              <Coins className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-extrabold text-red-950">
                  ตั้งค่าระบบสะสมตำลึงทอง &amp; ของรางวัล
                </h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-red-900 text-amber-200 border border-amber-400/50 text-[11px] font-extrabold">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                  Admin สูงสุดเท่านั้น
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                กำหนดยอดเงินที่ลูกค้าซื้อจากระบบ POS ต่อ 1 ตำลึง และจัดการรายการของรางวัลพร้อมจำนวนตำลึงที่ใช้แลก
              </p>
            </div>
          </div>

          {isSupremeAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              {configDirty && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftConfig(sanitizedSaved);
                    setConfigDirty(false);
                    setRewardFormError('');
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>ยกเลิกการแก้ไข</span>
                </button>
              )}
              <button
                type="button"
                disabled={isSavingConfig}
                onClick={() => void handleSaveSettings()}
                className="px-4 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-amber-100 border border-amber-400/50 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingConfig ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าตำลึงทอง'}</span>
              </button>
            </div>
          )}
        </div>

        {!isSupremeAdmin && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-rose-700 shrink-0" />
            <span>
              เฉพาะ Admin สูงสุดเท่านั้นที่สามารถแก้ไขยอดเงินต่อ 1 ตำลึง และตั้งค่าของรางวัลได้ (โหมดดูอย่างเดียว)
            </span>
          </div>
        )}

        {configDirty && isSupremeAdmin && (
          <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 flex items-center justify-between gap-2">
            <span>มีการแก้ไขค่าสะสมตำลึงทองที่ยังไม่ได้บันทึก กด &quot;บันทึกการตั้งค่าตำลึงทอง&quot; เพื่อใช้งานจริง</span>
            {sanitizedSaved.updatedBy && (
              <span className="text-[11px] text-stone-500">
                บันทึกล่าสุดโดย: {sanitizedSaved.updatedBy}
              </span>
            )}
          </div>
        )}

        {/* Conversion Rate Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 rounded-2xl border border-amber-300/70 bg-amber-50/40 p-5 space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-red-950 flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-600" />
                <span>กำหนดยอดซื้อ POS ต่อ 1 ตำลึงทอง</span>
              </h4>
              <p className="text-[11px] text-stone-500 mt-0.5">
                เช่น ตั้ง 1,000 บาท = ลูกค้า Member ซื้อครบทุกๆ 1,000 ฿ จะได้รับ 1 ตำลึงทอง
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-red-950">
                ยอดเงินซื้อ POS (บาท) ต่อ 1 ตำลึง
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max="100000000"
                  step="100"
                  disabled={!isSupremeAdmin}
                  value={draftConfig.bahtPerTael}
                  onChange={(e) => {
                    const val = Math.max(1, Math.round(Number(e.target.value) || 1));
                    setDraftConfig((prev) => ({ ...prev, bahtPerTael: val }));
                    setConfigDirty(true);
                  }}
                  className="flex-1 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-base font-extrabold text-red-950 tabular-nums focus:outline-none focus:border-red-800 disabled:bg-stone-100 disabled:text-stone-500"
                />
                <span className="text-xs font-extrabold text-stone-600 whitespace-nowrap">
                  บาท = 1 ตำลึง
                </span>
              </div>
            </div>

            {isSupremeAdmin && (
              <div className="flex flex-wrap gap-1.5">
                {[500, 1000, 2000, 5000, 10000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setDraftConfig((prev) => ({ ...prev, bahtPerTael: preset }));
                      setConfigDirty(true);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold tabular-nums cursor-pointer ${
                      draftConfig.bahtPerTael === preset
                        ? 'bg-red-800 text-amber-200 border-amber-400'
                        : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'
                    }`}
                  >
                    {preset.toLocaleString('th-TH')} ฿
                  </button>
                ))}
              </div>
            )}

            <div className="p-3 rounded-xl bg-white border border-amber-200/80 text-[11px] text-stone-600 space-y-1 tabular-nums">
              <p className="font-bold text-red-950">ตัวอย่างการคำนวณ:</p>
              <p>
                ซื้อสะสม {(activeConfigForPreview.bahtPerTael * 3).toLocaleString('th-TH')} ฿ →{' '}
                <strong className="text-amber-700">3 ตำลึงทอง</strong>
              </p>
              <p>
                ซื้อสะสม {(activeConfigForPreview.bahtPerTael * 10).toLocaleString('th-TH')} ฿ →{' '}
                <strong className="text-amber-700">10 ตำลึงทอง</strong>
              </p>
            </div>
          </div>

          {/* Rewards Catalog Management */}
          <div className="lg:col-span-7 rounded-2xl border border-amber-300/70 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-red-950 flex items-center gap-2">
                  <Gift className="w-4 h-4 text-red-700" />
                  <span>รายการของรางวัล &amp; จำนวนตำลึงที่ใช้แลก</span>
                </h4>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  แก้ไขชื่อของรางวัล รายละเอียด และจำนวนตำลึงที่ใช้แลกได้โดยตรง
                </p>
              </div>
              <span className="text-xs font-extrabold text-stone-500 tabular-nums">
                ทั้งหมด {draftConfig.rewards.length} รายการ
              </span>
            </div>

            {isSupremeAdmin && (
              <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2.5">
                <p className="text-xs font-extrabold text-red-950">เพิ่มของรางวัลใหม่</p>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newRewardName}
                    onChange={(e) => setNewRewardName(e.target.value)}
                    placeholder="ชื่อของรางวัล เช่น คูปองส่วนลด, ของพรีเมียม..."
                    className="sm:col-span-5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-red-950 focus:outline-none focus:border-red-800"
                  />
                  <div className="sm:col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      min="1"
                      max="1000000"
                      value={newRewardTaels}
                      onChange={(e) => setNewRewardTaels(e.target.value)}
                      placeholder="ตำลึง"
                      className="w-full rounded-xl border border-amber-300 bg-white px-2.5 py-2 text-xs font-extrabold text-amber-800 tabular-nums focus:outline-none focus:border-red-800"
                    />
                    <span className="text-[11px] font-bold text-stone-600 shrink-0">
                      ตำลึง
                    </span>
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      max="1000000"
                      value={newRewardStock}
                      onChange={(e) => setNewRewardStock(e.target.value)}
                      placeholder="จำนวน"
                      title="จำนวนของรางวัลคงเหลือ (เว้นว่าง = ไม่จำกัด, 0 = หมดแล้ว)"
                      className="w-full rounded-xl border border-amber-300 bg-white px-2.5 py-2 text-xs font-extrabold text-red-950 tabular-nums focus:outline-none focus:border-red-800"
                    />
                    <span className="text-[11px] font-bold text-stone-600 shrink-0">
                      ชิ้น
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddReward}
                    className="sm:col-span-3 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่มของรางวัล</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="url"
                    value={newRewardImageUrl}
                    onChange={(e) => setNewRewardImageUrl(e.target.value)}
                    placeholder="ลิงก์รูปของรางวัล (https://...)"
                    className="w-full rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs text-stone-700 focus:outline-none focus:border-red-800"
                  />
                  <input
                    type="text"
                    value={newRewardDesc}
                    onChange={(e) => setNewRewardDesc(e.target.value)}
                    placeholder="คำอธิบาย / เงื่อนไขเพิ่มเติม (ถ้ามี)..."
                    className="w-full rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs text-stone-700 focus:outline-none focus:border-red-800"
                  />
                </div>
                {rewardFormError && (
                  <p className="text-[11px] font-bold text-rose-600">{rewardFormError}</p>
                )}
              </div>
            )}

            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {draftConfig.rewards.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
                  ยังไม่มีรายการของรางวัล — เพิ่มของรางวัลใหม่ด้านบน
                </div>
              ) : (
                draftConfig.rewards.map((reward, idx) => {
                  const hasFiniteStock =
                    typeof reward.stockQty === 'number' && Number.isFinite(reward.stockQty);
                  const isOutOfStock = hasFiniteStock && Number(reward.stockQty) <= 0;
                  const validImg = reward.imageUrl && isSafeHttpUrl(reward.imageUrl);

                  return (
                    <div
                      key={reward.id}
                      className={`p-3.5 rounded-2xl border space-y-2.5 transition-colors ${
                        isOutOfStock
                          ? 'bg-rose-50/40 border-rose-200'
                          : reward.enabled
                            ? 'bg-white border-amber-200'
                            : 'bg-stone-50 border-stone-200 opacity-75'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-14 h-14 rounded-xl border border-amber-200 bg-amber-50/70 overflow-hidden flex items-center justify-center shrink-0">
                          {validImg ? (
                            <img
                              src={reward.imageUrl}
                              alt={reward.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Gift className="w-6 h-6 text-amber-600/80" />
                          )}
                        </div>

                        <div className="flex-1 space-y-2 min-w-0">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <div className="sm:col-span-5 flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                                {idx + 1}
                              </span>
                              <input
                                type="text"
                                disabled={!isSupremeAdmin}
                                value={reward.name}
                                onChange={(e) =>
                                  handleUpdateReward(reward.id, { name: e.target.value })
                                }
                                className="w-full rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-red-950 focus:outline-none focus:border-red-800 disabled:bg-stone-50"
                              />
                            </div>

                            <div className="sm:col-span-2 flex items-center gap-1">
                              <input
                                type="number"
                                min="1"
                                max="1000000"
                                disabled={!isSupremeAdmin}
                                value={reward.taelsRequired}
                                onChange={(e) =>
                                  handleUpdateReward(reward.id, {
                                    taelsRequired: Math.max(
                                      1,
                                      Math.round(Number(e.target.value) || 1)
                                    ),
                                  })
                                }
                                className="w-full rounded-xl border border-amber-300 bg-amber-50/50 px-2 py-1.5 text-xs font-extrabold text-amber-900 tabular-nums focus:outline-none focus:border-red-800 disabled:bg-stone-50"
                              />
                              <span className="text-[10px] font-bold text-stone-500 shrink-0">
                                ตำลึง
                              </span>
                            </div>

                            <div className="sm:col-span-2 flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                max="1000000"
                                disabled={!isSupremeAdmin}
                                value={hasFiniteStock ? reward.stockQty ?? 0 : ''}
                                placeholder="ไม่จำกัด"
                                title="จำนวนคงเหลือ (เว้นว่าง = ไม่จำกัด, 0 = หมดแล้ว)"
                                onChange={(e) => {
                                  const rawVal = e.target.value.trim();
                                  handleUpdateReward(reward.id, {
                                    stockQty:
                                      rawVal === ''
                                        ? null
                                        : Math.max(0, Math.round(Number(rawVal) || 0)),
                                  });
                                }}
                                className={`w-full rounded-xl border px-2 py-1.5 text-xs font-extrabold tabular-nums focus:outline-none focus:border-red-800 disabled:bg-stone-50 ${
                                  isOutOfStock
                                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                                    : 'border-amber-200 bg-white text-red-950'
                                }`}
                              />
                              <span className="text-[10px] font-bold text-stone-500 shrink-0">
                                ชิ้น
                              </span>
                            </div>

                            <div className="sm:col-span-3 flex items-center justify-end gap-1.5">
                              {isOutOfStock && (
                                <span className="px-2 py-1 rounded-lg bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-extrabold whitespace-nowrap">
                                  หมดแล้ว
                                </span>
                              )}
                              <button
                                type="button"
                                disabled={!isSupremeAdmin}
                                onClick={() =>
                                  handleUpdateReward(reward.id, { enabled: !reward.enabled })
                                }
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border cursor-pointer disabled:opacity-60 ${
                                  reward.enabled
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-stone-100 text-stone-600 border-stone-300'
                                }`}
                              >
                                {reward.enabled ? 'เปิดแลก' : 'ปิด'}
                              </button>
                              {isSupremeAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReward(reward.id)}
                                  title="ลบของรางวัล"
                                  className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="url"
                              disabled={!isSupremeAdmin}
                              value={reward.imageUrl || ''}
                              onChange={(e) =>
                                handleUpdateReward(reward.id, { imageUrl: e.target.value })
                              }
                              placeholder="ลิงก์รูปของรางวัล (https://...)"
                              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-2.5 py-1 text-[11px] text-stone-700 focus:outline-none focus:border-amber-300 disabled:opacity-70"
                            />
                            <input
                              type="text"
                              disabled={!isSupremeAdmin}
                              value={reward.description || ''}
                              onChange={(e) =>
                                handleUpdateReward(reward.id, { description: e.target.value })
                              }
                              placeholder="รายละเอียดของรางวัล..."
                              className="w-full rounded-xl border border-stone-100 bg-stone-50/60 px-2.5 py-1 text-[11px] text-stone-600 focus:outline-none focus:border-amber-300 disabled:opacity-70"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Poster Image Links Management for Member Portal */}
        <div className="rounded-2xl border border-amber-300/70 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-red-950 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-red-700" />
                <span>Poster ประชาสัมพันธ์หน้า Member (ลิงก์รูปภาพ)</span>
              </h4>
              <p className="text-[11px] text-stone-500 mt-0.5">
                ใส่ลิงก์รูปภาพ Poster (https://...) เพื่อแสดงให้ลูกค้าเห็นในหน้า Member Portal (สูงสุด 10 รูป)
              </p>
            </div>
            <span className="text-xs font-extrabold text-stone-500 tabular-nums">
              {(draftConfig.posterUrls || []).length} / 10 รูป
            </span>
          </div>

          {isSupremeAdmin && (
            <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={newPosterUrl}
                  onChange={(e) => {
                    setNewPosterUrl(e.target.value);
                    if (posterFormError) setPosterFormError('');
                  }}
                  placeholder="วางลิงก์รูปภาพ Poster เช่น https://i.postimg.cc/... หรือ https://..."
                  className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
                />
                <button
                  type="button"
                  onClick={handleAddPosterUrl}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>เพิ่มลิงก์ Poster</span>
                </button>
              </div>
              {posterFormError && (
                <p className="text-[11px] font-bold text-rose-600">{posterFormError}</p>
              )}
            </div>
          )}

          {(draftConfig.posterUrls || []).length === 0 ? (
            <div className="py-6 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
              ยังไม่มีลิงก์รูป Poster — เพิ่มลิงก์รูปภาพด้านบนแล้วกดบันทึกการตั้งค่า
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(draftConfig.posterUrls || []).map((url, idx) => (
                <div
                  key={`${idx}_${url.slice(0, 24)}`}
                  className="rounded-2xl border border-amber-200 bg-amber-50/30 p-3 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-red-800 text-amber-200 text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <input
                      type="url"
                      disabled={!isSupremeAdmin}
                      value={url}
                      onChange={(e) => handleUpdatePosterUrl(idx, e.target.value)}
                      className="flex-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800 disabled:bg-stone-50"
                    />
                    {isSupremeAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemovePosterUrl(idx)}
                        title="ลบลิงก์ Poster"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {isSafeHttpUrl(url) ? (
                    <div className="rounded-xl overflow-hidden border border-amber-200/80 bg-[#180404] max-h-44 flex items-center justify-center">
                      <img
                        src={url}
                        alt={`Poster preview ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="max-h-44 w-full object-contain"
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] font-bold text-rose-600">
                      ลิงก์ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Member Gold Tael Balance & Redemption Table */}
      <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-red-950 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-600" />
              <span>ยอดตำลึงทองสะสมรายสมาชิก (Member) &amp; แลกรางวัล</span>
            </h3>
            <p className="text-xs text-stone-500">
              คำนวณอัตโนมัติจากยอดซื้อ POS (ที่ชำระเงินแล้ว) ของสมาชิกแต่ละคน · อัตรา {activeRate.toLocaleString('th-TH')} ฿ = 1 ตำลึง
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="ค้นหาชื่อ / รหัส Member..."
                className="pl-9 pr-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
              />
            </div>
            <div className="flex rounded-xl border border-amber-200 bg-white p-0.5 text-[11px] font-bold">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'has_taels', label: 'มีตำลึง > 0' },
                  { id: 'redeemable', label: 'แลกรางวัลได้' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMemberFilter(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                    memberFilter === f.id
                      ? 'bg-red-800 text-amber-200'
                      : 'text-stone-600 hover:bg-amber-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-amber-200/80 rounded-2xl bg-white">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-amber-50/70 border-b border-amber-200 text-red-950 font-extrabold">
                <th className="py-3 px-3">สมาชิก (Member)</th>
                <th className="py-3 px-3 text-right">ยอดซื้อ POS สะสม</th>
                <th className="py-3 px-3 text-right">ตำลึงที่ได้รวม</th>
                <th className="py-3 px-3 text-right">ใช้แลกแล้ว</th>
                <th className="py-3 px-3 text-right">ตำลึงคงเหลือ</th>
                <th className="py-3 px-3 min-w-[160px]">อีก 1 ตำลึงถัดไป</th>
                <th className="py-3 px-3 text-right">จัดการแลกรางวัล</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-100">
              {filteredMemberRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-stone-400">
                    ไม่พบสมาชิกที่ตรงตามเงื่อนไข
                  </td>
                </tr>
              ) : (
                filteredMemberRows.map((row) => {
                  const tierObj =
                    MEMBER_TIERS.find((t) => t.id === row.member.tier) ||
                    MEMBER_TIERS[0];
                  const nextPct = Math.min(
                    100,
                    Math.round((row.remainderBahtTowardNextTael / activeRate) * 100)
                  );
                  const canRedeemAny =
                    enabledRewards.length > 0 && row.remainingTaels >= minRewardTaels;

                  return (
                    <tr key={row.member.id} className="hover:bg-amber-50/40">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold shrink-0 ${tierObj.badgeBg}`}
                          >
                            {row.member.tier}
                          </span>
                          <div>
                            <p className="font-extrabold text-red-950">{row.member.name}</p>
                            <p className="text-[11px] text-stone-400 tabular-nums">
                              {row.member.code} · {row.lifetimeOrderCount} บิล
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-stone-800 tabular-nums">
                        {row.lifetimePosSpend.toLocaleString('th-TH')} ฿
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-amber-700 tabular-nums">
                        {row.lifetimeEarnedTaels.toLocaleString('th-TH')} ตำลึง
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-stone-500 tabular-nums">
                        {row.redeemedTaels.toLocaleString('th-TH')} ตำลึง
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-emerald-700 tabular-nums text-sm">
                        {row.remainingTaels.toLocaleString('th-TH')} ตำลึง
                      </td>
                      <td className="py-3 px-3">
                        <div className="space-y-1">
                          <div className="h-2 rounded-full bg-amber-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all"
                              style={{ width: `${nextPct}%` }}
                            />
                          </div>
                          <p className="text-[10px] text-stone-500 tabular-nums">
                            ขาดอีก {row.bahtNeededForNextTael.toLocaleString('th-TH')} ฿
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          disabled={!canRedeemAny}
                          onClick={() => handleOpenRedeemModal(row)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                            canRedeemAny
                              ? 'bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50'
                              : 'bg-stone-100 text-stone-400 cursor-not-allowed'
                          }`}
                        >
                          <Gift className="w-3.5 h-3.5" />
                          <span>{canRedeemAny ? 'แลกรางวัล' : 'ตำลึงยังไม่พอ'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Redemption History */}
      <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-extrabold text-red-950 flex items-center gap-2">
            <History className="w-4 h-4 text-red-700" />
            <span>ประวัติการแลกของรางวัลด้วยตำลึงทอง ({goldTaelRedemptions.length})</span>
          </h4>
        </div>
        {goldTaelRedemptions.length === 0 ? (
          <p className="text-xs text-stone-400 py-4 text-center border border-dashed border-amber-200 rounded-2xl">
            ยังไม่มีประวัติการแลกของรางวัล
          </p>
        ) : (
          <div className="overflow-x-auto border border-amber-200/80 rounded-2xl bg-white">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-amber-50/60 border-b border-amber-200 text-red-950 font-bold">
                  <th className="py-2.5 px-3">วัน/เวลา</th>
                  <th className="py-2.5 px-3">สมาชิก (Member)</th>
                  <th className="py-2.5 px-3">ของรางวัลที่แลก</th>
                  <th className="py-2.5 px-3 text-right">ใช้ตำลึง</th>
                  <th className="py-2.5 px-3">ผู้ทำรายการ</th>
                  <th className="py-2.5 px-3">สถานะส่งมอบ</th>
                  <th className="py-2.5 px-3">หมายเหตุ</th>
                  {isSupremeAdmin && <th className="py-2.5 px-3 text-right">ลบ</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {goldTaelRedemptions.map((rec) => (
                  <tr key={rec.id} className="hover:bg-amber-50/40">
                    <td className="py-2.5 px-3 text-stone-600 whitespace-nowrap">
                      {rec.redeemedAt}
                    </td>
                    <td className="py-2.5 px-3 font-extrabold text-red-950">
                      {rec.memberName}{' '}
                      <span className="text-[11px] font-normal text-stone-400">
                        ({rec.memberCode})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-stone-800">{rec.rewardName}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-amber-700 tabular-nums">
                      -{rec.taelsSpent.toLocaleString('th-TH')} ตำลึง
                    </td>
                    <td className="py-2.5 px-3 text-stone-600">{rec.redeemedBy}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {rec.isFulfilled ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-extrabold">
                          <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                          <span>ได้รับแล้ว</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-extrabold">
                          <Clock className="w-3 h-3 text-amber-700" />
                          <span>ยังไม่ได้รับ</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-stone-500">{rec.note || '—'}</td>
                    {isSupremeAdmin && (
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRedemption(rec)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Redeem Reward Modal */}
      {redeemTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-lg rounded-3xl border-2 border-amber-500/60 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-amber-200 pb-3">
              <div>
                <h4 className="text-base font-extrabold text-red-950">
                  แลกของรางวัล — {redeemTarget.member.name}
                </h4>
                <p className="text-xs text-stone-500 tabular-nums">
                  ตำลึงคงเหลือปัจจุบัน:{' '}
                  <strong className="text-emerald-700">
                    {redeemTarget.remainingTaels.toLocaleString('th-TH')} ตำลึง
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRedeemTarget(null)}
                className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {enabledRewards.map((rw) => {
                const isOutOfStock =
                  typeof rw.stockQty === 'number' && rw.stockQty <= 0;
                const enough =
                  !isOutOfStock && redeemTarget.remainingTaels >= rw.taelsRequired;
                const selected = selectedRewardId === rw.id;
                return (
                  <button
                    key={rw.id}
                    type="button"
                    disabled={!enough}
                    onClick={() => setSelectedRewardId(rw.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between gap-3 ${
                      selected
                        ? 'bg-red-800 text-amber-100 border-amber-400'
                        : 'bg-white text-red-950 border-amber-200 hover:bg-amber-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {rw.imageUrl && isSafeHttpUrl(rw.imageUrl) ? (
                        <img
                          src={rw.imageUrl}
                          alt={rw.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl object-cover border border-amber-300/60 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-amber-100/80 text-amber-800 flex items-center justify-center shrink-0">
                          <Gift className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{rw.name}</p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            selected ? 'text-amber-200/80' : 'text-stone-500'
                          }`}
                        >
                          {isOutOfStock
                            ? 'หมดแล้ว (ไม่สามารถแลกได้)'
                            : typeof rw.stockQty === 'number'
                              ? `เหลือ ${rw.stockQty.toLocaleString('th-TH')} ชิ้น`
                              : 'ไม่จำกัดจำนวน'}
                          {rw.description ? ` · ${rw.description}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums shrink-0 ${
                        selected
                          ? 'bg-amber-400 text-red-950'
                          : isOutOfStock
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {isOutOfStock ? 'หมดแล้ว' : `${rw.taelsRequired.toLocaleString('th-TH')} ตำลึง`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                หมายเหตุการแลก (ถ้ามี)
              </label>
              <input
                type="text"
                value={redeemNote}
                onChange={(e) => setRedeemNote(e.target.value)}
                placeholder="เช่น รับของหน้าร้าน Triad..."
                className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRedeemTarget(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={
                  isSubmittingRedeem ||
                  !selectedRewardId ||
                  (() => {
                    const rw = enabledRewards.find((r) => r.id === selectedRewardId);
                    if (!rw) return true;
                    const outOfStock =
                      typeof rw.stockQty === 'number' && rw.stockQty <= 0;
                    return outOfStock || redeemTarget.remainingTaels < rw.taelsRequired;
                  })()
                }
                onClick={() => void handleConfirmRedeem()}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-red-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmittingRedeem ? 'กำลังบันทึก...' : 'ยืนยันแลกของรางวัล'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Reset Confirmation Modal */}
      {resetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-amber-500/70 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-amber-200 pb-3">
              <h4 className="text-base font-extrabold text-red-950">
                ยืนยันรีเซ็ทสะสมตำลึงทอง ({currentMonthLabel})
              </h4>
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-red-950 space-y-1.5">
              <p className="font-bold">
                การกดยืนยันจะรีเซ็ทยอดตำลึงทองคงเหลือของสมาชิกทุกคนเป็น <strong>0 ตำลึง</strong> เพื่อเริ่มรอบใหม่ประจำเดือนนี้
              </p>
              <p className="text-stone-600 tabular-nums">
                สมาชิกที่มีตำลึงคงเหลือตอนนี้:{' '}
                <strong className="text-red-900">
                  {summaryStats.membersWithTaelsCount.toLocaleString('th-TH')} คน
                </strong>{' '}
                (รวม {summaryStats.totalRemainingTaels.toLocaleString('th-TH')} ตำลึง)
              </p>
              <p className="text-stone-500 text-[11px]">
                * ระบบจะบันทึกชื่อผู้กดยืนยันและเวลาไว้ในประวัติถาวร (ข้อมูลยอดขาย P&amp;L ไม่ได้รับผลกระทบ)
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                หมายเหตุ (ถ้ามี)
              </label>
              <input
                type="text"
                maxLength={180}
                value={resetNote}
                onChange={(e) => setResetNote(e.target.value)}
                placeholder="เช่น รีเซ็ทประจำวันที่ 1 ของเดือน..."
                className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isResettingMonthly}
                onClick={() => void handleConfirmResetSubmit()}
                className="px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-amber-100 border border-amber-400/50 text-xs font-extrabold cursor-pointer"
              >
                {isResettingMonthly ? 'กำลังรีเซ็ท...' : 'ยืนยันรีเซ็ทสะสมตำลึงทอง'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Redemption Confirmation Modal */}
      {confirmDeleteRedemption && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-rose-400 p-6 shadow-2xl space-y-4">
            <h4 className="text-base font-extrabold text-rose-900">
              ยืนยันลบประวัติการแลกรางวัล
            </h4>
            <p className="text-xs text-stone-600 leading-relaxed">
              ต้องการลบประวัติการแลกรางวัล &quot;{confirmDeleteRedemption.rewardName}&quot; ของ{' '}
              <strong>{confirmDeleteRedemption.memberName}</strong> (คืน{' '}
              <strong className="tabular-nums">{confirmDeleteRedemption.taelsSpent} ตำลึง</strong>)?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteRedemption(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmDeleteRedemption.id;
                  setConfirmDeleteRedemption(null);
                  void onDeleteGoldTaelRedemption(id);
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-extrabold cursor-pointer"
              >
                ยืนยันลบและคืนตำลึง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =====================================================================
// TAB 7: ยอดสะสมลูกค้า (Member-only POS Accumulation & Period Ranking)
// =====================================================================

type CustomerSortOption =
  | 'spend_desc'
  | 'spend_asc'
  | 'taels_desc'
  | 'orders_desc'
  | 'name_asc';

interface CustomerAccumulationTabProps {
  isFullAdmin: boolean;
  members: Member[];
  shopOrders: ShopOrder[];
  goldTaelConfig: GoldTaelConfig;
  goldTaelRedemptions: GoldTaelRedemption[];
  onDeleteCustomerAccumulationRange: (payload: {
    startDate: string;
    endDate: string;
    storeId: string;
    memberId: number | 'all';
    orderIds?: number[];
    includeRedemptions?: boolean;
  }) => Promise<boolean>;
}

export const CustomerAccumulationTabContent: React.FC<CustomerAccumulationTabProps> = ({
  isFullAdmin,
  members,
  shopOrders,
  goldTaelConfig,
  goldTaelRedemptions,
  onDeleteCustomerAccumulationRange,
}) => {
  const [periodPreset, setPeriodPreset] =
    useState<CustomerAccumulationPeriodPreset>('this_week');
  const [customStartDate, setCustomStartDate] = useState(() =>
    toLocalDateStr(new Date())
  );
  const [customEndDate, setCustomEndDate] = useState(() =>
    toLocalDateStr(new Date())
  );
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<CustomerSortOption>('spend_desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyActiveSpenders, setOnlyActiveSpenders] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);

  // Admin date-range deletion modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [delStartDate, setDelStartDate] = useState(() => toLocalDateStr(new Date()));
  const [delEndDate, setDelEndDate] = useState(() => toLocalDateStr(new Date()));
  const [delStoreId, setDelStoreId] = useState<string>('all');
  const [delMemberId, setDelMemberId] = useState<number | 'all'>('all');
  const [delIncludeRedemptions, setDelIncludeRedemptions] = useState(false);
  const [isDeletingRange, setIsDeletingRange] = useState(false);
  const [confirmDeleteSingleBill, setConfirmDeleteSingleBill] = useState<{
    order: ShopOrder;
    memberName: string;
    memberId: number;
    dateKey: string;
  } | null>(null);

  const sanitizedConfig = useMemo(
    () => sanitizeGoldTaelConfig(goldTaelConfig),
    [goldTaelConfig]
  );

  const periodBounds = useMemo(
    () =>
      resolveAccumulationPeriodBounds(periodPreset, customStartDate, customEndDate),
    [periodPreset, customStartDate, customEndDate]
  );

  const rankedRows = useMemo(
    () =>
      buildMemberPosAccumulations({
        members,
        shopOrders,
        redemptions: goldTaelRedemptions,
        goldTaelConfig: sanitizedConfig,
        startDate: periodBounds.startDate,
        endDate: periodBounds.endDate,
        storeId: storeFilter,
      }),
    [
      members,
      shopOrders,
      goldTaelRedemptions,
      sanitizedConfig,
      periodBounds.startDate,
      periodBounds.endDate,
      storeFilter,
    ]
  );

  const displayRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = rankedRows.filter((r) => {
      if (onlyActiveSpenders && r.periodPosSpend <= 0) return false;
      if (!q) return true;
      return (
        r.member.name.toLowerCase().includes(q) ||
        r.member.code.toLowerCase().includes(q) ||
        r.member.tier.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'spend_asc') {
        return a.periodPosSpend - b.periodPosSpend || a.rank - b.rank;
      }
      if (sortBy === 'taels_desc') {
        return (
          b.periodEarnedTaels - a.periodEarnedTaels ||
          b.periodPosSpend - a.periodPosSpend
        );
      }
      if (sortBy === 'orders_desc') {
        return (
          b.periodOrderCount - a.periodOrderCount ||
          b.periodPosSpend - a.periodPosSpend
        );
      }
      if (sortBy === 'name_asc') {
        return String(a.member.name || '').localeCompare(
          String(b.member.name || ''),
          'th'
        );
      }
      return a.rank - b.rank;
    });
    return sorted;
  }, [rankedRows, searchQuery, onlyActiveSpenders, sortBy]);

  const kpi = useMemo(() => {
    let totalSpend = 0;
    let totalOrders = 0;
    let totalPeriodTaels = 0;
    let activeBuyers = 0;
    rankedRows.forEach((r) => {
      totalSpend += r.periodPosSpend;
      totalOrders += r.periodOrderCount;
      totalPeriodTaels += r.periodEarnedTaels;
      if (r.periodPosSpend > 0) activeBuyers += 1;
    });
    const topBuyer =
      rankedRows.length > 0 && rankedRows[0].periodPosSpend > 0
        ? rankedRows[0]
        : null;
    return {
      totalSpend,
      totalOrders,
      totalPeriodTaels,
      activeBuyers,
      topBuyer,
    };
  }, [rankedRows]);

  const inspectedMemberRow = useMemo(() => {
    if (selectedMemberId === null) return null;
    return rankedRows.find((r) => r.member.id === selectedMemberId) || null;
  }, [rankedRows, selectedMemberId]);

  const inspectedTier = inspectedMemberRow
    ? MEMBER_TIERS.find((t) => t.id === inspectedMemberRow.member.tier) ||
      MEMBER_TIERS[0]
    : null;
  const inspectedDaysLeft = inspectedMemberRow
    ? getMemberDaysRemaining(inspectedMemberRow.member.expiresAt)
    : 0;

  const deletePreviewStats = useMemo(() => {
    if (!isFullAdmin) return { orderCount: 0, totalAmount: 0, redemptionCount: 0 };
    let orderCount = 0;
    let totalAmount = 0;
    (shopOrders || []).forEach((ord) => {
      if (ord.status !== 'paid' || ord.accumulationDeleted) return;
      const m = matchOrderToMember(ord, members);
      if (!m) return;
      if (delMemberId !== 'all' && Number(m.id) !== Number(delMemberId)) return;
      if (delStoreId !== 'all' && ord.storeId !== delStoreId) return;
      const { dateKey } = getOrderDateKeyAndMs(ord);
      if (!isDateKeyInPeriod(dateKey, delStartDate, delEndDate)) return;
      orderCount += 1;
      totalAmount += Number(ord.grandTotal || 0);
    });
    let redemptionCount = 0;
    if (delIncludeRedemptions) {
      (goldTaelRedemptions || []).forEach((r) => {
        if (delMemberId !== 'all' && Number(r.memberId) !== Number(delMemberId)) return;
        const rDateKey = r.redeemedAtIso
          ? toLocalDateStr(new Date(r.redeemedAtIso))
          : '';
        if (!isDateKeyInPeriod(rDateKey, delStartDate, delEndDate)) return;
        redemptionCount += 1;
      });
    }
    return { orderCount, totalAmount, redemptionCount };
  }, [
    isFullAdmin,
    shopOrders,
    members,
    goldTaelRedemptions,
    delMemberId,
    delStoreId,
    delStartDate,
    delEndDate,
    delIncludeRedemptions,
  ]);

  const handleOpenDeleteRangeModal = () => {
    if (!isFullAdmin) return;
    setDelStartDate(periodBounds.startDate || '');
    setDelEndDate(periodBounds.endDate || '');
    setDelStoreId(storeFilter || 'all');
    setDelMemberId(selectedMemberId ?? 'all');
    setDelIncludeRedemptions(false);
    setDeleteModalOpen(true);
  };

  const handleConfirmDeleteRange = async () => {
    if (!isFullAdmin || isDeletingRange) return;
    setIsDeletingRange(true);
    try {
      const ok = await onDeleteCustomerAccumulationRange({
        startDate: delStartDate,
        endDate: delEndDate,
        storeId: delStoreId,
        memberId: delMemberId,
        includeRedemptions: delIncludeRedemptions,
      });
      if (ok) {
        setDeleteModalOpen(false);
      }
    } finally {
      setIsDeletingRange(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Period & Filter Control Card */}
      <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-amber-200/70 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-red-950">
                ยอดสะสมลูกค้าจาก POS (เฉพาะ Member) &amp; จัดอันดับตามช่วงเวลา
              </h3>
              <p className="text-xs text-stone-500">
                รวบรวมยอดซื้อจากบิล POS ที่ชำระเงินแล้วตามชื่อสมาชิก (Member) แยกดูรายคน เลือกช่วงเวลา และเรียงอันดับอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="text-xs font-bold text-stone-500 whitespace-nowrap">
              เลือกดูรายคน:
            </label>
            <select
              value={selectedMemberId ?? ''}
              onChange={(e) =>
                setSelectedMemberId(e.target.value ? Number(e.target.value) : null)
              }
              className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-extrabold text-red-950 focus:outline-none focus:border-red-800 min-w-[200px]"
            >
              <option value="">-- ดูอันดับรวมทุกคน --</option>
              {rankedRows.map((r) => (
                <option key={r.member.id} value={r.member.id}>
                  #{r.rank} · {r.member.name} ({r.periodPosSpend.toLocaleString('th-TH')} ฿)
                </option>
              ))}
            </select>
            {isFullAdmin && (
              <button
                type="button"
                onClick={handleOpenDeleteRangeModal}
                className="px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ลบข้อมูลตามช่วงวันที่</span>
              </button>
            )}
          </div>
        </div>

        {/* Period Presets + Custom Dates */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'today', label: 'วันนี้' },
                { id: 'this_week', label: 'สัปดาห์นี้ (อา.-ส.)' },
                { id: 'prev_week', label: 'สัปดาห์ก่อน' },
                { id: 'month', label: 'เดือนนี้' },
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'custom', label: 'กำหนดช่วงวันที่' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodPreset(p.id)}
                className={`px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                  periodPreset === p.id
                    ? 'bg-red-800 text-amber-200 border-amber-400'
                    : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
            <Calendar className="w-3.5 h-3.5" />
            <span>ช่วงที่เลือก: {periodBounds.label}</span>
          </span>
        </div>

        {periodPreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-red-950">ตั้งแต่วันที่:</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-red-950"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-red-950">ถึงวันที่:</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-red-950"
              />
            </div>
          </div>
        )}

        {/* Store Filter, Search, Sort */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3 pt-1">
          <div className="xl:col-span-4 relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อ Member หรือรหัส..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
            />
          </div>

          <div className="xl:col-span-3 flex items-center gap-2">
            <Store className="w-4 h-4 text-stone-400 shrink-0" />
            <select
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-red-950 focus:outline-none focus:border-red-800"
            >
              <option value="all">ทุกร้าน (8 ร้าน)</option>
              {STOCK_STORES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-3 flex items-center gap-2">
            <ArrowDownUp className="w-4 h-4 text-stone-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CustomerSortOption)}
              className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-red-950 focus:outline-none focus:border-red-800"
            >
              <option value="spend_desc">เรียงอันดับ: ยอดซื้อมาก → น้อย</option>
              <option value="spend_asc">เรียงตามยอดซื้อน้อย → มาก</option>
              <option value="taels_desc">เรียงตามตำลึงที่ได้มาก → น้อย</option>
              <option value="orders_desc">เรียงตามจำนวนบิลมาก → น้อย</option>
              <option value="name_asc">เรียงตามชื่อ Member (ก-ฮ / A-Z)</option>
            </select>
          </div>

          <div className="xl:col-span-2 flex items-center">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-stone-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyActiveSpenders}
                onChange={(e) => setOnlyActiveSpenders(e.target.checked)}
                className="rounded border-amber-300 text-red-800 focus:ring-red-800"
              />
              <span>เฉพาะคนมียอดซื้อ</span>
            </label>
          </div>
        </div>
      </div>

      {/* Period KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-5 shadow-xs">
          <p className="text-xs font-bold text-stone-500">ยอดซื้อ Member ในช่วงที่เลือก</p>
          <p className="text-2xl font-extrabold text-red-950 mt-1 tabular-nums">
            {kpi.totalSpend.toLocaleString('th-TH')} ฿
          </p>
          <p className="text-[11px] text-stone-500 font-semibold mt-1 tabular-nums">
            รวม {kpi.totalOrders.toLocaleString('th-TH')} บิลที่ชำระเงินแล้ว
          </p>
        </div>

        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-5 shadow-xs">
          <p className="text-xs font-bold text-stone-500">อันดับ #1 ในช่วงเวลานี้</p>
          <p className="text-lg font-extrabold text-amber-700 mt-1 truncate">
            {kpi.topBuyer ? `👑 ${kpi.topBuyer.member.name}` : 'ยังไม่มีรายการซื้อ'}
          </p>
          <p className="text-xs font-extrabold text-red-900 mt-0.5 tabular-nums">
            {kpi.topBuyer
              ? `${kpi.topBuyer.periodPosSpend.toLocaleString('th-TH')} ฿ (${kpi.topBuyer.periodOrderCount} บิล)`
              : '—'}
          </p>
        </div>

        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-5 shadow-xs">
          <p className="text-xs font-bold text-stone-500">สมาชิกที่มียอดซื้อในงวดนี้</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {kpi.activeBuyers} / {rankedRows.length} คน
          </p>
          <p className="text-[11px] text-stone-500 font-semibold mt-1">
            นับเฉพาะลูกค้าในทะเบียน Member
          </p>
        </div>

        <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-5 shadow-xs">
          <p className="text-xs font-bold text-stone-500">ตำลึงทองที่เกิดในงวดนี้</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">
            +{kpi.totalPeriodTaels.toLocaleString('th-TH')} ตำลึง
          </p>
          <p className="text-[11px] text-stone-500 font-semibold mt-1 tabular-nums">
            อัตรา {sanitizedConfig.bahtPerTael.toLocaleString('th-TH')} ฿ / 1 ตำลึง
          </p>
        </div>
      </div>

      {/* Individual Member Drill-Down Panel (แยกดูรายคน) */}
      {inspectedMemberRow && inspectedTier && (
        <div className="bg-[#fffdf8] rounded-3xl border-2 border-amber-500/70 p-6 shadow-md space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#240707] text-amber-300 border border-amber-400/60 flex items-center justify-center shrink-0 font-extrabold text-base tabular-nums">
                #{inspectedMemberRow.rank}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-lg font-extrabold text-red-950">
                    ข้อมูลรายบุคคล: {inspectedMemberRow.member.name}
                  </h4>
                  <span
                    className={`px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold ${inspectedTier.badgeBg}`}
                  >
                    {inspectedTier.label}
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
                  รหัส {inspectedMemberRow.member.code}
                  {inspectedMemberRow.member.phone
                    ? ` · โทร ${inspectedMemberRow.member.phone}`
                    : ''}{' '}
                  ·{' '}
                  {inspectedDaysLeft >= 0
                    ? `เหลืออายุบัตร ${inspectedDaysLeft} วัน`
                    : `หมดอายุแล้ว ${Math.abs(inspectedDaysLeft)} วัน`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedMemberId(null)}
              className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer self-start"
            >
              <X className="w-4 h-4" />
              <span>ปิดมุมมองรายคน</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
              <p className="text-[11px] font-bold text-stone-500">ยอดซื้อในช่วงที่เลือก</p>
              <p className="text-xl font-extrabold text-red-950 mt-1 tabular-nums">
                {inspectedMemberRow.periodPosSpend.toLocaleString('th-TH')} ฿
              </p>
              <p className="text-[11px] text-stone-500 tabular-nums mt-0.5">
                {inspectedMemberRow.periodOrderCount} บิลในช่วงนี้
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
              <p className="text-[11px] font-bold text-stone-500">อันดับในช่วงที่เลือก</p>
              <p className="text-xl font-extrabold text-amber-700 mt-1 tabular-nums">
                อันดับ #{inspectedMemberRow.rank}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                จากสมาชิกทั้งหมด {rankedRows.length} คน
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <p className="text-[11px] font-bold text-emerald-800">ตำลึงคงเหลือสุทธิ</p>
              <p className="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                {inspectedMemberRow.remainingTaels.toLocaleString('th-TH')} ตำลึง
              </p>
              <p className="text-[11px] text-emerald-700/80 tabular-nums mt-0.5">
                งวดนี้ +{inspectedMemberRow.periodEarnedTaels} · ใช้ไป{' '}
                {inspectedMemberRow.redeemedTaels}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-stone-200">
              <p className="text-[11px] font-bold text-stone-500">ยอดซื้อ POS สะสมตลอดกาล</p>
              <p className="text-xl font-extrabold text-red-900 mt-1 tabular-nums">
                {inspectedMemberRow.lifetimePosSpend.toLocaleString('th-TH')} ฿
              </p>
              <p className="text-[11px] text-stone-500 tabular-nums mt-0.5">
                รวมทั้งหมด {inspectedMemberRow.lifetimeOrderCount} บิล
              </p>
            </div>
          </div>

          {/* Store Breakdown for this Member */}
          {inspectedMemberRow.periodStoreBreakdown.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-xs font-extrabold text-red-950">
                สรุปยอดซื้อแยกตามร้านในช่วงเวลาที่เลือก
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {inspectedMemberRow.periodStoreBreakdown.map((sb) => (
                  <div
                    key={sb.storeId}
                    className="p-3 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-red-950 truncate">
                        {sb.storeName}
                      </p>
                      <p className="text-[11px] text-stone-500 tabular-nums">
                        {sb.orderCount} บิล
                      </p>
                    </div>
                    <p className="text-xs font-extrabold text-emerald-700 tabular-nums shrink-0">
                      {sb.totalSpend.toLocaleString('th-TH')} ฿
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Individual Itemized POS Orders in Period */}
          <div className="space-y-2">
            <h5 className="text-xs font-extrabold text-red-950 flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-red-700" />
              <span>
                ประวัติบิล POS ของ {inspectedMemberRow.member.name} ในช่วงเวลาที่เลือก (
                {inspectedMemberRow.periodOrders.length} บิล)
              </span>
            </h5>
            <div className="overflow-x-auto border border-amber-200 rounded-2xl bg-white max-h-80 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-amber-50/70 border-b border-amber-200 text-red-950 font-bold sticky top-0">
                    <th className="py-2.5 px-3">เลขที่บิล</th>
                    <th className="py-2.5 px-3">วันที่</th>
                    <th className="py-2.5 px-3">ร้านค้า</th>
                    <th className="py-2.5 px-3">รายการอาหาร / สินค้า</th>
                    <th className="py-2.5 px-3 text-right">ส่วนลด</th>
                    <th className="py-2.5 px-3 text-right">ยอดซื้อ POS สุทธิ</th>
                    {isFullAdmin && <th className="py-2.5 px-3 text-right">ลบ</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {inspectedMemberRow.periodOrders.length === 0 ? (
                    <tr>
                      <td colSpan={isFullAdmin ? 7 : 6} className="py-6 text-center text-stone-400">
                        ไม่มีบิล POS ที่ชำระเงินแล้วในช่วงเวลาที่เลือก
                      </td>
                    </tr>
                  ) : (
                    inspectedMemberRow.periodOrders.map(({ order, posSpend, dateKey }) => {
                      const itemsSummary = (order.items || [])
                        .map((it) => `${it.name} ×${it.qty}`)
                        .join(', ');
                      return (
                        <tr key={order.id} className="hover:bg-amber-50/40">
                          <td className="py-2.5 px-3 font-extrabold text-red-950 whitespace-nowrap">
                            {order.billNo}
                          </td>
                          <td className="py-2.5 px-3 text-stone-600 whitespace-nowrap tabular-nums">
                            {formatThaiDateFromDateKey(dateKey)} {order.createdTime}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-stone-800 whitespace-nowrap">
                            {order.storeName}
                          </td>
                          <td className="py-2.5 px-3 text-stone-600 max-w-xs truncate" title={itemsSummary}>
                            {itemsSummary || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-stone-500 tabular-nums whitespace-nowrap">
                            {Number(order.discountAmount || 0) > 0
                              ? `-${Number(order.discountAmount).toLocaleString('th-TH')} ฿ (${order.discountLabel})`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">
                            {posSpend.toLocaleString('th-TH')} ฿
                          </td>
                          {isFullAdmin && (
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteSingleBill({
                                    order,
                                    memberName: inspectedMemberRow.member.name,
                                    memberId: inspectedMemberRow.member.id,
                                    dateKey,
                                  })
                                }
                                title="ลบยอดสะสมของบิลนี้"
                                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Main Ranked Table */}
      <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-base font-extrabold text-red-950 flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-600" />
            <span>ตารางอันดับยอดสะสมลูกค้า (Member) — {periodBounds.label}</span>
          </h4>
          <span className="text-xs font-bold text-stone-500 tabular-nums">
            แสดง {displayRows.length} คน
          </span>
        </div>

        <div className="overflow-x-auto border border-amber-200/80 rounded-2xl bg-white">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-amber-50/70 border-b border-amber-200 text-red-950 font-extrabold">
                <th className="py-3 px-3 w-16 text-center">อันดับ</th>
                <th className="py-3 px-3">ชื่อลูกค้า (Member)</th>
                <th className="py-3 px-3 text-right">จำนวนบิล</th>
                <th className="py-3 px-3">ร้านที่ใช้บริการ</th>
                <th className="py-3 px-3 text-right">ยอดซื้อสะสม (ช่วงที่เลือก)</th>
                <th className="py-3 px-3 text-right">ตำลึงที่ได้ (งวดนี้)</th>
                <th className="py-3 px-3">ซื้อล่าสุด</th>
                <th className="py-3 px-3 text-right">แยกดูรายคน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-100">
              {displayRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-stone-400">
                    ไม่พบข้อมูลยอดสะสม Member ตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                displayRows.map((row) => {
                  const tierObj =
                    MEMBER_TIERS.find((t) => t.id === row.member.tier) ||
                    MEMBER_TIERS[0];
                  const isSelected = selectedMemberId === row.member.id;
                  const rankBadgeCls =
                    row.rank === 1 && row.periodPosSpend > 0
                      ? 'bg-amber-400 text-red-950 border-amber-500'
                      : row.rank === 2 && row.periodPosSpend > 0
                        ? 'bg-slate-200 text-slate-900 border-slate-300'
                        : row.rank === 3 && row.periodPosSpend > 0
                          ? 'bg-orange-200 text-orange-950 border-orange-300'
                          : 'bg-stone-100 text-stone-600 border-stone-200';

                  const storeNamesSummary =
                    row.periodStoreBreakdown.length > 0
                      ? row.periodStoreBreakdown.map((s) => s.storeName).join(', ')
                      : '—';

                  return (
                    <tr
                      key={row.member.id}
                      onClick={() => setSelectedMemberId(row.member.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-amber-100/70'
                          : 'hover:bg-amber-50/50'
                      }`}
                    >
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-lg border text-[11px] font-extrabold tabular-nums ${rankBadgeCls}`}
                        >
                          #{row.rank}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold shrink-0 ${tierObj.badgeBg}`}
                          >
                            {row.member.tier}
                          </span>
                          <div>
                            <p className="font-extrabold text-red-950">{row.member.name}</p>
                            <p className="text-[11px] text-stone-400 tabular-nums">
                              {row.member.code} · สะสมรวม{' '}
                              {row.lifetimePosSpend.toLocaleString('th-TH')} ฿
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-stone-700 tabular-nums">
                        {row.periodOrderCount.toLocaleString('th-TH')} บิล
                      </td>
                      <td
                        className="py-3 px-3 text-stone-600 max-w-[180px] truncate"
                        title={storeNamesSummary}
                      >
                        {storeNamesSummary}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-red-950 text-sm tabular-nums">
                        {row.periodPosSpend.toLocaleString('th-TH')} ฿
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-amber-700 tabular-nums">
                        {row.periodEarnedTaels.toLocaleString('th-TH')} ตำลึง
                      </td>
                      <td className="py-3 px-3 text-stone-500 whitespace-nowrap">
                        {row.lastOrderIso ? formatThaiDateShort(row.lastOrderIso) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedMemberId(
                              isSelected ? null : row.member.id
                            );
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                            isSelected
                              ? 'bg-red-800 text-amber-200'
                              : 'bg-amber-100 hover:bg-amber-200 text-red-950'
                          }`}
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>{isSelected ? 'กำลังดูอยู่' : 'ดูรายคน'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Delete Accumulation By Date Range Modal */}
      {deleteModalOpen && isFullAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-lg rounded-3xl border-2 border-rose-400 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-rose-100 pb-3">
              <div>
                <h4 className="text-base font-extrabold text-rose-950">
                  ลบข้อมูลยอดสะสมลูกค้าตามช่วงวันที่ (เฉพาะ Admin)
                </h4>
                <p className="text-xs text-stone-500 mt-0.5">
                  ล้างยอดสะสมลูกค้าและตำลึงทองในช่วงที่กำหนด โดยไม่กระทบยอดขายในงบกำไรขาดทุน (P&amp;L)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:bg-rose-50 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'วันนี้',
                    apply: () => {
                      const t = toLocalDateStr(new Date());
                      setDelStartDate(t);
                      setDelEndDate(t);
                    },
                  },
                  {
                    label: 'สัปดาห์นี้',
                    apply: () => {
                      const wb = getSunSatWeekBounds(new Date());
                      setDelStartDate(wb.startKey);
                      setDelEndDate(wb.endKey);
                    },
                  },
                  {
                    label: 'เดือนนี้',
                    apply: () => {
                      const now = new Date();
                      setDelStartDate(toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1)));
                      setDelEndDate(toLocalDateStr(now));
                    },
                  },
                  {
                    label: 'ทุกช่วงเวลา',
                    apply: () => {
                      setDelStartDate('');
                      setDelEndDate('');
                    },
                  },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={q.apply}
                    className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-red-950 font-bold cursor-pointer"
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-red-950 mb-1">
                    ตั้งแต่วันที่ (ว่าง = ไม่จำกัด)
                  </label>
                  <input
                    type="date"
                    value={delStartDate}
                    onChange={(e) => setDelStartDate(e.target.value)}
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold text-red-950"
                  />
                </div>
                <div>
                  <label className="block font-bold text-red-950 mb-1">
                    ถึงวันที่ (ว่าง = ไม่จำกัด)
                  </label>
                  <input
                    type="date"
                    value={delEndDate}
                    onChange={(e) => setDelEndDate(e.target.value)}
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold text-red-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-red-950 mb-1">
                    ลูกค้า (Member)
                  </label>
                  <select
                    value={delMemberId === 'all' ? 'all' : String(delMemberId)}
                    onChange={(e) =>
                      setDelMemberId(e.target.value === 'all' ? 'all' : Number(e.target.value))
                    }
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold text-red-950"
                  >
                    <option value="all">สมาชิกทุกคน</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-red-950 mb-1">
                    ร้านค้า
                  </label>
                  <select
                    value={delStoreId}
                    onChange={(e) => setDelStoreId(e.target.value)}
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold text-red-950"
                  >
                    <option value="all">ทุกร้าน</option>
                    {STOCK_STORES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 font-bold text-stone-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={delIncludeRedemptions}
                  onChange={(e) => setDelIncludeRedemptions(e.target.checked)}
                  className="rounded border-rose-300 text-rose-700 focus:ring-rose-700"
                />
                <span>ลบประวัติการแลกรางวัลตำลึงทองในช่วงวันที่ที่เลือกด้วย</span>
              </label>

              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 space-y-1">
                <p className="font-extrabold">สรุปรายการที่จะถูกลบออกจากยอดสะสม:</p>
                <p className="tabular-nums">
                  • บิลสะสม Member: <strong>{deletePreviewStats.orderCount.toLocaleString('th-TH')} บิล</strong> (ยอดรวม {deletePreviewStats.totalAmount.toLocaleString('th-TH')} ฿)
                </p>
                {delIncludeRedemptions && (
                  <p className="tabular-nums">
                    • ประวัติแลกรางวัล: <strong>{deletePreviewStats.redemptionCount.toLocaleString('th-TH')} รายการ</strong>
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={
                  isDeletingRange ||
                  (deletePreviewStats.orderCount === 0 && deletePreviewStats.redemptionCount === 0)
                }
                onClick={() => void handleConfirmDeleteRange()}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
              >
                {isDeletingRange ? 'กำลังลบข้อมูล...' : 'ยืนยันลบข้อมูลยอดสะสม'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Bill Accumulation Deletion Confirmation */}
      {confirmDeleteSingleBill && isFullAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-rose-400 p-6 shadow-2xl space-y-4">
            <h4 className="text-base font-extrabold text-rose-950">
              ยืนยันลบข้อมูลยอดสะสมรายบิล (Admin)
            </h4>
            <p className="text-xs text-stone-600 leading-relaxed">
              ต้องการลบบิล <strong>{confirmDeleteSingleBill.order.billNo}</strong> ของคุณ{' '}
              <strong>{confirmDeleteSingleBill.memberName}</strong> ออกจากยอดสะสมลูกค้าและตำลึงทองหรือไม่?
              (ไม่ลบรายได้ออกจากงบกำไรขาดทุน P&amp;L)
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteSingleBill(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isDeletingRange}
                onClick={async () => {
                  const target = confirmDeleteSingleBill;
                  setIsDeletingRange(true);
                  try {
                    const ok = await onDeleteCustomerAccumulationRange({
                      startDate: target.dateKey,
                      endDate: target.dateKey,
                      storeId: target.order.storeId,
                      memberId: target.memberId,
                      orderIds: [target.order.id],
                      includeRedemptions: false,
                    });
                    if (ok) {
                      setConfirmDeleteSingleBill(null);
                    }
                  } finally {
                    setIsDeletingRange(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
              >
                ยืนยันลบออกจากยอดสะสม
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface CustomerRedemptionsTabProps {
  isFullAdmin: boolean;
  goldTaelRedemptions: GoldTaelRedemption[];
  goldTaelConfig: GoldTaelConfig;
  members: Member[];
  onToggleRedemptionFulfilled: (
    redemptionId: number,
    nextFulfilled: boolean
  ) => Promise<void>;
  onDeleteGoldTaelRedemption: (redemptionId: number) => Promise<void>;
}

export const CustomerRedemptionsTabContent: React.FC<CustomerRedemptionsTabProps> = ({
  isFullAdmin,
  goldTaelRedemptions,
  goldTaelConfig,
  members,
  onToggleRedemptionFulfilled,
  onDeleteGoldTaelRedemption,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'fulfilled'>('all');
  const [busyRedemptionId, setBusyRedemptionId] = useState<number | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] =
    useState<GoldTaelRedemption | null>(null);

  const sanitizedConfig = useMemo(
    () => sanitizeGoldTaelConfig(goldTaelConfig),
    [goldTaelConfig]
  );

  const rewardById = useMemo(() => {
    const map = new Map<string, GoldTaelRewardItem>();
    sanitizedConfig.rewards.forEach((rw) => map.set(rw.id, rw));
    return map;
  }, [sanitizedConfig.rewards]);

  const memberById = useMemo(() => {
    const map = new Map<number, Member>();
    (members || []).forEach((m) => map.set(Number(m.id), m));
    return map;
  }, [members]);

  const summary = useMemo(() => {
    const all = goldTaelRedemptions || [];
    const fulfilledCount = all.filter((r) => Boolean(r.isFulfilled)).length;
    const pendingCount = all.length - fulfilledCount;
    const totalTaels = all.reduce((s, r) => s + Number(r.taelsSpent || 0), 0);
    return {
      totalCount: all.length,
      fulfilledCount,
      pendingCount,
      totalTaels,
    };
  }, [goldTaelRedemptions]);

  const filteredRedemptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (goldTaelRedemptions || []).filter((rec) => {
      const fulfilled = Boolean(rec.isFulfilled);
      if (statusFilter === 'pending' && fulfilled) return false;
      if (statusFilter === 'fulfilled' && !fulfilled) return false;
      if (!q) return true;
      return (
        String(rec.memberName || '').toLowerCase().includes(q) ||
        String(rec.memberCode || '').toLowerCase().includes(q) ||
        String(rec.rewardName || '').toLowerCase().includes(q) ||
        String(rec.redeemedBy || '').toLowerCase().includes(q) ||
        String(rec.note || '').toLowerCase().includes(q)
      );
    });
  }, [goldTaelRedemptions, searchQuery, statusFilter]);

  const handleToggle = async (rec: GoldTaelRedemption) => {
    if (!isFullAdmin || busyRedemptionId !== null) return;
    setBusyRedemptionId(rec.id);
    try {
      await onToggleRedemptionFulfilled(rec.id, !Boolean(rec.isFulfilled));
    } finally {
      setBusyRedemptionId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#240707] text-amber-50 rounded-3xl border border-amber-500/45 p-6 shadow-md space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
              <Gift className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-amber-300">
                ลูกค้าแลกของรางวัล &amp; เช็คสถานะส่งมอบ (Wangdynasty)
              </h3>
              <p className="text-xs text-amber-100/80 mt-0.5">
                ดูประวัติการแลกของรางวัลทั้งหมด กดติ๊ก &quot;ลูกค้าได้รับแล้ว&quot; หรือ &quot;ยังไม่ได้รับ&quot; แล้วสถานะจะซิงค์ขึ้นหน้า Member ของลูกค้าทันที
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold tabular-nums">
            <span className="px-3.5 py-1.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40">
              รอส่งมอบ: {summary.pendingCount.toLocaleString('th-TH')} รายการ
            </span>
            <span className="px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
              ได้รับแล้ว: {summary.fulfilledCount.toLocaleString('th-TH')} รายการ
            </span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-amber-500/30">
          <div className="rounded-2xl bg-black/25 border border-amber-500/25 p-3.5">
            <p className="text-[11px] text-amber-200/75 font-bold">แลกรางวัลทั้งหมด</p>
            <p className="text-xl font-extrabold text-amber-300 mt-0.5 tabular-nums">
              {summary.totalCount.toLocaleString('th-TH')} ครั้ง
            </p>
          </div>
          <div className="rounded-2xl bg-black/25 border border-amber-500/25 p-3.5">
            <p className="text-[11px] text-amber-200/75 font-bold">ยังไม่ได้รับ (รอส่งมอบ)</p>
            <p className="text-xl font-extrabold text-amber-200 mt-0.5 tabular-nums">
              {summary.pendingCount.toLocaleString('th-TH')} รายการ
            </p>
          </div>
          <div className="rounded-2xl bg-black/25 border border-amber-500/25 p-3.5">
            <p className="text-[11px] text-amber-200/75 font-bold">ลูกค้าได้รับแล้ว</p>
            <p className="text-xl font-extrabold text-emerald-300 mt-0.5 tabular-nums">
              {summary.fulfilledCount.toLocaleString('th-TH')} รายการ
            </p>
          </div>
          <div className="rounded-2xl bg-black/25 border border-amber-500/25 p-3.5">
            <p className="text-[11px] text-amber-200/75 font-bold">ตำลึงทองที่ใช้แลกรวม</p>
            <p className="text-xl font-extrabold text-white mt-0.5 tabular-nums">
              {summary.totalTaels.toLocaleString('th-TH')} ตำลึง
            </p>
          </div>
        </div>
      </div>

      {/* Redemption History & Delivery Check-off Table */}
      <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h4 className="text-base font-extrabold text-red-950 flex items-center gap-2">
              <History className="w-5 h-5 text-red-700" />
              <span>ประวัติการแลกของรางวัลลูกค้า ({filteredRedemptions.length})</span>
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              กดปุ่มเช็คสถานะด้านขวาเพื่อสลับระหว่าง &quot;ยังไม่ได้รับ&quot; และ &quot;ลูกค้าได้รับแล้ว&quot;
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อลูกค้า / รหัส / ของรางวัล..."
                className="pl-9 pr-3 py-2 rounded-xl border border-amber-200 bg-white text-xs font-semibold text-red-950 focus:outline-none focus:border-red-800"
              />
            </div>

            <div className="flex rounded-xl border border-amber-200 bg-white p-0.5 text-[11px] font-extrabold">
              {(
                [
                  { id: 'all', label: `ทั้งหมด (${summary.totalCount})` },
                  { id: 'pending', label: `ยังไม่ได้รับ (${summary.pendingCount})` },
                  { id: 'fulfilled', label: `ได้รับแล้ว (${summary.fulfilledCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors tabular-nums ${
                    statusFilter === tab.id
                      ? 'bg-red-800 text-amber-200'
                      : 'text-stone-600 hover:bg-amber-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredRedemptions.length === 0 ? (
          <div className="py-10 text-center text-xs text-stone-400 border border-dashed border-amber-200 rounded-2xl">
            ไม่พบประวัติการแลกของรางวัลที่ตรงตามเงื่อนไข
          </div>
        ) : (
          <div className="overflow-x-auto border border-amber-200/80 rounded-2xl bg-white">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-amber-50/75 border-b border-amber-200 text-red-950 font-extrabold">
                  <th className="py-3 px-3">วัน/เวลาแลก</th>
                  <th className="py-3 px-3">ลูกค้า (Member)</th>
                  <th className="py-3 px-3">ของรางวัลที่แลก</th>
                  <th className="py-3 px-3 text-right">ใช้ตำลึง</th>
                  <th className="py-3 px-3">ผู้ทำรายการ / หมายเหตุ</th>
                  <th className="py-3 px-3">สถานะรับของรางวัล</th>
                  {isFullAdmin && <th className="py-3 px-3 text-right">ลบ</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {filteredRedemptions.map((rec) => {
                  const matchedReward = rewardById.get(rec.rewardId);
                  const matchedMember = memberById.get(Number(rec.memberId));
                  const tierObj = matchedMember
                    ? MEMBER_TIERS.find((t) => t.id === matchedMember.tier) || null
                    : null;
                  const validImg =
                    matchedReward?.imageUrl && isSafeHttpUrl(matchedReward.imageUrl);
                  const isFulfilled = Boolean(rec.isFulfilled);
                  const isBusy = busyRedemptionId === rec.id;

                  return (
                    <tr
                      key={rec.id}
                      className={
                        isFulfilled
                          ? 'bg-emerald-50/25 hover:bg-emerald-50/50'
                          : 'hover:bg-amber-50/40'
                      }
                    >
                      <td className="py-3 px-3 text-stone-600 whitespace-nowrap tabular-nums">
                        {rec.redeemedAt}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          {tierObj && (
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold shrink-0 ${tierObj.badgeBg}`}
                            >
                              {tierObj.id}
                            </span>
                          )}
                          <div>
                            <p className="font-extrabold text-red-950">
                              {rec.memberName}
                            </p>
                            <p className="text-[11px] text-stone-400 tabular-nums">
                              {rec.memberCode || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl border border-amber-200 bg-amber-50/70 overflow-hidden flex items-center justify-center shrink-0">
                            {validImg ? (
                              <img
                                src={matchedReward!.imageUrl}
                                alt={rec.rewardName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Gift className="w-4 h-4 text-amber-600" />
                            )}
                          </div>
                          <span className="font-extrabold text-stone-900">
                            {rec.rewardName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-amber-700 whitespace-nowrap tabular-nums">
                        -{Number(rec.taelsSpent || 0).toLocaleString('th-TH')} ตำลึง
                      </td>
                      <td className="py-3 px-3 text-stone-600">
                        <p className="font-semibold text-stone-700">{rec.redeemedBy}</p>
                        {rec.note && (
                          <p className="text-[11px] text-stone-400 mt-0.5">{rec.note}</p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="space-y-1">
                          <button
                            type="button"
                            disabled={!isFullAdmin || isBusy}
                            onClick={() => void handleToggle(rec)}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap ${
                              isFulfilled
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                                : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isFulfilled}
                              readOnly
                              tabIndex={-1}
                              className="w-3.5 h-3.5 accent-emerald-700 pointer-events-none"
                            />
                            <span>
                              {isBusy
                                ? 'กำลังอัปเดต...'
                                : isFulfilled
                                  ? 'ลูกค้าได้รับแล้ว'
                                  : 'ยังไม่ได้รับ (กดติ๊กเมื่อได้รับแล้ว)'}
                            </span>
                          </button>
                          {isFulfilled && (rec.fulfilledBy || rec.fulfilledAt) && (
                            <p className="text-[10px] font-semibold text-emerald-800/85">
                              {rec.fulfilledBy ? `โดย ${rec.fulfilledBy}` : ''}
                              {rec.fulfilledBy && rec.fulfilledAt ? ' · ' : ''}
                              {rec.fulfilledAt || ''}
                            </p>
                          )}
                        </div>
                      </td>
                      {isFullAdmin && (
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTarget(rec)}
                            title="ลบรายการแลกของรางวัล"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteTarget && isFullAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
          <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-rose-400 p-6 shadow-2xl space-y-4">
            <h4 className="text-base font-extrabold text-rose-950">
              ยืนยันลบประวัติการแลกของรางวัล
            </h4>
            <p className="text-xs text-stone-600 leading-relaxed">
              ต้องการลบประวัติการแลก{' '}
              <strong>&quot;{confirmDeleteTarget.rewardName}&quot;</strong> ของคุณ{' '}
              <strong>{confirmDeleteTarget.memberName}</strong> (
              {confirmDeleteTarget.taelsSpent.toLocaleString('th-TH')} ตำลึง) ใช่หรือไม่?
              ระบบจะคืนจำนวนของรางวัลคงเหลือและตำลึงให้สมาชิกอัตโนมัติ
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmDeleteTarget;
                  setConfirmDeleteTarget(null);
                  await onDeleteGoldTaelRedemption(target.id);
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-extrabold cursor-pointer"
              >
                ยืนยันลบรายการ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
