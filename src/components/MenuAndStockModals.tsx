import React, { useEffect, useState } from 'react';
import {
  Banknote,
  ChefHat,
  Image as ImageIcon,
  PackagePlus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { isSafeHttpUrl } from '../data/catalogs';
import type { MenuItem, StockItem, TropicalSetMenu } from '../types';

// 1. Add / Edit Menu & Stock Recipe Modal (shared by Shop & Stock)
export const MenuAndRecipeModal: React.FC<{
  open: boolean;
  storeName: string;
  storeId: string;
  initialMode: 'shop' | 'stock';
  editingMenu: MenuItem | null;
  stockCatalog: StockItem[];
  onClose: () => void;
  onQuickAddMaterial: () => void;
  onSaveMenu: (payload: {
    id?: string;
    name: string;
    type: 'food' | 'drink';
    price: number;
    image: string;
    recipe: Record<string, number>;
  }) => void;
  onDeleteCustomMenu?: (menuId: string) => void;
}> = ({
  open,
  storeName,
  initialMode,
  editingMenu,
  stockCatalog,
  onClose,
  onQuickAddMaterial,
  onSaveMenu,
  onDeleteCustomMenu,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<'food' | 'drink'>('food');
  const [price, setPrice] = useState<string>('0');
  const [image, setImage] = useState('');
  const [recipe, setRecipe] = useState<Record<string, number>>({});
  const [matSearch, setMatSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingMenu) {
      setName(editingMenu.name || '');
      setType(editingMenu.type || 'food');
      setPrice(String(Number(editingMenu.price || 0)));
      setImage(editingMenu.image || '');
      setRecipe({ ...(editingMenu.recipe || {}) });
    } else {
      setName('');
      setType('food');
      setPrice('0');
      setImage('');
      setRecipe({});
    }
    setMatSearch('');
  }, [open, editingMenu]);

  if (!open) return null;

  const q = matSearch.trim().toLowerCase();
  const filteredCatalog = stockCatalog.filter(
    (it) =>
      !q ||
      it.name.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q)
  );

  const selectedEntries = Object.entries(recipe).filter(([, qty]) => qty > 0);
  const estimatedCost = selectedEntries.reduce((sum, [matId, qty]) => {
    const mat = stockCatalog.find((s) => s.id === matId);
    return sum + Number(mat?.price || 0) * qty;
  }, 0);

  const stepRecipeQty = (matId: string, delta: number) => {
    setRecipe((prev) => {
      const nextQty = Math.max(0, Number(prev[matId] || 0) + delta);
      const next = { ...prev };
      if (nextQty <= 0) {
        delete next[matId];
      } else {
        next[matId] = nextQty;
      }
      return next;
    });
  };

  const setRecipeQtyDirect = (matId: string, val: number) => {
    const qty = Math.max(0, Math.floor(Number(val) || 0));
    setRecipe((prev) => {
      const next = { ...prev };
      if (qty <= 0) {
        delete next[matId];
      } else {
        next[matId] = qty;
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveMenu({
      id: editingMenu?.id,
      name: name.trim(),
      type,
      price: Math.max(0, Number(price) || 0),
      image:
        image.trim() ||
        'https://placehold.co/120x120/f1f5f9/475569?text=Menu',
      recipe,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-[#fffdf8] w-full max-w-2xl rounded-3xl border-2 border-amber-500/50 p-6 sm:p-7 shadow-2xl space-y-5 my-auto">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center">
              {initialMode === 'stock' ? (
                <ChefHat className="w-5 h-5" />
              ) : (
                <UtensilsCrossed className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-red-950">
                {editingMenu
                  ? `แก้ไขเมนู: ${editingMenu.name}`
                  : initialMode === 'stock'
                    ? `เพิ่มเมนู & สูตรวัตถุดิบ (${storeName})`
                    : `เพิ่มเมนูอาหาร / เครื่องดื่ม (${storeName})`}
              </h3>
              <p className="text-xs text-stone-500">
                ซิงค์ระหว่างหน้าร้าน POS และระบบคำนวณวัตถุดิบ Stock อัตโนมัติ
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                ชื่อเมนูอาหาร / เครื่องดื่ม *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น ข้าวผัดมังกรทอง, Iced Thai Tea..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                ประเภทเมนู
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setType('food')}
                  className={`py-2.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    type === 'food'
                      ? 'bg-red-800 text-amber-200 border-amber-400'
                      : 'bg-white text-stone-700 border-amber-200'
                  }`}
                >
                  🍽️ อาหาร
                </button>
                <button
                  type="button"
                  onClick={() => setType('drink')}
                  className={`py-2.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    type === 'drink'
                      ? 'bg-red-800 text-amber-200 border-amber-400'
                      : 'bg-white text-stone-700 border-amber-200'
                  }`}
                >
                  🍹 เครื่องดื่ม
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                กำหนดราคาขายหน้าร้าน (฿ / ชิ้น)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-extrabold text-emerald-700 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                ลิงก์รูปภาพเมนู (ถ้าไม่ใส่จะใช้รูปเริ่มต้น)
              </label>
              <input
                type="url"
                maxLength={500}
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          {/* Recipe Builder */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  วัตถุดิบในการทำเมนูนี้ (ต่อ 1 จาน/แก้ว)
                </h4>
                <p className="text-[11px] text-slate-500">
                  เลือกจำนวนวัตถุดิบที่ใช้ เพื่อคำนวณยอดเบิก Stock อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={onQuickAddMaterial}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>+ เพิ่มวัตถุดิบใหม่</span>
              </button>
            </div>

            {selectedEntries.length > 0 && (
              <div className="bg-white rounded-xl border border-amber-200 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-slate-800">
                    วัตถุดิบที่เลือก ({selectedEntries.length} รายการ)
                  </span>
                  <span className="font-extrabold text-amber-700">
                    ต้นทุนวัตถุดิบ/จาน: {estimatedCost.toLocaleString('th-TH')} ฿
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedEntries.map(([matId, qty]) => {
                    const mat = stockCatalog.find((s) => s.id === matId);
                    return (
                      <span
                        key={matId}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-slate-800"
                      >
                        <span>
                          {mat ? `${mat.icon} ${mat.name}` : matId} ×{qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRecipeQtyDirect(matId, 0)}
                          className="text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={matSearch}
                onChange={(e) => setMatSearch(e.target.value)}
                placeholder="ค้นหาวัตถุดิบในคลัง..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs font-semibold focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {filteredCatalog.map((mat) => {
                const qty = Number(recipe[mat.id] || 0);
                return (
                  <div
                    key={mat.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border bg-white ${
                      qty > 0 ? 'border-slate-900 ring-1 ring-slate-900/10' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">{mat.icon}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {mat.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {mat.price.toLocaleString('th-TH')} ฿ · {mat.category}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => stepRecipeQty(mat.id, -1)}
                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-extrabold cursor-pointer"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="0"
                        value={qty}
                        onChange={(e) =>
                          setRecipeQtyDirect(mat.id, Number(e.target.value))
                        }
                        className="w-10 text-center rounded-lg border border-slate-200 py-1 text-xs font-extrabold"
                      />
                      <button
                        type="button"
                        onClick={() => stepRecipeQty(mat.id, 1)}
                        className="w-7 h-7 rounded-lg bg-red-800 text-amber-200 text-xs font-extrabold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingMenu?.isCustom && onDeleteCustomMenu ? (
              <button
                type="button"
                onClick={() => onDeleteCustomMenu(editingMenu.id)}
                className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>ลบเมนูนี้</span>
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                {editingMenu ? 'บันทึกการแก้ไขเมนู' : 'บันทึกเพิ่มเมนู'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// 2. Add / Edit Set Menu Modal (Shop)
export const SetMenuEditorModal: React.FC<{
  open: boolean;
  storeName: string;
  storeMenus: MenuItem[];
  editingSet: TropicalSetMenu | null;
  onClose: () => void;
  onSaveSet: (payload: {
    id?: string;
    code: string;
    name: string;
    price: number;
    image?: string;
    items: { name: string; qty: number }[];
  }) => void;
  onDeleteCustomSet?: (setId: string) => void;
}> = ({
  open,
  storeName,
  storeMenus,
  editingSet,
  onClose,
  onSaveSet,
  onDeleteCustomSet,
}) => {
  const [code, setCode] = useState('SET 01');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('5000');
  const [image, setImage] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);
  const [items, setItems] = useState<{ name: string; qty: number }[]>([]);
  const [customItemName, setCustomItemName] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingSet) {
      setCode(editingSet.code || 'SET');
      setName(editingSet.name || '');
      setPrice(String(Number(editingSet.price || 0)));
      setImage(editingSet.image || '');
      setItems(structuredClone(editingSet.items || []));
    } else {
      setCode('SET PRO');
      setName('');
      setPrice('5000');
      setImage('');
      setItems([]);
    }
    setPreviewFailed(false);
    setCustomItemName('');
  }, [open, editingSet]);

  if (!open) return null;

  const trimmedImage = image.trim();
  const hasValidPreview = Boolean(trimmedImage && isSafeHttpUrl(trimmedImage) && !previewFailed);

  const addItemToSet = (itemName: string) => {
    const clean = itemName.trim();
    if (!clean) return;
    setItems((prev) => {
      const idx = prev.findIndex(
        (it) => it.name.trim().toLowerCase() === clean.toLowerCase()
      );
      if (idx >= 0) {
        return prev.map((it, i) =>
          i === idx ? { ...it, qty: it.qty + 1 } : it
        );
      }
      return [...prev, { name: clean, qty: 1 }];
    });
  };

  const stepSetItemQty = (index: number, delta: number) => {
    setItems((prev) =>
      prev
        .map((it, i) => (i === index ? { ...it, qty: it.qty + delta } : it))
        .filter((it) => it.qty > 0)
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || items.length === 0) return;
    onSaveSet({
      id: editingSet?.id,
      code: code.trim(),
      name: name.trim(),
      price: Math.max(0, Number(price) || 0),
      image: trimmedImage,
      items,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-[#fffdf8] w-full max-w-xl rounded-3xl border-2 border-amber-500/50 p-6 sm:p-7 shadow-2xl space-y-5 my-auto">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#2c0909] text-amber-300 border border-amber-400/50 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-red-950">
                {editingSet
                  ? `แก้ไขเมนูเซ็ท: ${editingSet.name}`
                  : `เพิ่มเมนูเซ็ท (${storeName})`}
              </h3>
              <p className="text-xs text-stone-500">
                จัดชุดเมนูโปรโมชั่นพร้อมกำหนดราคาเซ็ทสำหรับหน้าร้าน
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                รหัสเซ็ต *
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SET 01"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-extrabold text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                ชื่อเมนูเซ็ท *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น Party Combo Set..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ราคาเซ็ท (฿ / LSD) *
            </label>
            <input
              type="number"
              required
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-extrabold text-purple-700 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ลิงก์รูปภาพเมนูเซ็ท (https://... ถ้าไม่ใส่จะใช้รูปเริ่มต้น)
            </label>
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl border border-amber-200 bg-[#240707] overflow-hidden flex items-center justify-center shrink-0">
                {hasValidPreview ? (
                  <img
                    src={trimmedImage}
                    alt={name || 'Set preview'}
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-amber-300/80" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <input
                  type="url"
                  maxLength={500}
                  value={image}
                  onChange={(e) => {
                    setImage(e.target.value);
                    setPreviewFailed(false);
                  }}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-900"
                />
                {trimmedImage && !isSafeHttpUrl(trimmedImage) && (
                  <p className="text-[11px] font-bold text-rose-600">
                    ลิงก์รูปภาพต้องขึ้นต้นด้วย https:// หรือ http://
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <label className="block text-xs font-extrabold text-slate-800">
              เลือกรายการอาหาร/เครื่องดื่มในเซ็ต (อย่างน้อย 1 รายการ)
            </label>
            {storeMenus.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {storeMenus.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => addItemToSet(m.name)}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-900 hover:text-white border border-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customItemName}
                onChange={(e) => setCustomItemName(e.target.value)}
                placeholder="หรือพิมพ์ชื่อรายการเพิ่มเติม..."
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  addItemToSet(customItemName);
                  setCustomItemName('');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                เพิ่มลงเซ็ต
              </button>
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {items.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3">
                  กดเลือกเมนูด้านบนเพื่อจัดเข้าเซ็ต
                </p>
              ) : (
                items.map((it, idx) => (
                  <div
                    key={`${it.name}-${idx}`}
                    className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  >
                    <span className="font-bold text-slate-900">{it.name}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => stepSetItemQty(idx, -1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-extrabold">
                        {it.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => stepSetItemQty(idx, 1)}
                        className="w-6 h-6 rounded-lg bg-red-800 text-amber-200 font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingSet?.isCustom && onDeleteCustomSet ? (
              <button
                type="button"
                onClick={() => onDeleteCustomSet(editingSet.id)}
                className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>ลบเซ็ตนี้</span>
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2 ml-auto">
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
                {editingSet ? 'บันทึกการแก้ไขเซ็ต' : 'บันทึกเมนูเซ็ท'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// 3. Batch Menu & Set Price Editor Modal (Shop)
export const MenuPricingModal: React.FC<{
  open: boolean;
  storeName: string;
  menus: MenuItem[];
  setMenus: TropicalSetMenu[];
  onClose: () => void;
  onSavePrices: (nextOverrides: Record<string, number>) => void;
}> = ({ open, storeName, menus, setMenus, onClose, onSavePrices }) => {
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const init: Record<string, string> = {};
    menus.forEach((m) => {
      init[m.id] = String(Number(m.price || 0));
    });
    setMenus.forEach((s) => {
      init[s.id] = String(Number(s.price || 0));
    });
    setDraftPrices(init);
  }, [open, menus, setMenus]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed: Record<string, number> = {};
    Object.entries(draftPrices).forEach(([id, val]) => {
      parsed[id] = Math.max(0, Math.round(Number(val) || 0));
    });
    onSavePrices(parsed);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-[#fffdf8] w-full max-w-2xl rounded-3xl border-2 border-amber-500/50 p-6 sm:p-7 shadow-2xl space-y-5 my-auto">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-red-950 flex items-center justify-center">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-red-950">
                กำหนดราคาอาหาร & เมนูเซ็ท ({storeName})
              </h3>
              <p className="text-xs text-stone-500">
                ตั้งราคาเริ่มต้นของแต่ละเมนู เมื่อกดเพิ่มลงบิลระบบจะดึงราคานี้ให้อัตโนมัติ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="max-h-[55vh] overflow-y-auto space-y-4 pr-1">
            {setMenus.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-red-800">
                  เมนูเซ็ท ({setMenus.length})
                </h4>
                <div className="space-y-2">
                  {setMenus.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-amber-300 bg-amber-50/50"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-red-950">
                          {s.code} · {s.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {s.summary}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min="0"
                          value={draftPrices[s.id] ?? '0'}
                          onChange={(e) =>
                            setDraftPrices((prev) => ({
                              ...prev,
                              [s.id]: e.target.value,
                            }))
                          }
                          className="w-28 text-right rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-extrabold text-slate-900"
                        />
                        <span className="text-xs font-bold text-slate-500">
                          ฿
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                เมนูอาหาร & เครื่องดื่ม ({menus.length})
              </h4>
              {menus.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6 border border-dashed border-slate-200 rounded-2xl">
                  ยังไม่มีรายการเมนูในร้านนี้
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {menus.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-2xl border border-slate-200 bg-slate-50/60"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={m.image}
                          alt={m.name}
                          className="w-10 h-10 rounded-xl object-cover bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {m.name}
                          </p>
                          <span className="text-[10px] font-bold text-slate-400">
                            {m.type === 'drink' ? 'เครื่องดื่ม' : 'อาหาร'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min="0"
                          value={draftPrices[m.id] ?? '0'}
                          onChange={(e) =>
                            setDraftPrices((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                          className="w-24 text-right rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-emerald-700"
                        />
                        <span className="text-[11px] font-bold text-slate-400">
                          ฿
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-amber-200/70">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs sm:text-sm font-extrabold cursor-pointer"
            >
              บันทึกราคาทั้งหมด
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 4. Add / Edit Raw Material Modal (Stock)
const PRESET_ICONS = [
  '🥩', '🐟', '🍗', '🦐', '🥚', '🧀',
  '🥬', '🍅', '🧄', '🧅', '🌶️', '🥔',
  '🍚', '🍜', '🍞', '🧈', '🧂', '🍯',
  '🍷', '🍹', '☕', '🧊', '🔧', '⚙️',
];

const PRESET_CATEGORIES = [
  'เนื้อสัตว์',
  'ผัก',
  'ไวน์',
  'เครื่องปรุง / ซอส',
  'แป้ง & เบเกอรี่',
  'เครื่องดื่ม',
  'อะไหล่ซ่อมบำรุง',
];

export const StockMaterialModal: React.FC<{
  open: boolean;
  storeId: string;
  storeName: string;
  editingItem: StockItem | null;
  onClose: () => void;
  onSaveMaterial: (payload: {
    id?: string;
    storeId: string;
    name: string;
    price: number;
    category: string;
    icon: string;
  }) => void;
  onDeleteCustomMaterial?: (itemId: string) => void;
}> = ({
  open,
  storeId,
  storeName,
  editingItem,
  onClose,
  onSaveMaterial,
  onDeleteCustomMaterial,
}) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('60');
  const [category, setCategory] = useState('เนื้อสัตว์');
  const [icon, setIcon] = useState('🥩');
  const [scope, setScope] = useState<string>('restaurant_all');

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setName(editingItem.name || '');
      setPrice(String(Number(editingItem.price || 0)));
      setCategory(editingItem.category || 'อื่นๆ');
      setIcon(editingItem.icon || '📦');
      setScope(editingItem.storeId || storeId);
    } else {
      setName('');
      setPrice(storeId === 'ls_customs' ? '500' : '60');
      setCategory(storeId === 'ls_customs' ? 'อะไหล่ซ่อมบำรุง' : 'เนื้อสัตว์');
      setIcon(storeId === 'ls_customs' ? '🔧' : '🥩');
      setScope(storeId === 'ls_customs' ? 'ls_customs' : 'restaurant_all');
    }
  }, [open, editingItem, storeId]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !category.trim()) return;
    onSaveMaterial({
      id: editingItem?.id,
      storeId: scope || storeId,
      name: name.trim(),
      price: Math.max(0, Number(price) || 0),
      category: category.trim(),
      icon: icon.trim() || '📦',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-[#fffdf8] w-full max-w-lg rounded-3xl border-2 border-amber-500/50 p-6 sm:p-7 shadow-2xl space-y-5 my-auto">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-red-950 flex items-center justify-center">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-red-950">
                {editingItem
                  ? `แก้ไขวัตถุดิบ: ${editingItem.name}`
                  : 'เพิ่มวัตถุดิบ / รายการเบิก Stock ใหม่'}
              </h3>
              <p className="text-xs text-stone-500">
                สามารถนำไปเลือกเบิกซื้อและใช้จัดสูตรเมนูอาหารได้ทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                ชื่อวัตถุดิบ *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น Wagyu Beef, Cheese, ซอสพริกไทยดำ..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                ราคา / ชิ้น (฿) *
              </label>
              <input
                type="number"
                required
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-extrabold text-amber-700 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              หมวดหมู่ *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-900 mb-2 focus:outline-none focus:border-slate-900"
            />
            <div className="flex flex-wrap gap-1.5">
              {PRESET_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    category === cat
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ไอคอนวัตถุดิบ
            </label>
            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                maxLength={10}
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="w-16 text-center text-xl rounded-xl border border-slate-200 py-1.5"
              />
              <span className="text-xs text-slate-400">
                เลือกจากไอคอนด้านล่างหรือพิมพ์อิโมจิเอง
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={`w-8 h-8 rounded-lg text-base flex items-center justify-center border cursor-pointer ${
                    icon === ic
                      ? 'bg-amber-100 border-amber-500'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          {storeId !== 'ls_customs' && !editingItem && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                การแสดงผลในร้านค้า
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope('restaurant_all')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    scope === 'restaurant_all'
                      ? 'bg-red-800 text-amber-200 border-amber-400'
                      : 'bg-white text-stone-700 border-amber-200'
                  }`}
                >
                  ใช้กับร้านอาหารทุกร้าน
                </button>
                <button
                  type="button"
                  onClick={() => setScope(storeId)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    scope === storeId
                      ? 'bg-red-800 text-amber-200 border-amber-400'
                      : 'bg-white text-stone-700 border-amber-200'
                  }`}
                >
                  เฉพาะร้าน {storeName}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingItem?.isCustom && onDeleteCustomMaterial ? (
              <button
                type="button"
                onClick={() => onDeleteCustomMaterial(editingItem.id)}
                className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>ลบวัตถุดิบนี้</span>
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-red-950 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                {editingItem ? 'บันทึกการแก้ไข' : 'บันทึกเพิ่มวัตถุดิบ'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
