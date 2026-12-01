import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, MessageSquare, X } from 'lucide-react';
import { ThemeMode, TopBar } from './components/TopBar';
import { KpiSummaryGrid } from './components/KpiSummaryGrid';
import { MonthlyFlowChart } from './components/MonthlyFlowChart';
import { DashboardRecentMovements } from './components/DashboardRecentMovements';
import { CriticalProductsTable } from './components/CriticalProductsTable';
import { MovimientosScreen } from './components/MovimientosScreen';
import { DetalleMovimientoScreen } from './components/DetalleMovimientoScreen';
import { RegistrarSalidaScreen } from './components/RegistrarSalidaScreen';
import { RegistrarEntradaScreen } from './components/RegistrarEntradaScreen';
import { AssistantDrawer } from './components/AssistantDrawer';
import { AuthScreen } from './components/AuthScreen';
import { EditMovementModal } from './components/EditMovementModal';
import { DeleteMovementModal } from './components/DeleteMovementModal';
import {
  EMPTY_DAILY_MOVEMENTS,
  EMPTY_PRODUCTS,
  EMPTY_WEEKLY_MOVEMENTS,
  INVENTORY_CATEGORIES,
  computeProducts,
  computeWarehouseSummary,
} from './data/inventoryMock';
import {
  AppScreen,
  AssistantChatMessage,
  AssistantDeleteMovementArgs,
  AssistantEditMovementArgs,
  AssistantMovementArgs,
  AuthUser,
  EditMovementPayload,
  InventoryCategory,
  MovementRecord,
  ProductInventory,
  RegisterMovementResult,
} from './types/inventory';
import { formatCOP, formatUnits } from './utils/formatters';
import {
  findMatchingProduct,
  formatMovementDate,
  normalizeInventoryText,
  recomputeInventoryState,
  sortMovementsNewestFirst,
  toDateInputValue,
} from './utils/inventoryEngine';

interface FeedbackNotice {
  kind: 'entrada' | 'salida' | 'edited' | 'deleted';
  movement: MovementRecord;
}

interface StoredAccountInventory {
  catalogProducts: ProductInventory[];
  movements: MovementRecord[];
  nextSeq: number;
}

function getAccountStorageKey(userId: string): string {
  return `mi-inventario-account-v1:${userId}`;
}

function createWelcomeMessage(userName?: string): AssistantChatMessage {
  const greeting = userName ? `¡Hola, ${userName}!` : '¡Hola!';
  return {
    id: 'msg-welcome',
    role: 'assistant',
    text: `${greeting} Soy tu asistente de inventario. Puedes pedirme registrar, editar o eliminar entradas y salidas (ej. "Entraron 15 cargadores a 25000") o consultar el stock disponible.`,
  };
}

function loadAccountInventory(userId: string): StoredAccountInventory {
  try {
    const raw = localStorage.getItem(getAccountStorageKey(userId));
    if (!raw) {
      return {
        catalogProducts: EMPTY_PRODUCTS,
        movements: [],
        nextSeq: 1001,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredAccountInventory>;
    const validProducts = Array.isArray(parsed.catalogProducts)
      ? parsed.catalogProducts
      : EMPTY_PRODUCTS;
    const validMovements = Array.isArray(parsed.movements)
      ? sortMovementsNewestFirst(parsed.movements)
      : [];
    const validNextSeq =
      typeof parsed.nextSeq === 'number' && parsed.nextSeq >= 1001
        ? parsed.nextSeq
        : 1001 + validMovements.length;

    return {
      catalogProducts: validProducts,
      movements: validMovements,
      nextSeq: validNextSeq,
    };
  } catch {
    return {
      catalogProducts: EMPTY_PRODUCTS,
      movements: [],
      nextSeq: 1001,
    };
  }
}

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);

  const [catalogProducts, setCatalogProducts] = useState<ProductInventory[]>(EMPTY_PRODUCTS);
  const [movements, setMovements] = useState<MovementRecord[]>([]);
  const nextMovementSeqRef = useRef<number>(1001);

  const [currentScreen, setCurrentScreen] = useState<AppScreen>('dashboard');
  const [returnScreen, setReturnScreen] = useState<AppScreen>('dashboard');
  const [selectedMovementId, setSelectedMovementId] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<FeedbackNotice | null>(null);

  const [editingMovement, setEditingMovement] = useState<MovementRecord | null>(null);
  const [deletingMovement, setDeletingMovement] = useState<MovementRecord | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('mi-inventario-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('mi-inventario-theme', theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantChatMessage[]>([
    createWelcomeMessage(),
  ]);

  // Persist inventory strictly under the active user's account key
  useEffect(() => {
    if (!currentUser || loadedUserIdRef.current !== currentUser.id) {
      return;
    }
    try {
      const payload: StoredAccountInventory = {
        catalogProducts,
        movements,
        nextSeq: nextMovementSeqRef.current,
      };
      localStorage.setItem(getAccountStorageKey(currentUser.id), JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [currentUser, catalogProducts, movements]);

  const handleAuthSuccess = (token: string, user: AuthUser) => {
    const stored = loadAccountInventory(user.id);
    nextMovementSeqRef.current = stored.nextSeq;
    loadedUserIdRef.current = user.id;

    setCatalogProducts(stored.catalogProducts);
    setMovements(stored.movements);
    setCurrentScreen('dashboard');
    setReturnScreen('dashboard');
    setSelectedMovementId(null);
    setFeedbackNotice(null);
    setEditingMovement(null);
    setDeletingMovement(null);
    setIsAssistantOpen(false);
    setAssistantMessages([createWelcomeMessage(user.name)]);

    setAuthToken(token);
    setCurrentUser(user);
  };

  const handleLogout = () => {
    const tokenToRevoke = authToken;
    if (tokenToRevoke) {
      void fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      }).catch(() => {});
    }

    loadedUserIdRef.current = null;
    setAuthToken(null);
    setCurrentUser(null);
    setCatalogProducts(EMPTY_PRODUCTS);
    setMovements([]);
    nextMovementSeqRef.current = 1001;
    setCurrentScreen('dashboard');
    setReturnScreen('dashboard');
    setSelectedMovementId(null);
    setFeedbackNotice(null);
    setEditingMovement(null);
    setDeletingMovement(null);
    setIsAssistantOpen(false);
    setAssistantMessages([createWelcomeMessage()]);
  };

  const recomputed = useMemo(
    () => recomputeInventoryState(catalogProducts, movements),
    [catalogProducts, movements]
  );

  const products = recomputed.ok ? recomputed.products : catalogProducts;
  const weeklyData = recomputed.ok ? recomputed.weeklyData : EMPTY_WEEKLY_MOVEMENTS;
  const dailyData = recomputed.ok ? recomputed.dailyData : EMPTY_DAILY_MOVEMENTS;

  const computedProducts = useMemo(() => computeProducts(products), [products]);
  const summary = useMemo(() => computeWarehouseSummary(computedProducts), [computedProducts]);

  const selectedMovement = useMemo(
    () =>
      selectedMovementId
        ? movements.find((m) => m.id === selectedMovementId) ?? null
        : null,
    [movements, selectedMovementId]
  );

  const selectedMovementProduct = useMemo(
    () =>
      selectedMovement
        ? computedProducts.find((p) => p.sku === selectedMovement.sku)
        : undefined,
    [computedProducts, selectedMovement]
  );

  const navigateTo = (screen: AppScreen) => {
    if (
      screen !== 'detalle' &&
      screen !== 'registrar-salida' &&
      screen !== 'registrar-entrada'
    ) {
      setReturnScreen(screen);
    }
    setCurrentScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMovementDetail = (movement: MovementRecord, from: AppScreen) => {
    setReturnScreen(from);
    setSelectedMovementId(movement.id);
    setCurrentScreen('detalle');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRegisterExit = (from: AppScreen) => {
    setReturnScreen(from);
    setCurrentScreen('registrar-salida');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRegisterEntry = (from: AppScreen) => {
    setReturnScreen(from);
    setCurrentScreen('registrar-entrada');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateMinStock = (sku: string, newMinStock: number) => {
    setCatalogProducts((prev) =>
      prev.map((p) => (p.sku === sku ? { ...p, minStock: Math.max(0, newMinStock) } : p))
    );
  };

  const handleSaveExit = ({
    sku,
    quantity,
    referenceNote,
  }: {
    sku: string;
    quantity: number;
    referenceNote: string;
  }) => {
    const targetProduct = computedProducts.find((p) => p.sku === sku);
    if (!targetProduct || quantity <= 0 || quantity > targetProduct.availableStock) {
      return;
    }

    const totalCOP = quantity * targetProduct.unitPriceCOP;
    const todayStr = toDateInputValue(new Date().toISOString());
    const { dateISO, dateLabel } = formatMovementDate(todayStr);
    const nextNumber = nextMovementSeqRef.current++;

    const newMovement: MovementRecord = {
      id: `MOV-${nextNumber}`,
      type: 'salida',
      sku: targetProduct.sku,
      productName: targetProduct.name,
      category: targetProduct.category,
      quantity,
      unitPriceCOP: targetProduct.unitPriceCOP,
      totalCOP,
      dateISO,
      dateLabel,
      referenceNote,
    };

    const candidateMovements = sortMovementsNewestFirst([newMovement, ...movements]);
    const validation = recomputeInventoryState(catalogProducts, candidateMovements);
    if (!validation.ok) return;

    setMovements(candidateMovements);
    setFeedbackNotice({ kind: 'salida', movement: newMovement });
    setCurrentScreen('dashboard');
    setReturnScreen('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveEntry = ({
    sku,
    quantity,
    unitCostCOP,
    entryDate,
    notes,
  }: {
    sku: string;
    quantity: number;
    unitCostCOP: number;
    entryDate: string;
    notes: string;
  }) => {
    const targetProduct = computedProducts.find((p) => p.sku === sku);
    if (!targetProduct || quantity <= 0 || unitCostCOP <= 0) {
      return;
    }

    const totalCOP = quantity * unitCostCOP;
    const { dateISO, dateLabel } = formatMovementDate(entryDate);
    const nextNumber = nextMovementSeqRef.current++;

    const newMovement: MovementRecord = {
      id: `MOV-${nextNumber}`,
      type: 'entrada',
      sku: targetProduct.sku,
      productName: targetProduct.name,
      category: targetProduct.category,
      quantity,
      unitPriceCOP: unitCostCOP,
      totalCOP,
      dateISO,
      dateLabel,
      referenceNote: notes || 'Ingreso de mercancía a bodega',
    };

    const candidateMovements = sortMovementsNewestFirst([newMovement, ...movements]);
    setMovements(candidateMovements);
    setFeedbackNotice({ kind: 'entrada', movement: newMovement });
    setCurrentScreen('dashboard');
    setReturnScreen('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditMovement = (
    payload: EditMovementPayload
  ): { ok: boolean; error?: string; movement?: MovementRecord } => {
    const existing = movements.find((m) => m.id === payload.id);
    if (!existing) {
      return { ok: false, error: `No se encontró el movimiento ${payload.id}.` };
    }

    const targetProduct = catalogProducts.find((p) => p.sku === payload.sku);
    if (!targetProduct) {
      return { ok: false, error: 'El producto seleccionado no existe en el catálogo.' };
    }

    if (!Number.isInteger(payload.quantity) || payload.quantity <= 0) {
      return { ok: false, error: 'La cantidad debe ser mayor a 0.' };
    }
    if (payload.unitPriceCOP <= 0) {
      return { ok: false, error: 'El valor unitario en COP debe ser mayor a 0.' };
    }

    const { dateISO, dateLabel } = formatMovementDate(payload.dateInput, existing.dateISO);
    const updatedMovement: MovementRecord = {
      ...existing,
      sku: targetProduct.sku,
      productName: targetProduct.name,
      category: targetProduct.category,
      quantity: payload.quantity,
      unitPriceCOP: payload.unitPriceCOP,
      totalCOP: payload.quantity * payload.unitPriceCOP,
      dateISO,
      dateLabel,
      referenceNote: payload.referenceNote,
    };

    const candidateMovements = sortMovementsNewestFirst(
      movements.map((m) => (m.id === payload.id ? updatedMovement : m))
    );

    const validation = recomputeInventoryState(catalogProducts, candidateMovements);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    setMovements(candidateMovements);
    setFeedbackNotice({ kind: 'edited', movement: updatedMovement });
    return { ok: true, movement: updatedMovement };
  };

  const handleDeleteMovement = (
    movementId: string
  ): { ok: boolean; error?: string; movement?: MovementRecord } => {
    const existing = movements.find((m) => m.id === movementId);
    if (!existing) {
      return { ok: false, error: `No se encontró el movimiento ${movementId}.` };
    }

    const candidateMovements = movements.filter((m) => m.id !== movementId);
    const validation = recomputeInventoryState(catalogProducts, candidateMovements);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    setMovements(candidateMovements);
    setFeedbackNotice({ kind: 'deleted', movement: existing });

    if (selectedMovementId === movementId) {
      setSelectedMovementId(null);
      if (currentScreen === 'detalle') {
        setCurrentScreen(returnScreen === 'detalle' ? 'movimientos' : returnScreen);
      }
    }

    return { ok: true, movement: existing };
  };

  const handleAssistantRegisterMovement = (
    args: AssistantMovementArgs
  ): RegisterMovementResult => {
    const matched = findMatchingProduct(args.productName, computedProducts);

    const resolvedCategory: InventoryCategory =
      INVENTORY_CATEGORIES.find(
        (c) => normalizeInventoryText(c) === normalizeInventoryText(args.category)
      ) ??
      matched?.category ??
      'Electrónica y accesorios';

    const quantity = Math.max(1, Math.round(args.quantity));
    const unitPrice = Math.max(1, Math.round(args.unitPrice));
    const totalCOP = quantity * unitPrice;

    if (args.type === 'salida') {
      if (!matched) {
        return {
          ok: false,
          summary: `No encontré "${args.productName}" con existencias en bodega. Registra primero una entrada.`,
        };
      }
      const computedMatch = computedProducts.find((p) => p.sku === matched.sku);
      const currentAvailable = computedMatch ? computedMatch.availableStock : 0;
      if (currentAvailable < quantity) {
        return {
          ok: false,
          summary: `No hay stock suficiente de ${matched.name}: solicitaste ${quantity} uds y solo hay ${currentAvailable} uds disponibles.`,
        };
      }

      const { dateISO, dateLabel } = formatMovementDate(args.date);
      const nextNumber = nextMovementSeqRef.current++;
      const newMovement: MovementRecord = {
        id: `MOV-${nextNumber}`,
        type: 'salida',
        sku: matched.sku,
        productName: matched.name,
        category: matched.category,
        quantity,
        unitPriceCOP: unitPrice,
        totalCOP,
        dateISO,
        dateLabel,
        referenceNote: 'Registrado con el asistente inteligente',
      };

      const candidateMovements = sortMovementsNewestFirst([newMovement, ...movements]);
      const validation = recomputeInventoryState(catalogProducts, candidateMovements);
      if (!validation.ok) {
        return { ok: false, summary: validation.error };
      }

      setMovements(candidateMovements);
      setFeedbackNotice({ kind: 'salida', movement: newMovement });

      return {
        ok: true,
        summary: `Salida registrada: −${quantity} uds de ${matched.name}`,
        totalCOP,
        movement: newMovement,
      };
    }

    // Entrada (either existing matched product or brand-new product)
    const { dateISO, dateLabel } = formatMovementDate(args.date);
    const nextNumber = nextMovementSeqRef.current++;
    const skuPrefix = args.productName
      .replace(/[^a-zA-Z]/g, '')
      .slice(0, 3)
      .toUpperCase()
      .padEnd(3, 'X');
    const targetSku = matched
      ? matched.sku
      : `${skuPrefix}-${String(catalogProducts.length + 1).padStart(3, '0')}`;
    const targetName = matched ? matched.name : args.productName;

    const newMovement: MovementRecord = {
      id: `MOV-${nextNumber}`,
      type: 'entrada',
      sku: targetSku,
      productName: targetName,
      category: resolvedCategory,
      quantity,
      unitPriceCOP: unitPrice,
      totalCOP,
      dateISO,
      dateLabel,
      referenceNote: 'Registrado con el asistente inteligente',
    };

    const nextCatalog = matched
      ? catalogProducts
      : [
          {
            sku: targetSku,
            name: targetName,
            category: resolvedCategory,
            unitPriceCOP: unitPrice,
            initialStock: 0,
            entriesMonth: 0,
            exitsMonth: 0,
            minStock: 5,
          },
          ...catalogProducts,
        ];

    const candidateMovements = sortMovementsNewestFirst([newMovement, ...movements]);
    setCatalogProducts(nextCatalog);
    setMovements(candidateMovements);
    setFeedbackNotice({ kind: 'entrada', movement: newMovement });

    return {
      ok: true,
      summary: `Entrada registrada: +${quantity} uds de ${targetName}`,
      totalCOP,
      movement: newMovement,
    };
  };

  const handleAssistantEditMovement = (
    args: AssistantEditMovementArgs
  ): RegisterMovementResult => {
    const existing = movements.find(
      (m) => normalizeInventoryText(m.id) === normalizeInventoryText(args.movementId)
    );
    if (!existing) {
      return {
        ok: false,
        summary: `No encontré el movimiento ${args.movementId} en el historial registrado.`,
      };
    }

    let targetSku = existing.sku;
    if (args.productName) {
      const matched = findMatchingProduct(args.productName, catalogProducts);
      if (!matched) {
        return {
          ok: false,
          summary: `No encontré "${args.productName}" en el catálogo actual. Indícame el nombre o SKU exacto.`,
        };
      }
      targetSku = matched.sku;
    }

    const quantity =
      args.quantity !== undefined && args.quantity > 0
        ? Math.round(args.quantity)
        : existing.quantity;
    const unitPriceCOP =
      args.unitPrice !== undefined && args.unitPrice > 0
        ? Math.round(args.unitPrice)
        : existing.unitPriceCOP;
    const dateInput =
      args.date && /^\d{4}-\d{2}-\d{2}$/.test(args.date)
        ? args.date
        : toDateInputValue(existing.dateISO);
    const referenceNote = args.referenceNote ?? existing.referenceNote;

    const result = handleEditMovement({
      id: existing.id,
      sku: targetSku,
      quantity,
      unitPriceCOP,
      dateInput,
      referenceNote,
    });

    if (!result.ok || !result.movement) {
      return {
        ok: false,
        summary: result.error ?? `No se pudo actualizar ${existing.id}.`,
      };
    }

    return {
      ok: true,
      summary: `Movimiento ${result.movement.id} actualizado`,
      totalCOP: result.movement.totalCOP,
      movement: result.movement,
    };
  };

  const handleAssistantDeleteMovement = (
    args: AssistantDeleteMovementArgs
  ): RegisterMovementResult => {
    const existing = movements.find(
      (m) => normalizeInventoryText(m.id) === normalizeInventoryText(args.movementId)
    );
    if (!existing) {
      return {
        ok: false,
        summary: `No encontré el movimiento ${args.movementId} en el historial registrado.`,
      };
    }

    const result = handleDeleteMovement(existing.id);
    if (!result.ok || !result.movement) {
      return {
        ok: false,
        summary: result.error ?? `No se pudo eliminar ${existing.id}.`,
      };
    }

    return {
      ok: true,
      summary: `Movimiento ${result.movement.id} eliminado`,
      totalCOP: result.movement.totalCOP,
      movement: result.movement,
    };
  };

  const hasMovements = movements.length > 0;

  const feedbackBanner = feedbackNotice && (
    <div
      role="status"
      className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 rounded-xl px-4 py-3.5 flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3 min-w-0">
        <CheckCircle2
          className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0"
          aria-hidden="true"
        />
        <p className="text-xs sm:text-sm text-emerald-950 dark:text-emerald-100">
          {feedbackNotice.kind === 'entrada' && (
            <>
              ✅ Entrada registrada correctamente:{' '}
              <strong className="font-mono tabular-nums">
                +{formatUnits(feedbackNotice.movement.quantity)} uds
              </strong>{' '}
              de <strong>{feedbackNotice.movement.productName}</strong> (
              <span className="font-mono tabular-nums">
                +{formatCOP(feedbackNotice.movement.totalCOP)}
              </span>
              ).
            </>
          )}
          {feedbackNotice.kind === 'salida' && (
            <>
              Salida registrada:{' '}
              <strong className="font-mono tabular-nums">
                −{formatUnits(feedbackNotice.movement.quantity)} uds
              </strong>{' '}
              de <strong>{feedbackNotice.movement.productName}</strong> (
              <span className="font-mono tabular-nums">
                {formatCOP(feedbackNotice.movement.totalCOP)}
              </span>
              ). Inventario actualizado.
            </>
          )}
          {feedbackNotice.kind === 'edited' && (
            <>
              Movimiento <strong className="font-mono">{feedbackNotice.movement.id}</strong>{' '}
              actualizado: <strong>{feedbackNotice.movement.productName}</strong> (
              <span className="font-mono tabular-nums">
                {formatUnits(feedbackNotice.movement.quantity)} uds ·{' '}
                {formatCOP(feedbackNotice.movement.totalCOP)}
              </span>
              ). Stock y totales recalculados.
            </>
          )}
          {feedbackNotice.kind === 'deleted' && (
            <>
              Movimiento <strong className="font-mono">{feedbackNotice.movement.id}</strong> (
              {feedbackNotice.movement.productName}) eliminado. Stock y totales recalculados.
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {feedbackNotice.kind !== 'deleted' && (
          <button
            type="button"
            onClick={() => handleOpenMovementDetail(feedbackNotice.movement, currentScreen)}
            className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-emerald-100 underline underline-offset-2 cursor-pointer whitespace-nowrap"
          >
            Ver detalle
          </button>
        )}
        <button
          type="button"
          onClick={() => setFeedbackNotice(null)}
          aria-label="Cerrar aviso"
          className="p-1 text-emerald-700 dark:text-emerald-400 hover:text-emerald-950 dark:hover:text-emerald-200 rounded cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  if (!currentUser || !authToken) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      <TopBar
        currentScreen={currentScreen}
        onNavigate={navigateTo}
        theme={theme}
        onToggleTheme={toggleTheme}
        user={currentUser}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-8">
        {currentScreen === 'dashboard' &&
          (!hasMovements ? (
            <div className="space-y-6">
              {feedbackBanner}
              <section
                aria-label="Dashboard vacío"
                className="max-w-xl mx-auto mt-8 sm:mt-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 sm:p-12 text-center shadow-xs space-y-5"
              >
                <div className="w-14 h-14 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center mx-auto text-2xl">
                  <span role="img" aria-label="Bodega vacía">
                    📦
                  </span>
                </div>

                <div className="space-y-2">
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                    Aún no hay movimientos en tu inventario
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Registra tu primera entrada de mercancía y empieza a controlar tu bodega
                  </p>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenRegisterEntry('dashboard')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                  >
                    <span>Registrar primera entrada</span>
                  </button>
                </div>
              </section>
            </div>
          ) : (
            <div className="space-y-6 sm:space-y-7">
              {feedbackBanner}

              {/* Dashboard Heading */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                    Panel de control de inventario
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                    <span>{summary.warehouseName}</span>
                    <span aria-hidden="true">·</span>
                    <span>Corte: {summary.periodLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>Cifras en pesos colombianos (COP)</span>
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300 self-start lg:self-auto">
                  <span className="text-slate-500 dark:text-slate-400">Fórmula operativa: </span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    Stock disponible = Stock inicial + Entradas − Salidas
                  </span>
                </div>
              </div>

              {/* 1. KPI Summary Grid */}
              <KpiSummaryGrid summary={summary} />

              {/* Acciones rápidas: Centered container right below summary KPI cards */}
              <section
                aria-label="Acciones rápidas"
                className="max-w-xl mx-auto w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-xs"
              >
                <h2 className="font-display text-sm font-semibold text-slate-700 dark:text-slate-200 text-center mb-4">
                  Acciones rápidas
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <button
                    type="button"
                    onClick={() => handleOpenRegisterEntry('dashboard')}
                    className="w-full h-12 px-5 inline-flex items-center justify-center gap-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                  >
                    <span aria-hidden="true">📦</span>
                    <span>Registrar entrada</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenRegisterExit('dashboard')}
                    className="w-full h-12 px-5 inline-flex items-center justify-center gap-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                  >
                    <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Registrar salida</span>
                  </button>
                </div>
              </section>

              {/* 2. Short Recent Movements + Monthly Flow Chart */}
              <section
                aria-label="Movimientos recientes y flujo del mes"
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
              >
                <div className="lg:col-span-5">
                  <DashboardRecentMovements
                    movements={movements}
                    onSelectMovement={(m) => handleOpenMovementDetail(m, 'dashboard')}
                    onViewAll={() => navigateTo('movimientos')}
                  />
                </div>
                <div className="lg:col-span-7">
                  <MonthlyFlowChart
                    dailyData={dailyData}
                    weeklyData={weeklyData}
                    totalEntriesUnits={summary.totalEntriesUnits}
                    totalExitsUnits={summary.totalExitsUnits}
                  />
                </div>
              </section>

              {/* 3. Live Stock Status by Product */}
              <CriticalProductsTable
                products={computedProducts}
                onUpdateMinStock={handleUpdateMinStock}
              />
            </div>
          ))}

        {currentScreen === 'movimientos' && (
          <div className="space-y-6">
            {feedbackBanner}
            <MovimientosScreen
              movements={movements}
              onSelectMovement={(m) => handleOpenMovementDetail(m, 'movimientos')}
              onEditMovement={(m) => setEditingMovement(m)}
              onDeleteMovement={(m) => setDeletingMovement(m)}
              onRegisterExit={() => handleOpenRegisterExit('movimientos')}
              onRegisterEntry={() => handleOpenRegisterEntry('movimientos')}
              onBackToDashboard={() => navigateTo('dashboard')}
            />
          </div>
        )}

        {currentScreen === 'detalle' && (
          <div className="space-y-6">
            {selectedMovement && feedbackBanner}
            <DetalleMovimientoScreen
              movement={selectedMovement}
              productSnapshot={selectedMovementProduct}
              onBack={() => navigateTo(returnScreen)}
              onEdit={(m) => setEditingMovement(m)}
              onDelete={(m) => setDeletingMovement(m)}
            />
          </div>
        )}

        {currentScreen === 'registrar-salida' && (
          <RegistrarSalidaScreen
            products={computedProducts}
            onSaveExit={handleSaveExit}
            onCancel={() => navigateTo(returnScreen)}
          />
        )}

        {currentScreen === 'registrar-entrada' && (
          <RegistrarEntradaScreen
            products={computedProducts}
            onSaveEntry={handleSaveEntry}
            onCancel={() => navigateTo(returnScreen)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-8 transition-colors">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p>Mi Inventario al Día · Inventario privado por cuenta ({currentUser.email})</p>
          <p className="tabular-nums">Valores expresados en pesos colombianos (COP)</p>
        </div>
      </footer>

      {/* Edit & Delete Modals */}
      {editingMovement && (
        <EditMovementModal
          key={editingMovement.id}
          movement={editingMovement}
          products={computedProducts}
          onClose={() => setEditingMovement(null)}
          onSave={handleEditMovement}
        />
      )}

      {deletingMovement && (
        <DeleteMovementModal
          key={deletingMovement.id}
          movement={deletingMovement}
          onClose={() => setDeletingMovement(null)}
          onConfirmDelete={handleDeleteMovement}
        />
      )}

      {/* Floating Assistant Trigger */}
      {!isAssistantOpen && (
        <button
          type="button"
          onClick={() => setIsAssistantOpen(true)}
          aria-label="Abrir asistente de inventario"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700 text-white text-sm font-semibold shadow-lg hover:bg-slate-800 dark:hover:bg-slate-700 active:bg-slate-950 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
        >
          <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Asistente</span>
        </button>
      )}

      <AssistantDrawer
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        authToken={authToken}
        products={computedProducts}
        movements={movements}
        messages={assistantMessages}
        onAppendMessage={(msg) => setAssistantMessages((prev) => [...prev, msg])}
        onRegisterMovement={handleAssistantRegisterMovement}
        onEditMovement={handleAssistantEditMovement}
        onDeleteMovement={handleAssistantDeleteMovement}
      />
    </div>
  );
}
