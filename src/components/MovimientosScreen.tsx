import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { MovementRecord, MovementType } from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';

interface MovimientosScreenProps {
  movements: MovementRecord[];
  onSelectMovement: (movement: MovementRecord) => void;
  onEditMovement: (movement: MovementRecord) => void;
  onDeleteMovement: (movement: MovementRecord) => void;
  onRegisterExit: () => void;
  onRegisterEntry: () => void;
  onBackToDashboard: () => void;
}

type TypeFilter = 'all' | MovementType;

export function MovimientosScreen({
  movements,
  onSelectMovement,
  onEditMovement,
  onDeleteMovement,
  onRegisterExit,
  onRegisterEntry,
  onBackToDashboard,
}: MovimientosScreenProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMovements = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return movements.filter((m) => {
      if (typeFilter !== 'all' && m.type !== typeFilter) return false;
      if (!query) return true;
      return (
        m.sku.toLowerCase().includes(query) ||
        m.productName.toLowerCase().includes(query) ||
        m.referenceNote.toLowerCase().includes(query)
      );
    });
  }, [movements, typeFilter, searchQuery]);

  const totalEntriesCount = useMemo(
    () => movements.filter((m) => m.type === 'entrada').length,
    [movements]
  );
  const totalExitsCount = useMemo(
    () => movements.filter((m) => m.type === 'salida').length,
    [movements]
  );

  // Empty state when no movements have been registered yet
  if (movements.length === 0) {
    return (
      <section
        aria-label="Movimientos vacío"
        className="max-w-xl mx-auto mt-8 sm:mt-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 sm:p-12 text-center shadow-xs space-y-5"
      >
        <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center mx-auto text-2xl">
          <span role="img" aria-label="Caja de inventario">
            📦
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Tus entradas y salidas vivirán aquí
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Cada vez que compres o vendas mercancía, aparecerá en esta lista
          </p>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={onRegisterEntry}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <span>Registrar movimiento</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver al Dashboard</span>
          </button>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Movimientos del mes
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Historial cronológico de entradas y salidas registradas · Selecciona un movimiento para ver su detalle
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onRegisterEntry}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span aria-hidden="true">📦</span>
            <span>Registrar entrada</span>
          </button>

          <button
            type="button"
            onClick={onRegisterExit}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            <span>Registrar salida</span>
          </button>
        </div>
      </div>

      {/* Main Card */}
      <section
        aria-label="Lista cronológica de movimientos"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        {/* Filter Toolbar */}
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="group"
            aria-label="Filtrar por tipo de movimiento"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start"
          >
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                typeFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Todos ({movements.length})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('salida')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                typeFilter === 'salida'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Salidas ({totalExitsCount})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('entrada')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                typeFilter === 'entrada'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Entradas ({totalEntriesCount})
            </button>
          </div>

          <div className="relative w-full lg:max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por SKU, producto o nota..."
              aria-label="Buscar movimientos"
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
            />
          </div>
        </div>

        {filteredMovements.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No se encontraron movimientos con ese criterio
            </p>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setSearchQuery('');
              }}
              className="inline-flex items-center px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Mostrar todos los movimientos
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                    <th scope="col" className="py-3 pl-6 pr-4">
                      Tipo y fecha
                    </th>
                    <th scope="col" className="py-3 px-4">
                      SKU y producto
                    </th>
                    <th scope="col" className="py-3 px-4 text-right">
                      Cantidad
                    </th>
                    <th scope="col" className="py-3 px-4 text-right">
                      Valor unitario
                    </th>
                    <th scope="col" className="py-3 px-4 text-right">
                      Total
                    </th>
                    <th scope="col" className="py-3 pl-4 pr-6 text-right">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredMovements.map((mov) => {
                    const isExit = mov.type === 'salida';
                    return (
                      <tr
                        key={mov.id}
                        onClick={() => onSelectMovement(mov)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 pl-6 pr-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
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
                            <div>
                              <p
                                className={`text-sm font-medium ${
                                  isExit
                                    ? 'text-slate-900 dark:text-slate-100'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {isExit ? 'Salida' : 'Entrada'}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                {mov.dateLabel}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {mov.sku}
                              </span>
                              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                {mov.productName}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
                              {mov.referenceNote}
                            </p>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span
                            className={`font-mono tabular-nums text-sm font-semibold ${
                              isExit
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {isExit ? '−' : '+'}
                            {formatUnits(mov.quantity)} uds
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums text-sm text-slate-600 dark:text-slate-300">
                          {formatCOP(mov.unitPriceCOP)}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {formatCOP(mov.totalCOP)}
                        </td>

                        <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditMovement(mov);
                              }}
                              aria-label={`Editar movimiento ${mov.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteMovement(mov);
                              }}
                              aria-label={`Eliminar movimiento ${mov.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-200/70 dark:border-red-800/60 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Eliminar</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectMovement(mov);
                              }}
                              aria-label={`Ver detalle de ${mov.id}`}
                              className="inline-flex items-center gap-0.5 pl-2 pr-1.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md transition-colors cursor-pointer"
                            >
                              <span>Detalle</span>
                              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <ul className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredMovements.map((mov) => {
                const isExit = mov.type === 'salida';
                return (
                  <li key={mov.id} className="p-4 space-y-3">
                    <button
                      type="button"
                      onClick={() => onSelectMovement(mov)}
                      className="w-full text-left flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className={`font-medium ${
                              isExit
                                ? 'text-slate-700 dark:text-slate-300'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {isExit ? 'Salida' : '📦 Entrada'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{mov.sku}</span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {mov.productName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{mov.dateLabel}</p>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        <p
                          className={`font-mono tabular-nums text-sm font-semibold ${
                            isExit
                              ? 'text-slate-900 dark:text-slate-100'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isExit ? '−' : '+'}
                          {formatUnits(mov.quantity)} uds
                        </p>
                        <p className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                          {formatCOP(mov.totalCOP)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => onSelectMovement(mov)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md transition-colors cursor-pointer mr-auto"
                      >
                        <span>Ver detalle</span>
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditMovement(mov)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteMovement(mov)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-200/70 dark:border-red-800/60 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
