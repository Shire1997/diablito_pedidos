<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db } from '$lib/db';

  // 1. ESTADOS REACTIVOS BASE
  let mesActual = $state(new Date().getMonth());
  let anioActual = $state(new Date().getFullYear());
  
  // Inicializa seleccionado en el día actual del mes
  let diaSeleccionado = $state<number | null>(new Date().getDate());

  // 2. OPTIMIZACIÓN SVELTE 5: Derivamos las órdenes directo del store de Dexie
  let ordersStore = liveQuery(() => db.orders.toArray());
  let allOrders = $derived($ordersStore || []);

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
    // Reseteamos la selección al cambiar de mes para evitar desfases de días inexistentes
    diaSeleccionado = null;
  }

  // Filtrar pedidos para un día específico (ordenados por hora cronológica de entrega)
  function ordenesDelDia(dia: number) {
    const fechaInicio = new Date(anioActual, mesActual, dia, 0, 0, 0).getTime();
    const fechaFin = new Date(anioActual, mesActual, dia, 23, 59, 59).getTime();
    
    return allOrders
      .filter(o => o.deliveryAt >= fechaInicio && o.deliveryAt <= fechaFin)
      .sort((a, b) => a.deliveryAt - b.deliveryAt);
  }

  // 3. RUNAS DERIVADAS: Monitorean el visor de detalles inferior instantáneamente
  let ordenesDetalleInferior = $derived(diaSeleccionado ? ordenesDelDia(diaSeleccionado) : []);
  
  let textoFechaLarga = $derived.by(() => {
    if (!diaSeleccionado) return '';
    return new Date(anioActual, mesActual, diaSeleccionado).toLocaleDateString('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
  });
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
      
      <div 
        role="button"
        tabindex="0"
        class="dia-celda {ordenes.length > 0 ? 'tiene-ordenes' : ''}" 
        class:dia-seleccionado={diaSeleccionado === dia}
        onclick={() => diaSeleccionado = dia}
        onkeydown={(e) => e.key === 'Enter' && (diaSeleccionado = dia)}
      >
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

  <div class="panel-detalle-visor">
    {#if diaSeleccionado}
      <h3 class="titulo-detalle">Comandas del <span class="fecha-resaltada">{textoFechaLarga}</span></h3>
      
      <div class="grid-detalles-completos">
        {#each ordenesDetalleInferior as orden (orden.id)}
          <div class="tarjeta-detalle-extendida estado-borde-{orden.status}">
            <div class="detalle-ext-header">
              <strong>👤 {orden.clientName}</strong>
              <span class="hora-ext">⏰ {new Date(orden.deliveryAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
            </div>

            {#if orden.contact || orden.location}
              <div class="datos-entrega-mini">
                {#if orden.contact} <span>📞 {orden.contact}</span> {/if}
                {#if orden.location} <span>📍 {orden.location}</span> {/if}
              </div>
            {/if}
            
            <ul class="items-ext">
              {#each orden.items as item}
                <li>
                  <strong>{item.quantity}x</strong> {item.name}
                  {#if item.details}
                    <span class="nota-item-ext">⚠️ {item.details}</span>
                  {/if}
                </li>
              {/each}
            </ul>

            {#if orden.observations}
              <div class="obs-ext">
                <strong>Ojo:</strong> {orden.observations}
              </div>
            {/if}

            <div class="detalle-ext-footer">
              <span class="costo-ext">${orden.totalCost || 0}</span>
              <span class="badge-estado-ext estado-{orden.status}">{orden.status}</span>
            </div>
          </div>
        {:else}
          <div class="sin-comandas-aviso">
            🍔 No hay comandas agendadas para esta fecha. ¡Cocina limpia!
          </div>
        {/each}
      </div>
    {:else}
      <div class="prompt-seleccion">
        📅 Selecciona cualquier día de la cuadrícula superior para auditar e inspeccionar sus órdenes.
      </div>
    {/if}
  </div>
</div>

<style>
  .calendario-container { padding: 1rem; max-width: 1200px; margin: 0 auto; font-family: system-ui, sans-serif; }
  .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 1rem; }
  
  .btn-volver { 
    text-decoration: none; 
    color: white; 
    background: #475569; 
    padding: 0.5rem 1rem; 
    border-radius: 0.5rem; 
    font-weight: bold; 
    font-size: 0.9rem;
  }
  .btn-volver:hover { background: #334155; }
  
  .controles-mes { display: flex; align-items: center; gap: 1rem; }
  .controles-mes button { padding: 0.5rem 1rem; border: none; background: #111827; color: white; border-radius: 0.5rem; cursor: pointer; font-weight: bold; }
  .controles-mes h2 { margin: 0; min-width: 200px; text-align: center; color: #1e293b; font-size: 1.4rem; }

  .calendario-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 0.5rem;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    border-radius: 0.6rem;
    padding: 0.6rem;
  }

  .dia-semana { text-align: center; font-weight: bold; padding: 0.5rem; background: white; border-radius: 0.25rem; color: #64748b; font-size: 0.9rem; }
  .dia-vacio { background: transparent; }
  
  .dia-celda { 
    background: white; 
    min-height: 105px; 
    padding: 0.5rem; 
    border-radius: 0.4rem; 
    display: flex; 
    flex-direction: column;
    box-shadow: 0 1px 2px rgba(0,0,0,0.02);
    cursor: pointer;
    border: 2px solid transparent;
    transition: all 0.15s ease;
    user-select: none;
  }
  .dia-celda:hover {
    background: #f8fafc;
    border-color: #cbd5e1;
  }

  /* Resaltado del día seleccionado */
  .dia-celda.dia-seleccionado {
    background: #fff7ed;
    border-color: #ea580c;
    box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);
  }

  .tiene-ordenes { border-top: 3px solid #f59e0b; }
  .numero-dia { font-weight: bold; color: #6b7280; margin-bottom: 0.4rem; align-self: flex-end; font-size: 0.95rem; }

  .dia-seleccionado .numero-dia { color: #c2410c; }

  .lista-ordenes-mini { display: flex; flex-direction: column; gap: 0.25rem; overflow-y: auto; max-height: 75px; }
  
  .orden-mini { 
    font-size: 0.72rem; 
    padding: 0.2rem 0.4rem; 
    border-radius: 0.25rem; 
    white-space: nowrap; 
    overflow: hidden; 
    text-overflow: ellipsis; 
    font-weight: 500;
  }

  /* === ESTILOS DEL NUEVO VISOR INFERIOR DE DETALLES === */
  .panel-detalle-visor {
    margin-top: 2rem;
    padding-top: 1.5rem;
    border-top: 2px solid #e2e8f0;
  }

  .titulo-detalle { margin: 0 0 1rem 0; color: #475569; font-size: 1.15rem; }
  .fecha-resaltada { color: #dc2626; text-transform: capitalize; font-weight: 800; }

  .grid-detalles-completos {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  @media (min-width: 768px) {
    .grid-detalles-completos { grid-template-columns: repeat(2, 1fr); }
  }

  .tarjeta-detalle-extendida {
    background: white;
    border: 1px solid #e2e8f0;
    border-left: 5px solid #cbd5e1;
    border-radius: 0.5rem;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    box-shadow: 0 1px 3px rgba(0,0,0,0.02);
  }

  .estado-borde-creada { border-left-color: #f59e0b; }
  .estado-borde-lista { border-left-color: #10b981; }
  .estado-borde-cancelada { border-left-color: #ef4444; }
  .estado-borde-entregada { border-left-color: #6366f1; }

  .detalle-ext-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f1f5f9; padding-bottom: 0.4rem; margin-bottom: 0.5rem; }
  .hora-ext { font-weight: bold; color: #dc2626; font-size: 0.9rem; }
  
  .datos-entrega-mini { font-size: 0.82rem; color: #475569; background: #f8fafc; padding: 0.3rem 0.5rem; border-radius: 0.25rem; margin-bottom: 0.5rem; display: flex; flex-direction: column; gap: 2px; }

  .items-ext { margin: 0; padding-left: 1.2rem; font-size: 0.95rem; color: #1f2937; }
  .nota-item-ext { display: block; font-size: 0.8rem; color: #b45309; font-style: italic; font-weight: 600; margin-left: 10px; }

  .obs-ext { background: #fff7ed; color: #c2410c; font-size: 0.85rem; padding: 0.4rem; border-radius: 0.25rem; margin: 0.5rem 0; border-left: 3px solid #f97316; font-weight: 500; }

  .detalle-ext-footer { display: flex; justify-content: space-between; align-items: center; margin-top: auto; padding-top: 0.5rem; border-top: 1px solid #f1f5f9; }
  .costo-ext { font-weight: 900; font-size: 1.1rem; color: #111827; }
  
  .badge-estado-ext { font-size: 0.68rem; font-weight: bold; padding: 2px 6px; border-radius: 4px; text-transform: uppercase; }

  .sin-comandas-aviso { text-align: center; color: #94a3b8; padding: 2.5rem; border: 2px dashed #e2e8f0; border-radius: 0.5rem; grid-column: 1 / -1; font-weight: 500; }
  .prompt-seleccion { text-align: center; color: #64748b; padding: 2rem; background: #f8fafc; border-radius: 0.5rem; font-weight: 500; }

  /* Colores internos por Estado */
  .estado-creada { background: #fef3c7; color: #92400e; }
  .estado-lista { background: #d1fae5; color: #065f46; }
  .estado-cancelada { background: #fee2e2; color: #991b1b; text-decoration: line-through; }
  .estado-entregada { background: #e0e7ff; color: #3730a3; }
</style>