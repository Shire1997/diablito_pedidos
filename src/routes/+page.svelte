<script lang="ts">
  import { filteredOrders, orderBy, selectedProductFilter, menuProducts } from '$lib/ordersStore';
  import { db } from '$lib/db';
  import OrderForm from '$lib/components/OrderForm.svelte';
  import { onMount } from 'svelte';
  import { liveQuery } from 'dexie'; // <--- IMPORTANTE: Agrega esto

  let mostrarFormulario = $state(false);
  let appState = $state({ modo: 'shopper' });
  let ordenesCocina = $state([]);

  function toggleOrden() {
    $orderBy = $orderBy === 'deliveryAt' ? 'createdAt' : 'deliveryAt';
  }

  function formatTime(ms: number) {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  onMount(() => {
    const subscription = liveQuery(() => 
      db.orders.where('status').equals('creada').toArray()
    ).subscribe({
      next: (result) => ordenesCocina = result,
      error: (error) => console.error(error)
    });
    return () => subscription.unsubscribe();
  });
</script>
<div class="header">
  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
    <h1>Diablito Burger</h1>
    <a href="/productos" style="color: white; font-weight: bold; text-decoration: none;">⚙️ Menú</a>
  </div>

  <div class="modo-switcher">
    <button class:active={appState.modo === 'shopper'} onclick={() => appState.modo = 'shopper'}>🛵 Shopper</button>
    <button class:active={appState.modo === 'chef'} onclick={() => appState.modo = 'chef'}>👨‍🍳 Chef</button>
  </div>
</div>

{#if appState.modo === 'shopper'}
  <section class="vista-shopper">
    <div class="filtros">
      <button class:activo={$selectedProductFilter === 'todos'} onclick={() => $selectedProductFilter = 'todos'}>Todos</button>
      {#each $menuProducts as producto}
        {#if producto.enabled}
          <button class:activo={$selectedProductFilter === producto.id} onclick={() => $selectedProductFilter = producto.id}>{producto.name}</button>
        {/if}
      {/each}
    </div>

    <div class="ordenacion">
      <button onclick={toggleOrden}>Ordenar por: {$orderBy === 'deliveryAt' ? 'Hora de Entrega' : 'Hora de Creación'}</button>
    </div>

<div class="lista-comandas">
      {#each $filteredOrders as order (order.id)}
        <div class="tarjeta-comanda estado-{order.status}">
          <div class="comanda-header">
            <strong>{order.clientName}</strong>
            <span class="hora-entrega">Entrega: {formatTime(order.deliveryAt)}</span>
          </div>
          
          <ul class="items">
            {#each order.items as item}
              <li>{item.quantity}x {item.name}</li>
            {/each}
          </ul>

          {#if order.observations}
            <div class="observaciones"><strong>Ojo:</strong> {order.observations}</div>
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
              <button class="btn-editar" onclick={() => editarOrden(order)}>✏️</button>
            </div>
          </div>
        </div>
      {/each}
    </div>
  </section>
{/if}

{:else}
  <section class="vista-chef">
    <h2>👨‍🍳 Pedidos en Cocina</h2>
    <div class="grid-cocina">
      {#each ordenesCocina as orden}
        <div class="tarjeta-comanda">
           <strong>{orden.clientName}</strong>
           <p>Cocinar: {orden.items.length} items</p>
        </div>
      {/each}
    </div>
  </section>
{/if}

<button class="fab" onclick={() => mostrarFormulario = true}>+ Nueva Orden</button>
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

  .modo-switcher { display: flex; gap: 0.5rem; background: #333; padding: 0.3rem; border-radius: 0.5rem; }
  .modo-switcher button { background: transparent; color: #999; padding: 0.4rem 0.8rem; }
  .modo-switcher button.active { background: #dc2626; color: white; }
</style>