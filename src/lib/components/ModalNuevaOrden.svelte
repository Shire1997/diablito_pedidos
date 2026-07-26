<script context="module" lang="ts">
  // 1. Las interfaces se exportan aquí para no romper la compilación de Svelte
  export interface ComandaItem {
    id: string | number;
    nombre: string;
    precio: number;
    cantidad: number;
  }

  export interface NuevaComandaData {
    id?: string | number;
    clienteNombre: string;
    ubicacion: string;
    contacto: string;
    observaciones: string;
    fechaEntrega: string;
    items: ComandaItem[];
    total: number;
    createdAt: string;
  }
</script>

<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  // 2. Propiedad recibida desde el padre
  export let isOpen: boolean = false;

  const dispatch = createEventDispatcher<{
    close: void;
    save: NuevaComandaData;
  }>();

  // Variables de formulario
  let clienteNombre: string = '';
  let ubicacion: string = '';
  let contacto: string = '';
  let observaciones: string = '';
  let fechaEntrega: string = new Date().toISOString().slice(0, 16);

  // Lista de items del resumen
  let items: ComandaItem[] = [];

  // Cálculo del total reactivo
  $: total = items.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

  // Opciones rápidas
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
      alert('Debes agregar al menos un producto a la comanda.');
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
  <!-- Fondo Oscuro Oscurecido -->
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-xs"
    on:click|self={cerrarModal}
    on:keydown={(e) => e.key === 'Escape' && cerrarModal()}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
  >
    <!-- CAJA DEL MODAL: Altura máxima de 85vh y disposición en columna -->
    <div class="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-3xl bg-white shadow-2xl overflow-hidden">

      <!-- A. ENCABEZADO FIJO (shrink-0 asegura que nunca se aplaste) -->
      <div class="shrink-0 border-b border-gray-100 px-6 py-4 bg-white">
        <h2 class="text-xl font-extrabold text-gray-900">Nueva Comanda</h2>
      </div>

      <!-- B. CUERPO CON SCROLL AUTOMÁTICO (flex-1 + overflow-y-auto) -->
      <div class="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        
        <!-- Formulario -->
        <div class="space-y-3">
          <input
            type="text"
            placeholder="Nombre del Cliente"
            bind:value={clienteNombre}
            class="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-800 focus:border-red-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Ubicación"
            bind:value={ubicacion}
            class="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-800 focus:border-red-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Contacto"
            bind:value={contacto}
            class="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-800 focus:border-red-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Observaciones"
            bind:value={observaciones}
            class="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-800 focus:border-red-500 focus:outline-none"
          />
        </div>

        <!-- Fecha y hora -->
        <div>
          <label for="fechaEntrega" class="block text-xs font-semibold text-gray-600 mb-1">
            Fecha y hora de entrega:
          </label>
          <input
            id="fechaEntrega"
            type="datetime-local"
            bind:value={fechaEntrega}
            class="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-800 focus:border-red-500 focus:outline-none"
          />
        </div>

        <!-- Botones Rápidos -->
        <div class="flex flex-wrap gap-2 pt-1">
          {#each presets as preset}
            <button
              type="button"
              on:click={() => agregarPreset(preset)}
              class="rounded-xl bg-amber-200/90 hover:bg-amber-300 text-amber-950 px-3 py-1.5 text-xs font-bold transition-colors"
            >
              + {preset.nombre}
            </button>
          {/each}
        </div>

        <!-- Tarjeta de Resumen y Total -->
        <div class="rounded-2xl bg-gray-100 p-4 space-y-3">
          <p class="font-bold text-gray-900 text-sm">Resumen:</p>

          {#if items.length === 0}
            <p class="text-xs text-gray-400 italic">No hay productos agregados a la comanda.</p>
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

                    <span class="font-bold min-w-[50px] text-right">${(item.precio * item.cantidad).toFixed(2)}</span>

                    <button
                      type="button"
                      on:click={() => eliminarItem(i)}
                      class="text-red-500 hover:text-red-700 text-xs font-bold p-1"
                    >✕</button>
                  </div>
                </div>
              {/each}
            </div>
          {/if}

          <!-- Desglose del Total -->
          <div class="border-t border-dashed border-gray-300 pt-3 flex justify-between items-center">
            <span class="font-bold text-gray-900 text-sm">Total:</span>
            <span class="text-xl font-black text-gray-900">${total.toFixed(2)}</span>
          </div>
        </div>

      </div>

      <!-- C. PIE DE PÁGINA FIJO (shrink-0 evita que quede sobrepuesto sobre el resumen) -->
      <div class="shrink-0 border-t border-gray-100 p-4 bg-white flex gap-3">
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
          class="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-bold transition-colors text-sm shadow-md"
        >
          Enviar a Cocina
        </button>
      </div>

    </div>
  </div>
{/if}