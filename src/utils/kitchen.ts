import type { ShopCartItem, ShopOrder } from '../types';

export interface ParsedChecklistDish {
  name: string;
  qty: number;
}

export interface KitchenDishSummaryRow {
  name: string;
  pendingQty: number;
  doneQty: number;
  totalQty: number;
  billCount: number;
}

/**
 * Parses a checklist item label such as "ข้าวผัดกุ้ง × 3" into { name, qty }.
 */
export function parseChecklistLabel(label: string): ParsedChecklistDish {
  const raw = String(label || '').trim();
  if (!raw) return { name: '', qty: 0 };
  const match = raw.match(/^(.*?)\s*[×x]\s*(\d+)\s*$/i);
  if (match) {
    const name = match[1].trim();
    const qty = Math.max(1, Number(match[2]) || 1);
    return { name: name || raw, qty };
  }
  return { name: raw, qty: 1 };
}

/**
 * Aggregates all sub-dishes across POS cart rows (combining duplicate dishes
 * from repeated single menus, repeated Set menus, or overlapping Set items)
 * into clean kitchen checklist items: "<Dish Name> × <Total Qty>".
 */
export function buildAggregatedChecklist(
  cart: ShopCartItem[],
  createId: () => number,
  prevChecklist?: ShopOrder['checklist'],
  isAlreadyCookedOrServed?: boolean
): ShopOrder['checklist'] {
  const qtyByDish = new Map<string, number>();
  const dishOrder: string[] = [];

  (cart || []).forEach((row) => {
    const rowQty = Math.max(1, Number(row.qty || 1));
    const subList =
      row.subItems && row.subItems.length > 0
        ? row.subItems
        : [{ name: row.name, qty: 1 }];
    subList.forEach((sub) => {
      const dishName = String(sub.name || '').trim();
      if (!dishName) return;
      const itemQty = Math.max(1, Number(sub.qty || 1)) * rowQty;
      if (!qtyByDish.has(dishName)) {
        dishOrder.push(dishName);
      }
      qtyByDish.set(dishName, (qtyByDish.get(dishName) || 0) + itemQty);
    });
  });

  const prevDoneByDish = new Map<string, number>();
  const prevExactDoneLabels = new Set<string>();
  (prevChecklist || []).forEach((chk) => {
    if (!chk.done) return;
    prevExactDoneLabels.add(chk.label);
    const parsed = parseChecklistLabel(chk.label);
    if (parsed.name) {
      prevDoneByDish.set(
        parsed.name,
        (prevDoneByDish.get(parsed.name) || 0) + parsed.qty
      );
    }
  });

  return dishOrder.map((dishName) => {
    const totalQty = qtyByDish.get(dishName) || 1;
    const label = `${dishName} × ${totalQty}`;
    const prevDoneQty = prevDoneByDish.get(dishName) || 0;
    const done = Boolean(
      isAlreadyCookedOrServed ||
        prevExactDoneLabels.has(label) ||
        prevDoneQty >= totalQty
    );
    return {
      id: createId(),
      label,
      done,
    };
  });
}

/**
 * Computes total food/drink quantities required in the kitchen across all active kitchen bills.
 * Supports legacy bills with unmerged duplicate labels as well as aggregated bills.
 */
export function buildKitchenDishSummary(
  activeBills: ShopOrder[]
): {
  rows: KitchenDishSummaryRow[];
  totalPendingPortions: number;
  totalAllPortions: number;
} {
  const map = new Map<
    string,
    {
      name: string;
      pendingQty: number;
      doneQty: number;
      totalQty: number;
      billIds: Set<number>;
    }
  >();
  const orderOfAppearance: string[] = [];

  (activeBills || []).forEach((ord) => {
    const isBillPendingCook = ord.status === 'kitchen';
    const checklist = ord.checklist || [];
    if (checklist.length > 0) {
      checklist.forEach((chk) => {
        const parsed = parseChecklistLabel(chk.label);
        if (!parsed.name) return;
        const key = parsed.name.toLowerCase();
        if (!map.has(key)) {
          orderOfAppearance.push(key);
          map.set(key, {
            name: parsed.name,
            pendingQty: 0,
            doneQty: 0,
            totalQty: 0,
            billIds: new Set<number>(),
          });
        }
        const entry = map.get(key)!;
        entry.totalQty += parsed.qty;
        if (chk.done || !isBillPendingCook) {
          entry.doneQty += parsed.qty;
        } else {
          entry.pendingQty += parsed.qty;
        }
        entry.billIds.add(ord.id);
      });
    } else {
      (ord.items || []).forEach((row) => {
        const rowQty = Math.max(1, Number(row.qty || 1));
        const subList =
          row.subItems && row.subItems.length > 0
            ? row.subItems
            : [{ name: row.name, qty: 1 }];
        subList.forEach((sub) => {
          const name = String(sub.name || '').trim();
          if (!name) return;
          const qty = Math.max(1, Number(sub.qty || 1)) * rowQty;
          const key = name.toLowerCase();
          if (!map.has(key)) {
            orderOfAppearance.push(key);
            map.set(key, {
              name,
              pendingQty: 0,
              doneQty: 0,
              totalQty: 0,
              billIds: new Set<number>(),
            });
          }
          const entry = map.get(key)!;
          entry.totalQty += qty;
          if (!isBillPendingCook) {
            entry.doneQty += qty;
          } else {
            entry.pendingQty += qty;
          }
          entry.billIds.add(ord.id);
        });
      });
    }
  });

  const rows: KitchenDishSummaryRow[] = orderOfAppearance
    .map((key) => {
      const entry = map.get(key)!;
      return {
        name: entry.name,
        pendingQty: entry.pendingQty,
        doneQty: entry.doneQty,
        totalQty: entry.totalQty,
        billCount: entry.billIds.size,
      };
    })
    .sort((a, b) => {
      if (b.pendingQty !== a.pendingQty) return b.pendingQty - a.pendingQty;
      return b.totalQty - a.totalQty;
    });

  const totalPendingPortions = rows.reduce((s, r) => s + r.pendingQty, 0);
  const totalAllPortions = rows.reduce((s, r) => s + r.totalQty, 0);

  return { rows, totalPendingPortions, totalAllPortions };
}
