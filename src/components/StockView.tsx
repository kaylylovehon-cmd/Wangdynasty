import React from 'react';
import {
  CheckCircle2,
  ChefHat,
  ClipboardList,
  LayoutGrid,
  PackagePlus,
  PanelLeft,
  Pencil,
  RotateCcw,
  ScanLine,
  Trash2,
} from 'lucide-react';
import {
  STOCK_STORES,
  calculateStockTaxSummary,
  getMergedStockCatalog,
  getMergedStoreMenus,
  getStoreObj,
} from '../data/catalogs';
import { normalizeStaffDisplayName } from '../utils/payroll';
import type {
  CombinedStockItem,
  MenuItem,
  StockHistoryFilter,
  StockItem,
  StockLog,
} from '../types';
import { StoreLogo } from './StoreLogo';

interface StockViewProps {
  activeStockStore: string;
  stockSidebarOpen: boolean;
  stockQuantities: Record<string, Record<string, number>>;
  stockMenuCounts: Record<string, Record<string, number>>;
  stockLogs: StockLog[];
  stockHistoryFilter: StockHistoryFilter;
  customMenus: MenuItem[];
  customStockItems: StockItem[];
  menuPriceOverrides: Record<string, number>;
  currentUserName: string;
  isEventPurchase: boolean;
  onToggleEventPurchase: () => void;
  onOpenStoreLanding: () => void;
  onToggleSidebar: () => void;
  onSelectStore: (storeId: string) => void;
  onOpenAddMenuRecipe: () => void;
  onOpenEditMenuRecipe: (menu: MenuItem) => void;
  onOpenAddMaterial: () => void;
  onOpenEditMaterial: (item: StockItem) => void;
  onAdjustMenuQty: (menuId: string, delta: number) => void;
  onStepStockQty: (itemId: string, delta: number) => void;
  onUpdateStockQty: (itemId: string, val: number) => void;
  onResetQuantities: () => void;
  onOpenStockAiModal: () => void;
  onOpenConfirmPreview: () => void;
  onSetHistoryFilter: (mode: StockHistoryFilter) => void;
  onViewSavedReceipt: (logId: number) => void;
  onCopySavedReceipt: (logId: number) => void;
  onRequestDeleteLog: (logId: number) => void;
  onOpenAdminDeleteModal: (logId: number) => void;
}

export const StockView: React.FC<StockViewProps> = ({
  activeStockStore,
  stockSidebarOpen,
  stockQuantities,
  stockMenuCounts,
  stockLogs,
  stockHistoryFilter,
  customMenus,
  customStockItems,
  menuPriceOverrides,
  currentUserName,
  isEventPurchase,
  onToggleEventPurchase,
  onOpenStoreLanding,
  onToggleSidebar,
  onSelectStore,
  onOpenAddMenuRecipe,
  onOpenEditMenuRecipe,
  onOpenAddMaterial,
  onOpenEditMaterial,
  onAdjustMenuQty,
  onStepStockQty,
  onUpdateStockQty,
  onResetQuantities,
  onOpenStockAiModal,
  onOpenConfirmPreview,
  onSetHistoryFilter,
  onViewSavedReceipt,
  onCopySavedReceipt,
  onRequestDeleteLog,
  onOpenAdminDeleteModal,
}) => {
  if (!activeStockStore) {
    return (
      <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-5 shadow-lg text-amber-50">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-200">
              ระบบจัดซื้อวัตถุดิบ Stock
            </h1>
            <p className="text-sm text-amber-100/75 mt-1">
              เลือกร้านค้าที่ต้องการเบิกซื้อวัตถุดิบหรืออะไหล่เข้าคลัง
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STOCK_STORES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStore(st.id)}
                className="text-left bg-[#fffdf8]/95 backdrop-blur-md hover:bg-[#2c0909] group rounded-3xl border-2 border-amber-300/70 hover:border-amber-400 p-6 shadow-sm transition-all flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <StoreLogo store={st} sizeClass="w-14 h-14" />
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                      st.vatExempt
                        ? 'bg-emerald-100 text-emerald-700 group-hover:bg-emerald-500/20 group-hover:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 group-hover:bg-amber-500/20 group-hover:text-amber-300'
                    }`}
                  >
                    {st.vatExempt ? 'ยกเว้นภาษี 5%' : 'ภาษี 5%'}
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-red-950 group-hover:text-amber-200">
                    {st.name}
                  </h3>
                  <p className="text-xs text-stone-500 group-hover:text-amber-100/75 mt-1">
                    {st.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const storeObj = getStoreObj(activeStockStore);
  const menus = getMergedStoreMenus(
    storeObj.id,
    customMenus,
    menuPriceOverrides
  );
  const menuCounts = stockMenuCounts[storeObj.id] || {};
  const manualMap = stockQuantities[storeObj.id] || {};
  const catalog = getMergedStockCatalog(storeObj.id, customStockItems);

  const fromMenusMap: Record<string, number> = {};
  menus.forEach((m) => {
    const count = Number(menuCounts[m.id] || 0);
    if (count > 0 && m.recipe) {
      Object.entries(m.recipe).forEach(([matId, perDish]) => {
        fromMenusMap[matId] = (fromMenusMap[matId] || 0) + perDish * count;
      });
    }
  });

  const combinedItems: CombinedStockItem[] = catalog.map((item) => {
    const menuQty = Number(fromMenusMap[item.id] || 0);
    const extraQty = Number(manualMap[item.id] || 0);
    const qty = menuQty + extraQty;
    return {
      ...item,
      menuQty,
      extraQty,
      qty,
      lineTotal: qty * item.price,
    };
  });

  const categories = Array.from(new Set(combinedItems.map((i) => i.category)));
  const selectedItems = combinedItems.filter((i) => i.qty > 0);
  const totalPieces = selectedItems.reduce((s, i) => s + i.qty, 0);
  const rawSubtotal = selectedItems.reduce((s, i) => s + i.lineTotal, 0);
  const {
    subtotal,
    vatAmount,
    grandTotal,
  } = calculateStockTaxSummary(rawSubtotal, Boolean(storeObj.vatExempt));

  const curUserLower = normalizeStaffDisplayName(currentUserName).toLowerCase();
  const filteredLogs = (stockLogs || []).filter((l) => {
    if (stockHistoryFilter === 'mine' && curUserLower) {
      return (
        normalizeStaffDisplayName(l.requester).toLowerCase() === curUserLower
      );
    }
    return true;
  });

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="w-full space-y-4">
        <div className="bg-[#fffdf8] rounded-2xl border border-amber-300/70 p-3.5 sm:px-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenStoreLanding}
              className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-900 border border-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>หน้าเลือกร้านทั้งหมด</span>
            </button>
            <button
              type="button"
              onClick={onToggleSidebar}
              className="px-3.5 py-2 rounded-xl border border-amber-300 hover:bg-amber-50 text-red-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <PanelLeft className="w-4 h-4" />
              <span>
                {stockSidebarOpen ? 'ซ่อนแถบเลือกร้าน' : 'แสดงแถบเลือกร้าน'}
              </span>
            </button>
            <div className="h-6 w-px bg-amber-200 hidden sm:block" />
            <div className="flex items-center gap-2.5">
              <StoreLogo store={storeObj} sizeClass="w-10 h-10" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-extrabold text-red-950 leading-tight">
                    {storeObj.name}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                      storeObj.vatExempt
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {storeObj.vatExempt ? 'ยกเว้นภาษี 5% (LS)' : 'คิดภาษี 5%'}
                  </span>
                </div>
                <p className="text-xs text-stone-500">{storeObj.desc}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAddMenuRecipe}
              className="px-3.5 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <ChefHat className="w-4 h-4 text-amber-300" />
              <span>เพิ่มเมนู & วัตถุดิบ</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddMaterial}
              className="px-3.5 py-2.5 rounded-xl bg-[#2c0909] hover:bg-red-950 text-amber-200 border border-amber-400/50 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <PackagePlus className="w-4 h-4 text-amber-400" />
              <span>เพิ่มวัตถุดิบ</span>
            </button>
            <button
              type="button"
              onClick={onOpenStockAiModal}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-2xs cursor-pointer"
            >
              <ScanLine className="w-4 h-4" />
              <span>AI สแกนซื้อวัตถุดิบ</span>
            </button>
            <button
              type="button"
              onClick={onResetQuantities}
              className="px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-red-50 hover:text-red-700 text-stone-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>รีเฟรช</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {stockSidebarOpen && (
            <aside className="w-full lg:w-64 shrink-0 bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-4 shadow-xs space-y-1.5">
              <p className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-red-900/60">
                สลับร้านค้า
              </p>
              <div className="space-y-1">
                {STOCK_STORES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectStore(st.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 cursor-pointer ${
                      st.id === storeObj.id
                        ? 'bg-red-800 text-amber-100 border border-amber-400/50'
                        : 'text-stone-700 hover:bg-red-50'
                    }`}
                  >
                    <StoreLogo store={st} sizeClass="w-6 h-6" />
                    <span className="truncate">{st.name}</span>
                  </button>
                ))}
              </div>
            </aside>
          )}

          <div className="flex-1 w-full grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-8 space-y-6">
              {menus.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-lg font-extrabold text-amber-200 bg-[#240707]/90 border border-amber-500/45 px-4 py-2 rounded-2xl inline-block">
                    1. เมนูวัตถุดิบที่เป็นจาน (เพิ่มวัตถุดิบตามสูตรอัตโนมัติ)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {menus.map((m) => {
                      const qty = Number(menuCounts[m.id] || 0);
                      const recipeBadges = Object.entries(m.recipe || {})
                        .map(([matId, count]) => {
                          const mat = catalog.find(
                            (item) => item.id === matId
                          );
                          return `${mat ? mat.icon + ' ' + mat.name : matId} ×${count}`;
                        })
                        .join(' · ');

                      return (
                        <div
                          key={m.id}
                          className={`bg-[#fffdf8] rounded-3xl border p-4 shadow-2xs flex items-center justify-between gap-3 ${
                            qty > 0
                              ? 'border-amber-500 ring-2 ring-amber-400/30'
                              : 'border-amber-200/80'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <img
                              src={m.image}
                              alt={m.name}
                              className="w-20 h-20 rounded-2xl object-cover bg-stone-100 shrink-0"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src =
                                  'https://placehold.co/120x120/f1f5f9/475569?text=Dish';
                              }}
                            />
                            <div className="min-w-0">
                              <h4 className="text-base font-extrabold text-red-950 leading-snug">
                                {m.name}
                              </h4>
                              <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                                {recipeBadges || 'ยังไม่ได้กำหนดวัตถุดิบ'}
                              </p>
                              <button
                                type="button"
                                onClick={() => onOpenEditMenuRecipe(m)}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>แก้ไขสูตรวัตถุดิบ</span>
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onAdjustMenuQty(m.id, -1)}
                              className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 font-extrabold text-lg cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-8 text-center text-base font-extrabold text-red-950">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAdjustMenuQty(m.id, 1)}
                              className="w-10 h-10 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 font-extrabold text-lg cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <h3 className="text-lg font-extrabold text-amber-200 bg-[#240707]/90 border border-amber-500/45 px-4 py-2 rounded-2xl inline-block">
                  {menus.length > 0
                    ? '2. วัตถุดิบซื้อเพิ่ม (รายชิ้น)'
                    : storeObj.id === 'ls_customs'
                      ? 'รายการอะไหล่และชุดอัปเกรด LS Customs (ยกเว้น Vat 5% ทุกชิ้น)'
                      : 'รายการวัตถุดิบทั้งหมด'}
                </h3>

                <div className="space-y-5">
                  {categories.map((catName) => {
                    const itemsInCat = combinedItems.filter(
                      (i) => i.category === catName
                    );
                    return (
                      <div
                        key={catName}
                        className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs space-y-3"
                      >
                        <div className="flex items-center justify-between border-b border-amber-200/70 pb-2.5">
                          <h4 className="text-base font-extrabold text-red-950">
                            {catName}
                          </h4>
                          <span className="text-xs font-bold text-stone-400">
                            {itemsInCat.length} รายการ
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {itemsInCat.map((it) => (
                            <div
                              key={it.id}
                              className={`flex items-center justify-between gap-3 p-3 rounded-2xl border ${
                                it.qty > 0
                                  ? 'border-red-700 bg-amber-50/60'
                                  : 'border-amber-200/70 bg-white'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/60 flex items-center justify-center text-2xl shrink-0">
                                  {it.icon}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-extrabold text-red-950 truncate">
                                    {it.name}
                                  </p>
                                  <div className="flex items-center gap-2">
                                    <p className="text-xs font-bold text-amber-700">
                                      {it.price.toLocaleString('th-TH')} ฿ / ชิ้น
                                    </p>
                                    {it.isCustom && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenEditMaterial(it)}
                                        className="text-[11px] font-bold text-red-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                                      >
                                        <Pencil className="w-3 h-3" />
                                        <span>แก้ไข</span>
                                      </button>
                                    )}
                                  </div>
                                  {it.menuQty > 0 && (
                                    <p className="text-[11px] text-red-700 font-semibold">
                                      จากเมนูจาน {it.menuQty} + ซื้อเพิ่ม{' '}
                                      {it.extraQty}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onStepStockQty(it.id, -1)}
                                  className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 font-extrabold text-base cursor-pointer"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  value={it.extraQty}
                                  onChange={(e) =>
                                    onUpdateStockQty(
                                      it.id,
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-14 text-center rounded-xl border border-amber-200 py-1.5 text-sm font-extrabold text-red-950"
                                />
                                <button
                                  type="button"
                                  onClick={() => onStepStockQty(it.id, 1)}
                                  className="w-9 h-9 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 font-extrabold text-base cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* History Table */}
              <div className="bg-[#fffdf8] rounded-3xl border border-amber-300/70 p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-base text-red-950">
                      ประวัติการเบิกซื้อ Stock ย้อนหลัง
                    </h3>
                    <p className="text-xs text-stone-500">
                      ดูใบสรุปรายการ คัดลอกรูปภาพ หรือแจ้งขอลบรายการ (ต้องให้ Admin ยืนยัน)
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 bg-amber-100/70 p-1 rounded-xl border border-amber-200">
                    <button
                      type="button"
                      onClick={() => onSetHistoryFilter('mine')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        stockHistoryFilter === 'mine'
                          ? 'bg-red-800 text-amber-200'
                          : 'text-red-900/70'
                      }`}
                    >
                      รายการของฉัน
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetHistoryFilter('all')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        stockHistoryFilter === 'all'
                          ? 'bg-red-800 text-amber-200'
                          : 'text-red-900/70'
                      }`}
                    >
                      ทั้งหมด
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-amber-200 text-[11px] font-bold uppercase text-red-900/60">
                        <th className="py-2.5 px-2">วันเวลา</th>
                        <th className="py-2.5 px-2">ร้านค้า</th>
                        <th className="py-2.5 px-2">ผู้เบิกซื้อ</th>
                        <th className="py-2.5 px-2 text-right">จำนวน</th>
                        <th className="py-2.5 px-2 text-right">ยอดสุทธิ</th>
                        <th className="py-2.5 px-2 text-center">สถานะ</th>
                        <th className="py-2.5 px-2 text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100 text-xs">
                      {filteredLogs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 text-center text-stone-400"
                          >
                            ยังไม่มีประวัติการบันทึก Stock
                          </td>
                        </tr>
                      ) : (
                        filteredLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-amber-50/50">
                            <td className="py-2.5 px-2 text-stone-500">
                              {log.dateTime}
                            </td>
                            <td className="py-2.5 px-2 font-bold text-red-950">
                              <span>{log.storeName}</span>
                              {log.isEventPurchase && (
                                <span className="block text-[10px] font-bold text-rose-700 mt-0.5">
                                  ซื้อออก Event · ไม่คำนวณเข้าต้นทุนร้าน
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-stone-700">
                              {log.requester}
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold">
                              {log.totalPieces} ชิ้น
                            </td>
                            <td className="py-2.5 px-2 text-right font-extrabold text-amber-700">
                              <div>
                                {Number(log.grandTotal || 0).toLocaleString(
                                  'th-TH'
                                )}{' '}
                                ฿
                              </div>
                              {(() => {
                                const itemsSub = (log.items || []).reduce(
                                  (sum, it) => sum + Number(it.lineTotal || 0),
                                  0
                                );
                                const taxDiff = log.vatExempt
                                  ? 0
                                  : Math.max(
                                      0,
                                      Number(log.grandTotal || 0) - itemsSub
                                    );
                                if (log.vatExempt) {
                                  return (
                                    <span className="block text-[10px] font-bold text-emerald-600">
                                      ยกเว้นภาษี 5%
                                    </span>
                                  );
                                }
                                if (taxDiff > 0) {
                                  return (
                                    <span className="block text-[10px] font-bold text-stone-500">
                                      รวมภาษี 5% (+
                                      {taxDiff.toLocaleString('th-TH')} ฿)
                                    </span>
                                  );
                                }
                                return null;
                              })()}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              {log.pendingDelete ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenAdminDeleteModal(log.id)}
                                  className="px-2.5 py-1 rounded-full bg-red-100 text-red-800 font-bold text-[11px] cursor-pointer"
                                >
                                  รออนุมัติลบโดย Admin
                                </button>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">
                                  บันทึกแล้ว
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-right space-x-1 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onViewSavedReceipt(log.id)}
                                className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold text-stone-700 cursor-pointer"
                              >
                                ดูรูป
                              </button>
                              <button
                                type="button"
                                onClick={() => onCopySavedReceipt(log.id)}
                                className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 font-bold text-amber-900 cursor-pointer"
                              >
                                คัดลอกรูป
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestDeleteLog(log.id)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                title="แจ้งลบรายการ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Order Summary Sticky Box */}
            <div className="xl:col-span-4 bg-[#fffdf8] rounded-3xl border-2 border-amber-400/70 p-5 shadow-md sticky top-20 space-y-4">
              <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-red-950">
                      Order Summary
                    </h3>
                    <p className="text-xs text-stone-500">
                      สรุปรายการเบิกซื้อวัตถุดิบ
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-red-900/70">
                  รายการวัตถุดิบรวม
                </p>
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {selectedItems.length === 0 ? (
                    <div className="py-8 text-center text-xs text-stone-400 border border-dashed border-amber-300 rounded-2xl">
                      ยังไม่ได้เลือกวัตถุดิบ
                    </div>
                  ) : (
                    selectedItems.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/50 border border-amber-200/70 text-xs"
                      >
                        <span className="font-bold text-stone-800 truncate">
                          {it.icon} {it.name} ×{it.qty}
                        </span>
                        <span className="font-extrabold text-red-950 shrink-0 tabular-nums">
                          {it.lineTotal.toLocaleString('th-TH')} ฿
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-[#240707] text-amber-50 rounded-2xl border border-amber-500/40 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-amber-200/80">
                  <span>รายการที่เลือก</span>
                  <span className="font-extrabold text-amber-100">
                    {selectedItems.length} รายการ
                  </span>
                </div>
                <div className="flex justify-between text-amber-200/80">
                  <span>จำนวนชิ้นรวม</span>
                  <span className="font-extrabold text-amber-100">
                    {totalPieces} ชิ้น
                  </span>
                </div>
                <div className="flex justify-between text-amber-200/80">
                  <span>ยอดรวมค่าสินค้า (ก่อนภาษี)</span>
                  <span className="font-extrabold text-amber-100 tabular-nums">
                    {subtotal.toLocaleString('th-TH')} ฿
                  </span>
                </div>
                <div className="flex justify-between items-center text-amber-200/80">
                  <span>ภาษี 5% (VAT)</span>
                  {storeObj.vatExempt ? (
                    <span className="font-extrabold text-emerald-300">
                      0 ฿ (ยกเว้น LS)
                    </span>
                  ) : (
                    <span className="font-extrabold text-rose-300 tabular-nums">
                      +{vatAmount.toLocaleString('th-TH')} ฿
                    </span>
                  )}
                </div>
                {isEventPurchase && (
                  <div className="flex justify-between items-center text-rose-300 pt-1">
                    <span>ประเภทบิล</span>
                    <span className="font-extrabold">
                      ซื้อออก Event (ไม่หักต้นทุนร้าน)
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2 border-t border-amber-500/30">
                  <div>
                    <span className="font-extrabold text-sm text-amber-200 block">
                      ยอดรวมสุทธิ
                    </span>
                    <span className="text-[11px] font-semibold text-amber-100/60">
                      {storeObj.vatExempt
                        ? 'ไม่คิดภาษี 5%'
                        : 'รวมภาษี 5% แล้ว'}
                    </span>
                  </div>
                  <span className="font-extrabold text-xl text-amber-400 tabular-nums">
                    {grandTotal.toLocaleString('th-TH')} ฿
                  </span>
                </div>
              </div>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-colors select-none ${
                  isEventPurchase
                    ? 'bg-rose-50 border-rose-500 text-rose-950'
                    : 'bg-amber-50/50 border-amber-200 text-stone-800 hover:bg-amber-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isEventPurchase}
                  onChange={onToggleEventPurchase}
                  className="mt-0.5 w-4 h-4 accent-red-800 rounded cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <span className="block text-xs font-extrabold text-red-950">
                    ซื้อออก Event
                  </span>
                  <span className="block text-[11px] text-stone-600 leading-snug mt-0.5">
                    ติ๊กเมื่อซื้อของออกอีเว้น — ไม่นำไปคำนวณเป็นต้นทุนในงบกำไรขาดทุนร้าน (แยกไปแสดงในเมนู &quot;ต้นทุน Event&quot;)
                  </span>
                </div>
              </label>

              <button
                type="button"
                onClick={onOpenConfirmPreview}
                className="w-full py-3.5 rounded-2xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>ยืนยัน</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
