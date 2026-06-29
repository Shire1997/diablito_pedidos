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
      orders: '++id, status, createdAt, deliveryAt, syncStatus'
    });

    // Versión 2: Agregamos la tabla filterProducts
    // 'id' no lleva ++ porque nosotros le asignaremos el texto manualmente (ej: 'papas-fritas')
    this.version(2).stores({
      orders: '++id, status, createdAt, deliveryAt, syncStatus',
      filterProducts: 'id, name, enabled'
    });
  }
}

export const db = new DiablitoDB();

db.orders.hook('creating', function (primKey, obj, transaction)
{
  setTimeout(() => syncOrder(primKey as number), 100);
});

db.orders.hook('updating', function(mods: any, primKey,obj, transaction){
  if(mods.syncStatus === 'synced') return;

  setTimeout(() => syncOrder(primKey as number), 100);
});

