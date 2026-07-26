<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import type { ComandaItem, NuevaOrden } from '$lib/types';

  // Prop para controlar la visibilidad del modal desde el padre
  export let isOpen: boolean = false;

  const dispatch = createEventDispatcher<{
    close: void;
    save: NuevaOrden;
  }>();

  // Datos del Formulario
  let clienteNombre: string = '';
  let clienteDireccion: string = '';
  let notas: string = '';
  let comanda: ComandaItem[] = [];

  let productoNombre: string = '';
  let productoPrecio: number | string = '';
  let productoCantidad: number = 1;

  $: total = comanda.reduce((acc: number, item: ComandaItem) => acc + item.precio * item.cantidad, 0);

  function agregarItem(): void {
    const precioNum = typeof productoPrecio === 'string' ? parseFloat(productoPrecio) : productoPrecio;

    if (!productoNombre.trim() || isNaN(precioNum) || precioNum <= 0) return;

    comanda = [
      ...comanda,
      {
        id: Date.now(),
        nombre: productoNombre.trim(),
        precio: precioNum,
        cantidad: Number(productoCantidad) || 1
      }
    ];

    productoNombre = '';
    productoPrecio = '';
    productoCantidad = 1;
  }

  function cambiarCantidad(index: number, delta: number): void {
    const nuevaCantidad = comanda[index].cantidad + delta;
    if (nuevaCantidad > 0) {
      comanda[index].cantidad = nuevaCantidad;
      comanda = comanda;
    } else {
      eliminarItem(index);
    }
  }

  function eliminarItem(index: number): void {
    comanda = comanda.filter((_, i) => i !== index);
  }

  function cerrarModal(): void {
    dispatch('close');
  }

  function guardarOrden(): void {
    if (comanda.length === 0) {
      alert('Debes agregar al menos un producto a la comanda.');
      return;
    }

    const nuevaOrden: NuevaOrden = {
      id: Date.now(),
      clienteNombre,
      clienteDireccion,
      notas,
      items: comanda,
      total,
      createdAt: new Date().toISOString()
    };

    dispatch('save', nuevaOrden);
  }
</script>

{#if isOpen}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4 backdrop-blur-sm"
    on:click|self={cerrarModal}
    on:keydown={(e) => e.key === 'Escape' && cerrarModal()}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
  >
    <div class="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl overflow-hidden border border-gray-100">
      
      <!-- Encabezado -->
      <header class="flex items-center justify-between border-b border-gray-100 px-5 py-4 bg-white shrink-0">
        <div>
          <h2 class="text-xl font-bold text-gray-800">Nueva Orden</h2>
          <p class="text-xs text-gray-500">Registra los datos del cliente y la comanda</p>
        </div>
        <button
          type="button"
          on:click={cerrarModal}
          class="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
        >
          ✕
        </button>
      </header>

      <!-- Cuerpo / Scrollable -->
      <div class="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5">
        
        <!-- Datos del Cliente -->
        <section class="space-y-3">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-400">Cliente</h3>
          <div class="grid grid-cols-1 gap-3">
            <input
              type="text"
              placeholder="Nombre del cliente"
              bind:value={clienteNombre}
              class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Dirección / Entrega"
              bind:value={clienteDireccion}
              class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
          </div>
        </section>

        <!-- Formulario Productos -->
        <section class="space-y-3">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-400">Agregar Producto</h3>
          <form on:submit|preventDefault={agregarItem} class="grid grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="Producto"
              bind:value={productoNombre}
              class="col-span-6 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            <input
              type="number"
              step="0.01"
              placeholder="Precio"
              bind:value={productoPrecio}
              class="col-span-3 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            <input
              type="number"
              min="1"
              placeholder="Cant"
              bind:value={productoCantidad}
              class="col-span-3 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            />
            <button
              type="submit"
              class="col-span-12 mt-1 w-full rounded-lg bg-gray-900 py-2 text-xs font-semibold text-white hover:bg-black transition-colors"
            >
              + Agregar a la comanda
            </button>
          </form>
        </section>

        <!-- Lista de Productos -->
        <section class="space-y-3">
          <div class="flex justify-between items-center">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-400">Comanda</h3>
            <span class="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-medium">
              {comanda.length} ítems
            </span>
          </div>

          {#if comanda.length === 0}
            <div class="text-center py-6 border-2 border-dashed border-gray-200 rounded-xl">
              <p class="text-sm text-gray-400">No hay productos agregados.</p>
            </div>
          {:else}
            <div class="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-gray-50/50 overflow-hidden">
              {#each comanda as item, i (item.id)}
                <div class="flex items-center justify-between p-3 bg-white">
                  <div class="flex-1 pr-3">
                    <p class="text-sm font-semibold text-gray-800">{item.nombre}</p>
                    <p class="text-xs text-gray-500">${item.precio.toFixed(2)} c/u</p>
                  </div>
                  <div class="flex items-center gap-2">
                    <div class="flex items-center border border-gray-200 rounded-lg bg-gray-50">
                      <button type="button" on:click={() => cambiarCantidad(i, -1)} class="px-2 py-1 text-xs font-bold text-gray-600 hover:bg-gray-200">-</button>
                      <span class="px-2 text-xs font-semibold text-gray-800">{item.cantidad}</span>
                      <button type="button" on:click={() => cambiarCantidad(i, 1)} class="px-2 py-1 text-xs font-bold text-gray-600 hover:bg-gray-200">+</button>
                    </div>
                    <span class="text-sm font-bold text-gray-700 min-w-[60px] text-right">${(item.precio * item.cantidad).toFixed(2)}</span>
                    <button type="button" on:click={() => eliminarItem(i)} class="text-red-500 hover:text-red-700 p-1 text-xs">✕</button>
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        </section>

        <!-- Notas -->
        <section class="space-y-2">
          <label for="notas" class="text-xs font-semibold uppercase tracking-wider text-gray-400">Notas</label>
          <textarea
            id="notas"
            rows="2"
            placeholder="Indicaciones especiales..."
            bind:value={notas}
            class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
          ></textarea>
        </section>

      </div>

      <!-- Pie del Modal -->
      <footer class="border-t border-gray-100 p-4 bg-gray-50 shrink-0 flex items-center justify-between">
        <div>
          <span class="text-xs text-gray-500 block">Total</span>
          <span class="text-xl font-extrabold text-orange-600">${total.toFixed(2)}</span>
        </div>
        <div class="flex gap-2">
          <button type="button" on:click={cerrarModal} class="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-100">
            Cancelar
          </button>
          <button type="button" on:click={guardarOrden} class="px-5 py-2 text-sm font-bold text-white bg-orange-600 rounded-lg hover:bg-orange-700">
            Guardar Orden
          </button>
        </div>
      </footer>

    </div>
  </div>
{/if}