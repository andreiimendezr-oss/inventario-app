import { ArrowRight, ArrowUpRight, ChevronRight } from 'lucide-react';
import { MovementRecord } from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';

interface DashboardRecentMovementsProps {
  movements: MovementRecord[];
  onSelectMovement: (movement: MovementRecord) => void;
  onViewAll: () => void;
}

export function DashboardRecentMovements({
  movements,
  onSelectMovement,
  onViewAll,
}: DashboardRecentMovementsProps) {
  const recent = movements.slice(0, 5);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="space-y-1">
          <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
            Últimos movimientos
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Actividad reciente · Haz clic para ver el detalle
          </p>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 whitespace-nowrap shrink-0 cursor-pointer py-1"
        >
          <span>Ver todos</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <ul className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
        {recent.map((mov) => {
          const isExit = mov.type === 'salida';
          return (
            <li key={mov.id}>
              <button
                type="button"
                onClick={() => onSelectMovement(mov)}
                className="w-full py-3 px-2 -mx-2 rounded-lg flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isExit
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/70'
                    }`}
                  >
                    {isExit ? (
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <span className="text-sm leading-none" role="img" aria-label="Entrada">
                        📦
                      </span>
                    )}
                  </span>

                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {mov.productName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                      <span className="font-mono tabular-nums">{mov.sku}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isExit
                            ? 'text-slate-600 dark:text-slate-300'
                            : 'text-emerald-700 dark:text-emerald-400 font-medium'
                        }
                      >
                        {isExit ? 'Salida' : 'Entrada'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{mov.dateLabel}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <p
                      className={`font-mono tabular-nums text-xs sm:text-sm font-semibold ${
                        isExit
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {isExit ? '−' : '+'}
                      {formatUnits(mov.quantity)} uds
                    </p>
                    <p className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {formatCOP(mov.totalCOP)}
                    </p>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
