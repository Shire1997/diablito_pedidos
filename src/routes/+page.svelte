<script lang="ts">
  import { filteredOrders, orderBy, selectedProductFilter, menuProducts } from '$lib/ordersStore';
  import { db } from '$lib/db';
import OrderForm from '$lib/components/OrderForm.svelte';
  
  // Variable de estado para controlar si el modal se muestra o no
  let mostrarFormulario = $state(false);
  let vistaActual = $state('lista');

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
</script>

<div class="header">
  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
    <h1>Diablito Burger</h1>
    <div style="display: flex; gap: 1rem;">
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
<div class="contenedor-ordenes {vistaActual === 'lista' ? 'lista' : 'cuadricula'}">
    {#each $filteredOrders as order}
      <div class="tarjeta-comanda estado-{order.status}">
        <div class="comanda-header">
          <strong>{order.clientName}</strong>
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
<button class="fab" onclick={() => mostrarFormulario = true}>
  + Nueva Orden
</button>

{#if mostrarFormulario}
  <OrderForm onClose={() => mostrarFormulario = false} />
{/if}

<style>
  .header {
    background: #dc2626; /* Un rojo diablito */
    color: white;
    padding: 1rem;
    border-radius: 0 0 1rem 1rem;
    margin-bottom: 1rem;
  }
  
  h1 { margin: 0 0 1rem 0; font-size: 1.5rem; text-align: center; }
  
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

  .lista-comandas {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 0.5rem;
  }

  .tarjeta-comanda {
    background: white;
    border-radius: 0.5rem;
    padding: 1rem;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    border-left: 4px solid #dc2626;
  }

  .comanda-header {
    display: flex;
    justify-content: space-between;
    border-bottom: 1px solid #eee;
    padding-bottom: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .hora-entrega { font-weight: bold; color: #dc2626; }
  
  .items { margin: 0; padding-left: 1.2rem; }
  
  .comanda-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 1rem;
  }
  
  .total { font-size: 1.2rem; font-weight: bold; }
  
  .btn-listo {
    background: #16a34a;
    color: white;
  }

  .empty-state {
    text-align: center;
    color: #666;
    padding: 2rem;
  }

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

  .observaciones {
    background-color: #fef2f2; /* Un fondo rojito muy claro */
    color: #b91c1c; /* Texto rojo oscuro */
    padding: 0.5rem;
    border-radius: 0.25rem;
    margin: 0.5rem 0;
    font-size: 0.9rem;
    border-left: 3px solid #ef4444;
  }

  /* Estilos para el Switch de Vistas */
  .controles-vista { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
  .controles-vista button { padding: 0.5rem 1rem; border: none; border-radius: 0.5rem; background: #374151; color: white; cursor: pointer; }
  .controles-vista button.activo { background: #ef4444; font-weight: bold; }

/* El contenedor principal debe permitir que los hijos tomen su ancho completo */
  .contenedor-ordenes {
    width: 100%;
    margin-top: 1rem;
    box-sizing: border-box;
  }

  /* Vista Lista: una columna limpia hacia abajo */
  :global(.contenedor-ordenes[data-vista="lista"]) {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  /* Vista Cuadrícula: columnas automáticas que se adaptan al tamaño de la pantalla */
  :global(.contenedor-ordenes[data-vista="cuadricula"]) {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 1rem;
    align-items: start;
  }

  /* Colores por Estado */
  .tarjeta-comanda { background: white; padding: 1rem; border-radius: 0.5rem; box-shadow: 0 2px 5px rgba(0,0,0,0.1); border-left: 5px solid transparent; }
  .estado-creada { border-left-color: #f59e0b; /* Naranja/Default para pendiente */ }
  .estado-lista { border-left-color: #10b981; background-color: #ecfdf5; /* Verde claro */ }
  .estado-cancelada { border-left-color: #ef4444; background-color: #fef2f2; /* Rojo claro */ opacity: 0.8; }

  /* Botones de acción en la tarjeta */
  .acciones-estado { display: flex; gap: 0.5rem; }
  .btn-listo { background: #10b981; color: white; border: none; padding: 0.5rem 1rem; border-radius: 0.25rem; cursor: pointer; font-weight: bold; }
  .btn-cancelar { background: transparent; color: #ef4444; border: 1px solid #ef4444; padding: 0.5rem; border-radius: 0.25rem; cursor: pointer; }
  .btn-entregar { background: #3b82f6; color: white; border: none; padding: 0.5rem 1rem; border-radius: 0.25rem; cursor: pointer; font-weight: bold; }
  .etiqueta-roja { color: #ef4444; font-weight: bold; align-self: center; }
</style>