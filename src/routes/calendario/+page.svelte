<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db } from '$lib/db';
  import { onMount } from 'svelte';

  let mesActual = $state(new Date().getMonth());
  let anioActual = $state(new Date().getFullYear());

  // Obtenemos TODAS las ordenes para filtrarlas localmente en el calendario
  let ordersStore = liveQuery(() => db.orders.toArray());
  let allOrders = $state<any[]>([]);

  $effect(() => {
    if ($ordersStore) {
      allOrders = $ordersStore;
    }
  });

  // Nombres de los meses
  const nombresMeses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

  function diasEnMes(mes: number, anio: number) {
    return new Date(anio, mes + 1, 0).getDate();
  }

  function primerDiaDelMes(mes: number, anio: number) {
    return new Date(anio, mes, 1).getDay();
  }

  function cambiarMes(delta: number) {
    mesActual += delta;
    if (mesActual > 11) {
      mesActual = 0;
      anioActual++;
    } else if (mesActual < 0) {
      mesActual = 11;
      anioActual--;
    }
  }

  // Filtrar pedidos para un día específico
  function ordenesDelDia(dia: number) {
    const fechaInicio = new Date(anioActual, mesActual, dia, 0, 0, 0).getTime();
    const fechaFin = new Date(anioActual, mesActual, dia, 23, 59, 59).getTime();
    
    return allOrders.filter(o => o.deliveryAt >= fechaInicio && o.deliveryAt <= fechaFin);
  }
</script>

<div class="calendario-container">
  <div class="header">
    <a href="/" class="btn-volver">← Volver al Tablero</a>
    <div class="controles-mes">
      <button onclick={() => cambiarMes(-1)}>Anterior</button>
      <h2>{nombresMeses[mesActual]} {anioActual}</h2>
      <button onclick={() => cambiarMes(1)}>Siguiente</button>
    </div>
  </div>

  <div class="calendario-grid">
    <div class="dia-semana">Dom</div>
    <div class="dia-semana">Lun</div>
    <div class="dia-semana">Mar</div>
    <div class="dia-semana">Mié</div>
    <div class="dia-semana">Jue</div>
    <div class="dia-semana">Vie</div>
    <div class="dia-semana">Sáb</div>

    {#each Array(primerDiaDelMes(mesActual, anioActual)) as _}
      <div class="dia-vacio"></div>
    {/each}

    {#each Array(diasEnMes(mesActual, anioActual)) as _, i}
      {@const dia = i + 1}
      {@const ordenes = ordenesDelDia(dia)}
      
      <div class="dia-celda {ordenes.length > 0 ? 'tiene-ordenes' : ''}">
        <span class="numero-dia">{dia}</span>
        
        <div class="lista-ordenes-mini">
          {#each ordenes as orden}
            <div class="orden-mini estado-{orden.status}">
              {new Date(orden.deliveryAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - {orden.clientName}
            </div>
          {/each}
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  .calendario-container { padding: 1rem; max-width: 1200px; margin: 0 auto; }
  .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem; flex-wrap: wrap; gap: 1rem; }
  .btn-volver { text-decoration: none; color: #dc2626; font-weight: bold; }
  
  .controles-mes { display: flex; align-items: center; gap: 1rem; }
  .controles-mes button { padding: 0.5rem 1rem; border: none; background: #111827; color: white; border-radius: 0.5rem; cursor: pointer; }
  .controles-mes h2 { margin: 0; min-width: 200px; text-align: center; }

  .calendario-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 0.5rem;
    background: #e5e7eb;
    border: 1px solid #d1d5db;
    border-radius: 0.5rem;
    padding: 0.5rem;
  }

  .dia-semana { text-align: center; font-weight: bold; padding: 0.5rem; background: white; border-radius: 0.25rem; }
  .dia-vacio { background: transparent; }
  
  .dia-celda { 
    background: white; 
    min-height: 100px; 
    padding: 0.5rem; 
    border-radius: 0.25rem; 
    display: flex; 
    flex-direction: column;
    box-shadow: 0 1px 2px rgba(0,0,0,0.05);
  }

  .tiene-ordenes { border-top: 3px solid #f59e0b; }
  .numero-dia { font-weight: bold; color: #6b7280; margin-bottom: 0.5rem; align-self: flex-end; }

  .lista-ordenes-mini { display: flex; flex-direction: column; gap: 0.25rem; overflow-y: auto; max-height: 80px; }
  
  .orden-mini { 
    font-size: 0.75rem; 
    padding: 0.25rem; 
    border-radius: 0.25rem; 
    white-space: nowrap; 
    overflow: hidden; 
    text-overflow: ellipsis; 
  }

  /* Reutilizamos los colores para que combinen con la pantalla principal */
  .estado-creada { background: #fef3c7; color: #92400e; border-left: 2px solid #f59e0b; }
  .estado-lista { background: #d1fae5; color: #065f46; border-left: 2px solid #10b981; }
  .estado-cancelada { background: #fee2e2; color: #991b1b; border-left: 2px solid #ef4444; text-decoration: line-through; }
  .estado-entregada { background: #e0e7ff; color: #3730a3; border-left: 2px solid #6366f1; }
</style>