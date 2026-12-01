import {
  EMPTY_DAILY_MOVEMENTS,
  EMPTY_WEEKLY_MOVEMENTS,
} from '../data/inventoryMock';
import {
  MovementRecord,
  PeriodMovement,
  ProductInventory,
} from '../types/inventory';

export function toDateInputValue(dateISO: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    return dateISO;
  }
  const parsed = new Date(dateISO);
  if (Number.isNaN(parsed.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(
    parsed.getDate()
  ).padStart(2, '0')}`;
}

export function formatShortSpanishDate(date: Date): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(date)
    .replace(/\./g, '')
    .trim();
}

export function formatMovementDate(
  dateInput: string,
  preserveISO?: string
): { dateISO: string; dateLabel: string } {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
    ? dateInput
    : toDateInputValue(new Date().toISOString());

  if (preserveISO && toDateInputValue(preserveISO) === cleanDate) {
    const existing = new Date(preserveISO);
    if (!Number.isNaN(existing.getTime())) {
      const formattedTime = new Intl.DateTimeFormat('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(existing);
      const formattedDate = formatShortSpanishDate(existing);
      return {
        dateISO: existing.toISOString(),
        dateLabel: `${formattedDate} · ${formattedTime}`,
      };
    }
  }

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  if (cleanDate === todayStr) {
    const formattedTime = new Intl.DateTimeFormat('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);
    const formattedDate = formatShortSpanishDate(now);
    return {
      dateISO: now.toISOString(),
      dateLabel: `${formattedDate} · ${formattedTime}`,
    };
  }

  const [year, month, day] = cleanDate.split('-').map(Number);
  const parsed = new Date(year, (month || 1) - 1, day || 1, 9, 0, 0);
  const formattedDate = formatShortSpanishDate(parsed);
  return {
    dateISO: parsed.toISOString(),
    dateLabel: `${formattedDate} · 09:00 a. m.`,
  };
}

export function normalizeInventoryText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function findMatchingProduct(
  queryRaw: string,
  products: ProductInventory[]
): ProductInventory | undefined {
  const queryNorm = normalizeInventoryText(queryRaw);
  if (!queryNorm) return undefined;

  const exact = products.find(
    (p) =>
      normalizeInventoryText(p.sku) === queryNorm ||
      normalizeInventoryText(p.name) === queryNorm
  );
  if (exact) return exact;

  const queryWords = queryNorm
    .split(/\s+/)
    .filter((w) => w.length >= 4)
    .map((w) => w.replace(/(es|s)$/, ''));

  return products.find((p) => {
    const nameNorm = normalizeInventoryText(p.name);
    if (nameNorm.includes(queryNorm) || queryNorm.includes(nameNorm)) return true;
    return queryWords.some((stem) => stem.length >= 4 && nameNorm.includes(stem));
  });
}

function getMovementNumericId(id: string): number {
  const match = id.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

export function sortMovementsNewestFirst(movements: MovementRecord[]): MovementRecord[] {
  return [...movements].sort((a, b) => {
    const timeDiff = new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime();
    if (timeDiff !== 0) return timeDiff;
    return getMovementNumericId(b.id) - getMovementNumericId(a.id);
  });
}

const MONTH_NAME_TO_NUM: Record<string, number> = {
  ene: 0,
  feb: 1,
  mar: 2,
  abr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dic: 11,
};

function parseSpanishDateRangeToTimestamp(dateRange: string): number {
  const parts = dateRange.trim().split(/\s+/);
  const day = Number(parts[0]) || 1;
  const monthStr = (parts[1] ?? '').toLowerCase().replace(/\./g, '');
  const month = MONTH_NAME_TO_NUM[monthStr] ?? 0;
  const year = Number(parts[2]) || 2026;
  return new Date(year, month, day).getTime();
}

export type RecomputeResult =
  | {
      ok: true;
      products: ProductInventory[];
      weeklyData: PeriodMovement[];
      dailyData: PeriodMovement[];
    }
  | {
      ok: false;
      error: string;
    };

export function recomputeInventoryState(
  catalogProducts: ProductInventory[],
  movements: MovementRecord[]
): RecomputeResult {
  const productMap = new Map<string, ProductInventory>();
  const orderedSkus: string[] = [];

  for (const item of catalogProducts) {
    productMap.set(item.sku, {
      ...item,
      initialStock: item.initialStock,
      entriesMonth: 0,
      exitsMonth: 0,
    });
    orderedSkus.push(item.sku);
  }

  // Chronological replay (oldest -> newest) for accurate weighted average unit prices
  const chronological = [...movements].sort((a, b) => {
    const timeDiff = new Date(a.dateISO).getTime() - new Date(b.dateISO).getTime();
    if (timeDiff !== 0) return timeDiff;
    return getMovementNumericId(a.id) - getMovementNumericId(b.id);
  });

  const weeklyBuckets: PeriodMovement[] = EMPTY_WEEKLY_MOVEMENTS.map((w) => ({ ...w }));
  const dailyBucketMap = new Map<string, PeriodMovement>();
  for (const d of EMPTY_DAILY_MOVEMENTS) {
    dailyBucketMap.set(d.dateRange, { ...d });
  }

  for (const mov of chronological) {
    let prod = productMap.get(mov.sku);
    if (!prod) {
      prod = {
        sku: mov.sku,
        name: mov.productName,
        category: mov.category,
        unitPriceCOP: mov.unitPriceCOP,
        initialStock: 0,
        entriesMonth: 0,
        exitsMonth: 0,
        minStock: 5,
      };
      productMap.set(mov.sku, prod);
      orderedSkus.unshift(mov.sku);
    }

    if (mov.type === 'entrada') {
      const oldAvailable = prod.initialStock + prod.entriesMonth - prod.exitsMonth;
      const newAvailable = oldAvailable + mov.quantity;
      prod.unitPriceCOP =
        oldAvailable <= 0
          ? mov.unitPriceCOP
          : Math.round((oldAvailable * prod.unitPriceCOP + mov.totalCOP) / newAvailable);
      prod.entriesMonth += mov.quantity;
    } else {
      prod.exitsMonth += mov.quantity;
    }

    // Update weekly bucket based on day of month (1-7, 8-14, 15-21, 22+)
    const dateInput = toDateInputValue(mov.dateISO);
    const [yearNum, monthNum, dayNum] = dateInput.split('-').map(Number);
    const weekIdx = dayNum <= 7 ? 0 : dayNum <= 14 ? 1 : dayNum <= 21 ? 2 : 3;
    const targetWeek = weeklyBuckets[weekIdx];
    if (targetWeek) {
      if (mov.type === 'entrada') {
        targetWeek.entries += mov.quantity;
        targetWeek.entriesValueCOP += mov.totalCOP;
      } else {
        targetWeek.exits += mov.quantity;
        targetWeek.exitsValueCOP += mov.totalCOP;
      }
    }

    // Update daily bucket matching dateRange ("DD mmm YYYY")
    const localDate = new Date(yearNum || 2026, (monthNum || 12) - 1, dayNum || 1);
    const dateRangeKey = formatShortSpanishDate(localDate);
    let targetDay = dailyBucketMap.get(dateRangeKey);
    if (!targetDay) {
      const shortParts = dateRangeKey.split(/\s+/);
      targetDay = {
        id: `d-${dateInput}`,
        label: dateRangeKey,
        shortLabel: `${shortParts[0] ?? ''} ${shortParts[1] ?? ''}`.trim(),
        dateRange: dateRangeKey,
        entries: 0,
        exits: 0,
        entriesValueCOP: 0,
        exitsValueCOP: 0,
      };
      dailyBucketMap.set(dateRangeKey, targetDay);
    }
    if (mov.type === 'entrada') {
      targetDay.entries += mov.quantity;
      targetDay.entriesValueCOP += mov.totalCOP;
    } else {
      targetDay.exits += mov.quantity;
      targetDay.exitsValueCOP += mov.totalCOP;
    }
  }

  // Validate resulting stock >= 0 for every product
  const recomputedProducts: ProductInventory[] = [];
  for (const sku of orderedSkus) {
    const prod = productMap.get(sku);
    if (!prod) continue;
    const available = prod.initialStock + prod.entriesMonth - prod.exitsMonth;
    if (available < 0) {
      return {
        ok: false,
        error: `No es posible guardar el cambio porque "${prod.name}" (${prod.sku}) quedaría con stock negativo (${available} uds). Ajusta primero las salidas asociadas.`,
      };
    }
    recomputedProducts.push(prod);
  }

  const dailyData = Array.from(dailyBucketMap.values()).sort(
    (a, b) =>
      parseSpanishDateRangeToTimestamp(a.dateRange) -
      parseSpanishDateRangeToTimestamp(b.dateRange)
  );

  return {
    ok: true,
    products: recomputedProducts,
    weeklyData: weeklyBuckets,
    dailyData,
  };
}
