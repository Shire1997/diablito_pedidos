// src/lib/sync.ts
import { db, type Order } from './db';
import PocketBase, { ClientResponseError } from 'pocketbase';

export const pb = new PocketBase('http://100.111.252.75:8090');
let estaProcesando = false;

export async function procesarColaSincronizacion() {
  if (estaProcesando || !navigator.onLine) return;
  estaProcesando = true;

  try {
    const tarea = await db.syncQueue.orderBy('id').first();
    if (!tarea) {
      estaProcesando = false;
      return;
    }

    const { id: taskId, orderId } = tarea;
    const order = await db.orders.get(orderId);

    if (!order) {
      await db.syncQueue.delete(taskId!);
      estaProcesando = false;
      setTimeout(procesarColaSincronizacion, 10);
      return;
    }

    const datosParaNube = {
      clientName: order.clientName,
      contact: order.contact,
      location: order.location,
      items: order.items,
      totalCost: order.totalCost,
      status: order.status,
      observations: order.observations,
      deliveryAt: order.deliveryAt ? new Date(order.deliveryAt).toISOString() : null,
      createdAt: order.createdAt ? new Date(order.createdAt).toISOString() : new Date().toISOString()
    };

    let record;
    if (order.pocketbaseId) {
      record = await pb.collection('orders').update(order.pocketbaseId, datosParaNube);
      console.log(`🔄 [Cola] Orden #${orderId} actualizada en la nube.`);
    } else {
      record = await pb.collection('orders').create(datosParaNube);
      console.log(`✅ [Cola] Orden #${orderId} creada en la nube.`);
    }

    // 🌟 Sincronizamos el updatedAt local EXACTAMENTE con el timestamp del servidor PocketBase
    const serverTimestamp = new Date(record.updated).getTime();

    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';
      await db.orders.update(orderId, { 
        pocketbaseId: record.id, 
        syncStatus: 'synced',
        updatedAt: serverTimestamp 
      });
    });

    await db.syncQueue.delete(taskId!);
    estaProcesando = false;
    setTimeout(procesarColaSincronizacion, 10);

  } catch (error) {
    estaProcesando = false;
    if (error instanceof ClientResponseError && error.status >= 400 && error.status < 500) {
      console.error("❌ [Cola] Error de validación. Descartando tarea dañado:", error.data);
      const tareaFallida = await db.syncQueue.orderBy('id').first();
      if (tareaFallida) await db.syncQueue.delete(tareaFallida.id!);
      setTimeout(procesarColaSincronizacion, 10);
    } else {
      console.warn("📶 [Cola] Error de red o servidor. Fila pausada.");
    }
  }
}

export async function sincronizarPendientesOffline() {
  if (!navigator.onLine) return;
  procesarColaSincronizacion();
}

export function iniciarEscuchaTiempoReal() {
  pb.collection('orders').subscribe('*', async (e) => {
    const record = e.record;
    const serverUpdated = new Date(record.updated).getTime();

    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';

      const ordenLocal = await db.orders.where('pocketbaseId').equals(record.id).first();

      if (e.action === 'create' || e.action === 'update') {
        // 🛡️ ESCUDO ANTI-REVERSIÓN (Last-Write-Wins):
        // Si la versión local es más nueva o igual a la del servidor, ignoramos el evento externo.
        if (ordenLocal && serverUpdated <= ordenLocal.updatedAt) {
          console.log(`🛡️ [Realtime] Cambio externo ignorado para orden #${ordenLocal.id} (El dato local es más reciente o idéntico).`);
          return;
        }

        const datosOrden = {
          clientName: record.clientName,
          contact: record.contact || record.phone || '', 
          location: record.location,
          items: record.items, 
          totalCost: record.totalCost,
          status: record.status,
          observations: record.observations,
          deliveryAt: record.deliveryAt ? new Date(record.deliveryAt).getTime() : Date.now(),
          createdAt: record.created ? new Date(record.created).getTime() : Date.now(), 
          updatedAt: serverUpdated, // Seteamos el tiempo real del servidor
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

    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';

      for (const record of records) {
        const ordenLocal = await db.orders.where('pocketbaseId').equals(record.id).first();
        const serverUpdated = new Date(record.updated).getTime();
        
        const datosOrden = {
          clientName: record.clientName,
          contact: record.contact || record.phone || '',
          location: record.location,
          items: record.items,
          totalCost: record.totalCost,
          status: record.status,
          observations: record.observations,
          deliveryAt: record.deliveryAt ? new Date(record.deliveryAt).getTime() : Date.now(),
          createdAt: record.created ? new Date(record.created).getTime() : Date.now(),
          updatedAt: serverUpdated,
          pocketbaseId: record.id,
          syncStatus: 'synced' as const
        };

        if (!ordenLocal) {
          await db.orders.add(datosOrden as Order);
        } else if (serverUpdated > ordenLocal.updatedAt) {
          // Solo actualizamos si lo que viene de la nube es estrictamente más nuevo que lo local
          await db.orders.update(ordenLocal.id!, datosOrden);
        }
      }
    });
    console.log("📥 [Sync] Órdenes iniciales validadas e importadas.");
  } catch (error) {
    console.error("Error al descargar órdenes iniciales:", error);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', sincronizarPendientesOffline);
}