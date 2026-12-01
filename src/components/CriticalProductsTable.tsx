import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Home,
  Laptop,
  Minus,
  Package,
  Plus,
  Search,
  Shirt,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { INVENTORY_CATEGORIES } from '../data/inventoryMock';
import { ComputedProduct, InventoryCategory, StockStatus } from '../types/inventory';
import { formatCOP, formatUnits } from '../utils/formatters';

type ViewScope = 'all' | 'critical';

interface CriticalProductsTableProps {
  products: ComputedProduct[];
  onUpdateMinStock: (sku: string, newMinStock: number) => void;
}

function StatusIndicator({ status }: { status: StockStatus }) {
  if (status === 'optimo') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 whitespace-nowrap shrink-0">
        <CheckCircle2
          className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
          aria-hidden="true"
        />
        Óptimo
      </span>
    );
  }
  if (status === 'bajo') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 whitespace-nowrap shrink-0">
        <AlertTriangle
          className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
          aria-hidden="true"
        />
        Stock bajo
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800/70 whitespace-nowrap shrink-0">
      <XCircle
        className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0"
        aria-hidden="true"
      />
      Agotado
    </span>
  );
}

function CategoryLabel({ category }: { category: InventoryCategory }) {
  const iconClass = 'w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0';
  let icon = <Package className={iconClass} aria-hidden="true" />;
  if (category === 'Electrónica y accesorios') icon = <Laptop className={iconClass} aria-hidden="true" />;
  if (category === 'Ropa y calzado') icon = <Shirt className={iconClass} aria-hidden="true" />;
  if (category === 'Hogar y ferretería') icon = <Home className={iconClass} aria-hidden="true" />;
  if (category === 'Cuidado personal') icon = <Sparkles className={iconClass} aria-hidden="true" />;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
      {icon}
      <span>{category}</span>
    </span>
  );
}

function StockRatioBar({ current, min }: { current: number; min: number }) {
  const ratio = min > 0 ? Math.min(100, Math.round((current / (min * 2)) * 100)) : 100;
  let barColor = 'bg-emerald-600';
  if (current <= 0) barColor = 'bg-red-600';
  else if (current < min) barColor = 'bg-amber-500';

  return (
    <div className="w-28 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
      <div
        style={{ width: `${Math.max(current > 0 ? 8 : 0, ratio)}%` }}
        className={`h-full ${barColor} rounded-full transition-all duration-300`}
      />
    </div>
  );
}

function MinStockEditor({
  sku,
  productName,
  minStock,
  onChange,
}: {
  sku: string;
  productName: string;
  minStock: number;
  onChange: (sku: string, nextValue: number) => void;
}) {
  const handleInput = (raw: string) => {
    if (raw === '') {
      onChange(sku, 0);
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      onChange(sku, Math.max(0, Math.min(999, parsed)));
    }
  };

  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden">
      <button
        type="button"
        onClick={() => onChange(sku, Math.max(0, minStock - 1))}
        aria-label={`Disminuir stock mínimo de ${productName}`}
        className="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
      >
        <Minus className="w-3 h-3" aria-hidden="true" />
      </button>
      <input
        type="number"
        min={0}
        max={999}
        step={1}
        inputMode="numeric"
        value={minStock}
        onChange={(e) => handleInput(e.target.value)}
        aria-label={`Stock mínimo de alerta para ${productName}`}
        className="w-11 h-7 text-center font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border-x border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-600"
      />
      <button
        type="button"
        onClick={() => onChange(sku, Math.min(999, minStock + 1))}
        aria-label={`Aumentar stock mínimo de ${productName}`}
        className="w-7 h-7 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
      >
        <Plus className="w-3 h-3" aria-hidden="true" />
      </button>
    </div>
  );
}

export function CriticalProductsTable({
  products,
  onUpdateMinStock,
}: CriticalProductsTableProps) {
  const [scope, setScope] = useState<ViewScope>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const criticalTotal = useMemo(
    () => products.filter((p) => p.status !== 'optimo').length,
    [products]
  );

  const filteredProducts = useMemo<ComputedProduct[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    let list = products;

    if (scope === 'critical') {
      list = list.filter((p) => p.status !== 'optimo');
    }

    if (categoryFilter !== 'all') {
      list = list.filter((p) => p.category === categoryFilter);
    }

    if (query) {
      list = list.filter(
        (p) =>
          p.sku.toLowerCase().includes(query) ||
          p.name.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query)
      );
    }

    return [...list].sort((a, b) => {
      const rank = { agotado: 0, bajo: 1, optimo: 2 };
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return a.availableStock - b.availableStock;
    });
  }, [products, scope, categoryFilter, searchQuery]);

  const resetFilters = () => {
    setScope('all');
    setCategoryFilter('all');
    setSearchQuery('');
  };

  return (
    <section
      aria-label="Estado actual de productos en bodega"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              Estado de inventario y stock mínimo de alerta
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Ajusta el stock mínimo de cualquier producto para recalcular al instante su estado y las alertas del tablero
            </p>
          </div>

          <div
            role="group"
            aria-label="Filtro de estado de inventario"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start lg:self-auto"
          >
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                scope === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Catálogo ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('critical')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                scope === 'critical'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              En alerta ({criticalTotal})
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por SKU o nombre..."
              aria-label="Buscar producto por SKU o nombre"
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por categoría"
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors cursor-pointer"
          >
            <option value="all">Todas las categorías</option>
            {INVENTORY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="py-10 px-6 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No hay productos que coincidan con los filtros seleccionados
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            Ver catálogo completo
          </button>
        </div>
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                  <th scope="col" className="py-3 pl-6 pr-4">
                    Código y producto
                  </th>
                  <th scope="col" className="py-3 px-4">
                    Categoría
                  </th>
                  <th scope="col" className="py-3 px-4">
                    Stock actual
                  </th>
                  <th scope="col" className="py-3 px-4">
                    Stock mínimo (alerta)
                  </th>
                  <th scope="col" className="py-3 px-4 text-right">
                    Valor unitario
                  </th>
                  <th scope="col" className="py-3 pl-4 pr-6 text-right">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProducts.map((product) => (
                  <tr
                    key={product.sku}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 pl-6 pr-4">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {product.sku}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {product.name}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <CategoryLabel category={product.category} />
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-1.5">
                        <span
                          className={`font-mono tabular-nums text-sm font-semibold ${
                            product.status === 'agotado'
                              ? 'text-red-700 dark:text-red-400'
                              : product.status === 'bajo'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {formatUnits(product.availableStock)} uds
                        </span>
                        <StockRatioBar current={product.availableStock} min={product.minStock} />
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <MinStockEditor
                          sku={product.sku}
                          productName={product.name}
                          minStock={product.minStock}
                          onChange={onUpdateMinStock}
                        />
                        <span className="text-xs text-slate-500 dark:text-slate-400">uds</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatCOP(product.unitPriceCOP)}
                      </p>
                      <p className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                        Total: {formatCOP(product.totalValueCOP)}
                      </p>
                    </td>

                    <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                      <StatusIndicator status={product.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filteredProducts.map((product) => (
              <li key={product.sku} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {product.sku}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <CategoryLabel category={product.category} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {product.name}
                    </p>
                  </div>
                  <StatusIndicator status={product.status} />
                </div>

                <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
                  <div className="space-y-1.5">
                    <p className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                      Actual:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {formatUnits(product.availableStock)} uds
                      </strong>
                    </p>
                    <StockRatioBar current={product.availableStock} min={product.minStock} />
                  </div>

                  <div className="space-y-1">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Stock mínimo</p>
                    <MinStockEditor
                      sku={product.sku}
                      productName={product.name}
                      minStock={product.minStock}
                      onChange={onUpdateMinStock}
                    />
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Valor unitario</p>
                    <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {formatCOP(product.unitPriceCOP)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
