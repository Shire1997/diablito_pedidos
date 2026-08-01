// src/lib/db.ts
import Dexie, { type Table } from 'dexie';

export interface Product {
  id?: number;
  name: string;
  price: number;
}

export interface OrderItem {
  id?: string;
  productId: string;
  name: string;
  quantity: number;
  price: number;
  details?: string;
}

export interface Order {
  id?: number;
  clientName: string;
  contact?: string;
  location?: string;
  observations?: string;
  items: OrderItem[];
  totalCost: number;
  status: 'creada' | 'lista' | 'en entrega' | 'entregada' | 'cancelada';
  createdAt: number;
  deliveryAt: number;
  updatedAt: number;
  pocketbaseId?: string;
  syncStatus: 'pending' | 'synced';
  position?: number;
  // 💰 PaymentModal.svelte ya escribe estos campos en Dexie al cerrar una
  // cuenta, y en la nube (PocketBase) SÍ existen como columnas propias
  // ("paymentMethod", "cashReceived", "cashChange"). Antes no estaban
  // tipados aquí ni se incluían en el payload de sync.ts, así que la
  // información de pago se perdía al sincronizar.
  paymentMethod?: 'efectivo' | 'transferencia' | null;
  paymentStatus?: string;
  cashReceived?: number | null;
  cashChange?: number | null;
}

export interface SyncTask {
  id?: number;
  orderId: number;
  action: 'create' | 'update';
  timestamp: number;
}

export interface FilterProduct {
  id: string;
  name: string;
  enabled: boolean;
  price: number;
}

// 💸 Nuevo "departamento" de administración: gastos, tareas e inventario.
// Por ahora viven solo localmente en Dexie (no se sincronizan a la nube).
export interface Expense {
  id?: number;
  description: string;
  amount: number;
  category: string;
  createdAt: number; // epoch ms — fecha del gasto
}

export interface TaskItem {
  id?: number;
  text: string;
  done: boolean;
  createdAt: number;
}

export interface InventoryItem {
  id?: number;
  name: string;
  stock: number;
  unit: string; // ej. 'kg', 'pza', 'lt'
  minStock: number; // umbral para avisar "stock bajo"
  updatedAt: number;
}

export class DiablitoDB extends Dexie {
  orders!: Table<Order, number>;
  products!: Table<Product>;
  filterProducts!: Table<FilterProduct, string>;
  syncQueue!: Table<SyncTask>;
  expenses!: Table<Expense, number>;
  tasks!: Table<TaskItem, number>;
  inventoryItems!: Table<InventoryItem, number>;

  constructor() {
    super('DiablitoPedidosDB');

    this.on('populate', (tx) => {
      tx.table('filterProducts').bulkAdd([
        { id: 'sencilla', name: 'Sencilla', price: 120, enabled: true },
        { id: 'papas-chicas', name: 'Papas chicas', price: 30, enabled: true },
        { id: 'papas-grandes', name: 'Papas grandes', price: 50, enabled: true },
        { id: 'especial-dia', name: 'Especial día', price: 150, enabled: true },
        { id: 'especial-dia-combinada', name: 'Especial día combinada', price: 180, enabled: true },
        { id: 'montecristo', name: 'Montecristo', price: 200, enabled: true },
        { id: 'grilled-cheese', name: 'Grilled cheese', price: 100, enabled: true },
        { id: 'choripan', name: 'Choripan', price: 80, enabled: true },
        { id: 'carne-extra', name: 'Carne extra', price: 50, enabled: true },
        { id: 'sandwich-tocino', name: 'Sandwich tocino', price: 120, enabled: true },
        { id: 'sandwich-PB&J', name: 'PB&J', price: 80, enabled: true }
      ]);
    });

    this.version(5).stores({
      orders: '++id, status, createdAt, deliveryAt, updatedAt, syncStatus, position, pocketbaseId',
      products: '++id, name, price',
      filterProducts: 'id, name, enabled',
      syncQueue: '++id, orderId, action'
    });

    // 📊 v6: tablas nuevas para el panel de Estadísticas y el de Gestión
    // (gastos, tareas, inventario). No se tocan las tablas existentes, así
    // que esta migración es aditiva y no requiere upgrade() especial.
    this.version(6).stores({
      orders: '++id, status, createdAt, deliveryAt, updatedAt, syncStatus, position, pocketbaseId',
      products: '++id, name, price',
      filterProducts: 'id, name, enabled',
      syncQueue: '++id, orderId, action',
      expenses: '++id, createdAt, category',
      tasks: '++id, done, createdAt',
      inventoryItems: '++id, name'
    });

    // 💰 v7: Agregamos índices para los campos de pago que PaymentModal.svelte
    // ya escribe en Dexie. Esto permite búsquedas eficientes por método de pago
    // y estado de pago en futuros reportes.
    this.version(7).stores({
      orders: '++id, status, createdAt, deliveryAt, updatedAt, syncStatus, position, pocketbaseId, paymentMethod, paymentStatus',
      products: '++id, name, price',
      filterProducts: 'id, name, enabled',
      syncQueue: '++id, orderId, action',
      expenses: '++id, createdAt, category',
      tasks: '++id, done, createdAt',
      inventoryItems: '++id, name'
    });
  }
}

export const db = new DiablitoDB();

// 💡 PATRÓN DE DESACOPLAMIENTO: Guardamos la función en una variable intermedia
let dispararSincronizacion: () => void = () => {};

export function registrarDisparadorSync(callback: () => void) {
  dispararSincronizacion = callback;
}

// ✅ HOOK CREATING
db.orders.hook('creating', function (primKey, obj, transaction: any) {
  if (transaction.source === 'sync') return;

  obj.updatedAt = Date.now();
  obj.syncStatus = 'pending';
  if (!obj.createdAt) obj.createdAt = Date.now();

  this.onsuccess = function (actualPrimaryKey) {
    db.syncQueue.add({
      orderId: actualPrimaryKey as number,
      action: 'create',
      timestamp: Date.now()
    }).then(() => {
      dispararSincronizacion(); // Llamada segura sin dependencia circular
    });
  };
});

// ✅ HOOK UPDATING
db.orders.hook('updating', function (mods: any, primKey, obj, transaction: any) {
  if (transaction.source === 'sync') return;

  // ⚠️ FIX: 'position' es un campo puramente local (orden visual del drag&drop)
  // que ni siquiera existe en el esquema de PocketBase. Antes, cada vez que se
  // arrastraba una comanda, este hook igual la marcaba 'pending' y la mandaba
  // completa a la nube. Eso disparaba un evento realtime hacia el resto de
  // dispositivos con el 'updatedAt' más nuevo, pisando cualquier cambio de
  // 'status' que otro dispositivo tuviera pendiente de subir en ese momento.
  const camposModificados = Object.keys(mods);
  const esSoloReordenamientoLocal = camposModificados.length > 0 &&
    camposModificados.every((campo) => campo === 'position');

  if (esSoloReordenamientoLocal) return;

  mods.updatedAt = Date.now();
  mods.syncStatus = 'pending';

  this.onsuccess = function () {
    db.syncQueue.add({
      orderId: primKey as number,
      action: 'update',
      timestamp: Date.now()
    }).then(() => {
      dispararSincronizacion(); // Llamada segura sin dependencia circular
    });
  };
});