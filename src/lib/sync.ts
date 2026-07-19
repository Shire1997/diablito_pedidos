// src/lib/sync.ts
import { db, type Order } from './db';
import PocketBase, { ClientResponseError } from 'pocketbase';

export const pb = new PocketBase('http://100.111.252.75:8090');
let estaProcesando = false;

// 🔥 EL MOTOR CENTRAL: Procesa la cola en estricto orden FIFO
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

    // Si la orden ya no existe localmente, removemos la tarea fantasma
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

    if (order.pocketbaseId) {
      await pb.collection('orders').update(order.pocketbaseId, datosParaNube);
      console.log(`🔄 [Cola] Orden #${orderId} actualizada en la nube.`);
    } else {
      const record = await pb.collection('orders').create(datosParaNube);
      
      await db.transaction('rw', db.orders, async (tx: any) => {
        tx.source = 'sync';
        await db.orders.update(orderId, { pocketbaseId: record.id, syncStatus: 'synced' });
      });
      console.log(`✅ [Cola] Orden #${orderId} creada en la nube con ID: ${record.id}`);
    }

    // Aseguramos estado sincronizado local
    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';
      await db.orders.update(orderId, { syncStatus: 'synced' });
    });

    // Éxito: Eliminamos de la cola
    await db.syncQueue.delete(taskId!);

    estaProcesando = false;
    setTimeout(procesarColaSincronizacion, 10);

  } catch (error) {
    estaProcesando = false;

    // 🛡️ SOLUCIÓN AL POISON PILL: Si el error es culpa del cliente/datos (400-499), descartamos la tarea
    if (error instanceof ClientResponseError && error.status >= 400 && error.status < 500) {
      console.error("❌ [Cola] Error de validación crítico. Descartando tarea dañada para evitar bloqueo:", error.data);
      const tareaFallida = await db.syncQueue.orderBy('id').first();
      if (tareaFallida) await db.syncQueue.delete(tareaFallida.id!);
      setTimeout(procesarColaSincronizacion, 10);
    } else {
      // Si es error de red (status 0 o 5xx), pausamos la cola de manera segura
      console.warn("📶 [Cola] Error de red o servidor. Fila pausada temporalmente.");
    }
  }
}

// ✅ REFACTORIZADO: Ahora centraliza todo a través de la cola FIFO para evitar colisiones
export async function sincronizarPendientesOffline() {
  if (!navigator.onLine) return;
  console.log("📡 [Sync] Conexión restaurada. Procesando cola de sincronización...");
  procesarColaSincronizacion();
}

export function iniciarEscuchaTiempoReal() {
  pb.collection('orders').subscribe('*', async (e) => {
    const record = e.record;

    await db.transaction('rw', db.orders, async (tx: any) => {
      tx.source = 'sync';

      const ordenLocal = await db.orders.where('pocketbaseId').equals(record.id).first();

      if (e.action === 'create' || e.action === 'update') {
        // 🛡️ SOLUCIÓN AL CLOBBERING: Si la orden local tiene cambios pendientes, NO la sobrescribimos con datos viejos del server
        if (ordenLocal && ordenLocal.syncStatus === 'pending') {
          console.log(`⏳ [Realtime] Ignorando cambio externo para la orden #${ordenLocal.id} porque tiene cambios locales pendientes.`);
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
          pocketbaseId: record.id,
          syncStatus: 'synced' as const
        };

        if (!ordenLocal) {
          await db.orders.add(datosOrden as Order);
        } else if (ordenLocal.status !== record.status && ordenLocal.syncStatus !== 'pending') {
          await db.orders.update(ordenLocal.id!, { status: record.status });
        }
      }
    });
    console.log("📥 [Sync] Órdenes iniciales descargadas con éxito.");
  } catch (error) {
    console.error("Error al descargar órdenes iniciales:", error);
  }
}

// 🌐 AUTOMATIZACIÓN DE RETORNO DE RED: Escucha activa en el navegador
if (typeof window !== 'undefined') {
  window.addEventListener('online', sincronizarPendientesOffline);
}