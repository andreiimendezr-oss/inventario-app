export type InventoryCategory =
  | 'Electrónica y accesorios'
  | 'Ropa y calzado'
  | 'Hogar y ferretería'
  | 'Cuidado personal'
  | 'Insumos y empaques';

export type StockStatus = 'optimo' | 'bajo' | 'agotado';

export type MovementType = 'entrada' | 'salida';

export type AppScreen =
  | 'dashboard'
  | 'movimientos'
  | 'detalle'
  | 'registrar-salida'
  | 'registrar-entrada';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  provider: 'password' | 'google';
}

export interface ProductInventory {
  sku: string;
  name: string;
  category: InventoryCategory;
  unitPriceCOP: number;
  initialStock: number;
  entriesMonth: number;
  exitsMonth: number;
  minStock: number;
}

export interface ComputedProduct extends ProductInventory {
  availableStock: number;
  totalValueCOP: number;
  status: StockStatus;
}

export interface MovementRecord {
  id: string;
  type: MovementType;
  sku: string;
  productName: string;
  category: InventoryCategory;
  quantity: number;
  unitPriceCOP: number;
  totalCOP: number;
  dateISO: string;
  dateLabel: string;
  referenceNote: string;
}

export interface PeriodMovement {
  id: string;
  label: string;
  shortLabel: string;
  dateRange: string;
  entries: number;
  exits: number;
  entriesValueCOP: number;
  exitsValueCOP: number;
}

export interface EditMovementPayload {
  id: string;
  sku: string;
  quantity: number;
  unitPriceCOP: number;
  dateInput: string;
  referenceNote: string;
}

export interface AssistantMovementArgs {
  type: MovementType;
  productName: string;
  quantity: number;
  unitPrice: number;
  date: string;
  category: string;
}

export interface AssistantEditMovementArgs {
  movementId: string;
  productName?: string;
  quantity?: number;
  unitPrice?: number;
  date?: string;
  referenceNote?: string;
}

export interface AssistantDeleteMovementArgs {
  movementId: string;
}

export type AssistantFunctionCall =
  | {
      name: 'registerInventoryMovement';
      args: AssistantMovementArgs;
    }
  | {
      name: 'editInventoryMovement';
      args: AssistantEditMovementArgs;
    }
  | {
      name: 'deleteInventoryMovement';
      args: AssistantDeleteMovementArgs;
    };

export interface RegisterMovementResult {
  ok: boolean;
  summary: string;
  totalCOP?: number;
  movement?: MovementRecord;
}

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
  attachmentPreview?: {
    kind: 'image' | 'audio';
    fileName: string;
    url?: string;
  };
  confirmation?: {
    action?: 'create' | 'edit' | 'delete';
    movementId?: string;
    type: MovementType;
    productName: string;
    quantity: number;
    unitPrice: number;
    totalCOP: number;
    date: string;
  };
}

