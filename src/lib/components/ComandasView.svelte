<script lang="ts">
  import ModalNuevaOrden from '$lib/components/ModalNuevaOrden.svelte';
  import type { NuevaComandaData } from '$lib/components/ModalNuevaOrden.svelte';

  // Estado reactivo en Svelte 5 ($state)
  let showModal = $state(false);
  let ordenes = $state<NuevaComandaData[]>([]);

  function handleSaveOrden(nuevaOrden: NuevaComandaData) {
    ordenes = [nuevaOrden, ...ordenes];
    showModal = false;
  }
</script>

<div class="p-4 max-w-4xl mx-auto">
  <div class="flex justify-between items-center mb-6">
    <h1 class="text-2xl font-bold">Comandas Activas</h1>
    <button
      onclick={() => (showModal = true)}
      class="bg-red-600 text-white font-bold py-2 px-4 rounded-xl cursor-pointer"
    >
      + Nueva Comanda
    </button>
  </div>

  <!-- LISTA DE COMANDAS REGISTRADAS -->
  {#if ordenes.length === 0}
    <p class="text-gray-500 text-center py-8">No hay comandas registradas.</p>
  {:else}
    <div class="space-y-3">
      {#each ordenes as orden (orden.id)}
        <div class="p-4 bg-white rounded-xl shadow border border-gray-100 flex justify-between">
          <div>
            <p class="font-bold">{orden.clienteNombre || 'Cliente General'}</p>

            <div class="text-xs text-gray-600 mt-1">
              {#each orden.items as item}
                <span class="mr-2">• {item.cantidad}x {item.nombre} (${item.precio * item.cantidad})</span>
              {/each}
            </div>
          </div>
          <p class="font-black text-red-600 text-lg">${orden.total}</p>
        </div>
      {/each}
    </div>
  {/if}

  <!-- MODAL CON PROPS NATIVAS DE SVELTE 5 -->
  <ModalNuevaOrden
    isOpen={showModal}
    onClose={() => (showModal = false)}
    onSave={handleSaveOrden}
  />
</div>