import React, { useEffect, useState } from 'react';
import {
  Crown,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BAG_UNIT_PRICE,
  MEMBER_TIERS,
  POS_MEMBER_MENUS,
  getMemberDaysRemaining,
  isMemberPosCartItem,
  isSafeHttpUrl,
} from '../data/catalogs';
import type {
  Member,
  MenuItem,
  ShopCartItem,
  ShopOrder,
  TropicalSetMenu,
} from '../types';

export interface KitchenOrderEditPayload {
  customerName: string;
  memberId: string;
  items: ShopCartItem[];
  discountPercent: number;
  discountLabel: string;
  subtotal: number;
  discountAmount: number;
  grandTotal: number;
  bagCount: number;
  bagCost: number;
}

export const KitchenEditOrderModal: React.FC<{
  open: boolean;
  order: ShopOrder | null;
  storeMenus: MenuItem[];
  storeSetMenus: TropicalSetMenu[];
  members: Member[];
  onClose: () => void;
  onSaveEdit: (orderId: number, payload: KitchenOrderEditPayload) => void;
}> = ({
  open,
  order,
  storeMenus,
  storeSetMenus,
  members,
  onClose,
  onSaveEdit,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [memberId, setMemberId] = useState('');
  const [items, setItems] = useState<ShopCartItem[]>([]);
  const [discountPreset, setDiscountPreset] = useState('none');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [staffPercent, setStaffPercent] = useState(20);
  const [showMemberList, setShowMemberList] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [showAddMenuSection, setShowAddMenuSection] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [bagCount, setBagCount] = useState(0);

  useEffect(() => {
    if (!open || !order) return;
    setCustomerName(order.customerName || '');
    setMemberId(String(order.memberId || ''));
    setItems(structuredClone(order.items || []));
    setBagCount(Math.max(0, Number(order.bagCount || 0)));
    const pct = Number(order.discountPercent || 0);
    setDiscountPercent(pct);
    const lbl = String(order.discountLabel || '');
    if (lbl.includes('พนักงาน')) {
      setDiscountPreset('staff');
      setStaffPercent(pct || 20);
    } else if (order.memberId) {
      setDiscountPreset('member');
    } else if (pct === 10) {
      setDiscountPreset('wang10');
    } else if (pct === 15) {
      setDiscountPreset('wang15');
    } else if (pct === 20) {
      setDiscountPreset('wang20');
    } else if (pct === 25) {
      setDiscountPreset('wang25');
    } else if (pct === 30) {
      setDiscountPreset('wang30');
    } else {
      setDiscountPreset('none');
    }
    setShowMemberList(false);
    setMemberSearch('');
    setShowAddMenuSection(false);
    setMenuSearch('');
  }, [open, order]);

  if (!open || !order) return null;

  const selectedMember = (members || []).find(
    (m) => String(m.id) === String(memberId)
  );
  const selectedMemberTier = selectedMember
    ? MEMBER_TIERS.find((t) => t.id === selectedMember.tier) || MEMBER_TIERS[0]
    : null;

  const foodSubtotal = items.reduce(
    (sum, item) =>
      isMemberPosCartItem(item)
        ? sum
        : sum + Number(item.unitPrice || 0) * Number(item.qty || 0),
    0
  );
  const memberSubtotal = items.reduce(
    (sum, item) =>
      isMemberPosCartItem(item)
        ? sum + Number(item.unitPrice || 0) * Number(item.qty || 0)
        : sum,
    0
  );
  const subtotal = foodSubtotal + memberSubtotal;
  const discountAmount = Math.round(foodSubtotal * (discountPercent / 100));
  const safeBagCount = Math.max(0, Math.min(10000, Math.floor(Number(bagCount || 0))));
  const bagFee = safeBagCount * BAG_UNIT_PRICE;
  const posStoreTotal = Math.max(0, foodSubtotal - discountAmount) + bagFee;
  const grandTotal = posStoreTotal + memberSubtotal;

  const stepItemQty = (uid: number, delta: number) => {
    setItems((prev) =>
      prev
        .map((c) => (c.uid === uid ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const removeItemRow = (uid: number) => {
    setItems((prev) => prev.filter((c) => c.uid !== uid));
  };

  const updateItemPrice = (uid: number, newPrice: number) => {
    setItems((prev) =>
      prev.map((c) =>
        c.uid === uid ? { ...c, unitPrice: Math.max(0, Number(newPrice) || 0) } : c
      )
    );
  };

  const addMenuToBill = (m: Pick<MenuItem, 'id' | 'name' | 'image' | 'price'>) => {
    setItems((prev) => {
      const idx = prev.findIndex((c) => c.menuId === m.id && !c.isSet);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          uid: Date.now() + Math.floor(Math.random() * 10000),
          menuId: m.id,
          name: m.name,
          image: m.image,
          qty: 1,
          unitPrice: Math.max(0, Number(m.price || 0)),
          isSet: false,
          subItems: [{ name: m.name, qty: 1 }],
        },
      ];
    });
  };

  const addSetToBill = (s: TropicalSetMenu) => {
    setItems((prev) => {
      const idx = prev.findIndex((c) => c.isSet && c.menuId === s.id);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + 1 } : c));
      }
      const setImage =
        s.image && isSafeHttpUrl(s.image)
          ? s.image
          : 'https://i.postimg.cc/MZhryJfC/image.png';
      return [
        ...prev,
        {
          uid: Date.now() + Math.floor(Math.random() * 10000),
          menuId: s.id,
          name: `${s.code} - ${s.name}`,
          image: setImage,
          qty: 1,
          unitPrice: Math.max(0, Number(s.price || 0)),
          isSet: true,
          subItems: structuredClone(s.items || []),
        },
      ];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    const discountLabel =
      discountPreset === 'staff'
        ? `ส่วนลดพนักงาน ${discountPercent}%`
        : `${discountPercent}%`;
    const safeBagCount = Math.max(0, Math.min(10000, Math.floor(Number(bagCount || 0))));
    onSaveEdit(order.id, {
      customerName: customerName.trim() || 'ลูกค้าทั่วไป',
      memberId,
      items,
      discountPercent,
      discountLabel,
      subtotal,
      discountAmount,
      grandTotal,
      bagCount: safeBagCount,
      bagCost: safeBagCount * BAG_UNIT_PRICE,
    });
  };

  const mq = memberSearch.trim().toLowerCase();
  const filteredMembers = (members || []).filter(
    (m) =>
      !mq ||
      String(m.name || '').toLowerCase().includes(mq) ||
      String(m.code || '').toLowerCase().includes(mq) ||
      String(m.tier || '').toLowerCase().includes(mq)
  );

  const menuQ = menuSearch.trim().toLowerCase();
  const filteredMenus = (storeMenus || []).filter(
    (m) => !menuQ || m.name.toLowerCase().includes(menuQ)
  );
  const filteredSetMenus = (storeSetMenus || []).filter(
    (s) =>
      !s.isCustomWelcomeSet &&
      (!menuQ ||
        s.name.toLowerCase().includes(menuQ) ||
        s.code.toLowerCase().includes(menuQ))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-[#fffdf8] w-full max-w-2xl rounded-3xl border-2 border-amber-500/60 p-6 sm:p-7 shadow-2xl space-y-5 my-auto">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center shrink-0">
              <Pencil className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg sm:text-xl font-extrabold text-red-950">
                  แก้ไขบิลออเดอร์ {order.billNo}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-extrabold">
                  {order.storeName}
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                แก้ไขชื่อลูกค้า รายการอาหาร จำนวน ราคา หรือส่วนลด แล้วบันทึกกลับเข้าครัวทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Name & Quick Member Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-red-950">
              ชื่อลูกค้า / โต๊ะ
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="ระบุชื่อลูกค้า หรือ โต๊ะ..."
                className="flex-1 rounded-xl border border-amber-300/80 bg-white px-3.5 py-2.5 text-sm font-bold text-stone-900 focus:outline-none focus:border-red-800"
              />
              <button
                type="button"
                onClick={() => setShowMemberList((v) => !v)}
                className="px-4 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Crown className="w-4 h-4 text-amber-300" />
                <span>{showMemberList ? 'ซ่อนสมาชิก' : 'เลือกสมาชิก'}</span>
              </button>
            </div>

            {selectedMember && selectedMemberTier && (
              <div
                className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 text-xs ${selectedMemberTier.pickerCardBg}`}
              >
                <span
                  className={`px-2.5 py-0.5 rounded-lg font-extrabold truncate ${selectedMemberTier.nameBg}`}
                >
                  👑 {selectedMember.name} · {selectedMemberTier.label} (
                  {selectedMemberTier.discount}%)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMemberId('');
                    if (discountPreset === 'member') {
                      setDiscountPreset('none');
                      setDiscountPercent(0);
                    }
                  }}
                  className="text-[11px] font-extrabold underline cursor-pointer shrink-0"
                >
                  เอาสิทธิ์ออก
                </button>
              </div>
            )}

            {showMemberList && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/40 p-3 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="ค้นหาชื่อหรือระดับบัตรสมาชิก..."
                    className="w-full rounded-xl border border-amber-200 bg-white pl-8 pr-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-red-700"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {filteredMembers.map((m) => {
                    const t =
                      MEMBER_TIERS.find((x) => x.id === m.tier) || MEMBER_TIERS[0];
                    const daysLeft = getMemberDaysRemaining(m.expiresAt);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setCustomerName(m.name);
                          setMemberId(String(m.id));
                          if (daysLeft >= 0) {
                            setDiscountPreset('member');
                            setDiscountPercent(t.discount);
                          } else if (discountPreset === 'member') {
                            setDiscountPreset('none');
                            setDiscountPercent(0);
                          }
                          setShowMemberList(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer ${t.pickerCardBg}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded font-extrabold truncate ${t.nameBg}`}
                          >
                            {m.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${t.badgeBg}`}
                          >
                            {t.id} {t.discount}%
                          </span>
                        </div>
                        <span className="text-[10px] font-bold shrink-0">
                          {daysLeft < 0 ? 'หมดอายุ' : `เหลือ ${daysLeft} วัน`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Items in Bill */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-red-950">
                รายการอาหารในบิล ({items.length} รายการ)
              </span>
              <button
                type="button"
                onClick={() => setShowAddMenuSection((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddMenuSection ? 'ซ่อนเมนูเพิ่ม' : 'เพิ่มเมนูเข้าบิล'}</span>
              </button>
            </div>

            {showAddMenuSection && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/50 p-3 space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="ค้นหาเมนูหรือชุดเซ็ตของร้านนี้..."
                    className="w-full rounded-xl border border-amber-200 bg-white pl-8 pr-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-red-700"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto flex flex-wrap gap-1.5">
                  {POS_MEMBER_MENUS.map((mm) => (
                    <button
                      key={mm.id}
                      type="button"
                      onClick={() =>
                        addMenuToBill({
                          id: mm.id,
                          name: mm.name,
                          image: 'https://i.postimg.cc/MZhryJfC/image.png',
                          price: mm.price,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-[#240707] hover:bg-red-900 text-amber-300 border border-amber-400/50 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Crown className="w-3 h-3 text-amber-400" />
                      <span>
                        {mm.name} ({mm.price.toLocaleString('th-TH')} ฿)
                      </span>
                    </button>
                  ))}
                  {filteredSetMenus.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => addSetToBill(s)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#2c0909] hover:bg-red-800 text-amber-200 border border-amber-500/40 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>
                        {s.code} {s.name} ({Number(s.price || 0).toLocaleString('th-TH')} ฿)
                      </span>
                    </button>
                  ))}
                  {filteredMenus.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => addMenuToBill(m)}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-red-800 hover:text-amber-100 border border-amber-300 text-stone-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>
                        {m.name} ({Number(m.price || 0).toLocaleString('th-TH')} ฿)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {items.length === 0 ? (
                <div className="py-8 text-center text-xs font-bold text-red-700 border border-dashed border-red-300 rounded-2xl bg-red-50/50">
                  กรุณามีรายการอาหารอย่างน้อย 1 รายการในบิล (กดปุ่ม &quot;เพิ่มเมนูเข้าบิล&quot; ด้านบน)
                </div>
              ) : (
                items.map((row) => (
                  <div
                    key={row.uid}
                    className="p-3 rounded-2xl border border-amber-200 bg-white flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-extrabold text-stone-900 truncate">
                        {row.name}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] text-stone-500">ราคา/หน่วย:</span>
                        <input
                          type="number"
                          min="0"
                          value={Number(row.unitPrice || 0)}
                          onChange={(e) =>
                            updateItemPrice(row.uid, Number(e.target.value))
                          }
                          className="w-24 text-right rounded-lg border border-amber-200 bg-amber-50/40 px-2 py-1 text-xs font-extrabold text-red-900 tabular-nums"
                        />
                        <span className="text-[11px] font-bold text-stone-500">฿</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => stepItemQty(row.uid, -1)}
                        className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 border border-stone-200 font-extrabold text-xs cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-7 text-center text-xs font-extrabold tabular-nums">
                        {row.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => stepItemQty(row.uid, 1)}
                        className="w-7 h-7 rounded-lg bg-red-800 hover:bg-red-900 text-amber-200 font-extrabold text-xs cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItemRow(row.uid)}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50 ml-1 cursor-pointer"
                        title="ลบรายการนี้"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Discount Controls */}
          <div className="pt-2 border-t border-amber-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-red-950">ส่วนลด</span>
              <span className="font-extrabold text-amber-700">
                {discountPercent > 0 ? `ลด ${discountPercent}%` : 'ไม่ลด (0%)'}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {[
                { id: 'none', label: '0%', pct: 0 },
                { id: 'wang10', label: '10%', pct: 10 },
                { id: 'wang15', label: '15%', pct: 15 },
                { id: 'wang20', label: '20%', pct: 20 },
                { id: 'wang25', label: '25%', pct: 25 },
                { id: 'wang30', label: '30%', pct: 30 },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDiscountPreset(opt.id);
                    setDiscountPercent(opt.pct);
                  }}
                  className={`py-1.5 px-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    discountPreset === opt.id
                      ? 'bg-red-800 text-amber-200 border-amber-400'
                      : 'bg-white text-stone-700 border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDiscountPreset('staff');
                  setDiscountPercent(staffPercent);
                }}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                  discountPreset === 'staff'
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
                  value={staffPercent}
                  onChange={(e) => {
                    const num = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                    setStaffPercent(num);
                    if (discountPreset === 'staff') setDiscountPercent(num);
                  }}
                  className="w-full rounded-xl border border-amber-200 px-2 py-1.5 text-xs font-extrabold text-center tabular-nums"
                />
                <span className="text-xs font-bold text-stone-500">%</span>
              </div>
            </div>
          </div>

          {/* Bag Control */}
          <div className="pt-2 border-t border-amber-200/80">
            <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-red-950">
                  🛍️ ถุง (ใบละ {BAG_UNIT_PRICE})
                </p>
                <p className="text-[11px] text-stone-500">
                  รวมยอดค่าถุงเข้าบิล (ส่วนลดคิดเฉพาะค่าอาหาร ไม่ลดถุง) และบันทึกเป็นต้นทุนถุงในงบ
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBagCount((c) => Math.max(0, c - 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-amber-300 font-extrabold text-xs cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  min="0"
                  max="10000"
                  value={bagCount}
                  onChange={(e) =>
                    setBagCount(Math.max(0, Math.min(10000, Math.floor(Number(e.target.value) || 0))))
                  }
                  className="w-16 text-center rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-extrabold text-red-950 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setBagCount((c) => Math.min(10000, c + 1))}
                  className="w-7 h-7 rounded-lg bg-red-800 text-amber-200 font-extrabold text-xs cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Summary Box */}
          <div className="rounded-2xl bg-[#240707] text-amber-50 border border-amber-500/40 p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-amber-200/80">
              <span>ยอดอาหาร / เซ็ท (ก่อนลด)</span>
              <span className="font-bold tabular-nums">
                {foodSubtotal.toLocaleString('th-TH')} ฿
              </span>
            </div>
            <div className="flex justify-between text-rose-300">
              <span>ส่วนลดเฉพาะค่าอาหาร ({discountPercent}%)</span>
              <span className="font-bold tabular-nums">
                -{discountAmount.toLocaleString('th-TH')} ฿
              </span>
            </div>
            {safeBagCount > 0 && (
              <div className="flex justify-between text-amber-200">
                <span>ถุง (ใบละ {BAG_UNIT_PRICE}) × {safeBagCount} ใบ</span>
                <span className="font-bold tabular-nums">
                  +{bagFee.toLocaleString('th-TH')} ฿
                </span>
              </div>
            )}
            {memberSubtotal > 0 && (
              <div className="flex justify-between text-amber-300">
                <span>ยอด Member (ไม่ลด · ไม่รวม POS ร้าน)</span>
                <span className="font-bold tabular-nums">
                  +{memberSubtotal.toLocaleString('th-TH')} ฿
                </span>
              </div>
            )}
            <div className="flex justify-between items-center pt-2 border-t border-amber-500/30">
              <span className="font-extrabold text-sm text-amber-200">
                ยอดรวมสุทธิในบิล
              </span>
              <span className="font-extrabold text-xl text-amber-400 tabular-nums">
                {grandTotal.toLocaleString('th-TH')} ฿
              </span>
            </div>
            {memberSubtotal > 0 && (
              <div className="flex justify-between items-center pt-1.5 border-t border-amber-500/20 text-[11px] text-emerald-300">
                <span>ยอดนับเข้า POS ร้าน &amp; Quest</span>
                <span className="font-extrabold tabular-nums">
                  {posStoreTotal.toLocaleString('th-TH')} ฿
                </span>
              </div>
            )}
            {safeBagCount > 0 && (
              <div className="flex justify-between items-center pt-1.5 border-t border-amber-500/20 text-[11px] text-amber-300/90">
                <span>ต้นทุนถุง ({safeBagCount} ใบ · บันทึกค่าใช้จ่ายร้าน)</span>
                <span className="font-bold tabular-nums">
                  -{bagFee.toLocaleString('th-TH')} ฿
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={items.length === 0}
              className="px-6 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-50 text-amber-200 border border-amber-400/50 text-xs sm:text-sm font-extrabold cursor-pointer"
            >
              บันทึกการแก้ไขบิล
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const KitchenDeleteOrderModal: React.FC<{
  open: boolean;
  order: ShopOrder | null;
  isFullAdmin: boolean;
  onClose: () => void;
  onConfirmDelete: (orderId: number) => void;
}> = ({ open, order, isFullAdmin, onClose, onConfirmDelete }) => {
  if (!open || !order) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
      <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-red-400 p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-700 border border-red-200 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-red-950">
                {isFullAdmin
                  ? 'ยืนยันการลบบิลออเดอร์ในครัว'
                  : 'แจ้งขอลบบิลออเดอร์ POS (ส่งให้ Admin)'}
              </h3>
              <p className="text-xs text-stone-500">
                {isFullAdmin
                  ? 'ออเดอร์นี้จะถูกลบออกจากคิวครัวและระบบ POS ทันที'
                  : 'ระบบจะส่งแจ้งเตือนไปยังกระดิ่ง Admin เพื่ออนุมัติลบบิลนี้'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-red-50/60 border border-red-200 p-4 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-stone-500">เลขบิล:</span>
            <span className="font-extrabold text-red-950">{order.billNo}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">ร้านค้า:</span>
            <span className="font-bold text-stone-800">{order.storeName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">ลูกค้า:</span>
            <span className="font-bold text-stone-800">{order.customerName}</span>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-red-200">
            <span className="font-bold text-stone-600">ยอดรวม:</span>
            <span className="font-extrabold text-red-700 text-sm tabular-nums">
              {Number(order.grandTotal || 0).toLocaleString('th-TH')} ฿
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => onConfirmDelete(order.id)}
            className="px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-amber-100 border border-amber-400/50 text-xs font-extrabold cursor-pointer"
          >
            {isFullAdmin ? 'ยืนยันลบบิล' : 'ส่งคำขอลบบิลให้ Admin'}
          </button>
        </div>
      </div>
    </div>
  );
};
