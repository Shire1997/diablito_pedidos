// src/lib/sync.ts
import { db, registrarDisparadorSync, type Order } from './db';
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

    // ⚠️ FIX CRÍTICO: 'deliveryAt' y 'createdAt' son campos tipo "number"
    // (epoch en ms) en PocketBase, NO texto. Antes se mandaban como
    // .toISOString() (string) — PocketBase no devuelve error con eso, pero
    // guarda el campo numérico como 0 en silencio. Cualquier otro
    // dispositivo que luego descargaba esa orden recibía deliveryAt=0 y
    // heredaba una hora de entrega falsa. Ahora se manda el epoch tal cual.
    // ⚠️ FIX CRÍTICO: la colección 'orders' en la nube (PocketBase) NO tiene
    // un campo llamado "location" — el campo real se llama "ubication".
    // Mandar "location" no daba error (PocketBase ignora en silencio los
    // campos que no existen en el schema), pero la dirección JAMÁS se
    // guardaba en el servidor. Igual, "paymentMethod", "cashReceived" y
    // "cashChange" sí existen como columnas en la nube pero antes no se
    // incluían aquí, así que la info de pago (registrada en PaymentModal)
    // nunca llegaba a sincronizarse.
    const datosParaNube = {
      clientName: order.clientName,
      contact: order.contact,
      ubication: order.location,
      items: order.items,
      totalCost: order.totalCost,
      status: order.status,
      observations: order.observations,
      deliveryAt: order.deliveryAt ?? null,
      createdAt: order.createdAt ?? Date.now(),
      position: order.position ?? 0,
      paymentMethod: order.paymentMethod ?? null,
      cashReceived: order.cashReceived ?? null,
      cashChange: order.cashChange ?? null
    };

    let record;
    if (order.pocketbaseId) {
      record = await pb.collection('orders').update(order.pocketbaseId, datosParaNube);
      console.log(`🔄 [Cola] Orden #${orderId} sincronizada (Update) en la nube.`);
    } else {
      record = await pb.collection('orders').create(datosParaNube);
      console.log(`✅ [Cola] Orden #${orderId} sincronizada (Create) en la nube.`);
    }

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
    
    // 💡 Imprimimos el error completo en consola para diagnóstico en vivo
    console.error("🚨 [Cola] Error crítico procesando tarea de sincronización:", error);

    if (error instanceof ClientResponseError && error.status >= 400 && error.status < 500) {
      console.error("❌ Datos rechazados por validación. Eliminando tarea corrupta:", error.data);
      const tareaFallida = await db.syncQueue.orderBy('id').first();
      if (tareaFallida) await db.syncQueue.delete(tareaFallida.id!);
      setTimeout(procesarColaSincronizacion, 10);
    } else {
      console.warn("📶 Error de red. La cola reintentará cuando la conexión se estabilice.");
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
        // ⚠️ FIX: si la orden local tiene cambios pendientes de subir
        // (syncStatus 'pending'), NUNCA la pisamos con lo que llega del
        // servidor todavía, sin importar el timestamp. 'updatedAt' local se
        // genera con Date.now() del dispositivo y 'serverUpdated' con el
        // reloj del servidor; si hay el más mínimo desfase de reloj entre
        // dispositivos, el simple "serverUpdated <= updatedAt" puede fallar
        // y perder una edición local que todavía no llegó a la nube.
        if (ordenLocal && ordenLocal.syncStatus === 'pending') {
          return;
        }

        if (ordenLocal && serverUpdated <= ordenLocal.updatedAt) {
          return;
        }

        const datosOrden = {
          clientName: record.clientName,
          contact: record.contact || record.phone || '', 
          // La nube guarda la dirección como "ubication", localmente se
          // sigue usando "location" para no tener que tocar toda la UI.
          location: record.ubication || record.location || '',
          items: record.items, 
          totalCost: record.totalCost,
          status: record.status,
          observations: record.observations,
          // 'deliveryAt' y 'createdAt' ya viajan como number (epoch ms) desde
          // que se agregaron/corrigieron en el schema de PocketBase.
          // Se conserva el fallback a 'record.created' (campo de sistema)
          // solo para compatibilidad con órdenes viejas creadas antes de
          // que existiera el campo 'createdAt' propio.
          deliveryAt: record.deliveryAt || Date.now(),
          createdAt: record.createdAt || (record.created ? new Date(record.created).getTime() : Date.now()),
          position: record.position ?? 0,
          paymentMethod: record.paymentMethod ?? null,
          cashReceived: record.cashReceived ?? null,
          cashChange: record.cashChange ?? null,
          updatedAt: serverUpdated,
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
          location: record.ubication || record.location || '',
          items: record.items,
          totalCost: record.totalCost,
          status: record.status,
          observations: record.observations,
          deliveryAt: record.deliveryAt || Date.now(),
          createdAt: record.createdAt || (record.created ? new Date(record.created).getTime() : Date.now()),
          position: record.position ?? 0,
          paymentMethod: record.paymentMethod ?? null,
          cashReceived: record.cashReceived ?? null,
          cashChange: record.cashChange ?? null,
          updatedAt: serverUpdated,
          pocketbaseId: record.id,
          syncStatus: 'synced' as const
        };

        if (!ordenLocal) {
          await db.orders.add(datosOrden as Order);
        } else if (ordenLocal.syncStatus !== 'pending' && serverUpdated > ordenLocal.updatedAt) {
          await db.orders.update(ordenLocal.id!, datosOrden);
        }
      }
    });
  } catch (error) {
    console.error("Error al descargar órdenes iniciales:", error);
  }
}

// 💡 Conectamos el callback para ejecutar la lógica de forma segura
registrarDisparadorSync(procesarColaSincronizacion);

if (typeof window !== 'undefined') {
  window.addEventListener('online', sincronizarPendientesOffline);
}