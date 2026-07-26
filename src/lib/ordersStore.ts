import { writable, derived, readable } from 'svelte/store';
import { liveQuery } from 'dexie';
import { db, type Order, type OrderItem, type FilterProduct } from './db';

// Estado compartido del modal "Nueva Comanda / Editar / Detalle".
// Vive aquí (y no dentro de +page.svelte) para que el botón flotante y el
// modal puedan mostrarse desde +layout.svelte, FUERA del carrusel de 3
// paneles (Estadísticas | Pedidos | Gestión). Esto evita que el
// `position: fixed`/`absolute` del botón y del modal queden atrapados
// dentro de la franja con `transform` del carrusel (lo cual los hacía
// aparecer en el panel de Gestión o fuera de la pantalla visible).
export const orderFormState = writable<{
  open: boolean;
  modo: 'crear' | 'editar' | 'detalle';
  ordenEditar: Order | null;
}>({ open: false, modo: 'crear', ordenEditar: null });

export function abrirCrearOrden() {
  orderFormState.set({ open: true, modo: 'crear', ordenEditar: null });
}

export function abrirDetalleOrden(order: Order) {
  orderFormState.set({ open: true, modo: 'detalle', ordenEditar: order });
}

export function abrirEditarOrden(order: Order) {
  orderFormState.set({ open: true, modo: 'editar', ordenEditar: order });
}

export function cerrarFormularioOrden() {
  orderFormState.set({ open: false, modo: 'crear', ordenEditar: null });
}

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