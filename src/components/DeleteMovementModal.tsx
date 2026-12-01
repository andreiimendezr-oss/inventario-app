import { useEffect, useState } from 'react';
import { AlertCircle, Trash2, X } from 'lucide-react';
import { MovementRecord } from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';

interface DeleteMovementModalProps {
  movement: MovementRecord;
  onClose: () => void;
  onConfirmDelete: (movementId: string) => { ok: boolean; error?: string };
}

export function DeleteMovementModal({
  movement,
  onClose,
  onConfirmDelete,
}: DeleteMovementModalProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isExit = movement.type === 'salida';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleConfirm = () => {
    setErrorMessage(null);
    const result = onConfirmDelete(movement.id);
    if (!result.ok) {
      setErrorMessage(result.error ?? 'No se pudo eliminar este movimiento.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-movement-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 dark:bg-black/70 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/70 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="delete-movement-title"
              className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              Eliminar {movement.id}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar confirmación"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4">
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

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            ¿Estás seguro de eliminar este movimiento? Al eliminarlo, se recalculará
            automáticamente el stock disponible y los totales del Dashboard.
          </p>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`font-semibold ${
                  isExit
                    ? 'text-slate-700 dark:text-slate-300'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {isExit ? 'Salida' : '📦 Entrada'} · {movement.sku}
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {isExit ? '−' : '+'}
                {formatUnits(movement.quantity)} uds
              </span>
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {movement.productName}
            </p>
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 pt-0.5">
              <span>{movement.dateLabel}</span>
              <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                {formatCOP(movement.totalCOP)}
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-lg transition-colors cursor-pointer"
            >
              Eliminar movimiento
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
