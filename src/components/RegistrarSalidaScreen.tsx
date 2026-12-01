import { FormEvent, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { ComputedProduct } from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';

interface RegistrarSalidaScreenProps {
  products: ComputedProduct[];
  onSaveExit: (payload: {
    sku: string;
    quantity: number;
    referenceNote: string;
  }) => void;
  onCancel: () => void;
}

const QUICK_NOTES = ['Venta directa en tienda', 'Pedido WhatsApp', 'Despacho domicilio'];

export function RegistrarSalidaScreen({
  products,
  onSaveExit,
  onCancel,
}: RegistrarSalidaScreenProps) {
  // Default to the first product with available stock so the user can finish in < 30 seconds
  const defaultProduct = useMemo(
    () => products.find((p) => p.availableStock > 0) ?? products[0],
    [products]
  );

  const [selectedSku, setSelectedSku] = useState<string>(defaultProduct?.sku ?? '');
  const [quantityInput, setQuantityInput] = useState<string>('1');
  const [referenceNote, setReferenceNote] = useState<string>('Venta directa en tienda');

  const selectedProduct = useMemo(
    () => products.find((p) => p.sku === selectedSku) ?? defaultProduct,
    [products, selectedSku, defaultProduct]
  );

  const parsedQty = Number.parseInt(quantityInput, 10);
  const validPositiveInt = Number.isInteger(parsedQty) && parsedQty > 0;
  const availableStock = selectedProduct?.availableStock ?? 0;
  const hasSufficientStock = validPositiveInt && parsedQty <= availableStock;

  const estimatedRemaining = validPositiveInt
    ? availableStock - parsedQty
    : availableStock;
  const estimatedTotalCOP = validPositiveInt
    ? parsedQty * (selectedProduct?.unitPriceCOP ?? 0)
    : 0;

  let stockError: string | null = null;
  if (availableStock <= 0) {
    stockError = `Sin existencias: ${selectedProduct?.name} tiene 0 unidades disponibles en bodega.`;
  } else if (!validPositiveInt) {
    stockError = 'Ingresa una cantidad entera mayor o igual a 1 unidad.';
  } else if (parsedQty > availableStock) {
    stockError = `Stock insuficiente: intentas descontar ${parsedQty} unidades, pero solo hay ${availableStock} disponibles.`;
  }

  const handleQuickAdd = (delta: number) => {
    const base = validPositiveInt ? parsedQty : 0;
    const next = base + delta;
    setQuantityInput(String(next));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !hasSufficientStock) return;
    onSaveExit({
      sku: selectedProduct.sku,
      quantity: parsedQty,
      referenceNote: referenceNote.trim() || 'Venta directa en tienda',
    });
  };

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
          Registrar salida o venta
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Descuenta unidades de bodega verificando disponibilidad en tiempo real
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left: Form Inputs */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          {/* 1. Product Selector */}
          <div className="space-y-2">
            <label
              htmlFor="exit-product"
              className="block text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Producto
            </label>
            <select
              id="exit-product"
              value={selectedSku}
              onChange={(e) => setSelectedSku(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors cursor-pointer"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} — {p.name} ({p.availableStock} uds disp. · {formatCOP(p.unitPriceCOP)})
                </option>
              ))}
            </select>
            {selectedProduct && (
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span>Categoría: {selectedProduct.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Mínimo sugerido: {selectedProduct.minStock} uds
                </span>
              </p>
            )}
          </div>

          {/* 2. Quantity + Quick Tap Increments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="exit-quantity"
                className="block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Cantidad a descontar
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Disponible:{' '}
                <strong className="text-slate-900 dark:text-slate-100">{availableStock} uds</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                id="exit-quantity"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className={`w-32 px-3.5 py-2.5 text-base font-mono tabular-nums font-semibold rounded-lg border focus:outline-none focus:ring-2 transition-colors ${
                  stockError
                    ? 'border-red-400 dark:border-red-500 text-red-900 dark:text-red-200 bg-red-50/40 dark:bg-red-950/30 focus:border-red-600 focus:ring-red-600/15'
                    : 'border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950/70 focus:border-blue-600 focus:ring-blue-600/15'
                }`}
              />

              <div className="flex items-center gap-1.5" role="group" aria-label="Sumar rápido">
                {[1, 2, 5, 10].map((step) => (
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

          {/* 3. Quick Note */}
          <div className="space-y-2">
            <label
              htmlFor="exit-note"
              className="block text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Referencia o motivo
            </label>
            <input
              id="exit-note"
              type="text"
              maxLength={80}
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
              placeholder="Ej. Venta directa en tienda"
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950/70 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
            />
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {QUICK_NOTES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReferenceNote(preset)}
                  className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                    referenceNote === preset
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Stock Validation Feedback */}
          {stockError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-200 text-xs sm:text-sm"
            >
              <AlertCircle
                className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{stockError}</span>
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
              disabled={!hasSufficientStock}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                hasSufficientStock
                  ? 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              <span>Guardar salida</span>
            </button>
          </div>
        </div>

        {/* Right: Live Verification Summary */}
        <aside
          aria-label="Resumen previo de la salida"
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-1 pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Verificación inmediata
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Impacto estimado en bodega al confirmar la salida
            </p>
          </div>

          {selectedProduct && (
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Valor unitario</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {formatCOP(selectedProduct.unitPriceCOP)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Stock actual</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {formatUnits(availableStock)} uds
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Unidades a descontar</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {validPositiveInt ? `−${formatUnits(parsedQty)} uds` : '—'}
                </dd>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <dt className="text-slate-600 dark:text-slate-300 font-medium">Stock resultante</dt>
                <dd
                  className={`font-mono tabular-nums font-semibold ${
                    !hasSufficientStock
                      ? 'text-red-700 dark:text-red-400'
                      : estimatedRemaining === 0
                      ? 'text-red-700 dark:text-red-400'
                      : estimatedRemaining < selectedProduct.minStock
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {hasSufficientStock ? `${formatUnits(estimatedRemaining)} uds` : 'No válido'}
                </dd>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-baseline justify-between gap-2">
                <dt className="text-slate-900 dark:text-slate-100 font-semibold">
                  Total de la salida
                </dt>
                <dd className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-slate-100">
                  {formatCOP(estimatedTotalCOP)}
                </dd>
              </div>
            </dl>
          )}

          {hasSufficientStock && selectedProduct && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 text-xs">
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Stock verificado.{' '}
                {estimatedRemaining === 0
                  ? 'El producto quedará agotado tras esta salida.'
                  : estimatedRemaining < selectedProduct.minStock
                  ? 'El producto pasará a estado de stock bajo tras esta salida.'
                  : 'El producto se mantendrá en nivel óptimo.'}
              </span>
            </div>
          )}
        </aside>
      </form>
    </div>
  );
}
