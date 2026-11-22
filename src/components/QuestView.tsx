import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Save,
  SlidersHorizontal,
  Target,
  Trophy,
} from 'lucide-react';
import {
  STOCK_STORES,
  mergeQuestConfigs,
  sanitizeStoreQuestConfig,
} from '../data/catalogs';
import type {
  QuestDateScope,
  ShopOrder,
  StoreDef,
  StoreQuestConfig,
} from '../types';
import { computeStoreQuestMetrics } from '../utils/quest';
import { StoreLogo } from './StoreLogo';

interface QuestViewProps {
  allowedStores: string[] | 'all' | null;
  isFullAdmin: boolean;
  questConfigs: StoreQuestConfig[];
  shopOrders: ShopOrder[];
  onSaveStoreQuestConfig: (nextConfig: StoreQuestConfig) => Promise<boolean>;
}

const QUICK_TARGET_AMOUNTS = [50000, 100000, 200000, 300000, 500000];

function formatMoney(val: number): string {
  return Number(val || 0).toLocaleString('th-TH', {
    maximumFractionDigits: 2,
  });
}

const StoreQuestCard: React.FC<{
  store: StoreDef;
  config: StoreQuestConfig;
  shopOrders: ShopOrder[];
  onSave: (nextConfig: StoreQuestConfig) => Promise<boolean>;
}> = ({ store, config, shopOrders, onSave }) => {
  const [draft, setDraft] = useState<StoreQuestConfig>(config);
  const [editingSettings, setEditingSettings] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const metrics = useMemo(
    () => computeStoreQuestMetrics(config, shopOrders),
    [config, shopOrders]
  );

  const activeTarget = Math.max(0, Number(config.targetAmount || 0));
  const progressPct =
    activeTarget > 0
      ? Math.min(999.9, (metrics.posRevenue / activeTarget) * 100)
      : metrics.posRevenue > 0
        ? 100
        : 0;
  const barWidthPct = Math.min(100, Math.max(0, progressPct));
  const remaining = Math.max(0, activeTarget - metrics.posRevenue);
  const surplus = Math.max(0, metrics.posRevenue - activeTarget);
  const isCompleted = activeTarget > 0 && metrics.posRevenue >= activeTarget;

  const handleToggleEnabled = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const next = sanitizeStoreQuestConfig({
        ...draft,
        storeId: store.id,
        storeName: store.name,
        enabled: !config.enabled,
      });
      await onSave(next);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      const next = sanitizeStoreQuestConfig({
        ...draft,
        storeId: store.id,
        storeName: store.name,
      });
      const ok = await onSave(next);
      if (ok) {
        setEditingSettings(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={`rounded-3xl border bg-[#fffdf8] p-5 sm:p-6 shadow-xs space-y-4 transition-colors ${
        config.enabled
          ? isCompleted
            ? 'border-emerald-400'
            : 'border-amber-400/90'
          : 'border-amber-200/80'
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-amber-200/70">
        <div className="flex items-center gap-3 min-w-0">
          <StoreLogo store={store} sizeClass="w-12 h-12" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold text-red-950 truncate">
                {store.name}
              </h3>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${
                  !config.enabled
                    ? 'bg-stone-100 text-stone-600 border-stone-300'
                    : isCompleted
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                {!config.enabled
                  ? 'ปิด Quest อยู่'
                  : isCompleted
                    ? 'สำเร็จเป้าหมายแล้ว'
                    : 'กำลังทำ Quest'}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-0.5 truncate">{store.desc}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setEditingSettings((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              editingSettings
                ? 'bg-[#240707] text-amber-300 border-amber-500/50'
                : 'bg-amber-50 hover:bg-amber-100 text-red-950 border-amber-300'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>กำหนดยอดเงิน / ตั้งค่า</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleToggleEnabled}
            className={`px-4 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 ${
              config.enabled
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-500'
                : 'bg-red-800 hover:bg-red-900 text-amber-200 border-amber-400/50'
            }`}
          >
            {config.enabled ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>เปิดอยู่ · กดเพื่อปิด</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>ปิดอยู่ · กดเพื่อเปิด</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Active Quest Progress View (Shown ONLY when enabled) */}
      {config.enabled ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#240707] text-amber-50 border border-amber-500/40 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-amber-400 shrink-0" />
                  <h4 className="text-base font-extrabold text-amber-200">
                    {config.title || 'เป้าหมายยอดขายหน้าร้าน POS'}
                  </h4>
                </div>
                <p className="text-[11px] text-amber-100/75 mt-0.5">
                  ช่วงนับยอด: {metrics.periodLabel} · {metrics.paidOrderCount} บิล POS
                </p>
              </div>
              {isCompleted && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 text-xs font-extrabold">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>บรรลุ Quest แล้ว!</span>
                </span>
              )}
            </div>

            {/* Key Numbers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#380b0b] border border-amber-500/25 p-3">
                <p className="text-[11px] font-bold text-amber-200/75">
                  ยอดขาย POS ปัจจุบัน (ไม่รวม Member)
                </p>
                <p className="text-xl font-extrabold text-emerald-400 mt-1 tabular-nums">
                  {formatMoney(metrics.posRevenue)} ฿
                </p>
              </div>
              <div className="rounded-xl bg-[#380b0b] border border-amber-500/25 p-3">
                <p className="text-[11px] font-bold text-amber-200/75">
                  เป้าหมายยอดเงิน Quest
                </p>
                <p className="text-xl font-extrabold text-amber-300 mt-1 tabular-nums">
                  {formatMoney(activeTarget)} ฿
                </p>
              </div>
              <div className="rounded-xl bg-[#380b0b] border border-amber-500/25 p-3">
                <p className="text-[11px] font-bold text-amber-200/75">
                  {isCompleted ? 'ยอดเกินเป้าหมาย' : 'ขาดอีก'}
                </p>
                <p
                  className={`text-xl font-extrabold mt-1 tabular-nums ${
                    isCompleted ? 'text-emerald-300' : 'text-amber-100'
                  }`}
                >
                  {isCompleted
                    ? `+${formatMoney(surplus)} ฿`
                    : `${formatMoney(remaining)} ฿`}
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-amber-200">แถบความคืบหน้า Quest</span>
                <span
                  className={`text-sm tabular-nums ${
                    isCompleted ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {progressPct.toFixed(1)}% ({formatMoney(metrics.posRevenue)} /{' '}
                  {formatMoney(activeTarget)} ฿)
                </span>
              </div>
              <div className="w-full h-5 rounded-full bg-[#140303] border border-amber-500/40 overflow-hidden p-0.5">
                <div
                  style={{ width: `${barWidthPct}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${
                    isCompleted
                      ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                      : 'bg-gradient-to-r from-red-600 via-amber-500 to-amber-300'
                  }`}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-amber-200/75 border-t border-amber-500/20">
              <span>
                ระบบนับเฉพาะยอดขายอาหาร/เซ็ทและถุงจาก POS (ไม่นับรวม Member ใหม่ 30,000 ฿ และ ต่ออายุ Member 20,000 ฿)
              </span>
              {metrics.excludedMemberRevenue > 0 && (
                <span className="font-bold text-amber-300 tabular-nums">
                  หักยอด Member ออกแล้ว: {formatMoney(metrics.excludedMemberRevenue)} ฿ (
                  {metrics.excludedMemberCount} รายการ)
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 px-4 py-6 text-center space-y-1.5">
          <p className="text-sm font-extrabold text-red-950">
            ระบบ Quest ของร้าน {store.name} ปิดอยู่
          </p>
          <p className="text-xs text-stone-500">
            กดปุ่ม &quot;เปิดอยู่ / กดเพื่อเปิด&quot; ด้านบนเพื่อเปิดใช้งานเควสและแสดงแถบความคืบหน้า (เป้าหมายปัจจุบัน:{' '}
            <span className="font-bold text-red-900 tabular-nums">
              {formatMoney(activeTarget)} ฿
            </span>
            )
          </p>
        </div>
      )}

      {/* Configurable Target Amount & Date Scope Editor */}
      {editingSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-amber-300 bg-amber-50/60 p-4 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-red-950">
              ตั้งค่า Quest ร้าน {store.name}
            </h4>
            <span className="text-[11px] font-bold text-stone-500">
              กำหนดยอดเป้าหมายเป็นบาท (฿)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-extrabold text-red-950 mb-1">
                ชื่อเควส
              </label>
              <input
                type="text"
                maxLength={120}
                value={draft.title || ''}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="เช่น เป้าหมายยอดขายประจำสัปดาห์"
                className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-900 focus:outline-none focus:border-red-800"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-red-950 mb-1">
                ยอดเงินเป้าหมาย Quest (฿)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                required
                value={Number(draft.targetAmount || 0)}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    targetAmount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                  }))
                }
                className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-sm font-extrabold text-red-950 tabular-nums focus:outline-none focus:border-red-800"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_TARGET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, targetAmount: amt }))
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold tabular-nums cursor-pointer ${
                      Number(draft.targetAmount) === amt
                        ? 'bg-red-800 text-amber-200 border-amber-400'
                        : 'bg-white hover:bg-amber-100 text-stone-700 border-amber-200'
                    }`}
                  >
                    {amt.toLocaleString('th-TH')} ฿
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-extrabold text-red-950 mb-1">
                ช่วงเวลานับยอด Quest
              </label>
              <select
                value={draft.dateScope}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    dateScope: e.target.value as QuestDateScope,
                  }))
                }
                className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-stone-900 focus:outline-none focus:border-red-800 cursor-pointer"
              >
                <option value="today">รายวัน (วันนี้)</option>
                <option value="week">รายสัปดาห์ (อา.-ส.)</option>
                <option value="month">รายเดือน (เดือนนี้)</option>
                <option value="all">สะสมทั้งหมด</option>
                <option value="custom">กำหนดช่วงวันที่เอง</option>
              </select>
            </div>

            {draft.dateScope === 'custom' && (
              <>
                <div>
                  <label className="block text-xs font-extrabold text-red-950 mb-1">
                    ตั้งแต่วันที่
                  </label>
                  <input
                    type="date"
                    value={draft.startDate || ''}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, startDate: e.target.value }))
                    }
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-red-950 mb-1">
                    ถึงวันที่
                  </label>
                  <input
                    type="date"
                    value={draft.endDate || ''}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, endDate: e.target.value }))
                    }
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-stone-900"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/80">
            <label className="inline-flex items-center gap-2 text-xs font-extrabold text-red-950 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, enabled: e.target.checked }))
                }
                className="w-4 h-4 accent-red-800 rounded cursor-pointer"
              />
              <span>เปิดใช้งาน Quest และแสดงแถบความคืบหน้า</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(config);
                  setEditingSettings(false);
                }}
                className="px-4 py-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-xs font-bold text-stone-700 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-60 text-amber-200 border border-amber-400/50 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า Quest'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

export const QuestView: React.FC<QuestViewProps> = ({
  allowedStores,
  isFullAdmin,
  questConfigs,
  shopOrders,
  onSaveStoreQuestConfig,
}) => {
  const [adminStoreFilter, setAdminStoreFilter] = useState<'all' | 'enabled' | string>('all');

  const mergedConfigs = useMemo(
    () => mergeQuestConfigs(questConfigs),
    [questConfigs]
  );

  const permittedStores = useMemo(() => {
    if (allowedStores === 'all') return STOCK_STORES;
    if (Array.isArray(allowedStores) && allowedStores.length > 0) {
      return STOCK_STORES.filter((s) => allowedStores.includes(s.id));
    }
    return [];
  }, [allowedStores]);

  const visibleStores = useMemo(() => {
    if (permittedStores.length <= 1) return permittedStores;
    if (adminStoreFilter === 'all') return permittedStores;
    if (adminStoreFilter === 'enabled') {
      return permittedStores.filter(
        (s) => mergedConfigs.find((c) => c.storeId === s.id)?.enabled
      );
    }
    return permittedStores.filter((s) => s.id === adminStoreFilter);
  }, [permittedStores, adminStoreFilter, mergedConfigs]);

  const summary = useMemo(() => {
    let enabledCount = 0;
    let completedCount = 0;
    let totalTrackedPosRev = 0;

    permittedStores.forEach((st) => {
      const cfg =
        mergedConfigs.find((c) => c.storeId === st.id) ||
        mergeQuestConfigs([]).find((c) => c.storeId === st.id)!;
      if (!cfg.enabled) return;
      enabledCount += 1;
      const m = computeStoreQuestMetrics(cfg, shopOrders);
      totalTrackedPosRev += m.posRevenue;
      if (cfg.targetAmount > 0 && m.posRevenue >= cfg.targetAmount) {
        completedCount += 1;
      }
    });

    return {
      totalStores: permittedStores.length,
      enabledCount,
      completedCount,
      totalTrackedPosRev,
    };
  }, [permittedStores, mergedConfigs, shopOrders]);

  if (!allowedStores || permittedStores.length === 0) return null;

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Banner */}
        <div className="bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-5 sm:p-6 shadow-md text-amber-50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-400 text-red-950 flex items-center justify-center shrink-0 shadow-sm">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-amber-300">
                ระบบ Quest เป้าหมายยอดขายหน้าร้าน POS
              </h1>
              <p className="text-xs sm:text-sm text-amber-100/80 mt-0.5">
                เปิด - ปิด Quest และกำหนดเป้าหมายยอดขายแต่ละร้านได้ทันที (นับเฉพาะยอด POS ร้าน ไม่รวมยอด Member ใหม่ และ ต่ออายุ Member)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="px-3.5 py-1.5 rounded-full bg-[#380b0b] border border-amber-500/35 text-xs font-extrabold text-amber-200 tabular-nums">
              สิทธิ์ดูร้าน:{' '}
              {isFullAdmin && allowedStores === 'all'
                ? `Admin (${permittedStores.length} ร้าน)`
                : permittedStores.length > 1
                  ? `${permittedStores.length} ร้าน (${permittedStores.map((s) => s.name).join(', ')})`
                  : permittedStores[0]?.name || '-'}
            </span>
            <span className="px-3.5 py-1.5 rounded-full bg-amber-500 text-red-950 text-xs font-extrabold tabular-nums">
              เปิดใช้งาน: {summary.enabledCount}/{summary.totalStores} ร้าน
            </span>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/75 p-5 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              ร้านค้าที่เปิดใช้งาน Quest
            </p>
            <p className="text-2xl font-extrabold text-red-950 mt-1.5 tabular-nums">
              {summary.enabledCount}{' '}
              <span className="text-sm font-bold text-stone-500">
                / {summary.totalStores} ร้าน
              </span>
            </p>
          </div>
          <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/75 p-5 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              บรรลุเป้าหมาย Quest แล้ว
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1.5 tabular-nums flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <span>{summary.completedCount} ร้าน</span>
            </p>
          </div>
          <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/75 p-5 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              ยอดขาย POS สะสมใน Quest ที่เปิดอยู่
            </p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1.5 tabular-nums">
              {formatMoney(summary.totalTrackedPosRev)} ฿
            </p>
          </div>
        </div>

        {/* Store Filter (Admin or Multi-Store Manager) */}
        {permittedStores.length > 1 && (
          <div className="bg-[#fffdf8]/95 rounded-2xl border border-amber-300/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-extrabold text-red-950">
              กรองร้านค้าที่แสดง ({visibleStores.length} ร้าน):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAdminStoreFilter('all')}
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                  adminStoreFilter === 'all'
                    ? 'bg-red-800 text-amber-200 border-amber-400'
                    : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'
                }`}
              >
                ทุกร้าน ({permittedStores.length})
              </button>
              <button
                type="button"
                onClick={() => setAdminStoreFilter('enabled')}
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                  adminStoreFilter === 'enabled'
                    ? 'bg-emerald-700 text-white border-emerald-500'
                    : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'
                }`}
              >
                เฉพาะที่เปิด Quest ({summary.enabledCount})
              </button>
              <select
                value={
                  adminStoreFilter !== 'all' && adminStoreFilter !== 'enabled'
                    ? adminStoreFilter
                    : ''
                }
                onChange={(e) =>
                  setAdminStoreFilter(e.target.value ? e.target.value : 'all')
                }
                className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 cursor-pointer"
              >
                <option value="">เลือกดูเฉพาะร้าน...</option>
                {permittedStores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Store Quest Cards */}
        {visibleStores.length === 0 ? (
          <div className="bg-[#fffdf8] rounded-3xl border border-dashed border-amber-300 p-12 text-center text-sm font-bold text-stone-500">
            ยังไม่มีร้านค้าที่ตรงกับตัวกรอง (หรือยังไม่มีร้านค้าใดเปิด Quest)
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {visibleStores.map((st) => {
              const cfg =
                mergedConfigs.find((c) => c.storeId === st.id) ||
                sanitizeStoreQuestConfig({ storeId: st.id, storeName: st.name });
              return (
                <StoreQuestCard
                  key={st.id}
                  store={st}
                  config={cfg}
                  shopOrders={shopOrders}
                  onSave={onSaveStoreQuestConfig}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
