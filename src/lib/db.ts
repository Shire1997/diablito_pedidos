import Dexie, { type Table } from 'dexie';

import PocketBase from 'pocketbase';

// Usamos la IP de tu Tailscale
export const pb = new PocketBase('http://100.111.252.75:8090');

export interface Product{
  id?: number;
  name: string;
  price: number;
}

export interface OrderItem {
  id?: string;
  productId: string;
  name: string;
  quantity: number;
  price : number;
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
}

//Nueva interfaz para las tareas de la cola
export interface SyncTask{
  id?: number;
  orderId: number;
  action: 'create' | 'update';
  timestamp: number;
}

// Declaramos la interfaz para los productos del menú
export interface FilterProduct {
  id: string;
  name: string;
  enabled: boolean;
  price: number;
}

export class DiablitoDB extends Dexie {
  orders!: Table<Order, number>;
  products!: Table<Product>;
  filterProducts!: Table<FilterProduct, string>; // <--- Declaramos la nueva tabla
  syncQueue!: Table<SyncTask>;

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
    // Versión 4: Agregamos la tabla filterProducts
    // 'id' no lleva ++ porque nosotros le asignaremos el texto manualmente (ej: 'papas-fritas')
    this.version(5).stores({
      orders: '++id, status, createdAt, deliveryAt, updatedAt, syncStatus, position, pocketbaseId',
      products: "++id,name,price",
      filterProducts: 'id, name, enabled',
      syncQueue: '++id,orderId, action'
    });
  }
}

export const db = new DiablitoDB();

import { procesarColaSincronizacion } from './sync';

// db.ts - Reemplaza la sección de hooks al final

// ✅ HOOK CREATING: Añade la tarea a la fila si el cambio es del usuario
db.orders.hook('creating', function (primKey, obj, transaction: any) {
  if (transaction.source === 'sync') return;

  obj.updatedAt = Date.now();
  obj.syncStatus = 'pending';
  if(!obj.createdAt) obj.createdAt = Date.now();

  this.onsuccess = function (actualPrimaryKey) {
    db.syncQueue.add({
      orderId: actualPrimaryKey as number,
      action: 'create',
      timestamp: Date.now()
    }).then(() => {
      procesarColaSincronizacion();
    });
  };
});

// ✅ HOOK UPDATING: Añade la tarea a la fila si el cambio es del usuario
db.orders.hook('updating', function (mods: any, primKey, obj, transaction: any) {
  if (transaction.source === 'sync') return;

  mods.updatedAt = Date.now();
  mods.syncStatus = 'pending';

  this.onsuccess = function () {
    db.syncQueue.add({
      orderId: primKey as number,
      action: 'update',
      timestamp: Date.now()
    }).then(() => {
      procesarColaSincronizacion();
    });
  };
});