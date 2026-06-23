import { writable, derived, readable } from 'svelte/store';
import { liveQuery } from 'dexie';
import { db, type Order, type OrderItem, type FilterProduct } from './db';

// Opciones de ordenación accesibles desde la UI
export type OrderByOptions = 'createdAt' | 'deliveryAt';

export const orderBy = writable<OrderByOptions>('deliveryAt');
export const selectedProductFilter = writable<string>('todos');

// 1. Usamos 'readable' de Svelte para adaptar el Observable de Dexie
export const allActiveOrders = readable<Order[]>([], (set) => {
  const subscription = liveQuery(() => 
    db.orders
      .where('status')
      .anyOf(['creada', 'lista']) 
      .toArray()
  ).subscribe(set);

  // Retornamos la función limpiadora (Unsubscriber) que Svelte espera
  return () => subscription.unsubscribe(); 
});

// 2. Store derivado que aplica la ordenación y los filtros dinámicos
export const filteredOrders = derived(
  [allActiveOrders, orderBy, selectedProductFilter],
  ([$orders, $orderBy, $productFilter]) => {
    let result = [...$orders];

    // Aplicar filtro por producto si no está en 'todos'
    if ($productFilter !== 'todos') {
      result = result.filter((order: Order) => 
        order.items.some((item: OrderItem) => item.productId === $productFilter)
      );
    }

    // Aplicar ordenación dinámica
    result.sort((a: Order, b: Order) => {
      if ($orderBy === 'deliveryAt') {
        return a.deliveryAt - b.deliveryAt;
      }
      return a.createdAt - b.createdAt;
    });

    return result;
  }
);

// 3. Store para el historial de órdenes completadas
export const completedOrders = readable<Order[]>([], (set) => {
  const subscription = liveQuery(() => 
    db.orders
      .where('status')
      .equals('entregada')
      .sortBy('deliveryAt')
  ).subscribe(set);

  return () => subscription.unsubscribe();
});

export const menuProducts = readable<FilterProduct[]>([], (set) => {
  const subscription = liveQuery(() => 
    db.filterProducts.toArray()
  ).subscribe(set);

  return () => subscription.unsubscribe();
});