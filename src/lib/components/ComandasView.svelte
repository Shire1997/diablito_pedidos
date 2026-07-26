<script lang="ts">
  import ModalNuevaOrden from '$lib/components/ModalNuevaOrden.svelte';
  import type { NuevaOrden } from '$lib/types';

  let showModal: boolean = false;
  
  // Tipado explícito de la lista de órdenes para evitar inferencias 'any[]' o 'never[]'
  let ordenes: NuevaOrden[] = [];

  function handleSaveOrden(event: CustomEvent<NuevaOrden>): void {
    const nuevaOrden = event.detail;
    ordenes = [nuevaOrden, ...ordenes];
    showModal = false;
  }

  function abrirModal(e?: MouseEvent): void {
    if (e) e.preventDefault();
    showModal = true;
  }
</script>

<div class="p-6 max-w-4xl mx-auto">
  <div class="flex justify-between items-center mb-6">
    <h1 class="text-2xl font-bold text-gray-800">Comandas Activas</h1>
    <button
      on:click={abrirModal}
      class="bg-orange-600 hover:bg-orange-700 text-white font-bold py-2 px-4 rounded-xl shadow-md transition-colors"
    >
      + Nueva Orden
    </button>
  </div>

  {#if ordenes.length === 0}
    <div class="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
      <p class="text-gray-500">No hay órdenes registradas.</p>
    </div>
  {:else}
    <div class="space-y-4">
      {#each ordenes as orden (orden.id)}
        <div class="p-4 bg-white rounded-xl shadow-sm border border-gray-100 flex justify-between items-start">
          <div>
            <h2 class="font-bold text-gray-800">{orden.clienteNombre || 'Cliente General'}</h2>
            <p class="text-xs text-gray-500">{orden.clienteDireccion}</p>
            <div class="mt-2 text-xs text-gray-600">
              {#each orden.items as item}
                <span class="mr-2">• {item.cantidad}x {item.nombre}</span>
              {/each}
            </div>
          </div>
          <div class="text-right">
            <span class="text-lg font-bold text-orange-600">${orden.total.toFixed(2)}</span>
          </div>
        </div>
      {/each}
    </div>
  {/if}

  <!-- Componente Modal con props e interfaces corregidas -->
  <ModalNuevaOrden 
    isOpen={showModal} 
    on:close={() => (showModal = false)} 
    on:save={handleSaveOrden} 
  />
</div>