<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import type { ComandaItem, NuevaComandaData } from '$lib/types';

  // Prop para visibilidad del modal
  export let isOpen: boolean = false;

  const dispatch = createEventDispatcher<{
    close: void;
    save: NuevaComandaData;
  }>();

  // Campos del formulario
  let clienteNombre: string = '';
  let ubicacion: string = '';
  let contacto: string = '';
  let observaciones: string = '';
  let fechaEntrega: string = new Date().toISOString().slice(0, 16);

  // Lista de items en la comanda
  let items: ComandaItem[] = [];

  // Total reactivo
  $: total = items.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

  const presets = [
    { nombre: 'Carne extra', precio: 35 },
    { nombre: 'Choripan', precio: 65 },
    { nombre: 'Especial día', precio: 95 },
    { nombre: 'Especial día combinada', precio: 118 }
  ];

  function agregarPreset(preset: { nombre: string; precio: number }) {
    const existingIndex = items.findIndex((i) => i.nombre === preset.nombre);
    if (existingIndex !== -1) {
      items[existingIndex].cantidad += 1;
      items = [...items];
    } else {
      items = [
        ...items,
        {
          id: Date.now() + Math.random(),
          nombre: preset.nombre,
          precio: preset.precio,
          cantidad: 1
        }
      ];
    }
  }

  function cambiarCantidad(index: number, delta: number) {
    const nuevaCant = items[index].cantidad + delta;
    if (nuevaCant > 0) {
      items[index].cantidad = nuevaCant;
      items = [...items];
    } else {
      eliminarItem(index);
    }
  }

  function eliminarItem(index: number) {
    items = items.filter((_, i) => i !== index);
  }

  function cerrarModal() {
    dispatch('close');
  }

  function enviarACocina() {
    if (items.length === 0) {
      alert('Debes agregar al menos un producto al resumen de la comanda.');
      return;
    }

    const orden: NuevaComandaData = {
      id: Date.now(),
      clienteNombre,
      ubicacion,
      contacto,
      observaciones,
      fechaEntrega,
      items,
      total,
      createdAt: new Date().toISOString()
    };

    dispatch('save', orden);
    cerrarModal();
  }
</script>

{#if isOpen}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-sm"
    on:click|self={cerrarModal}
    on:keydown={(e) => e.key === 'Escape' && cerrarModal()}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
  >
    <div class="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-3xl bg-white shadow-2xl overflow-hidden border border-gray-100">

      <!-- Header -->
      <header class="shrink-0 px-6 pt-6 pb-2 bg-white">
        <h2 class="text-2xl font-extrabold text-gray-900">Nueva Comanda</h2>
      </header>

      <!-- Scrollable Body -->
      <div class="flex-1 overflow-y-auto min-h-0 px-6 py-3 space-y-4 overscroll-contain">
        <div class="space-y-3">
          <input
            type="text"
            placeholder="Nombre del Cliente"
            bind:value={clienteNombre}
            class="w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm text-gray-800 focus:border-amber-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Ubicación"
            bind:value={ubicacion}
            class="w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm text-gray-800 focus:border-amber-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Contacto"
            bind:value={contacto}
            class="w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm text-gray-800 focus:border-amber-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Observaciones"
            bind:value={observaciones}
            class="w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm text-gray-800 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label for="fechaEntrega" class="block text-xs font-semibold text-gray-700 mb-1">
            Fecha y hora de entrega:
          </label>
          <input
            id="fechaEntrega"
            type="datetime-local"
            bind:value={fechaEntrega}
            class="w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm text-gray-800 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div class="flex flex-wrap gap-2 pt-1">
          {#each presets as preset}
            <button
              type="button"
              on:click={() => agregarPreset(preset)}
              class="rounded-xl bg-amber-200/80 hover:bg-amber-300 text-amber-950 px-3.5 py-2 text-xs font-bold transition-colors"
            >
              + {preset.nombre}
            </button>
          {/each}
        </div>

        <!-- Resumen -->
        <div class="rounded-2xl bg-gray-100/90 p-4 space-y-3 mt-2">
          <p class="font-bold text-gray-900 text-sm">Resumen:</p>

          {#if items.length === 0}
            <p class="text-xs text-gray-400 italic">No hay productos agregados.</p>
          {:else}
            <div class="space-y-2">
              {#each items as item, i (item.id)}
                <div class="flex justify-between items-center text-sm text-gray-800">
                  <span class="font-semibold">{item.nombre}</span>

                  <div class="flex items-center gap-3">
                    <div class="flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden text-xs">
                      <button
                        type="button"
                        on:click={() => cambiarCantidad(i, -1)}
                        class="px-2 py-0.5 hover:bg-gray-100 font-bold text-gray-600"
                      >-</button>
                      <span class="px-2 font-medium">{item.cantidad}</span>
                      <button
                        type="button"
                        on:click={() => cambiarCantidad(i, 1)}
                        class="px-2 py-0.5 hover:bg-gray-100 font-bold text-gray-600"
                      >+</button>
                    </div>

                    <span class="font-bold min-w-[55px] text-right">${(item.precio * item.cantidad).toFixed(2)}</span>

                    <button
                      type="button"
                      on:click={() => eliminarItem(i)}
                      class="text-red-500 hover:text-red-700 text-xs font-bold p-1"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              {/each}
            </div>
          {/if}

          <div class="border-t border-dashed border-gray-300 pt-3 flex justify-between items-center">
            <span class="font-bold text-gray-900 text-sm">Total:</span>
            <span class="text-xl font-black text-gray-900">${total.toFixed(2)}</span>
          </div>
        </div>

        <div class="h-2"></div>
      </div>

      <!-- Footer -->
      <footer class="shrink-0 p-4 bg-white border-t border-gray-100 flex gap-3">
        <button
          type="button"
          on:click={cerrarModal}
          class="flex-1 py-3 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-2xl font-bold transition-colors text-sm"
        >
          Cancelar
        </button>

        <button
          type="button"
          on:click={enviarACocina}
          class="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-bold transition-colors text-sm shadow-lg shadow-red-600/30"
        >
          Enviar a Cocina
        </button>
      </footer>

    </div>
  </div>
{/if}