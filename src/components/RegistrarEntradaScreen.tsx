import { FormEvent, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { ComputedProduct } from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';

interface RegistrarEntradaScreenProps {
  products: ComputedProduct[];
  onSaveEntry: (payload: {
    sku: string;
    quantity: number;
    unitCostCOP: number;
    entryDate: string;
    notes: string;
  }) => void;
  onCancel: () => void;
}

function getTodayInputDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDigitsToCOPInput(digitsOnly: string): string {
  if (!digitsOnly) return '';
  const num = Number.parseInt(digitsOnly, 10);
  if (Number.isNaN(num)) return '';
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(num);
}

export function RegistrarEntradaScreen({
  products,
  onSaveEntry,
  onCancel,
}: RegistrarEntradaScreenProps) {
  // Prioritize out-of-stock or low-stock products first as the default suggestion for replenishment
  const defaultProduct = useMemo(
    () =>
      products.find((p) => p.status === 'agotado') ??
      products.find((p) => p.status === 'bajo') ??
      products[0],
    [products]
  );

  const [selectedSku, setSelectedSku] = useState<string>(defaultProduct?.sku ?? '');
  const [quantityInput, setQuantityInput] = useState<string>('10');
  const [unitCostDigits, setUnitCostDigits] = useState<string>(
    String(defaultProduct?.unitPriceCOP ?? 85000)
  );
  const [entryDate, setEntryDate] = useState<string>(getTodayInputDate());
  const [notes, setNotes] = useState<string>('');
  const [touchedSubmit, setTouchedSubmit] = useState<boolean>(false);

  const selectedProduct = useMemo(
    () => products.find((p) => p.sku === selectedSku) ?? defaultProduct,
    [products, selectedSku, defaultProduct]
  );

  const handleProductChange = (newSku: string) => {
    setSelectedSku(newSku);
    const found = products.find((p) => p.sku === newSku);
    if (found) {
      setUnitCostDigits(String(found.unitPriceCOP));
    }
  };

  const parsedQty = Number.parseInt(quantityInput, 10);
  const validQuantity = Number.isInteger(parsedQty) && parsedQty > 0;

  const parsedUnitCost = Number.parseInt(unitCostDigits || '0', 10);
  const validUnitCost = Number.isInteger(parsedUnitCost) && parsedUnitCost > 0;

  const validDate = entryDate.trim().length > 0;
  const canSubmit = Boolean(selectedProduct && validQuantity && validUnitCost && validDate);

  const availableStock = selectedProduct?.availableStock ?? 0;
  const resultingStock = validQuantity ? availableStock + parsedQty : availableStock;
  const totalEntryValueCOP = validQuantity && validUnitCost ? parsedQty * parsedUnitCost : 0;

  let validationMessage: string | null = null;
  if (!validQuantity && (touchedSubmit || quantityInput !== '')) {
    validationMessage = 'La cantidad que ingresa debe ser un número entero mayor a 0.';
  } else if (!validUnitCost && (touchedSubmit || unitCostDigits !== '')) {
    validationMessage = 'El costo unitario en COP debe ser mayor a $0.';
  } else if (!validDate && touchedSubmit) {
    validationMessage = 'Selecciona una fecha de ingreso válida.';
  }

  const handleQuickAdd = (step: number) => {
    const base = validQuantity ? parsedQty : 0;
    setQuantityInput(String(base + step));
  };

  const handleCostChange = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    setUnitCostDigits(cleaned);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouchedSubmit(true);
    if (!selectedProduct || !canSubmit) return;

    onSaveEntry({
      sku: selectedProduct.sku,
      quantity: parsedQty,
      unitCostCOP: parsedUnitCost,
      entryDate,
      notes: notes.trim(),
    });
  };

  const formattedUnitCostDisplay = formatDigitsToCOPInput(unitCostDigits);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Volver sin guardar</span>
        </button>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Registrar Nueva Entrada
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Ingresa mercancía a bodega para sumar unidades disponibles y actualizar el valor del inventario
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left: Form Card */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 shadow-xs">
          {/* 1. Producto / SKU */}
          <div className="space-y-2">
            <label
              htmlFor="entry-product"
              className="block text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              📦 Producto / SKU <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <select
              id="entry-product"
              required
              value={selectedSku}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition-colors cursor-pointer"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} — {p.name} (Stock actual: {p.availableStock} uds)
                </option>
              ))}
            </select>
            {selectedProduct && (
              <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                <span>Categoría: {selectedProduct.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Mínimo en bodega: {selectedProduct.minStock} uds
                </span>
              </p>
            )}
          </div>

          {/* 2. Cantidad que ingresa */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="entry-quantity"
                className="block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                🔢 Cantidad que ingresa <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Stock actual:{' '}
                <strong className="text-slate-900 dark:text-slate-100">{availableStock} uds</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                id="entry-quantity"
                type="number"
                required
                min={1}
                step={1}
                inputMode="numeric"
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className={`w-32 px-3.5 py-2.5 text-base font-mono tabular-nums font-semibold rounded-lg border focus:outline-none focus:ring-2 transition-colors ${
                  !validQuantity && (touchedSubmit || quantityInput !== '')
                    ? 'border-red-400 dark:border-red-500 text-red-900 dark:text-red-200 bg-red-50/40 dark:bg-red-950/30 focus:border-red-600 focus:ring-red-600/15'
                    : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950/70 focus:border-emerald-600 focus:ring-emerald-600/15'
                }`}
              />

              <div className="flex items-center gap-1.5" role="group" aria-label="Sumar rápido">
                {[5, 10, 20, 50].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => handleQuickAdd(step)}
                    className="px-3 py-2 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    +{step}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Costo unitario en COP + Fecha de ingreso */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label
                htmlFor="entry-unit-cost"
                className="block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                💰 Costo unitario en COP <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-slate-500 dark:text-slate-400 pointer-events-none"
                >
                  $
                </span>
                <input
                  id="entry-unit-cost"
                  type="text"
                  required
                  inputMode="numeric"
                  value={formattedUnitCostDisplay}
                  onChange={(e) => handleCostChange(e.target.value)}
                  placeholder="85.000"
                  className={`w-full pl-8 pr-14 py-2.5 text-sm font-mono tabular-nums font-semibold rounded-lg border focus:outline-none focus:ring-2 transition-colors ${
                    !validUnitCost && (touchedSubmit || unitCostDigits !== '')
                      ? 'border-red-400 dark:border-red-500 text-red-900 dark:text-red-200 bg-red-50/40 dark:bg-red-950/30 focus:border-red-600 focus:ring-red-600/15'
                      : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950/70 focus:border-emerald-600 focus:ring-emerald-600/15'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-slate-400 dark:text-slate-500 pointer-events-none"
                >
                  COP
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {validUnitCost ? `Ej: ${formatCOP(parsedUnitCost)}` : 'Ingresa un valor mayor a $0'}
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="entry-date"
                className="block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                📅 Fecha de ingreso
              </label>
              <input
                id="entry-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono tabular-nums focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition-colors"
              />
            </div>
          </div>

          {/* 4. Observaciones */}
          <div className="space-y-2">
            <label
              htmlFor="entry-notes"
              className="block text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              📝 Observaciones{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                (opcional)
              </span>
            </label>
            <textarea
              id="entry-notes"
              rows={2}
              maxLength={140}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Compra a proveedor distribuidor, factura #4892..."
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition-colors resize-none"
            />
          </div>

          {validationMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-200 text-xs sm:text-sm"
            >
              <AlertCircle
                className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{validationMessage}</span>
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                canSubmit
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
              }`}
            >
              <span aria-hidden="true">📦</span>
              <span>Guardar entrada</span>
            </button>
          </div>
        </div>

        {/* Right: Live Verification Summary */}
        <aside
          aria-label="Resumen previo de la entrada"
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 shadow-xs"
        >
          <div className="space-y-1 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Resumen del ingreso
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Impacto en existencias y capital de bodega al confirmar
            </p>
          </div>

          {selectedProduct && (
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Stock actual</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {formatUnits(availableStock)} uds
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Unidades que ingresan</dt>
                <dd className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {validQuantity ? `+${formatUnits(parsedQty)} uds` : '—'}
                </dd>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <dt className="text-slate-600 dark:text-slate-300 font-medium">Stock resultante</dt>
                <dd className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {validQuantity ? `${formatUnits(resultingStock)} uds` : '—'}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Costo unitario</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {validUnitCost ? formatCOP(parsedUnitCost) : '—'}
                </dd>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-baseline justify-between gap-2">
                <dt className="text-slate-900 dark:text-slate-100 font-semibold">
                  Valor agregado a bodega
                </dt>
                <dd className="font-mono tabular-nums text-xl font-bold text-emerald-700 dark:text-emerald-400">
                  +{formatCOP(totalEntryValueCOP)}
                </dd>
              </div>
            </dl>
          )}

          {canSubmit && selectedProduct && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 text-xs">
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                {resultingStock >= selectedProduct.minStock
                  ? `El stock quedará en ${resultingStock} unidades (nivel óptimo sobre el mínimo de ${selectedProduct.minStock}).`
                  : `El stock subirá a ${resultingStock} unidades (aún por debajo del mínimo de ${selectedProduct.minStock}).`}
              </span>
            </div>
          )}
        </aside>
      </form>
    </div>
  );
}
