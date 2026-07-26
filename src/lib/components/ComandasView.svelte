<script>
  import ModalNuevaOrden from './ModalNuevaOrden.svelte';

  let showModal = false;
  let ordenes = [];

  function handleSaveOrden(event) {
    const nuevaOrden = event.detail;
    ordenes = [nuevaOrden, ...ordenes];
  }

  function abrirModal(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    showModal = true;
  }
</script>

<div class="relative min-h-[100dvh] pb-24 p-4 bg-gray-50">
  <!-- Encabezado -->
  <header class="mb-6">
    <h1 class="text-2xl font-bold text-gray-800">Gestión de Comandas</h1>
    <p class="text-xs text-gray-500">Órdenes activas de clientes</p>
  </header>

  <!-- Lista de Comandas -->
  <main class="space-y-3">
    {#if ordenes.length === 0}
      <div class="text-center py-12 text-gray-400 bg-white rounded-xl border border-dashed border-gray-300 p-6">
        <p class="font-medium">No hay comandas registradas.</p>
        <p class="text-xs mt-1">Usa el botón flotante "+" para agregar una nueva.</p>
      </div>
    {:else}
      {#each ordenes as orden (orden.id)}
        <div class="p-4 bg-white rounded-xl shadow-sm border border-gray-100 flex justify-between items-start">
          <div>
            <h4 class="font-bold text-gray-800">{orden.cliente}</h4>
            <p class="text-xs text-gray-500">{orden.direccion || 'Sin dirección'}</p>
            {#if orden.notas}
              <p class="text-xs bg-orange-50 text-orange-700 px-2 py-1 rounded mt-2 inline-block">
                {orden.notas}
              </p>
            {/if}
          </div>
          <span class="font-bold text-orange-600 text-lg">${orden.total.toFixed(2)}</span>
        </div>
      {/each}
    {/if}
  </main>

  <!-- Botón Flotante (FAB) Exclusivo de esta Vista -->
  <button
    type="button"
    on:click={abrirModal}
    class="fixed bottom-6 right-6 z-40 bg-orange-600 hover:bg-orange-700 active:scale-90 text-white w-14 h-14 rounded-full shadow-xl flex items-center justify-center font-bold text-2xl transition-all duration-150 touch-manipulation focus:outline-none"
    aria-label="Agregar Nueva Orden"
  >
    +
  </button>

  <!-- Componente Modal -->
  <ModalNuevaOrden 
    isOpen={showModal} 
    on:close={() => (showModal = false)} 
    on:save={handleSaveOrden} 
  />
</div>