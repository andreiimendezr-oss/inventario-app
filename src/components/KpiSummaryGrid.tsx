import { AlertTriangle, Boxes, CheckCircle2, ShieldAlert, Wallet } from 'lucide-react';
import { formatCOP, formatPercent, formatUnits } from '../utils/formatters';

export interface WarehouseSummaryData {
  periodLabel: string;
  warehouseName: string;
  totalValueCOP: number;
  totalInitialUnits: number;
  totalEntriesUnits: number;
  totalExitsUnits: number;
  totalAvailableUnits: number;
  optimalCount: number;
  lowCount: number;
  outCount: number;
  criticalCount: number;
  totalSkus: number;
  optimalPercent: number;
  criticalPercent: number;
}

interface KpiSummaryGridProps {
  summary: WarehouseSummaryData;
}

export function KpiSummaryGrid({ summary }: KpiSummaryGridProps) {
  const {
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
  } = summary;

  const lowPercent = totalSkus > 0 ? Math.round((lowCount / totalSkus) * 100) : 0;
  const outPercent = Math.max(0, 100 - optimalPercent - lowPercent);

  return (
    <section aria-label="Resumen general del inventario" className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Valor total del inventario */}
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-slate-600 dark:text-slate-400">
              Valor total del inventario
            </span>
            <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>

          <div className="space-y-1.5">
            <p className="font-mono tabular-nums text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {formatCOP(totalValueCOP)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span>{totalSkus} referencias activas</span>
              <span aria-hidden="true">·</span>
              <span>Capital en bodega</span>
            </p>
          </div>
        </article>

        {/* KPI 2: Total de unidades disponibles */}
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-slate-600 dark:text-slate-400">
              Unidades disponibles
            </span>
            <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Boxes className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>

          <div className="space-y-1.5">
            <p className="font-mono tabular-nums text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {formatUnits(totalAvailableUnits)}{' '}
              <span className="text-sm font-sans font-normal text-slate-500 dark:text-slate-400">
                unidades
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {formatUnits(totalInitialUnits)} ini + {formatUnits(totalEntriesUnits)} ent −{' '}
              {formatUnits(totalExitsUnits)} sal
            </p>
          </div>
        </article>

        {/* KPI 3: Productos con stock bajo o agotados */}
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-slate-600 dark:text-slate-400">
              Alertas de stock bajo
            </span>
            <span className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <p className="font-mono tabular-nums text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {criticalCount}{' '}
                <span className="text-sm font-sans font-normal text-slate-500 dark:text-slate-400">
                  productos
                </span>
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-md px-2 py-0.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                En alerta
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <span className="font-medium text-red-700 dark:text-red-400 tabular-nums">
                {outCount} agotados
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="font-medium text-amber-700 dark:text-amber-400 tabular-nums">
                {lowCount} stock bajo
              </span>
            </p>
          </div>
        </article>

        {/* KPI 4: Salud del inventario */}
        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-slate-600 dark:text-slate-400">
              Salud del inventario
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono tabular-nums text-2xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-400">
                {formatPercent(optimalPercent)}{' '}
                <span className="text-xs font-sans font-medium text-slate-600 dark:text-slate-400">
                  Óptimo
                </span>
              </p>
              <p className="font-mono tabular-nums text-sm font-medium text-red-700 dark:text-red-400">
                {formatPercent(criticalPercent)}{' '}
                <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                  Crítico
                </span>
              </p>
            </div>

            <div
              className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex"
              role="img"
              aria-label={`Salud del inventario: ${optimalPercent}% en estado óptimo, ${lowPercent}% con stock bajo y ${outPercent}% agotado`}
            >
              <div
                style={{ width: `${optimalPercent}%` }}
                className="bg-emerald-600 h-full transition-all duration-300"
              />
              <div
                style={{ width: `${lowPercent}%` }}
                className="bg-amber-500 h-full border-l border-white dark:border-slate-900 transition-all duration-300"
              />
              <div
                style={{ width: `${outPercent}%` }}
                className="bg-red-600 h-full border-l border-white dark:border-slate-900 transition-all duration-300"
              />
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {optimalCount} de {totalSkus} referencias en nivel saludable
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
