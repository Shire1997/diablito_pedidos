import PocketBase from 'pocketbase';
import { db, type Order } from './db'; 

// Buena práctica: Quitar el '/' del final de la URL para evitar problemas de rutas en el SDK
const pb = new PocketBase('https://cuddly-space-computing-machine-jrvrqp6gx7vfpvxj-8090.app.github.dev'); 

export async function syncOrder(orderId: number) {
  if(!orderId || typeof orderId !== 'number'){
    console.warn("⚠️ [Sync] Se intentó sincronizar una orden sin un ID numérico válido:", orderId);
    return;
  }
  const order = await db.orders.get(orderId);
  if (!order) return;

  // 1. FILTRAR EL OBJETO: Mandar a PocketBase SOLO lo que su esquema conoce
  const datosParaNube = {
    clientName: order.clientName,
    contact: order.contact,
    location: order.location,
    items: order.items,
    totalCost: order.totalCost,
    status: order.status,
    observations: order.observations,
    deliveryAt: order.deliveryAt
    // ❌ EXCLUIMOS 'id', 'syncStatus' y 'pocketbaseId' para que PocketBase no los rechace
  };

  try {
    if (order.pocketbaseId) {
      // Actualizar orden existente
      await pb.collection('orders').update(order.pocketbaseId, datosParaNube);
      console.log(`🔄 [Sync] Orden #${orderId} actualizada en la nube.`);
    } else {
      // Crear nueva orden en la nube
      const record = await pb.collection('orders').create(datosParaNube);
      await db.orders.update(orderId, { pocketbaseId: record.id } as any);
      console.log(`✅ [Sync] Orden #${orderId} creada en la nube con ID: ${record.id}`);
    }
    await db.orders.update(orderId, { syncStatus: 'synced' } as any);
  } catch (e: any) {
    // 2. LOG DETALLADO: Si el error es de PocketBase (400), ahora sí lo verás en la consola
    if (e.status === 400) {
      console.error("❌ [Sync] Error de validación en PocketBase. Revisa que los campos coincidan:", e.data);
    } else {
      console.warn("📶 [Sync] Modo Offline activo: Los datos se guardaron localmente, se subirán al volver la red.");
    }
    await db.orders.update(orderId, { syncStatus: 'pending' } as any);
  }
}

// ... El resto de tus funciones (iniciarEscuchaTiempoReal, descargarOrdenesIniciales, etc.) quedan exactamente IGUAL ...
export function iniciarEscuchaTiempoReal() {
  pb.collection('orders').subscribe('*', async (e) => {
    const record = e.record;
    const ordenLocal = await db.orders.where('pocketbaseId').equals(record.id).first();

    if (e.action === 'create' || e.action === 'update') {
      // Construimos el objeto asegurando todos los campos requeridos, incluyendo 'createdAt'
      const datosOrden = {
        clientName: record.clientName,
        contact: record.contact || record.phone || '', 
        location: record.location,
        items: record.items, 
        totalCost: record.totalCost,
        status: record.status,
        observations: record.observations,
        deliveryAt: record.deliveryAt,
        createdAt: record.createdAt ? new Date(record.createdAt).getTime() : Date.now(), 
        pocketbaseId: record.id,
        syncStatus: 'synced' as const
      };

      if (ordenLocal) {
        // Usamos 'as any' para evitar que Dexie se confunda con el tipado del array 'items'
        await db.orders.update(ordenLocal.id!, datosOrden as any);
      } else {
        await db.orders.add(datosOrden as Order);
      }
    }

    if (e.action === 'delete' && ordenLocal) {
      await db.orders.delete(ordenLocal.id!);
    }
  });
}

export async function descargarOrdenesIniciales() {
  if (!navigator.onLine) return;

  try {
    const records = await pb.collection('orders').getFullList({
      filter: 'status != "entregada" && status != "cancelada"'
    });

    for (const record of records) {
      const ordenLocal = await db.orders.where('pocketbaseId').equals(record.id).first();
      
      const datosOrden = {
        clientName: record.clientName,
        contact: record.contact || record.phone || '',
        location: record.location,
        items: record.items,
        totalCost: record.totalCost,
        status: record.status,
        observations: record.observations,
        deliveryAt: record.deliveryAt,
        createdAt: record.createdAt ? new Date(record.createdAt).getTime() : Date.now(),
        pocketbaseId: record.id,
        syncStatus: 'synced' as const
      };

      if (!ordenLocal) {
        await db.orders.add(datosOrden as Order);
      } else if (ordenLocal.status !== record.status) {
        await db.orders.update(ordenLocal.id!, { status: record.status, syncStatus: 'synced' } as any);
      }
    }
  } catch (error) {
    console.error("Error al descargar órdenes iniciales:", error);
  }
}

export async function sincronizarPendientesOffline() {
  if (!navigator.onLine) return;
  
  const pendientes = await db.orders.where('syncStatus').equals('pending').toArray();
  for (const orden of pendientes) {
    if (orden.id) await syncOrder(orden.id);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', sincronizarPendientesOffline);
}