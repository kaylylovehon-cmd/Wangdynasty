import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crown,
  Lock,
  ScanLine,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  MEMBER_TIERS,
  STORE_MENUS,
  getMemberDaysRemaining,
} from '../data/catalogs';
import type { Member, StaffUser, StockLog } from '../types';

// 1. Login Modal
export const LoginModal: React.FC<{
  open: boolean;
  users: StaffUser[];
  initialValue: string;
  onClose: () => void;
  onSubmitName: (userName: string) => void;
}> = ({ open, users, initialValue, onClose, onSubmitName }) => {
  const [searchText, setSearchText] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSearchText(initialValue);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open, initialValue]);

  if (!open) return null;

  const q = searchText.trim().toLowerCase();
  const sorted = [...(users || [])]
    .sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), 'en', {
        sensitivity: 'base',
      })
    )
    .filter((u) => !q || String(u.name || '').toLowerCase().includes(q));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const exactMatch = (users || []).find(
      (u) => String(u.name || '').trim().toLowerCase() === q
    );
    if (exactMatch) {
      onSubmitName(exactMatch.name);
      return;
    }
    if (sorted.length === 1) {
      onSubmitName(sorted[0].name);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
      <div className="bg-[#fffdf8] w-full max-w-lg rounded-3xl border-2 border-amber-500/50 p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="https://i.postimg.cc/MZhryJfC/image.png"
              alt="Logo"
              className="w-11 h-11 object-contain"
            />
            <div>
              <h3 className="text-xl font-extrabold text-red-950">
                เข้าสู่ระบบ Wangdynasty
              </h3>
              <p className="text-xs text-stone-500">
                ต้องเลือกชื่อพนักงานที่มีอยู่ในระบบเท่านั้น (เรียง A-Z)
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
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-red-900/70 mb-2">
              ค้นหาและเลือกรายชื่อพนักงานในระบบ *
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="พิมพ์ค้นหาชื่อพนักงานที่มีในระบบ..."
                className="w-full rounded-2xl border border-amber-300 bg-white pl-10 pr-4 py-3 text-base font-bold text-stone-900 focus:outline-none focus:border-red-800"
              />
            </div>

            <div className="mt-2.5 max-h-64 overflow-y-auto rounded-2xl border border-amber-200 divide-y divide-amber-100 bg-amber-50/30">
              {sorted.length === 0 ? (
                <div className="p-5 text-center text-sm font-semibold text-stone-500">
                  ไม่พบรายชื่อในระบบ — ต้องเลือกจากรายชื่อที่มีอยู่เท่านั้น (หากยังไม่มีชื่อ กรุณาให้ Admin เพิ่มในเมนู &quot;พนักงาน&quot;)
                </div>
              ) : (
                sorted.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onSubmitName(u.name)}
                    className="w-full text-left px-4 py-3 text-base hover:bg-red-800 hover:text-amber-100 flex items-center justify-between gap-2 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold truncate">{u.name}</span>
                      {u.pin && (
                        <Lock className="w-3.5 h-3.5 text-amber-600 group-hover:text-amber-300 shrink-0" />
                      )}
                    </div>
                    <span className="text-xs font-extrabold text-red-800/70 group-hover:text-amber-200 shrink-0">
                      เข้าสู่ระบบ →
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-2.5">
            <span className="text-[11px] font-semibold text-stone-500">
              * ไม่สามารถกรอกชื่อเองได้ กรุณาคลิกเลือกชื่อจากรายการด้านบน
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-sm cursor-pointer shrink-0"
            >
              ปิด
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 2. PIN Verify Modal
export const PinVerifyModal: React.FC<{
  open: boolean;
  userName: string;
  onClose: () => void;
  onSubmitPin: (pin: string) => void;
}> = ({ open, userName, onClose, onSubmitPin }) => {
  const [pin, setPin] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitPin(pin.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
      <div className="bg-[#fffdf8] w-full max-w-sm rounded-3xl border-2 border-amber-500/50 p-6 sm:p-7 shadow-2xl space-y-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-red-800 border border-amber-300 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-lg font-extrabold text-red-950">
            ยืนยันรหัสผ่านเข้าสู่ระบบ
          </h3>
          <p className="text-xs text-stone-500 mt-1">
            กรุณากรอกรหัสผ่านสำหรับคุณ {userName}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            ref={inputRef}
            type="password"
            maxLength={20}
            required
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="กรอกรหัสผ่าน..."
            className="w-full text-center tracking-widest text-xl font-extrabold rounded-2xl border border-amber-300 bg-white px-4 py-3 text-red-950 focus:outline-none focus:border-red-800"
          />
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="flex-1 py-3 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-xs font-extrabold cursor-pointer"
            >
              ยืนยันรหัสผ่าน
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 3. Post-Login Role Picker Modal
export const RolePickerModal: React.FC<{
  open: boolean;
  userName: string;
  roles: string[];
  onClose: () => void;
  onPickRole: (role: string) => void;
}> = ({ open, userName, roles, onClose, onPickRole }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
      <div className="bg-[#fffdf8] w-full max-w-lg rounded-3xl border-2 border-amber-500/50 p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-4">
          <div>
            <h3 className="text-xl font-extrabold text-red-950">
              เลือกตำแหน่งงานที่เข้าทำ
            </h3>
            <p className="text-sm text-stone-500 mt-1">
              สวัสดีคุณ {userName} — เลือกตำแหน่งงานที่เข้าทำ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {roles.map((roleName) => (
            <button
              key={roleName}
              type="button"
              onClick={() => onPickRole(roleName)}
              className="p-5 rounded-2xl border-2 border-amber-300/80 bg-white hover:border-amber-400 hover:bg-red-800 hover:text-amber-100 text-red-950 font-extrabold text-lg text-center transition-all cursor-pointer shadow-2xs"
            >
              {roleName}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// 4. Welcome Set Customization Modal
export const WelcomeSetModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: (foodName: string, drinkName: string) => void;
}> = ({ open, onClose, onConfirm }) => {
  const thMenus = STORE_MENUS.tropical_heights || [];
  const foods = thMenus.filter((m) => m.type === 'food');
  const drinks = thMenus.filter((m) => m.type === 'drink');

  const [food, setFood] = useState(foods[0]?.name || 'First Class Tataki');
  const [drink, setDrink] = useState(drinks[0]?.name || 'Tropical Aurora');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
      <div className="bg-[#fffdf8] w-full max-w-lg rounded-3xl border-2 border-amber-500/50 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
          <div>
            <h3 className="text-lg font-extrabold text-red-950">
              Welcome Set (WANG MEMBER)
            </h3>
            <p className="text-xs text-stone-500">
              เลือกอาหาร x 1 และ เครื่องดื่ม x 1 ที่จะเสิร์ฟในเซ็ต
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-red-950 mb-1">
              1. เลือกอาหาร x 1
            </label>
            <select
              value={food}
              onChange={(e) => setFood(e.target.value)}
              className="w-full rounded-xl border border-amber-300 px-3.5 py-2.5 text-sm font-semibold bg-white"
            >
              {foods.map((f) => (
                <option key={f.id} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-red-950 mb-1">
              2. เลือกเครื่องดื่ม x 1
            </label>
            <select
              value={drink}
              onChange={(e) => setDrink(e.target.value)}
              className="w-full rounded-xl border border-amber-300 px-3.5 py-2.5 text-sm font-semibold bg-white"
            >
              {drinks.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-sm font-bold cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => onConfirm(food, drink)}
            className="flex-1 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 text-sm font-extrabold cursor-pointer"
          >
            เพิ่มลงออเดอร์
          </button>
        </div>
      </div>
    </div>
  );
};

// 5. Shop Member Picker Modal
export const ShopMemberPickerModal: React.FC<{
  open: boolean;
  members: Member[];
  onClose: () => void;
  onSelectMember: (memberId: number) => void;
  onClearMember: () => void;
}> = ({ open, members, onClose, onSelectMember, onClearMember }) => {
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSearch('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  if (!open) return null;

  const q = search.trim().toLowerCase();
  const filtered = (members || []).filter((m) => {
    if (!q) return true;
    return (
      String(m.name || '').toLowerCase().includes(q) ||
      String(m.phone || '').toLowerCase().includes(q) ||
      String(m.code || '').toLowerCase().includes(q) ||
      String(m.tier || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
      <div className="bg-[#fffdf8] w-full max-w-xl rounded-3xl border-2 border-amber-500/50 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-800 text-amber-300 border border-amber-400/50 flex items-center justify-center">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-red-950">
                เลือกลูกค้าสมาชิก (Member)
              </h3>
              <p className="text-xs text-stone-500">
                ค้นหาชื่อสมาชิกเพื่อรับส่วนลดอัตโนมัติตามระดับบัตร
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

        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="พิมพ์ชื่อลูกค้า, เบอร์โทร หรือรหัสสมาชิก..."
            className="w-full rounded-xl border border-amber-300 bg-white pl-10 pr-4 py-2.5 text-sm font-semibold focus:outline-none focus:border-red-800"
          />
        </div>

        <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              ไม่พบรายชื่อสมาชิกในระบบ — สามารถเพิ่มสมาชิกได้ที่เมนู Member
            </div>
          ) : (
            filtered.map((m) => {
              const tierObj =
                MEMBER_TIERS.find((t) => t.id === m.tier) || MEMBER_TIERS[0];
              const daysLeft = getMemberDaysRemaining(m.expiresAt);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMember(m.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${tierObj.pickerCardBg}`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg font-extrabold text-sm truncate ${tierObj.nameBg}`}
                      >
                        {m.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${tierObj.badgeBg}`}
                      >
                        {tierObj.label} ({tierObj.discount}%)
                      </span>
                    </div>
                    <div className={`text-xs mt-1 font-medium ${tierObj.pickerSubText}`}>
                      {m.code} {m.phone ? `· ${m.phone}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {daysLeft < 0 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                        หมดอายุแล้ว {Math.abs(daysLeft)} วัน
                      </span>
                    ) : daysLeft <= 7 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold">
                        ใกล้หมดอายุ (เหลือ {daysLeft} วัน)
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                        เหลือ {daysLeft} วัน
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-amber-200/80 flex justify-between items-center">
          <button
            type="button"
            onClick={() => {
              onClearMember();
              onClose();
            }}
            className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-red-50 hover:text-red-700 text-stone-700 text-xs font-bold cursor-pointer"
          >
            ไม่ใช้สิทธิ์สมาชิก
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 text-xs font-bold cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};

// 6. Stock Receipt Preview Modal
export const StockReceiptModal: React.FC<{
  open: boolean;
  title: string;
  subtitle: string;
  imageUrl: string;
  isPreviewConfirm: boolean;
  onClose: () => void;
  onConfirmSubmit: () => void;
  onCopyImage?: () => void;
}> = ({
  open,
  title,
  subtitle,
  imageUrl,
  isPreviewConfirm,
  onClose,
  onConfirmSubmit,
  onCopyImage,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/85 backdrop-blur-xs p-4">
      <div className="bg-[#fffdf8] w-full max-w-2xl rounded-3xl border-2 border-amber-500/50 p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
          <div>
            <h3 className="text-lg font-extrabold text-red-950">{title}</h3>
            <p className="text-xs text-stone-500">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:bg-red-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-[#1b0505] rounded-2xl p-2 sm:p-3 flex items-center justify-center max-h-[65vh] overflow-auto border border-amber-500/30">
          {imageUrl && (
            <img
              src={imageUrl}
              alt="Stock Receipt"
              className="max-w-full h-auto rounded-xl shadow-lg"
            />
          )}
        </div>

        {isPreviewConfirm ? (
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-sm cursor-pointer"
            >
              กลับไปแก้ไข
            </button>
            <button
              type="button"
              onClick={onConfirmSubmit}
              className="flex-1 py-3 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>ยืนยันและส่งข้อมูล</span>
            </button>
          </div>
        ) : (
          onCopyImage && (
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-sm cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
              <button
                type="button"
                onClick={onCopyImage}
                className="flex-1 py-3 rounded-xl bg-red-800 hover:bg-red-900 text-amber-200 border border-amber-400/50 font-extrabold text-sm cursor-pointer"
              >
                คัดลอกรูปใบเสร็จ
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};

// 7. Admin Delete Stock Log Modal
export const AdminDeleteStockModal: React.FC<{
  open: boolean;
  log: StockLog | null;
  onClose: () => void;
  onCancelPending: () => void;
  onConfirmDelete: () => void;
}> = ({ open, log, onClose, onCancelPending, onConfirmDelete }) => {
  if (!open || !log) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140303]/80 backdrop-blur-xs p-4">
      <div className="bg-[#fffdf8] w-full max-w-md rounded-3xl border-2 border-red-400 p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-red-950">
              ยืนยันการลบรายการ Stock (Admin)
            </h3>
            <p className="text-xs text-stone-500">
              ต้องให้แอดมินยืนยันก่อนจึงจะลบรายการออกจากระบบ
            </p>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-red-50/50 border border-red-200 text-xs space-y-1 text-stone-700">
          <div>
            <strong>ร้านค้า:</strong> {log.storeName}
          </div>
          <div>
            <strong>ผู้เบิกซื้อ:</strong> {log.requester} ({log.dateTime})
          </div>
          <div>
            <strong>ยอดรวมสุทธิ:</strong>{' '}
            {Number(log.grandTotal || 0).toLocaleString('th-TH')} ฿ (
            {log.totalPieces} ชิ้น)
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
          >
            ปิด
          </button>
          <button
            type="button"
            onClick={onCancelPending}
            className="flex-1 py-2.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
          >
            ยกเลิกคำขอลบ
          </button>
          <button
            type="button"
            onClick={onConfirmDelete}
            className="flex-1 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-amber-100 text-xs font-extrabold cursor-pointer"
          >
            ยืนยันลบถาวร
          </button>
        </div>
      </div>
    </div>
  );
};

// 8. Stock AI Scanner Modal (Cancelled - Premium Required)
export const StockAiModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl bg-[#180d0b] text-white border border-amber-500/30 p-6 sm:p-8 shadow-2xl space-y-6 my-auto">
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center">
              <ScanLine className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-amber-300">
                สแกนรูปซื้อวัตถุดิบ / Stock อัพเข้าระบบ
              </h3>
              <p className="text-xs text-amber-100/60">
                ระบบสแกนรูปภาพอัตโนมัติด้วย AI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-amber-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl border-2 border-dashed border-amber-500/40 bg-[#22120f] p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-400 flex items-center justify-center relative">
            <Crown className="w-8 h-8" />
            <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#180d0b] text-amber-300 flex items-center justify-center border border-amber-400/50">
              <Lock className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="space-y-1.5">
            <p className="text-lg sm:text-xl font-extrabold text-amber-300">
              โปรดเติม พรีเมียม หากต้องการใช้งาน
            </p>
            <p className="text-xs text-amber-100/60">
              ฟีเจอร์ AI สแกนซื้อวัตถุดิบเข้า Stock ถูกยกเลิกการใช้งานชั่วคราว
              สามารถเลือกวัตถุดิบด้วยตนเองได้ที่หน้า Stock หลัก
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-extrabold cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
