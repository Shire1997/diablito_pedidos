<script>
  import { createEventDispatcher } from 'svelte';

  export let isOpen = false;

  const dispatch = createEventDispatcher();

  // Estado local del formulario
  let cliente = '';
  let direccion = '';
  let total = '';
  let notas = '';

  function cerrar() {
    resetForm();
    dispatch('close');
  }

  function handleSubmit() {
    if (!cliente.trim()) return;
    
    const nuevaOrden = {
      id: Date.now(),
      cliente: cliente.trim(),
      direccion: direccion.trim(),
      total: parseFloat(total) || 0,
      notas: notas.trim(),
      fecha: new Date().toISOString(),
      estado: 'pendiente'
    };

    dispatch('save', nuevaOrden);
    cerrar();
  }

  function resetForm() {
    cliente = '';
    direccion = '';
    total = '';
    notas = '';
  }
</script>

{#if isOpen}
  <!-- Overlay Fijo con soporte para tap-outside y fondo desenfocado -->
  <div 
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm select-none"
    on:click|self={cerrar}
    on:keydown={(e) => e.key === 'Escape' && cerrar()}
    role="button"
    tabindex="0"
  >
    <!-- Contenedor principal con límite estricto de altura móvil (85dvh) -->
    <div 
      class="w-full max-w-md max-h-[85dvh] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
    >
      <!-- Cabecera Fija -->
      <div class="px-5 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/80">
        <h3 class="font-bold text-lg text-gray-800">Nueva Orden</h3>
        <button 
          type="button"
          on:click={cerrar} 
          class="text-gray-400 hover:text-gray-600 w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200/50 transition"
        >
          ✕
        </button>
      </div>

      <!-- Cuerpo del Formulario con Scroll Interno -->
      <div class="p-5 overflow-y-auto flex-1 space-y-4 text-left">
        <form id="order-form" on:submit|preventDefault={handleSubmit} class="space-y-4">
          <div>
            <label for="cliente" class="block text-xs font-semibold text-gray-600 uppercase mb-1">Cliente</label>
            <input 
              id="cliente"
              type="text" 
              bind:value={cliente} 
              placeholder="Ej. Maria Lopez" 
              required
              class="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
            />
          </div>

          <div>
            <label for="direccion" class="block text-xs font-semibold text-gray-600 uppercase mb-1">Dirección / Teléfono</label>
            <input 
              id="direccion"
              type="text" 
              bind:value={direccion} 
              placeholder="Ej. Av. Central #45" 
              class="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
            />
          </div>

          <div>
            <label for="total" class="block text-xs font-semibold text-gray-600 uppercase mb-1">Total ($)</label>
            <input 
              id="total"
              type="number" 
              step="0.01"
              bind:value={total} 
              placeholder="0.00" 
              class="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm"
            />
          </div>

          <div>
            <label for="notas" class="block text-xs font-semibold text-gray-600 uppercase mb-1">Observaciones</label>
            <textarea 
              id="notas"
              bind:value={notas} 
              rows="3" 
              placeholder="Sin aderezos, entregar a las 8 PM..."
              class="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none text-sm resize-none"
            ></textarea>
          </div>
        </form>
      </div>

      <!-- Pie Fijo con Acciones -->
      <div class="px-5 py-3 border-t border-gray-100 bg-gray-50/80 flex justify-end gap-3">
        <button 
          type="button" 
          on:click={cerrar} 
          class="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-100 text-sm transition"
        >
          Cancelar
        </button>
        <button 
          type="submit" 
          form="order-form" 
          class="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-medium rounded-lg text-sm shadow-md transition active:scale-95"
        >
          Guardar Orden
        </button>
      </div>
    </div>
  </div>
{/if}