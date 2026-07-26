<script context="module" lang="ts">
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
  import { createEventDispatcher, onDestroy } from 'svelte';

  export let isOpen: boolean = false;

  const dispatch = createEventDispatcher<{
    close: void;
    save: NuevaComandaData;
  }>();

  // Bloqueo estricto del scroll de la página de fondo
  $: if (typeof document !== 'undefined') {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.width = '100%';
    } else {
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
    }
  }

  onDestroy(() => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
    }
  });

  // Campos de formulario
  let clienteNombre: string = '';
  let ubicacion: string = '';
  let contacto: string = '';
  let observaciones: string = '';
  let fechaEntrega: string = new Date().toISOString().slice(0, 16);

  let items: ComandaItem[] = [];

  $: total = items.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

  const presets = [
    { nombre: 'Carne extra', precio: 35 },
    { nombre: 'Choripan', precio: 65 },
    { nombre: 'Especial día', precio: 95 },
    { nombre: 'Especial día combinada', precio: 118 },
    { nombre: 'Especial premium', precio: 140 },
    { nombre: 'Grilled', precio: 110 }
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
          id: 'item-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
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
  <div
    class="modal-backdrop"
    on:click|self={cerrarModal}
    on:keydown={(e) => e.key === 'Escape' && cerrarModal()}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
  >
    <div class="modal-card">

      <!-- ENCABEZADO FIJO -->
      <header class="modal-header">
        <h2 class="text-xl font-extrabold text-gray-900">Nueva Comanda</h2>
      </header>

      <!-- CUERPO CON SCROLL -->
      <div class="modal-body space-y-4">
        
        <!-- Formulario -->
        <div class="space-y-2.5">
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

        <!-- Botones de Selección Rápida -->
        <div class="flex flex-wrap gap-2 pt-1">
          {#each presets as preset}
            <button
              type="button"
              on:click={() => agregarPreset(preset)}
              class="rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 px-3 py-1.5 text-xs font-bold transition-colors"
            >
              + {preset.nombre}
            </button>
          {/each}
        </div>

        <!-- TARJETA DE RESUMEN Y LISTA DE PRODUCTOS -->
        <div class="resumen-box">
          <p class="font-bold text-gray-900 text-sm">Resumen:</p>

          {#if items.length === 0}
            <p class="text-xs text-gray-400 italic py-2">No hay productos agregados a la comanda.</p>
          {:else}
            <!-- Contenedor dedicado para la lista de productos agregados -->
            <div class="items-list-wrapper">
              {#each items as item, i (item.id)}
                <div class="item-row">
                  <span class="font-semibold text-gray-800 text-sm">{item.nombre}</span>

                  <div class="flex items-center gap-2">
                    <div class="flex items-center border border-gray-300 rounded-lg bg-white overflow-hidden text-xs">
                      <button
                        type="button"
                        on:click={() => cambiarCantidad(i, -1)}
                        class="px-2 py-1 hover:bg-gray-100 font-bold text-gray-700"
                      >-</button>
                      <span class="px-2 font-bold">{item.cantidad}</span>
                      <button
                        type="button"
                        on:click={() => cambiarCantidad(i, 1)}
                        class="px-2 py-1 hover:bg-gray-100 font-bold text-gray-700"
                      >+</button>
                    </div>

                    <span class="font-bold text-sm min-w-[50px] text-right">${(item.precio * item.cantidad).toFixed(2)}</span>

                    <button
                      type="button"
                      on:click={() => eliminarItem(i)}
                      class="text-red-500 hover:text-red-700 font-bold text-xs p-1"
                    >✕</button>
                  </div>
                </div>
              {/each}
            </div>
          {/if}

          <!-- Desglose de Total -->
          <div class="total-row">
            <span class="font-bold text-gray-900 text-sm">Total:</span>
            <span class="text-xl font-black text-gray-900">${total.toFixed(2)}</span>
          </div>
        </div>

      </div>

      <!-- PIE DE PÁGINA FIJO -->
      <footer class="modal-footer">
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
      </footer>

    </div>
  </div>
{/if}

<style>
  /* Fondo Oscuro / Backdrop */
  .modal-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.75);
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    box-sizing: border-box;
  }

  /* Tarjeta del Modal */
  .modal-card {
    background: #ffffff;
    width: 100%;
    max-width: 500px;
    max-height: 80vh;
    max-height: 80dvh;
    display: flex;
    flex-direction: column;
    border-radius: 24px;
    overflow: hidden;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  }

  /* Encabezado */
  .modal-header {
    flex-shrink: 0;
    padding: 16px 20px;
    border-bottom: 1px solid #f3f4f6;
    background: #ffffff;
  }

  /* Cuerpo Principal con Scroll Forzado */
  .modal-body {
    flex: 1 1 auto;
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch;
    min-height: 0;
    padding: 16px 20px;
  }

  /* Tarjeta de Resumen */
  .resumen-box {
    flex-shrink: 0;
    background-color: #f3f4f6;
    border-radius: 16px;
    padding: 16px;
    margin-top: 12px;
  }

  /* Sub-scroll para la lista de productos */
  .items-list-wrapper {
    margin: 10px 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: 160px;
    overflow-y: auto;
    padding-right: 4px;
  }

  /* Fila individual de producto */
  .item-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 6px;
    border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  }

  /* Fila de Total */
  .total-row {
    border-top: 1px dashed #d1d5db;
    padding-top: 12px;
    margin-top: 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  /* Pie de página con botones */
  .modal-footer {
    flex-shrink: 0;
    padding: 16px 20px;
    border-top: 1px solid #f3f4f6;
    background: #ffffff;
    display: flex;
    gap: 12px;
  }
</style>