import Dexie, { type Table } from 'dexie';
import {syncOrder} from './sync';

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
  pocketbaseId?: string;
  syncStatus: 'pending' | 'synced';
  position?: number;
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

  constructor() {
    super('DiablitoDB');
    
    // Versión 1: Nuestro esquema original
    // Dentro de tu src/lib/db.ts
this.version(1).stores({
  orders: '++id, status, position, syncStatus',
  filterProducts: 'id, name' // 👈 'id' normal (sin ++) porque tú manejas los strings (ej: 'sencilla')
});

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
    // Versión 2: Agregamos la tabla filterProducts
    // 'id' no lleva ++ porque nosotros le asignaremos el texto manualmente (ej: 'papas-fritas')
    this.version(2).stores({
      orders: '++id, status, createdAt, deliveryAt, syncStatus, position',
      filterProducts: 'id, name, enabled'
    });
  }
}

export const db = new DiablitoDB();

// ✅ HOOK CREATING CORREGIDO: Usamos 'this.onsuccess' para capturar el ID real generado
db.orders.hook('creating', function (primKey, obj, transaction) {
  this.onsuccess = function (actualPrimaryKey) {
    // actualPrimaryKey ya es el número real (1, 2, 3...) asignado por Dexie
    syncOrder(actualPrimaryKey);
  };
});

// ✅ HOOK UPDATING CORREGIDO
db.orders.hook('updating', function(mods: any, primKey, obj, transaction) {
  // Si la actualización es justamente porque ya se sincronizó, detenemos el bucle
  if (mods.syncStatus === 'synced') return;

  this.onsuccess = function() {
    // Usamos 'primKey' directamente de los argumentos de arriba, 
    // porque en un update el ID ya se conoce perfectamente.
    syncOrder(primKey);
  };
});