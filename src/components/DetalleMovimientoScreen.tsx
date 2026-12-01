import { ArrowLeft, ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import { ComputedProduct, MovementRecord } from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';

interface DetalleMovimientoScreenProps {
  movement: MovementRecord | null;
  productSnapshot?: ComputedProduct;
  onBack: () => void;
  onEdit: (movement: MovementRecord) => void;
  onDelete: (movement: MovementRecord) => void;
}

export function DetalleMovimientoScreen({
  movement,
  productSnapshot,
  onBack,
  onEdit,
  onDelete,
}: DetalleMovimientoScreenProps) {
  if (!movement) {
    return (
      <section
        aria-label="Detalle vacío"
        className="max-w-xl mx-auto mt-10 sm:mt-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-8 py-14 text-center shadow-xs"
      >
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
          Selecciona un movimiento para ver el detalle
        </p>
      </section>
    );
  }

  const isExit = movement.type === 'salida';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Action Row: Volver, Editar & Eliminar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver</span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onEdit(movement)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
            <span>Editar</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(movement)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Eliminar</span>
          </button>
        </div>
      </div>

      {/* Main Detail Card */}
      <section
        aria-label="Detalle completo del movimiento"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        {/* Header Summary */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                isExit
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/70'
              }`}
            >
              {isExit ? (
                <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
              ) : (
                <span className="text-lg leading-none" role="img" aria-label="Entrada">
                  📦
                </span>
              )}
            </span>
            <div className="space-y-1">
              <p
                className={`text-xs font-mono tabular-nums ${
                  isExit
                    ? 'text-slate-500 dark:text-slate-400'
                    : 'text-emerald-700 dark:text-emerald-400 font-medium'
                }`}
              >
                {movement.id} · {isExit ? 'Salida de inventario' : 'Entrada a bodega'}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                {movement.productName}
              </h1>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total del movimiento</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {formatCOP(movement.totalCOP)}
            </p>
          </div>
        </div>

        {/* Structured Key-Value Grid */}
        <dl className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-sm text-slate-500 dark:text-slate-400">Código (SKU)</dt>
            <dd className="sm:col-span-2 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
              {movement.sku}
            </dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-sm text-slate-500 dark:text-slate-400">Producto</dt>
            <dd className="sm:col-span-2 text-sm font-medium text-slate-900 dark:text-slate-100">
              {movement.productName}{' '}
              <span className="text-slate-500 dark:text-slate-400 font-normal">
                · {movement.category}
              </span>
            </dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-sm text-slate-500 dark:text-slate-400">Cantidad</dt>
            <dd className="sm:col-span-2 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isExit ? '−' : '+'}
              {formatUnits(movement.quantity)} unidades
            </dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-sm text-slate-500 dark:text-slate-400">Valor unitario</dt>
            <dd className="sm:col-span-2 font-mono tabular-nums text-sm font-medium text-slate-900 dark:text-slate-100">
              {formatCOP(movement.unitPriceCOP)}
            </dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-sm text-slate-500 dark:text-slate-400">Valor total</dt>
            <dd className="sm:col-span-2 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
              {formatCOP(movement.totalCOP)}
            </dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-sm text-slate-500 dark:text-slate-400">Fecha y hora</dt>
            <dd className="sm:col-span-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums">
              {movement.dateLabel}
            </dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-sm text-slate-500 dark:text-slate-400">Referencia / nota</dt>
            <dd className="sm:col-span-2 text-sm text-slate-700 dark:text-slate-300">
              {movement.referenceNote}
            </dd>
          </div>

          {productSnapshot && (
            <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50/70 dark:bg-slate-800/40">
              <dt className="text-sm text-slate-500 dark:text-slate-400">
                Stock actual en bodega
              </dt>
              <dd className="sm:col-span-2 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatUnits(productSnapshot.availableStock)} unidades disponibles{' '}
                <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                  (Mínimo: {formatUnits(productSnapshot.minStock)} uds)
                </span>
              </dd>
            </div>
          )}
        </dl>
      </section>
    </div>
  );
}
