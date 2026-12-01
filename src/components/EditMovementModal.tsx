import { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowUpRight, X } from 'lucide-react';
import {
  ComputedProduct,
  EditMovementPayload,
  MovementRecord,
} from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';
import { toDateInputValue } from '../utils/inventoryEngine';

interface EditMovementModalProps {
  movement: MovementRecord;
  products: ComputedProduct[];
  onClose: () => void;
  onSave: (payload: EditMovementPayload) => { ok: boolean; error?: string };
}

export function EditMovementModal({
  movement,
  products,
  onClose,
  onSave,
}: EditMovementModalProps) {
  const isExit = movement.type === 'salida';

  const [sku, setSku] = useState(movement.sku);
  const [quantityInput, setQuantityInput] = useState(String(movement.quantity));
  const [unitPriceInput, setUnitPriceInput] = useState(String(movement.unitPriceCOP));
  const [dateInput, setDateInput] = useState(() => toDateInputValue(movement.dateISO));
  const [referenceNote, setReferenceNote] = useState(movement.referenceNote);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      selectRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const parsedQuantity = Number.parseInt(quantityInput, 10) || 0;
  const parsedUnitPrice = Number.parseInt(unitPriceInput.replace(/[^\d]/g, ''), 10) || 0;
  const estimatedTotal = parsedQuantity > 0 && parsedUnitPrice > 0 ? parsedQuantity * parsedUnitPrice : 0;

  const selectedProduct = products.find((p) => p.sku === sku);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!sku) {
      setErrorMessage('Selecciona un producto válido.');
      return;
    }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
      setErrorMessage('La cantidad debe ser un número entero mayor a 0.');
      return;
    }
    if (parsedUnitPrice <= 0) {
      setErrorMessage('El valor unitario en COP debe ser mayor a 0.');
      return;
    }
    if (!dateInput || !/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
      setErrorMessage('Selecciona una fecha válida.');
      return;
    }

    const result = onSave({
      id: movement.id,
      sku,
      quantity: parsedQuantity,
      unitPriceCOP: parsedUnitPrice,
      dateInput,
      referenceNote: referenceNote.trim() || (isExit ? 'Salida de inventario' : 'Ingreso de mercancía a bodega'),
    });

    if (!result.ok) {
      setErrorMessage(result.error ?? 'No se pudo actualizar el movimiento.');
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-movement-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 dark:bg-black/70 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isExit
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/70'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/70'
              }`}
            >
              {isExit ? (
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              ) : (
                <span className="text-base leading-none" role="img" aria-label="Entrada">
                  📦
                </span>
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {movement.id} · {isExit ? 'Salida de inventario' : 'Entrada a bodega'}
              </p>
              <h2
                id="edit-movement-title"
                className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                Editar movimiento
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de edición"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 px-3.5 py-2.5 text-xs sm:text-sm text-red-900 dark:text-red-200"
            >
              <AlertCircle
                className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Product */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-mov-product"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Producto / SKU
            </label>
            <select
              ref={selectRef}
              id="edit-mov-product"
              value={sku}
              onChange={(e) => {
                setSku(e.target.value);
                setErrorMessage(null);
              }}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
            >
              {products.map((product) => (
                <option key={product.sku} value={product.sku}>
                  {product.sku} · {product.name} (Stock actual: {formatUnits(product.availableStock)} uds)
                </option>
              ))}
            </select>
            {selectedProduct && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Precio actual en catálogo:{' '}
                <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                  {formatCOP(selectedProduct.unitPriceCOP)}
                </span>{' '}
                · Disponible: {formatUnits(selectedProduct.availableStock)} uds
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Quantity */}
            <div className="space-y-1.5">
              <label
                htmlFor="edit-mov-qty"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Cantidad (unidades)
              </label>
              <input
                id="edit-mov-qty"
                type="number"
                min={1}
                step={1}
                value={quantityInput}
                onChange={(e) => {
                  setQuantityInput(e.target.value);
                  setErrorMessage(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
              />
            </div>

            {/* Unit price */}
            <div className="space-y-1.5">
              <label
                htmlFor="edit-mov-price"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Valor unitario (COP)
              </label>
              <input
                id="edit-mov-price"
                type="text"
                inputMode="numeric"
                value={unitPriceInput}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, '');
                  setUnitPriceInput(digits);
                  setErrorMessage(null);
                }}
                placeholder="Ej. 85000"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
              />
              {parsedUnitPrice > 0 && (
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatCOP(parsedUnitPrice)} c/u
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Date */}
            <div className="space-y-1.5">
              <label
                htmlFor="edit-mov-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Fecha del movimiento
              </label>
              <input
                id="edit-mov-date"
                type="date"
                value={dateInput}
                onChange={(e) => {
                  setDateInput(e.target.value);
                  setErrorMessage(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
              />
            </div>

            {/* Computed Total */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Total recalculado
              </span>
              <div className="px-3.5 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatCOP(estimatedTotal)}
              </div>
            </div>
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-mov-note"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Referencia / observación (opcional)
            </label>
            <input
              id="edit-mov-note"
              type="text"
              maxLength={140}
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
              placeholder="Ej. Ajuste por factura #4821"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`px-5 py-2.5 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer ${
                isExit
                  ? 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
                  : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
              }`}
            >
              Guardar cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
