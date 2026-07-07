<script lang="ts">
  import { filteredOrders, orderBy, selectedProductFilter, menuProducts } from '$lib/ordersStore';
  import VistaChef from '$lib/components/VistaChef.svelte';
  import { db, type Order } from '$lib/db';
  import OrderForm from '$lib/components/OrderForm.svelte';
  import { liveQuery } from 'dexie';

  let appState = $state({ modo: 'shopper' });

  // Variable de estado para controlar si el modal se muestra o no
  let mostrarFormulario = $state(false);
  let vistaActual = $state('lista');
  let ordenEditando = $state<Order | null>(null);
  let modoFormulario = $state<'crear' | 'editar' | 'detalle'>('editar'); 
  
  let ordenesPendientes = $state<Order[]>([]);
  let ordenesCompletadas = $state<Order[]>([]);

  // NUEVO: Estados para selección y arrastre con Runes de Svelte 5
  let selectedOrderIds = $state<any[]>([]);
  let draggedIndex = $state<number | null>(null);
  
  // función para marcar como lista
  async function marcarListo(id: number){
    await db.orders.update(id, { status: 'lista', syncStatus: 'pending'});
  }

  async function cargarHistorial(){
    ordenesCompletadas = await db.orders
    .where('status').equals('entregada')
    .limit(20)
    .toArray();
  }

  //$effect escucha los cambios de la BD constantemente y sincroniza el estado global de la aplicación con la misma
  $effect(() => {
    // 1. Definimos una consulta a la BD
    const sub = liveQuery(() =>
      db.orders
      .where('status').equals('creada')
      .toArray()).subscribe({
        next: (result: Order[]) =>{
          ordenesPendientes = result;
        },
        error: (err) => console.error("Error en query", err)
      });
      
    // 3. Limpieza: Si el componente se desmonta, cancelamos o limpiamos (opcional aquí)
    return () => sub.unsubscribe();
  });

  function abrirCrear() {
    ordenEditando = null;
    modoFormulario = 'crear';
    mostrarFormulario = true;
  }
  
  function abrirDetalle(order: Order){
    ordenEditando = order;
    modoFormulario = 'detalle';
    mostrarFormulario = true;
  }
  
  function editarOrden(order: Order){
    ordenEditando = order;
    modoFormulario = 'editar';
    mostrarFormulario = true;
  }

  async function cambiarEstado(id: number | undefined, nuevoEstado: 'creada' | 'lista' | 'entregada' | 'cancelada'){
    if(id){
      await db.orders.update(id, { status: nuevoEstado});
    }
  }  

  function toggleOrden() {
    $orderBy = $orderBy === 'deliveryAt' ? 'createdAt' : 'deliveryAt';
  }

  // Formateador simple de hora
  function formatTime(ms: number) {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function obtenerCategoria(deliveryAt: number) {
    const hoy = new Date().toDateString();
    const fechaPedido = new Date(deliveryAt).toDateString();
    return fechaPedido === hoy ? 'hoy' : 'futuro';
  }

  // --- NUEVA LÓGICA: COPIAR COMANDAS AL PORTAPAPELES ---
  async function copiarComandas() {
    if (selectedOrderIds.length === 0) return;

    // Filtramos los objetos reales de las órdenes seleccionadas
    const ordenesACopiar = $filteredOrders.filter(o => selectedOrderIds.includes(o.id));

    const textoFormateado = ordenesACopiar.map(order => {
      const horaCreacion = order.createdAt ? new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'No registrada';
      const horaEntrega = order.deliveryAt ? new Date(order.deliveryAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'No registrada';
      const pedidoStr = order.items.map(i => `${i.quantity}x ${i.name}`).join(', ');

      return `Hora creación: ${horaCreacion}
Nombre: ${order.clientName || ''}
Contacto: ${order.contact || 'Sin contacto'}
Ubicación: ${order.location || 'Sin ubicación'}
Observaciones: ${order.observations}
Pedido: ${pedidoStr}
Costo: $${order.totalCost || 0}
Hora entrega: ${horaEntrega}`;
    }).join('\n\n====================\n\n');

    try {
      await navigator.clipboard.writeText(textoFormateado);
      alert(`¡${ordenesACopiar.length} comanda(s) copiada(s) al portapapeles!`);
      selectedOrderIds = []; // Limpiamos selección tras copiar
    } catch (err) {
      console.error("Error al copiar al portapapeles:", err);
    }
  }

  function toggleSelect(id: any) {
    if (selectedOrderIds.includes(id)) {
      selectedOrderIds = selectedOrderIds.filter(sid => sid !== id);
    } else {
      selectedOrderIds = [...selectedOrderIds, id];
    }
  }

  // --- NUEVA LÓGICA: REORDENAMIENTO POR ARRASTRE (DRAG & DROP) ---
  function handleDragStart(index: number) {
    draggedIndex = index;
  }

  async function handleDrop(targetIndex: number) {
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    // 1. SOLUCIÓN: Convertimos el store de Svelte 5 en un array de JS puro y libre de Proxies
    const listaLimpia = $state.snapshot($filteredOrders);
    
    // Validamos límites por seguridad
    if (draggedIndex < 0 || draggedIndex >= listaLimpia.length || 
        targetIndex < 0 || targetIndex >= listaLimpia.length) {
      draggedIndex = null;
      return;
    }

    // 2. Reordenamos de forma segura en nuestro clon limpio
    const [movedOrder] = listaLimpia.splice(draggedIndex, 1);
    if (!movedOrder) {
      draggedIndex = null;
      return;
    }
    listaLimpia.splice(targetIndex, 0, movedOrder);

    // Reseteamos el índice de arrastre de inmediato
    draggedIndex = null;

    // 3. Extraemos SOLO los IDs (valores primitivos puros) ANTES de entrar a la base de datos
    // De esta manera, Dexie no interactúa con ningún objeto de Svelte
    const idsOrdenados = listaLimpia
      .map(order => order?.id)
      .filter(id => id !== undefined && id !== null);

    // 4. Guardamos en lote de forma atómica y ultra rápida
    try {
      await db.transaction('rw', db.orders, () => {
        const promesasActualizacion = idsOrdenados.map((id, i) => 
          db.orders.update(id, { position: i })
        );
        return Promise.all(promesasActualizacion);
      });
    } catch (err) {
      console.error("Error al guardar el nuevo orden en Dexie:", err);
    }
  }
</script>

<div class="modo-switcher" style="padding: 1rem; background: #eee;">
  <button onclick={() => appState.modo = 'shopper'}>🛵 Shopper</button>
  <button onclick={() => appState.modo = 'chef'}>👨‍🍳 Chef</button>
</div>

{#if appState.modo === 'chef'}
  <VistaChef 
    ordenes={ordenesPendientes} 
    alMarcarListo={marcarListo} 
  />
{:else}
<div class="header">
  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
    <h1>Diablito Burger</h1>
    <div style="display: flex; gap: 1rem; align-items: center;">
      <!-- BOTÓN DE ACCIÓN COPIAR (Aparece dinámicamente si hay selección) -->
      {#if selectedOrderIds.length > 0}
        <button onclick={copiarComandas} class="btn-copiar-global">
          📋 Copiar ({selectedOrderIds.length})
        </button>
      {/if}
      <a href="/calendario" style="color: white; font-weight: bold; text-decoration: none;">📅 Calendario</a>
      <a href="/productos" style="color: white; font-weight: bold; text-decoration: none;">⚙️ Menú</a>
    </div>
  </div>
  
  <div class="controles-vista">
    <button class:activo={vistaActual === 'lista'} onclick={() => vistaActual = 'lista'}>📋 Lista</button>
    <button class:activo={vistaActual === 'cuadricula'} onclick={() => vistaActual = 'cuadricula'}>🔲 Cuadrícula</button>
  </div>

  <div class="filtros">
    <button 
      class:activo={$selectedProductFilter === 'todos'} 
      onclick={() => $selectedProductFilter = 'todos'}>Todos</button>
      
    {#each $menuProducts as producto}
      {#if producto.enabled}
        <button 
          class:activo={$selectedProductFilter === producto.id} 
          onclick={() => $selectedProductFilter = producto.id}>{producto.name}</button>
      {/if}
    {/each}
  </div>

  <div class="ordenacion">
    <button onclick={toggleOrden}>
      Ordenar por: {$orderBy === 'deliveryAt' ? 'Hora de Entrega' : 'Hora de Creación'}
    </button>
  </div>
</div>
{/if}

<div class="contenedor-ordenes {vistaActual === 'lista' ? 'layout-lista' : 'layout-cuadricula'}">
  {#each $filteredOrders as order, index (order.id)}
    <!-- Agregamos los atributos de arrastre a la tarjeta comanda -->
    <div 
      draggable="true"
      ondragstart={() => handleDragStart(index)}
      ondragover={(e) => e.preventDefault()} 
      ondrop={() => handleDrop(index)}
      class="tarjeta-comanda estado-{order.status}"
      style="cursor: grab;"
    >
      <div class="comanda-header">
        <div style="display: flex; gap: 0.5rem; align-items: center;">
          <!-- Checkbox para selección múltiple -->
          <input 
            type="checkbox" 
            checked={selectedOrderIds.includes(order.id)} 
            onchange={() => toggleSelect(order.id)}
            style="width: 1.1rem; hieght: 1.1rem; cursor: pointer;"
          />
          <strong>{order.clientName}</strong>
        </div>
        <span class="hora-entrega">Entrega: {new Date(order.deliveryAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
      </div>
      
      <ul class="items">
        {#each order.items as item}
          <li>{item.quantity}x {item.name}</li>
        {/each}
      </ul>

      {#if order.observations}
        <div class="observaciones">
          <strong>Ojo:</strong> {order.observations}
        </div>
      {/if}
      
      <div class="comanda-footer">
        <span class="total">${order.totalCost}</span>
        <div class="acciones-estado">
          {#if order.status === 'creada'}
            <button onclick={() => abrirDetalle(order)}>👁️</button>
            <button class="btn-editar" onclick={() => editarOrden(order)}>✏️</button>
            <button class="btn-cancelar" onclick={() => cambiarEstado(order.id, 'cancelada')}>Cancelar</button>
            <button class="btn-listo" onclick={() => cambiarEstado(order.id, 'lista')}>¡Listo!</button>
          {:else if order.status === 'lista'}
            <button class="btn-entregar" onclick={() => cambiarEstado(order.id, 'entregada')}>Entregar</button>
          {:else if order.status === 'cancelada'}
            <span class="etiqueta-roja">Cancelada</span>
          {/if}
        </div>
      </div>
    </div>
  {/each}
</div>

<button class="fab" onclick={abrirCrear}>
  + Nueva Orden
</button>

{#if mostrarFormulario}
  <OrderForm 
    ordenEditar={ordenEditando} 
    modo={modoFormulario} 
    onClose={() => { mostrarFormulario = false; ordenEditando = null; }} 
  />
{/if}

<style>
  /* === NUEVO ESTILO: BOTÓN COPIAR EN HEADER === */
  .btn-copiar-global {
    background: #10b981 !important;
    color: white !important;
    font-size: 0.9rem;
    padding: 0.4rem 0.8rem;
    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  }

  /* === HEADER Y NAVEGACIÓN === */
  .header {
    background: #dc2626; /* Un rojo diablito */
    color: white;
    padding: 1rem;
    border-radius: 0 0 1rem 1rem;
    margin-bottom: 1rem;
  }
  
  h1 { margin: 0; font-size: 1.5rem; text-align: center; }
  
  .filtros, .ordenacion {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
    overflow-x: auto;
  }

  button {
    background: white;
    color: #dc2626;
    border: none;
    padding: 0.5rem 1rem;
    border-radius: 2rem;
    font-weight: bold;
    cursor: pointer;
  }
  
  button.activo {
    background: #111827;
    color: white;
  }

  /* === CONTROLES DE VISTA === */
  .btn-editar { background: #f59e0b; color: white; border: none; padding: 0.5rem; border-radius: 0.25rem; cursor: pointer; }

  .controles-vista { 
    display: flex; 
    gap: 0.5rem; 
    margin-bottom: 1rem; 
  }
  
  .controles-vista button { 
    padding: 0.5rem 1rem; 
    border: none; 
    border-radius: 0.5rem; 
    background: #374151; 
    color: white; 
    cursor: pointer; 
  }
  
  .controles-vista button.activo { 
    background: #ef4444; 
    font-weight: bold; 
  }

  /* === CONTENEDOR PRINCIPAL === */
  .contenedor-ordenes {
    width: 100%;
    display: grid !important; /* Forzamos Grid siempre */
    gap: 1rem;
  }

  /* Vista de lista: 1 sola columna de ancho completo */
  .contenedor-ordenes.layout-lista {
    grid-template-columns: 1fr;
  }

  /* Vista de cuadrícula: 2 columnas, optimizado para el contenedor de 600px */
  .contenedor-ordenes.layout-cuadricula {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* En teléfonos muy angostos, la cuadrícula se convierte en 1 columna para mantener legibilidad */
  @media (max-width: 480px) {
    .contenedor-ordenes.layout-cuadricula {
      grid-template-columns: 1fr;
    }
  }

  /* Estilos específicos para las tarjetas dentro de la cuadrícula para evitar desbordes */
  .contenedor-ordenes.layout-cuadricula .comanda-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
  }

  .contenedor-ordenes.layout-cuadricula .comanda-footer {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
  }

  .contenedor-ordenes.layout-cuadricula .acciones-estado {
    width: 100%;
    justify-content: space-between;
  }

  .contenedor-ordenes.layout-cuadricula .acciones-estado button {
    flex: 1;
    text-align: center;
    padding: 0.4rem 0.5rem;
    font-size: 0.85rem;
  }

  .empty-state {
    text-align: center;
    color: #666;
    padding: 2rem;
  }

  /* === TARJETAS DE COMANDAS === */
  .tarjeta-comanda { 
    background: white; 
    padding: 1rem; 
    border-radius: 0.5rem; 
    box-shadow: 0 2px 5px rgba(0,0,0,0.1); 
    border-left: 5px solid transparent; /* Transparente para que el estado lo pinte */
    width: 100%;
    box-sizing: border-box;
    user-select: none; /* Previene selección de texto accidental al arrastrar */
  }

  /* Colores por Estado */
  .estado-creada { border-left-color: #f59e0b; }
  .estado-lista { border-left-color: #10b981; background-color: #ecfdf5; }
  .estado-cancelada { border-left-color: #ef4444; background-color: #fef2f2; opacity: 0.8; }

  .comanda-header {
    display: flex;
    justify-content: space-between;
    border-bottom: 1px solid #eee;
    padding-bottom: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .hora-entrega { font-weight: bold; color: #dc2626; }
  
  .items { margin: 0; padding-left: 1.2rem; }
  
  .observaciones {
    background-color: #fef2f2;
    color: #b91c1c;
    padding: 0.5rem;
    border-radius: 0.25rem;
    margin: 0.5rem 0;
    font-size: 0.9rem;
    border-left: 3px solid #ef4444;
  }

  .comanda-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 1rem;
  }
  
  .total { font-size: 1.2rem; font-weight: bold; }
  
  /* === BOTONES DE ACCIÓN === */
  .acciones-estado { display: flex; gap: 0.5rem; }
  .btn-listo { background: #10b981; color: white; border: none; padding: 0.5rem 1rem; border-radius: 0.25rem; cursor: pointer; font-weight: bold; }
  .btn-cancelar { background: transparent; color: #ef4444; border: 1px solid #ef4444; padding: 0.5rem; border-radius: 0.25rem; cursor: pointer; }
  .btn-entregar { background: #3b82f6; color: white; border: none; padding: 0.5rem 1rem; border-radius: 0.25rem; cursor: pointer; font-weight: bold; }
  .etiqueta-roja { color: #ef4444; font-weight: bold; align-self: center; }

  /* === BOTÓN FLOTANTE (FAB) === */
  .fab {
    position: fixed;
    bottom: 2rem;
    right: 2rem;
    background: #111827;
    color: white;
    border-radius: 2rem;
    padding: 1rem 1.5rem;
    box-shadow: 0 4px 6px rgba(0,0,0,0.3);
  }
</style>