// src/lib/sync.ts
import { db, type Order } from './db';
import PocketBase from 'pocketbase';

export const pb = new PocketBase('http://100.111.252.75:8090');

export async function syncOrder(orderId: number) {
  if (!orderId || typeof orderId !== 'number') return;
  
  const order = await db.orders.get(orderId);
  if (!order) return;

  const datosParaNube = {
    clientName: order.clientName,
    contact: order.contact,
    location: order.location,
    items: order.items,
    totalCost: order.totalCost,
    status: order.status,
    observations: order.observations,
    deliveryAt: order.deliveryAt ? new Date(order.deliveryAt).toISOString() : null,
    createdAt: order.createdAt ? new Date(order.createdAt).toISOString() : null
  };

  try {
    if (order.pocketbaseId) {
      await pb.collection('orders').update(order.pocketbaseId, datosParaNube);
      console.log(`🔄 [Sync] Orden #${orderId} actualizada en la nube.`);
    } else {
      const record = await pb.collection('orders').create(datosParaNube);
      
      // Guardamos el pocketbaseId localmente usando una transacción silenciosa ('sync')
      await db.transaction('rw', db.orders, async (tx: any) => {
        tx.source = 'sync';
        await db.orders.update(orderId, { pocketbaseId: record.id });
      });
      console.log(`✅ [Sync] Orden #${orderId} creada en la nube: ${record.id}`);
    }

    // Marcamos como sincronizada usando transacción silenciosa
    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';
      await db.orders.update(orderId, { syncStatus: 'synced' });
    });

  } catch (e: any) {
    console.warn("📶 [Sync] Error de red o validación. Guardado en modo offline.", e);
    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';
      await db.orders.update(orderId, { syncStatus: 'pending' });
    });
  }
}

export function iniciarEscuchaTiempoReal() {
  pb.collection('orders').subscribe('*', async (e) => {
    const record = e.record;

    // Todo lo que ocurra en tiempo real se envuelve en una transacción silenciosa ('sync')
    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';

      const ordenLocal = await db.orders.where('pocketbaseId').equals(record.id).first();

      if (e.action === 'create' || e.action === 'update') {
        const datosOrden = {
          clientName: record.clientName,
          contact: record.contact || record.phone || '', 
          location: record.location,
          items: record.items, 
          totalCost: record.totalCost,
          status: record.status,
          observations: record.observations,
          deliveryAt: record.deliveryAt ? new Date(record.deliveryAt).getTime() : Date.now(),
          createdAt: (record.createdAt || record.created) ? new Date(record.createdAt || record.created).getTime() : Date.now(), 
          pocketbaseId: record.id,
          syncStatus: 'synced' as const
        };

        if (ordenLocal) {
          await db.orders.update(ordenLocal.id!, datosOrden);
        } else {
          await db.orders.add(datosOrden as Order);
        }
      }

      if (e.action === 'delete' && ordenLocal) {
        await db.orders.delete(ordenLocal.id!);
      }
    });
  });
}

export async function descargarOrdenesIniciales() {
  if (!navigator.onLine) return;

  try {
    const records = await pb.collection('orders').getFullList({
      filter: 'status != "entregada" && status != "cancelada"'
    });

    // Toda la descarga inicial se envuelve en una transacción silenciosa ('sync')
    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';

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
          deliveryAt: record.deliveryAt ? new Date(record.deliveryAt).getTime() : Date.now(),
          createdAt: (record.createdAt || record.created) ? new Date(record.createdAt || record.created).getTime() : Date.now(),
          pocketbaseId: record.id,
          syncStatus: 'synced' as const
        };

        if (!ordenLocal) {
          await db.orders.add(datosOrden as Order);
        } else if (ordenLocal.status !== record.status) {
          await db.orders.update(ordenLocal.id!, { status: record.status });
        }
      }
    });
    console.log("📥 [Sync] Órdenes iniciales descargadas con éxito.");
  } catch (error) {
    console.error("Error al descargar órdenes iniciales:", error);
  }
}

// ✅ FUNCIÓN RECUPERADA: Sincroniza órdenes locales marcadas como 'pending' cuando vuelve internet
export async function sincronizarPendientesOffline() {
  if (!navigator.onLine) return;

  try {
    const pendientes = await db.orders.where('syncStatus').equals('pending').toArray();
    if (pendientes.length === 0) return;

    console.log(`📡 [Sync] Sincronizando ${pendientes.length} órdenes que se crearon sin internet...`);
    
    for (const orden of pendientes) {
      if (orden.id) {
        await syncOrder(orden.id);
      }
    }
  } catch (error) {
    console.error("❌ Error al procesar la sincronización offline diferida:", error);
  }
}