import {
  ComputedProduct,
  InventoryCategory,
  MovementRecord,
  PeriodMovement,
  ProductInventory,
  StockStatus,
} from '../types/inventory';

export const INVENTORY_CATEGORIES: InventoryCategory[] = [
  'Electrónica y accesorios',
  'Ropa y calzado',
  'Hogar y ferretería',
  'Cuidado personal',
  'Insumos y empaques',
];

export const INITIAL_PRODUCTS: ProductInventory[] = [
  {
    sku: 'ELE-014',
    name: 'Audífonos Inalámbricos TWS Pro',
    category: 'Electrónica y accesorios',
    unitPriceCOP: 129000,
    initialStock: 12,
    entriesMonth: 15,
    exitsMonth: 27,
    minStock: 10,
  },
  {
    sku: 'CUI-021',
    name: 'Sérum Facial Vitamina C 30 ml',
    category: 'Cuidado personal',
    unitPriceCOP: 68500,
    initialStock: 25,
    entriesMonth: 20,
    exitsMonth: 45,
    minStock: 15,
  },
  {
    sku: 'HOG-008',
    name: 'Taladro Percutor Compacto 550W',
    category: 'Hogar y ferretería',
    unitPriceCOP: 245000,
    initialStock: 8,
    entriesMonth: 10,
    exitsMonth: 15,
    minStock: 8,
  },
  {
    sku: 'ROP-011',
    name: 'Camiseta Polo Algodón Peinado',
    category: 'Ropa y calzado',
    unitPriceCOP: 74900,
    initialStock: 30,
    entriesMonth: 24,
    exitsMonth: 42,
    minStock: 20,
  },
  {
    sku: 'ELE-003',
    name: 'Cargador Carga Rápida USB-C 30W',
    category: 'Electrónica y accesorios',
    unitPriceCOP: 58000,
    initialStock: 40,
    entriesMonth: 50,
    exitsMonth: 32,
    minStock: 20,
  },
  {
    sku: 'CUI-007',
    name: 'Protector Solar Toque Seco FPS 50',
    category: 'Cuidado personal',
    unitPriceCOP: 84000,
    initialStock: 22,
    entriesMonth: 15,
    exitsMonth: 29,
    minStock: 15,
  },
  {
    sku: 'ROP-019',
    name: 'Tenis Urbanos Lona Clásica',
    category: 'Ropa y calzado',
    unitPriceCOP: 165000,
    initialStock: 28,
    entriesMonth: 18,
    exitsMonth: 12,
    minStock: 12,
  },
  {
    sku: 'ELE-027',
    name: 'Power Bank 10.000 mAh Aluminio',
    category: 'Electrónica y accesorios',
    unitPriceCOP: 145000,
    initialStock: 20,
    entriesMonth: 15,
    exitsMonth: 11,
    minStock: 10,
  },
  {
    sku: 'HOG-015',
    name: 'Juego Destornilladores Precisión x12',
    category: 'Hogar y ferretería',
    unitPriceCOP: 52000,
    initialStock: 36,
    entriesMonth: 20,
    exitsMonth: 16,
    minStock: 15,
  },
  {
    sku: 'INS-004',
    name: 'Cajas Cartón Corrugado 30x20 cm (x25)',
    category: 'Insumos y empaques',
    unitPriceCOP: 38900,
    initialStock: 50,
    entriesMonth: 60,
    exitsMonth: 35,
    minStock: 25,
  },
  {
    sku: 'INS-012',
    name: 'Cinta Embalaje Transparente 48 mm (x6)',
    category: 'Insumos y empaques',
    unitPriceCOP: 24500,
    initialStock: 65,
    entriesMonth: 80,
    exitsMonth: 45,
    minStock: 30,
  },
  {
    sku: 'ROP-032',
    name: 'Chaqueta Impermeable Liviana Unisex',
    category: 'Ropa y calzado',
    unitPriceCOP: 210000,
    initialStock: 18,
    entriesMonth: 10,
    exitsMonth: 9,
    minStock: 8,
  },
  {
    sku: 'HOG-024',
    name: 'Bombillo LED Inteligente Wi-Fi 9W',
    category: 'Hogar y ferretería',
    unitPriceCOP: 42000,
    initialStock: 45,
    entriesMonth: 30,
    exitsMonth: 25,
    minStock: 20,
  },
  {
    sku: 'CUI-016',
    name: 'Kit Barbería Aceite y Bálsamo',
    category: 'Cuidado personal',
    unitPriceCOP: 92000,
    initialStock: 15,
    entriesMonth: 12,
    exitsMonth: 9,
    minStock: 8,
  },
  {
    sku: 'INS-029',
    name: 'Bolsas Kraft con Manija Mediana (x50)',
    category: 'Insumos y empaques',
    unitPriceCOP: 34000,
    initialStock: 60,
    entriesMonth: 70,
    exitsMonth: 42,
    minStock: 30,
  },
];

export function resolveStockStatus(availableStock: number, minStock: number): StockStatus {
  if (availableStock <= 0) return 'agotado';
  if (availableStock < minStock) return 'bajo';
  return 'optimo';
}

export function computeProducts(products: ProductInventory[]): ComputedProduct[] {
  return products.map((item) => {
    // Stock disponible = Stock inicial + Entradas registradas − Salidas registradas
    const availableStock = item.initialStock + item.entriesMonth - item.exitsMonth;
    const totalValueCOP = availableStock * item.unitPriceCOP;
    const status = resolveStockStatus(availableStock, item.minStock);

    return {
      ...item,
      availableStock,
      totalValueCOP,
      status,
    };
  });
}

export function computeWarehouseSummary(computedProducts: ComputedProduct[]) {
  const totalValueCOP = computedProducts.reduce((acc, p) => acc + p.totalValueCOP, 0);
  const totalInitialUnits = computedProducts.reduce((acc, p) => acc + p.initialStock, 0);
  const totalEntriesUnits = computedProducts.reduce((acc, p) => acc + p.entriesMonth, 0);
  const totalExitsUnits = computedProducts.reduce((acc, p) => acc + p.exitsMonth, 0);
  const totalAvailableUnits = computedProducts.reduce((acc, p) => acc + p.availableStock, 0);

  const optimalCount = computedProducts.filter((p) => p.status === 'optimo').length;
  const lowCount = computedProducts.filter((p) => p.status === 'bajo').length;
  const outCount = computedProducts.filter((p) => p.status === 'agotado').length;
  const criticalCount = lowCount + outCount;
  const totalSkus = computedProducts.length;

  const optimalPercent = totalSkus > 0 ? Math.round((optimalCount / totalSkus) * 100) : 0;
  const criticalPercent = 100 - optimalPercent;

  return {
    periodLabel: 'Diciembre 2026',
    warehouseName: 'Bodega Principal · Bogotá D.C.',
    totalValueCOP,
    totalInitialUnits,
    totalEntriesUnits,
    totalExitsUnits,
    totalAvailableUnits,
    optimalCount,
    lowCount,
    outCount,
    criticalCount,
    totalSkus,
    optimalPercent,
    criticalPercent,
  };
}

export const INITIAL_MOVEMENTS: MovementRecord[] = [
  {
    id: 'MOV-1012',
    type: 'entrada',
    sku: 'ELE-003',
    productName: 'Cargador Carga Rápida USB-C 30W',
    category: 'Electrónica y accesorios',
    quantity: 25,
    unitPriceCOP: 58000,
    totalCOP: 25 * 58000,
    dateISO: '2026-12-01T10:05:00',
    dateLabel: '01 dic 2026 · 10:05 a. m.',
    referenceNote: 'Compra a proveedor mayorista · Remisión #4821',
  },
  {
    id: 'MOV-1011',
    type: 'salida',
    sku: 'ELE-014',
    productName: 'Audífonos Inalámbricos TWS Pro',
    category: 'Electrónica y accesorios',
    quantity: 4,
    unitPriceCOP: 129000,
    totalCOP: 4 * 129000,
    dateISO: '2026-12-01T09:40:00',
    dateLabel: '01 dic 2026 · 09:40 a. m.',
    referenceNote: 'Venta directa en punto físico',
  },
  {
    id: 'MOV-1010',
    type: 'salida',
    sku: 'HOG-008',
    productName: 'Taladro Percutor Compacto 550W',
    category: 'Hogar y ferretería',
    quantity: 2,
    unitPriceCOP: 245000,
    totalCOP: 2 * 245000,
    dateISO: '2026-12-01T08:20:00',
    dateLabel: '01 dic 2026 · 08:20 a. m.',
    referenceNote: 'Despacho pedido contraentrega Bogotá',
  },
  {
    id: 'MOV-1009',
    type: 'salida',
    sku: 'CUI-021',
    productName: 'Sérum Facial Vitamina C 30 ml',
    category: 'Cuidado personal',
    quantity: 6,
    unitPriceCOP: 68500,
    totalCOP: 6 * 68500,
    dateISO: '2026-11-30T17:15:00',
    dateLabel: '30 nov 2026 · 05:15 p. m.',
    referenceNote: 'Venta mostrador tarde',
  },
  {
    id: 'MOV-1008',
    type: 'salida',
    sku: 'ROP-011',
    productName: 'Camiseta Polo Algodón Peinado',
    category: 'Ropa y calzado',
    quantity: 5,
    unitPriceCOP: 74900,
    totalCOP: 5 * 74900,
    dateISO: '2026-11-30T15:50:00',
    dateLabel: '30 nov 2026 · 03:50 p. m.',
    referenceNote: 'Pedido cliente corporativo',
  },
  {
    id: 'MOV-1007',
    type: 'entrada',
    sku: 'INS-004',
    productName: 'Cajas Cartón Corrugado 30x20 cm (x25)',
    category: 'Insumos y empaques',
    quantity: 30,
    unitPriceCOP: 38900,
    totalCOP: 30 * 38900,
    dateISO: '2026-11-30T11:30:00',
    dateLabel: '30 nov 2026 · 11:30 a. m.',
    referenceNote: 'Reposición semanal de empaques',
  },
  {
    id: 'MOV-1006',
    type: 'salida',
    sku: 'CUI-007',
    productName: 'Protector Solar Toque Seco FPS 50',
    category: 'Cuidado personal',
    quantity: 4,
    unitPriceCOP: 84000,
    totalCOP: 4 * 84000,
    dateISO: '2026-11-29T16:10:00',
    dateLabel: '29 nov 2026 · 04:10 p. m.',
    referenceNote: 'Venta directa en tienda',
  },
  {
    id: 'MOV-1005',
    type: 'entrada',
    sku: 'ROP-019',
    productName: 'Tenis Urbanos Lona Clásica',
    category: 'Ropa y calzado',
    quantity: 10,
    unitPriceCOP: 165000,
    totalCOP: 10 * 165000,
    dateISO: '2026-11-29T10:00:00',
    dateLabel: '29 nov 2026 · 10:00 a. m.',
    referenceNote: 'Ingreso lote surtido tallas 38–42',
  },
  {
    id: 'MOV-1004',
    type: 'salida',
    sku: 'ELE-027',
    productName: 'Power Bank 10.000 mAh Aluminio',
    category: 'Electrónica y accesorios',
    quantity: 3,
    unitPriceCOP: 145000,
    totalCOP: 3 * 145000,
    dateISO: '2026-11-28T14:25:00',
    dateLabel: '28 nov 2026 · 02:25 p. m.',
    referenceNote: 'Venta canal WhatsApp',
  },
  {
    id: 'MOV-1003',
    type: 'entrada',
    sku: 'HOG-015',
    productName: 'Juego Destornilladores Precisión x12',
    category: 'Hogar y ferretería',
    quantity: 12,
    unitPriceCOP: 52000,
    totalCOP: 12 * 52000,
    dateISO: '2026-11-28T09:15:00',
    dateLabel: '28 nov 2026 · 09:15 a. m.',
    referenceNote: 'Compra distribuidor ferretero',
  },
  {
    id: 'MOV-1002',
    type: 'salida',
    sku: 'INS-012',
    productName: 'Cinta Embalaje Transparente 48 mm (x6)',
    category: 'Insumos y empaques',
    quantity: 8,
    unitPriceCOP: 24500,
    totalCOP: 8 * 24500,
    dateISO: '2026-11-27T16:40:00',
    dateLabel: '27 nov 2026 · 04:40 p. m.',
    referenceNote: 'Venta al por menor',
  },
  {
    id: 'MOV-1001',
    type: 'salida',
    sku: 'ROP-032',
    productName: 'Chaqueta Impermeable Liviana Unisex',
    category: 'Ropa y calzado',
    quantity: 2,
    unitPriceCOP: 210000,
    totalCOP: 2 * 210000,
    dateISO: '2026-11-27T11:20:00',
    dateLabel: '27 nov 2026 · 11:20 a. m.',
    referenceNote: 'Venta mostrador mañana',
  },
];

export const INITIAL_WEEKLY_MOVEMENTS: PeriodMovement[] = [
  {
    id: 'sem-1',
    label: 'Semana 1',
    shortLabel: 'Sem 1',
    dateRange: '1 – 7',
    entries: 124,
    exits: 86,
    entriesValueCOP: 8420000,
    exitsValueCOP: 6890000,
  },
  {
    id: 'sem-2',
    label: 'Semana 2',
    shortLabel: 'Sem 2',
    dateRange: '8 – 14',
    entries: 95,
    exits: 108,
    entriesValueCOP: 6180000,
    exitsValueCOP: 8240000,
  },
  {
    id: 'sem-3',
    label: 'Semana 3',
    shortLabel: 'Sem 3',
    dateRange: '15 – 21',
    entries: 138,
    exits: 94,
    entriesValueCOP: 9350000,
    exitsValueCOP: 7410000,
  },
  {
    id: 'sem-4',
    label: 'Semana 4',
    shortLabel: 'Sem 4',
    dateRange: '22 – Hoy',
    entries: 92,
    exits: 106,
    entriesValueCOP: 5940000,
    exitsValueCOP: 8160000,
  },
];

export const INITIAL_DAILY_MOVEMENTS: PeriodMovement[] = [
  { id: 'd-18', label: '18 nov 2026', shortLabel: '18 nov', dateRange: '18 nov 2026', entries: 42, exits: 26, entriesValueCOP: 2840000, exitsValueCOP: 2110000 },
  { id: 'd-19', label: '19 nov 2026', shortLabel: '19 nov', dateRange: '19 nov 2026', entries: 28, exits: 31, entriesValueCOP: 1920000, exitsValueCOP: 2450000 },
  { id: 'd-20', label: '20 nov 2026', shortLabel: '20 nov', dateRange: '20 nov 2026', entries: 35, exits: 24, entriesValueCOP: 2380000, exitsValueCOP: 1890000 },
  { id: 'd-21', label: '21 nov 2026', shortLabel: '21 nov', dateRange: '21 nov 2026', entries: 33, exits: 29, entriesValueCOP: 2210000, exitsValueCOP: 2320000 },
  { id: 'd-22', label: '22 nov 2026', shortLabel: '22 nov', dateRange: '22 nov 2026', entries: 18, exits: 25, entriesValueCOP: 1240000, exitsValueCOP: 1980000 },
  { id: 'd-23', label: '23 nov 2026', shortLabel: '23 nov', dateRange: '23 nov 2026', entries: 22, exits: 30, entriesValueCOP: 1490000, exitsValueCOP: 2390000 },
  { id: 'd-24', label: '24 nov 2026', shortLabel: '24 nov', dateRange: '24 nov 2026', entries: 40, exits: 27, entriesValueCOP: 2690000, exitsValueCOP: 2140000 },
  { id: 'd-25', label: '25 nov 2026', shortLabel: '25 nov', dateRange: '25 nov 2026', entries: 26, exits: 34, entriesValueCOP: 1750000, exitsValueCOP: 2680000 },
  { id: 'd-26', label: '26 nov 2026', shortLabel: '26 nov', dateRange: '26 nov 2026', entries: 30, exits: 28, entriesValueCOP: 1980000, exitsValueCOP: 2210000 },
  { id: 'd-27', label: '27 nov 2026', shortLabel: '27 nov', dateRange: '27 nov 2026', entries: 14, exits: 22, entriesValueCOP: 960000, exitsValueCOP: 1740000 },
  { id: 'd-28', label: '28 nov 2026', shortLabel: '28 nov', dateRange: '28 nov 2026', entries: 24, exits: 25, entriesValueCOP: 1620000, exitsValueCOP: 1990000 },
  { id: 'd-29', label: '29 nov 2026', shortLabel: '29 nov', dateRange: '29 nov 2026', entries: 36, exits: 19, entriesValueCOP: 2450000, exitsValueCOP: 1520000 },
  { id: 'd-30', label: '30 nov 2026', shortLabel: '30 nov', dateRange: '30 nov 2026', entries: 30, exits: 24, entriesValueCOP: 2010000, exitsValueCOP: 1910000 },
  { id: 'd-01', label: '01 dic 2026', shortLabel: '01 dic', dateRange: '01 dic 2026', entries: 25, exits: 18, entriesValueCOP: 1450000, exitsValueCOP: 1410000 },
];

export const EMPTY_PRODUCTS: ProductInventory[] = INITIAL_PRODUCTS.map((p) => ({
  ...p,
  initialStock: 0,
  entriesMonth: 0,
  exitsMonth: 0,
}));

export const EMPTY_WEEKLY_MOVEMENTS: PeriodMovement[] = INITIAL_WEEKLY_MOVEMENTS.map((w) => ({
  ...w,
  entries: 0,
  exits: 0,
  entriesValueCOP: 0,
  exitsValueCOP: 0,
}));

export const EMPTY_DAILY_MOVEMENTS: PeriodMovement[] = INITIAL_DAILY_MOVEMENTS.map((d) => ({
  ...d,
  entries: 0,
  exits: 0,
  entriesValueCOP: 0,
  exitsValueCOP: 0,
}));


