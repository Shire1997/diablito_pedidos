// Re-exports desde $lib para uso global en la aplicación
export { db, type Order, type OrderItem, type Product, type FilterProduct } from './db';

// Stores reactivos basados en liveQuery de Dexie
import { readable, writable } from 'svelte/store';
import { liveQuery } from 'dexie';
import { db, type FilterProduct } from './db';

// Menú de productos - usado en OrderForm y +page.svelte
export const menuProducts = readable<FilterProduct[]>([], (set) => {
  const subscription = liveQuery(() => 
    db.filterProducts.toArray()
  ).subscribe(set);

  return () => subscription.unsubscribe();
});

// Opción de ordenamiento - usada en +page.svelte
export type OrderByOptions = 'createdAt' | 'deliveryAt';
export const orderBy = writable<OrderByOptions>('deliveryAt');

// Filtro de producto seleccionado - usado en +page.svelte  
export const selectedProductFilter = writable<string>('todos');
