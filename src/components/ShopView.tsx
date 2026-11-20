import React from 'react';
import {
  Banknote,
  CheckCheck,
  Crown,
  LayoutGrid,
  PanelLeft,
  Pencil,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  Utensils,
  Volume2,
} from 'lucide-react';
import {
  MEMBER_TIERS,
  STOCK_STORES,
  getMemberDaysRemaining,
  getMergedStoreMenus,
  getMergedStoreSetMenus,
  getStoreObj,
  playKitchenOrderChime,
  unlockAudioContext,
} from '../data/catalogs';
import type {
  Member,
  MenuItem,
  ShopCartItem,
  ShopDiscountState,
  ShopOrder,
  ShopSubTab,
  TropicalSetMenu,
} from '../types';
import { StoreLogo } from './StoreLogo';

interface ShopViewProps {
  activeShopStore: string;
  shopSidebarOpen: boolean;
  activeShopSubTab: ShopSubTab;
  shopCarts: Record<string, ShopCartItem[]>;
  shopDiscounts: Record<string, ShopDiscountState>;
  shopSelectedMemberByStore: Record<string, string | number>;
  editingShopOrderId: number | null;
  shopOrders: ShopOrder[];
  customMenus: MenuItem[];
  customSetMenus: TropicalSetMenu[];
  menuPriceOverrides: Record<string, number>;
  members: Member[];
  customerNameInput: string;
  onChangeCustomerName: (val: string) => void;
  onOpenStoreLanding: () => void;
  onToggleSidebar: () => void;
  onSelectStore: (storeId: string) => void;
  onSwitchSubTab: (tab: ShopSubTab) => void;
  onOpenAddMenu: () => void;
  onOpenEditMenu: (menu: MenuItem) => void;
  onOpenAddSetMenu: () => void;
  onOpenEditSetMenu: (setMenu: TropicalSetMenu) => void;
  onOpenMenuPricing: () => void;
  onAddMenuToCart: (menuId: string) => void;
  onAddTropicalSetToCart: (setId: string) => void;
  onStepCartRowQty: (uid: number, delta: number) => void;
  onUpdateCartRowPrice: (uid: number, newPrice: number) => void;
  onResetCart: () => void;
  onOpenMemberPicker: () => void;
  onClearSelectedMember: () => void;
  onSetDiscountPreset: (preset: string, percent: number | null) => void;
  onSetStaffDiscountPercent: (val: number) => void;
  onSubmitOrderToKitchen: () => void;
  onToggleKitchenChecklistItem: (orderId: number, itemId: number) => void;
  onMarkOrderCooked: (orderId: number) => void;
  onMarkOrderServed: (orderId: number) => void;
  onMarkOrderPaid: (orderId: number) => void;
  onOpenKitchenEditModal: (order: ShopOrder) => void;
  onOpenKitchenDeleteModal: (order: ShopOrder) => void;
}

export const ShopView: React.FC<ShopViewProps> = ({
  activeShopStore,
  shopSidebarOpen,
  activeShopSubTab,
  shopCarts,
  shopDiscounts,
  shopSelectedMemberByStore,
  editingShopOrderId,
  shopOrders,
  customMenus,
  customSetMenus,
  menuPriceOverrides,
  members,
  customerNameInput,
  onChangeCustomerName,
  onOpenStoreLanding,
  onToggleSidebar,
  onSelectStore,
  onSwitchSubTab,
  onOpenAddMenu,
  onOpenEditMenu,
  onOpenAddSetMenu,
  onOpenEditSetMenu,
  onOpenMenuPricing,
  onAddMenuToCart,
  onAddTropicalSetToCart,
  onStepCartRowQty,
  onUpdateCartRowPrice,
  onResetCart,
  onOpenMemberPicker,
  onClearSelectedMember,
  onSetDiscountPreset,
  onSetStaffDiscountPercent,
  onSubmitOrderToKitchen,
  onToggleKitchenChecklistItem,
  onMarkOrderCooked,
  onMarkOrderServed,
  onMarkOrderPaid,
  onOpenKitchenEditModal,
  onOpenKitchenDeleteModal,
}) => {
  if (!activeShopStore) {
    return (
      <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="bg-[#240707]/95 backdrop-blur-md rounded-3xl border border-amber-500/45 p-5 shadow-md text-amber-50">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-300">
              ระบบหน้าร้าน POS & ครัว
            </h1>
            <p className="text-sm text-amber-100/80 mt-1">
              เลือกร้านค้าที่ต้องการเปิดรับออเดอร์ลูกค้าหรือจัดการคิวครัว
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STOCK_STORES.map((st) => {
              const activeBills = (shopOrders || []).filter(
                (o) => o.storeId === st.id && o.status !== 'paid'
              ).length;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectStore(st.id)}
                  className="text-left bg-[#fffdf8]/95 backdrop-blur-md hover:bg-[#240707] hover:border-amber-500 group rounded-3xl border border-amber-300/75 p-6 shadow-xs transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <StoreLogo store={st} sizeClass="w-14 h-14" />
                    {activeBills > 0 && (
                      <span className="px-3 py-1 rounded-full bg-amber-100 text-red-900 border border-amber-300 text-xs font-extrabold">
                        {activeBills} บิลในครัว
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-red-950 group-hover:text-amber-300">
                      {st.name}
                    </h3>
                    <p className="text-xs text-stone-500 group-hover:text-amber-100/75 mt-1">
                      {st.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  const storeObj = getStoreObj(activeShopStore);
  const menus = getMergedStoreMenus(
    storeObj.id,
    customMenus,
    menuPriceOverrides
  );
  const setMenus = getMergedStoreSetMenus(
    storeObj.id,
    customSetMenus,
    menuPriceOverrides
  );
  const cart = shopCarts[storeObj.id] || [];
  const disc = shopDiscounts[storeObj.id] || {
    preset: 'none',
    percent: 0,
    staffPercent: 20,
  };
  const subtotal = cart.reduce(
    (sum, item) => sum + Number(item.unitPrice || 0) * Number(item.qty || 0),
    0
  );
  const percent = Number(disc.percent || 0);
  const discountAmount = Math.round(subtotal * (percent / 100));
  const grandTotal = Math.max(0, subtotal - discountAmount);

  const activeKitchenBills = (shopOrders || []).filter(
    (o) => o.storeId === storeObj.id && o.status !== 'paid'
  );

  const selectedMemberId = shopSelectedMemberByStore[storeObj.id];
  const selectedMember = (members || []).find(
    (m) => String(m.id) === String(selectedMemberId)
  );
  const selectedMemberTier = selectedMember
    ? MEMBER_TIERS.find((t) => t.id === selectedMember.tier) || MEMBER_TIERS[0]
    : null;
  const selectedMemberDays = selectedMember
    ? getMemberDaysRemaining(selectedMember.expiresAt)
    : 0;

  return (
    <section className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <div className="w-full space-y-4">
        <div className="bg-[#fffdf8]/95 rounded-2xl border border-amber-300/80 p-3.5 sm:px-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenStoreLanding}
              className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>หน้าเลือกร้านทั้งหมด</span>
            </button>
            <button
              type="button"
              onClick={onToggleSidebar}
              className="px-3.5 py-2 rounded-xl border border-amber-300 hover:bg-amber-50 text-red-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <PanelLeft className="w-4 h-4" />
              <span>
                {shopSidebarOpen ? 'ซ่อนแถบเลือกร้าน' : 'แสดงแถบเลือกร้าน'}
              </span>
            </button>
            <div className="h-6 w-px bg-amber-200 hidden sm:block" />
            <div className="flex items-center gap-2.5">
              <StoreLogo store={storeObj} sizeClass="w-10 h-10" />
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-red-950 leading-tight">
                  {storeObj.name}
                </h2>
                <p className="text-xs text-stone-500">{storeObj.desc}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-[#240707] p-1 rounded-2xl border border-amber-500/40">
            <button
              type="button"
              onClick={() => onSwitchSubTab('order')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                activeShopSubTab === 'order'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-red-950'
                  : 'text-amber-100/80 hover:text-amber-200'
              }`}
            >
              รับออเดอร์ลูกค้า (POS)
            </button>
            <button
              type="button"
              onClick={() => {
                unlockAudioContext();
                onSwitchSubTab('kitchen');
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeShopSubTab === 'kitchen'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-red-950'
                  : 'text-amber-100/80 hover:text-amber-200'
              }`}
            >
              <span>ครัว</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-extrabold tabular-nums ${
                  activeShopSubTab === 'kitchen'
                    ? 'bg-red-900 text-amber-200'
                    : 'bg-red-800 text-amber-200'
                }`}
              >
                {activeKitchenBills.length}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {shopSidebarOpen && (
            <aside className="w-full lg:w-64 shrink-0 bg-[#240707] text-amber-50 rounded-3xl border border-amber-500/40 p-4 shadow-md space-y-1.5">
              <p className="px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                สลับร้านค้า
              </p>
              <div className="space-y-1">
                {STOCK_STORES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectStore(st.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2.5 cursor-pointer ${
                      st.id === storeObj.id
                        ? 'bg-amber-500 text-red-950'
                        : 'text-amber-100/85 hover:bg-red-900/70'
                    }`}
                  >
                    <StoreLogo store={st} sizeClass="w-6 h-6" />
                    <span className="truncate">{st.name}</span>
                  </button>
                ))}
              </div>
            </aside>
          )}

          {activeShopSubTab === 'order' ? (
            <div className="flex-1 w-full grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-8 space-y-6">
                {/* Menu Management Toolbar */}
                <div className="bg-[#fffdf8]/95 rounded-2xl border border-amber-300/80 p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
                  <div className="text-xs font-extrabold text-red-950">
                    จัดการเมนู & ราคาขายหน้าร้าน POS ({storeObj.name})
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onOpenAddMenu}
                      className="px-3.5 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-amber-100 border border-amber-400/40 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-300" />
                      <span>เพิ่มเมนู</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAddSetMenu}
                      className="px-3.5 py-2 rounded-xl bg-[#2c0909] hover:bg-red-950 text-amber-300 border border-amber-400/50 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>เพิ่มเมนูเซ็ท</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenMenuPricing}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Banknote className="w-3.5 h-3.5" />
                      <span>กำหนดราคาอาหาร</span>
                    </button>
                  </div>
                </div>

                {setMenus.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-lg font-extrabold text-amber-300 bg-[#240707]/95 border border-amber-500/40 px-4 py-2 rounded-2xl inline-block">
                      🌟 ชุดเซ็ตโปรโมชั่น {storeObj.name}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {setMenus.map((set) => (
                        <div
                          key={set.id}
                          className="rounded-3xl bg-[#240707] text-amber-50 p-5 border border-amber-500/45 flex flex-col justify-between gap-4 shadow-md"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs text-amber-300/90 font-bold">
                              <span>
                                {set.isCustomWelcomeSet
                                  ? '⭐ MEMBER SET'
                                  : '🛍️ SET MENU'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span>{set.code}</span>
                                {set.isCustom && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenEditSetMenu(set)}
                                    className="p-1 rounded-lg bg-red-900/80 hover:bg-red-800 text-amber-200 cursor-pointer"
                                    title="แก้ไขเมนูเซ็ท"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <h4 className="text-lg font-extrabold text-amber-100">
                              {set.name}
                            </h4>
                            <p className="text-xs text-amber-100/75 leading-relaxed">
                              {set.summary}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-amber-500/30">
                            <span className="text-xl font-extrabold text-amber-300 tabular-nums">
                              {Number(set.price).toLocaleString('th-TH')}{' '}
                              <span className="text-xs font-normal text-amber-200/80">
                                LSD
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onAddTropicalSetToCart(set.id)}
                              className="w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-400 text-red-950 font-extrabold text-lg flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-[#240707]/95 border border-amber-500/40 px-4 py-2.5 rounded-2xl">
                    <h3 className="text-lg font-extrabold text-amber-300">
                      รายการเมนูอาหาร & เครื่องดื่ม
                    </h3>
                    <span className="text-xs font-bold text-amber-200/80">
                      {menus.length} เมนู
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {menus.length === 0 ? (
                      <div className="col-span-full bg-[#fffdf8] rounded-3xl border border-dashed border-amber-300 p-10 text-center text-sm text-stone-500">
                        ร้านนี้ยังไม่มีรายการเมนูอาหาร — กดปุ่ม &quot;+ เพิ่มเมนู&quot; ด้านบนเพื่อเพิ่มเมนูแรก
                      </div>
                    ) : (
                      menus.map((m) => (
                        <div
                          key={m.id}
                          className="bg-[#fffdf8]/95 rounded-3xl border border-amber-200/90 p-4 shadow-2xs flex items-center justify-between gap-4 hover:border-red-700 transition-all"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <img
                              src={m.image}
                              alt={m.name}
                              className="w-20 h-20 rounded-2xl object-cover bg-stone-100 border border-amber-200/70 shrink-0"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src =
                                  'https://placehold.co/120x120/fef3c7/7f1d1d?text=Menu';
                              }}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                                    m.type === 'drink'
                                      ? 'bg-red-50 text-red-800 border border-red-200'
                                      : 'bg-amber-50 text-amber-900 border border-amber-200'
                                  }`}
                                >
                                  {m.type === 'drink' ? 'เครื่องดื่ม' : 'อาหาร'}
                                </span>
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-extrabold tabular-nums ${
                                    Number(m.price || 0) > 0
                                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                      : 'bg-stone-100 text-stone-500'
                                  }`}
                                >
                                  {Number(m.price || 0) > 0
                                    ? `${Number(m.price).toLocaleString('th-TH')} ฿`
                                    : 'ตั้งราคา 0 ฿'}
                                </span>
                              </div>
                              <h4 className="text-base font-extrabold text-red-950 leading-snug">
                                {m.name}
                              </h4>
                              <button
                                type="button"
                                onClick={() => onOpenEditMenu(m)}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-stone-500 hover:text-red-800 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>แก้ไขเมนู / ราคา</span>
                              </button>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddMenuToCart(m.id)}
                            className="w-12 h-12 rounded-2xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 font-extrabold text-xl flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Order Bill Sidebar */}
              <div className="xl:col-span-4 bg-[#fffdf8]/95 rounded-3xl border-2 border-amber-400/60 p-5 shadow-md sticky top-20 space-y-4">
                <div className="flex items-center justify-between border-b border-amber-200/70 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-red-800 text-amber-300 border border-amber-400/40 flex items-center justify-center">
                      <ShoppingBag className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-red-950">
                        บิลออเดอร์หน้าร้าน POS
                      </h3>
                      {editingShopOrderId && (
                        <p className="text-[11px] font-bold text-amber-700">
                          กำลังแก้ไขบิลเดิม
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onResetCart}
                    className="text-xs font-bold text-stone-400 hover:text-red-700 cursor-pointer"
                  >
                    ล้างบิล
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-extrabold text-red-950">
                    ชื่อลูกค้า / โต๊ะ
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customerNameInput}
                      onChange={(e) => onChangeCustomerName(e.target.value)}
                      placeholder="ระบุชื่อลูกค้า หรือ โต๊ะ..."
                      className="flex-1 rounded-xl border border-amber-300/80 bg-white px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-red-800"
                    />
                    <button
                      type="button"
                      onClick={onOpenMemberPicker}
                      className="px-4 py-2.5 rounded-xl bg-[#240707] hover:bg-red-900 text-amber-300 border border-amber-500/50 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer shadow-2xs"
                    >
                      <Crown className="w-4 h-4 text-amber-400" />
                      <span>สมาชิก</span>
                    </button>
                  </div>

                  {selectedMember && selectedMemberTier && (
                    <div
                      className={`p-3 rounded-2xl border space-y-1.5 text-xs ${selectedMemberTier.pickerCardBg}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg font-extrabold truncate ${selectedMemberTier.nameBg}`}
                        >
                          👑 {selectedMember.name} · {selectedMemberTier.label} (
                          {selectedMemberTier.discount}%)
                        </span>
                        <button
                          type="button"
                          onClick={onClearSelectedMember}
                          className="text-[11px] font-bold underline cursor-pointer shrink-0"
                        >
                          ยกเลิก
                        </button>
                      </div>
                      <div className="font-bold">
                        {selectedMemberDays < 0 ? (
                          <span className="inline-block px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px]">
                            ⚠️ บัตรหมดอายุแล้ว {Math.abs(selectedMemberDays)} วัน
                          </span>
                        ) : selectedMemberDays <= 7 ? (
                          <span className="inline-block px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[11px]">
                            ⚠️ ใกล้หมดอายุ! เหลือระยะเวลาอีก {selectedMemberDays} วัน
                          </span>
                        ) : (
                          <span>
                            ✅ สถานะปกติ · เหลืออายุอีก {selectedMemberDays} วัน
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold text-red-950">
                    <span>รายการอาหารที่เลือก</span>
                    <span>{cart.length} รายการ</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {cart.length === 0 ? (
                      <div className="py-8 text-center text-xs text-stone-400 border border-dashed border-amber-300 rounded-2xl">
                        ยังไม่มีรายการอาหาร — กดปุ่ม + ที่เมนูด้านซ้ายเพื่อเพิ่ม
                      </div>
                    ) : (
                      cart.map((row) => (
                        <div
                          key={row.uid}
                          className="p-3 rounded-2xl border border-amber-200 bg-amber-50/40 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-extrabold text-red-950 leading-snug">
                              {row.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onStepCartRowQty(row.uid, -1)}
                                className="w-6 h-6 rounded-lg bg-white border border-amber-200 font-bold text-xs cursor-pointer"
                              >
                                -
                              </button>
                              <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                                {row.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onStepCartRowQty(row.uid, 1)}
                                className="w-6 h-6 rounded-lg bg-red-800 text-amber-200 font-bold text-xs cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-stone-500">ราคา/หน่วย (฿):</span>
                            <input
                              type="number"
                              min="0"
                              value={Number(row.unitPrice || 0)}
                              onChange={(e) =>
                                onUpdateCartRowPrice(row.uid, Number(e.target.value))
                              }
                              placeholder="ระบุราคา"
                              className="w-24 text-right rounded-lg border border-amber-200 bg-white px-2 py-1 text-xs font-bold text-red-950 tabular-nums"
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-amber-200/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-red-950">
                      ส่วนลดโปรโมชั่น / สมาชิก
                    </span>
                    <span className="text-xs font-extrabold text-amber-700">
                      {percent > 0 ? `ลด ${percent}%` : 'ไม่มีส่วนลด (0%)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'none', label: 'ไม่ลด (0%)', pct: 0 },
                      { id: 'wang10', label: 'Wang 10%', pct: 10 },
                      { id: 'wang15', label: 'Wang 15%', pct: 15 },
                      { id: 'wang20', label: 'Wang 20%', pct: 20 },
                      { id: 'wang25', label: 'Wang 25%', pct: 25 },
                      { id: 'wang30', label: 'Wang 30%', pct: 30 },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetDiscountPreset(opt.id, opt.pct)}
                        className={`py-2 px-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                          disc.preset === opt.id
                            ? 'bg-red-800 text-amber-200 border-amber-400'
                            : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onSetDiscountPreset('staff', null)}
                      className={`flex-1 py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        disc.preset === 'staff'
                          ? 'bg-red-800 text-amber-200 border-amber-400'
                          : 'bg-white text-stone-700 border-amber-200'
                      }`}
                    >
                      ส่วนลดพนักงาน
                    </button>
                    <div className="flex items-center gap-1 w-24">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={disc.staffPercent ?? 20}
                        onChange={(e) =>
                          onSetStaffDiscountPercent(Number(e.target.value))
                        }
                        className="w-full rounded-xl border border-amber-200 px-2.5 py-1.5 text-xs font-bold text-center tabular-nums"
                      />
                      <span className="text-xs font-bold text-stone-500">%</span>
                    </div>
                  </div>
                </div>

                <div className="bg-[#240707] text-amber-50 rounded-2xl border border-amber-500/40 p-4 space-y-1.5 text-xs">
                  <div className="flex justify-between text-amber-200/80">
                    <span>ยอดรวมก่อนลด</span>
                    <span className="font-bold tabular-nums">
                      {subtotal.toLocaleString('th-TH')} ฿
                    </span>
                  </div>
                  <div className="flex justify-between text-rose-300">
                    <span>ส่วนลด</span>
                    <span className="font-bold tabular-nums">
                      -{discountAmount.toLocaleString('th-TH')} ฿
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-amber-500/30">
                    <span className="font-extrabold text-sm text-amber-200">
                      ยอดชำระสุทธิ
                    </span>
                    <span className="font-extrabold text-xl text-amber-400 tabular-nums">
                      {grandTotal.toLocaleString('th-TH')} ฿
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onSubmitOrderToKitchen}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-red-800 via-red-700 to-red-800 hover:from-red-700 hover:to-red-600 text-amber-100 border border-amber-400/60 font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <Send className="w-4 h-4 text-amber-300" />
                  <span>
                    {editingShopOrderId
                      ? 'บันทึกการแก้ไขบิล'
                      : 'ส่งออเดอร์เข้าครัว'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 w-full space-y-4">
              <div className="bg-[#240707]/95 text-amber-50 rounded-2xl border border-amber-500/45 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-extrabold text-amber-300">
                    รายการออเดอร์ในครัว (เช็คลิสต์ทำอาหาร & เสิร์ฟ)
                  </h3>
                  <p className="text-xs text-amber-100/75">
                    ติ๊กทีละรายการ หรือกด &quot;ทำอาหารเสร็จ&quot; เพื่อติ๊กทั้งหมด แล้วดำเนินการต่อ: ทำอาหารเสร็จ → กดเสิร์ฟ → รับชำระเงิน
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioContext();
                      playKitchenOrderChime();
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-red-900 hover:bg-red-800 border border-amber-400/50 text-amber-200 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                    <span>ทดสอบเสียงแจ้งเตือนครัว</span>
                  </button>
                  <span className="px-3.5 py-1.5 rounded-full bg-amber-500 text-red-950 text-xs font-extrabold tabular-nums">
                    {activeKitchenBills.length} บิลรอดำเนินการ
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {activeKitchenBills.length === 0 ? (
                  <div className="col-span-full bg-[#fffdf8]/95 rounded-3xl border border-dashed border-amber-400 p-12 text-center text-base font-bold text-stone-500">
                    ยังไม่มีบิลค้างในครัว
                  </div>
                ) : (
                  activeKitchenBills.map((ord) => {
                    const totalChecks = (ord.checklist || []).length;
                    const doneChecks = (ord.checklist || []).filter(
                      (c) => c.done
                    ).length;
                    const isCooked = ord.status === 'cooked';
                    const isServed = ord.status === 'served';

                    return (
                      <div
                        key={ord.id}
                        className={`bg-[#fffdf8] rounded-3xl border-2 p-5 shadow-md flex flex-col justify-between gap-4 ${
                          isServed
                            ? 'border-emerald-500'
                            : isCooked
                              ? 'border-amber-500'
                              : 'border-red-400'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2 border-b border-amber-200/70 pb-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="px-2.5 py-1 rounded-xl bg-[#240707] text-amber-300 border border-amber-500/40 text-xs font-extrabold tabular-nums">
                                  {ord.billNo}
                                </span>
                                <span className="text-xs font-bold text-stone-400 tabular-nums">
                                  {ord.createdTime || ''}
                                </span>
                              </div>
                              <h4 className="text-xl font-extrabold text-red-950 mt-1.5 truncate">
                                {ord.customerName}
                              </h4>
                            </div>

                            <div className="flex flex-col items-end gap-1.5 shrink-0">
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-extrabold whitespace-nowrap ${
                                  isServed
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : isCooked
                                      ? 'bg-amber-100 text-amber-900 border border-amber-400'
                                      : 'bg-red-100 text-red-800 border border-red-300'
                                }`}
                              >
                                {isServed
                                  ? 'เสิร์ฟแล้ว · รอชำระเงิน'
                                  : isCooked
                                    ? `ทำอาหารเสร็จแล้ว (${doneChecks}/${totalChecks})`
                                    : `กำลังทำ (${doneChecks}/${totalChecks})`}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenKitchenEditModal(ord)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>แก้ไขบิล</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenKitchenDeleteModal(ord)}
                                  className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                  title="ลบบิลออเดอร์"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>ลบบิล</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                            {(ord.checklist || []).map((chk) => (
                              <label
                                key={chk.id}
                                className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                                  chk.done
                                    ? 'bg-emerald-50/90 border-emerald-300 text-emerald-900 line-through opacity-80'
                                    : 'bg-amber-50/40 border-amber-200 text-red-950 hover:bg-amber-100/60'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={chk.done}
                                  onChange={() =>
                                    onToggleKitchenChecklistItem(ord.id, chk.id)
                                  }
                                  className="w-5 h-5 accent-red-800 rounded cursor-pointer shrink-0"
                                />
                                <span className="text-base font-extrabold leading-snug">
                                  {chk.label}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-amber-200/70 space-y-2.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-bold text-stone-500">
                              ยอดสุทธิ ({ord.discountLabel || '0%'}):
                            </span>
                            <span className="text-lg font-extrabold text-red-950 tabular-nums">
                              {Number(ord.grandTotal || 0).toLocaleString(
                                'th-TH'
                              )}{' '}
                              ฿
                            </span>
                          </div>

                          {!isCooked && !isServed ? (
                            <button
                              type="button"
                              onClick={() => onMarkOrderCooked(ord.id)}
                              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-red-950 border border-amber-300 font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <CheckCheck className="w-5 h-5" />
                              <span>ทำอาหารเสร็จ</span>
                            </button>
                          ) : isCooked ? (
                            <button
                              type="button"
                              onClick={() => onMarkOrderServed(ord.id)}
                              className="w-full py-3.5 rounded-2xl bg-red-700 hover:bg-red-800 text-amber-100 border border-amber-400/50 font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Utensils className="w-5 h-5 text-amber-300" />
                              <span>กดเสิร์ฟ</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onMarkOrderPaid(ord.id)}
                              className="w-full py-3.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-amber-50 border border-amber-400/50 font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Banknote className="w-5 h-5 text-amber-300" />
                              <span>รับชำระเงิน</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
