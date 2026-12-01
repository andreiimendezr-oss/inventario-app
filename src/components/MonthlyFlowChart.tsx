import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { PeriodMovement } from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';

interface MonthlyFlowChartProps {
  dailyData: PeriodMovement[];
  weeklyData: PeriodMovement[];
  totalEntriesUnits: number;
  totalExitsUnits: number;
}

type ChartMode = 'daily' | 'weekly';

function formatShortDayAxis(dateRange: string): string {
  // Converts "18 nov 2026" -> "18/11" and "01 dic 2026" -> "01/12"
  const parts = dateRange.split(' ');
  const day = parts[0] ?? '';
  const monthAbbr = (parts[1] ?? '').toLowerCase();
  const monthMap: Record<string, string> = {
    ene: '01',
    feb: '02',
    mar: '03',
    abr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    ago: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dic: '12',
  };
  return `${day}/${monthMap[monthAbbr] ?? monthAbbr}`;
}

export function MonthlyFlowChart({
  dailyData,
  weeklyData,
  totalEntriesUnits,
  totalExitsUnits,
}: MonthlyFlowChartProps) {
  const [mode, setMode] = useState<ChartMode>('daily');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const data = mode === 'daily' ? dailyData : weeklyData;

  const highestValue = Math.max(
    mode === 'daily' ? 48 : 140,
    ...data.map((d) => Math.max(d.entries, d.exits))
  );
  const stepUnit = mode === 'daily' ? 15 : 40;
  const maxVal = Math.ceil(highestValue / stepUnit) * stepUnit;
  const yTicks = [0, maxVal * 0.25, maxVal * 0.5, maxVal * 0.75, maxVal];

  const netBalance = totalEntriesUnits - totalExitsUnits;

  const svgW = 680;
  const svgH = 260;
  const padL = 44;
  const padR = 22;
  const padT = 22;
  const padB = 56;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const yPos = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const getPointX = (idx: number) => {
    if (mode === 'weekly') {
      const groupW = plotW / data.length;
      return padL + idx * groupW + groupW / 2;
    }
    if (data.length <= 1) return padL + plotW / 2;
    return padL + (idx / (data.length - 1)) * plotW;
  };

  const activeItem = activeIdx !== null ? data[activeIdx] : null;
  const activeXPercent =
    activeIdx !== null ? Math.min(82, Math.max(18, (getPointX(activeIdx) / svgW) * 100)) : 50;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col justify-between h-full">
      {/* Header + Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="space-y-1">
          <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
            {mode === 'daily'
              ? 'Actividad diaria (Entradas vs. Salidas)'
              : 'Flujo semanal (Entradas vs. Salidas)'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Pasa el mouse sobre cualquier fecha para ver unidades ingresadas y vendidas
          </p>
        </div>

        <div
          role="group"
          aria-label="Tipo de gráfica"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              setMode('daily');
              setActiveIdx(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'daily'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Actividad diaria
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('weekly');
              setActiveIdx(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'weekly'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Por semana
          </button>
        </div>
      </div>

      {/* Inline Month Totals */}
      <div className="grid grid-cols-3 gap-3 py-3.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Entradas</p>
            <p className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              +{formatUnits(totalEntriesUnits)} uds
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Salidas / Ventas
            </p>
            <p className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
              −{formatUnits(totalExitsUnits)} uds
            </p>
          </div>
        </div>

        <div className="min-w-0 text-right sm:text-left">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Balance neto</p>
          <p
            className={`font-mono tabular-nums text-xs sm:text-sm font-semibold ${
              netBalance >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {netBalance >= 0 ? `+${formatUnits(netBalance)}` : formatUnits(netBalance)} uds
          </p>
        </div>
      </div>

      {/* Chart Area with Interactive Hover Tooltip */}
      <div className="pt-4 space-y-2 relative">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-4 text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" aria-hidden="true" />
              Unidades ingresadas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" aria-hidden="true" />
              Unidades vendidas
            </span>
          </div>
        </div>

        {/* Floating Tooltip */}
        {activeItem && (
          <div
            role="status"
            style={{ left: `${activeXPercent}%` }}
            className="pointer-events-none absolute top-10 -translate-x-1/2 z-20 bg-slate-900 dark:bg-slate-800 border border-transparent dark:border-slate-700 text-white rounded-lg px-3.5 py-2.5 shadow-md text-xs w-52 space-y-1.5"
          >
            <p className="font-semibold text-slate-100 border-b border-slate-700 pb-1">
              {activeItem.dateRange}
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-emerald-300">Ingresadas:</span>
              <span className="font-mono tabular-nums font-semibold text-white">
                +{formatUnits(activeItem.entries)} uds
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-blue-300">Vendidas:</span>
              <span className="font-mono tabular-nums font-semibold text-white">
                −{formatUnits(activeItem.exits)} uds
              </span>
            </div>
            <div className="pt-1 border-t border-slate-800 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>Ventas del día:</span>
              <span className="font-mono tabular-nums">{formatCOP(activeItem.exitsValueCOP)}</span>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label="Gráfica de actividad diaria de entradas y salidas"
        >
          {/* Horizontal grid lines + Y axis */}
          {yTicks.map((tick) => {
            const y = yPos(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={y}
                  y2={y}
                  className={
                    tick === 0
                      ? 'stroke-slate-400 dark:stroke-slate-600'
                      : 'stroke-slate-100 dark:stroke-slate-800'
                  }
                  strokeWidth={tick === 0 ? 1.2 : 1}
                />
                <text
                  x={padL - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono tabular-nums"
                >
                  {Math.round(tick)}
                </text>
              </g>
            );
          })}

          {mode === 'daily' ? (
            (() => {
              const entriesPath = data
                .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getPointX(i)} ${yPos(d.entries)}`)
                .join(' ');
              const exitsPath = data
                .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getPointX(i)} ${yPos(d.exits)}`)
                .join(' ');
              const entriesAreaPath = `${entriesPath} L ${getPointX(data.length - 1)} ${yPos(0)} L ${getPointX(0)} ${yPos(0)} Z`;
              const stepW = data.length > 1 ? plotW / (data.length - 1) : plotW;

              return (
                <g>
                  <defs>
                    <linearGradient id="dailyEntriesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#059669" stopOpacity="0.14" />
                      <stop offset="100%" stopColor="#059669" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  <path d={entriesAreaPath} fill="url(#dailyEntriesFill)" />

                  {/* Exits (Sales) line */}
                  <path
                    d={exitsPath}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Entries line */}
                  <path
                    d={entriesPath}
                    fill="none"
                    stroke="#059669"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Points, X-axis ticks, and visible date labels */}
                  {data.map((d, i) => {
                    const cx = getPointX(i);
                    const isHovered = activeIdx === i;

                    return (
                      <g
                        key={d.id}
                        onMouseEnter={() => setActiveIdx(i)}
                        onMouseLeave={() => setActiveIdx(null)}
                        className="cursor-pointer"
                      >
                        {isHovered && (
                          <line
                            x1={cx}
                            x2={cx}
                            y1={padT}
                            y2={yPos(0)}
                            className="stroke-slate-300 dark:stroke-slate-700"
                            strokeWidth={1.2}
                            strokeDasharray="3 3"
                          />
                        )}

                        {/* X-axis tick mark */}
                        <line
                          x1={cx}
                          x2={cx}
                          y1={yPos(0)}
                          y2={yPos(0) + 5}
                          className="stroke-slate-400 dark:stroke-slate-600"
                          strokeWidth={1}
                        />

                        {/* Visible X-axis date label */}
                        <text
                          x={cx}
                          y={yPos(0) + 19}
                          textAnchor="middle"
                          className={`text-[10.5px] font-mono tabular-nums ${
                            isHovered
                              ? 'fill-slate-900 dark:fill-slate-100 font-semibold'
                              : 'fill-slate-600 dark:fill-slate-400'
                          }`}
                        >
                          {formatShortDayAxis(d.dateRange)}
                        </text>

                        {/* Data points */}
                        <circle
                          cx={cx}
                          cy={yPos(d.exits)}
                          r={isHovered ? 5.5 : 3.5}
                          fill="#2563EB"
                          className="stroke-white dark:stroke-slate-900"
                          strokeWidth={2}
                        />
                        <circle
                          cx={cx}
                          cy={yPos(d.entries)}
                          r={isHovered ? 5.5 : 3.5}
                          fill="#059669"
                          className="stroke-white dark:stroke-slate-900"
                          strokeWidth={2}
                        />

                        {/* Wide hover hit area */}
                        <rect
                          x={cx - stepW / 2}
                          y={padT}
                          width={stepW}
                          height={plotH + 34}
                          fill="transparent"
                        />
                      </g>
                    );
                  })}

                  {/* Explicit X-axis title */}
                  <text
                    x={padL + plotW / 2}
                    y={svgH - 8}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[11px] font-medium"
                  >
                    Fecha (día / mes)
                  </text>
                </g>
              );
            })()
          ) : (
            /* Weekly Grouped Bars */
            <g>
              {data.map((d, idx) => {
                const groupW = plotW / data.length;
                const centerX = getPointX(idx);
                const barW = Math.min(36, groupW * 0.24);
                const gap = 8;

                const entH = (d.entries / maxVal) * plotH;
                const exH = (d.exits / maxVal) * plotH;
                const entY = yPos(d.entries);
                const exY = yPos(d.exits);
                const isHovered = activeIdx === idx;

                return (
                  <g
                    key={d.id}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseLeave={() => setActiveIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={padL + idx * groupW + 6}
                      y={padT}
                      width={groupW - 12}
                      height={plotH}
                      rx={8}
                      className={isHovered ? 'fill-slate-50 dark:fill-slate-800/60' : 'fill-transparent'}
                    />

                    <rect
                      x={centerX - barW - gap / 2}
                      y={entY}
                      width={barW}
                      height={entH}
                      rx={4}
                      fill={isHovered ? '#047857' : '#059669'}
                    />
                    <text
                      x={centerX - barW / 2 - gap / 2}
                      y={entY - 6}
                      textAnchor="middle"
                      className="fill-emerald-700 dark:fill-emerald-400 text-[11px] font-mono font-medium tabular-nums"
                    >
                      {d.entries}
                    </text>

                    <rect
                      x={centerX + gap / 2}
                      y={exY}
                      width={barW}
                      height={exH}
                      rx={4}
                      fill={isHovered ? '#1D4ED8' : '#2563EB'}
                    />
                    <text
                      x={centerX + barW / 2 + gap / 2}
                      y={exY - 6}
                      textAnchor="middle"
                      className="fill-blue-700 dark:fill-blue-400 text-[11px] font-mono font-medium tabular-nums"
                    >
                      {d.exits}
                    </text>

                    <text
                      x={centerX}
                      y={yPos(0) + 19}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-300 text-[12px] font-medium"
                    >
                      {d.label}
                    </text>
                    <text
                      x={centerX}
                      y={svgH - 12}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[10.5px]"
                    >
                      Días {d.dateRange}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
