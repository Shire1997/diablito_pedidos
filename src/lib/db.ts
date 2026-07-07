import Dexie, { type Table } from 'dexie';
import {syncOrder} from './sync';

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price : number;
}

export interface Order {
  id?: number;
  clientName: string;
  contact: string;
  location: string;
  observations: string;
  items: OrderItem[];
  totalCost: number;
  status: 'creada' | 'lista' | 'entregada' | 'cancelada';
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
  filterProducts!: Table<FilterProduct, string>; // <--- Declaramos la nueva tabla

  constructor() {
    super('DiablitoDB');
    
    // Versión 1: Nuestro esquema original
    this.version(1).stores({
      orders: '++id, status, createdAt, deliveryAt, syncStatus, position'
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