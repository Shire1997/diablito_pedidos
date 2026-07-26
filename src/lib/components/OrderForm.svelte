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
  import { createEventDispatcher } from 'svelte';

  // Props para Svelte 5 y Layout
  export let ordenEditar: any = null;
  export let modo: 'crear' | 'editar' | 'detalle' = 'crear';
  
  // Handlers de eventos compatibles con Svelte 5
  export let onClose: (() => void) | undefined = undefined;
  export let onclose: (() => void) | undefined = undefined;
  export let onSave: ((orden: NuevaComandaData) => void) | undefined = undefined;
  export let onsave: ((orden: NuevaComandaData) => void) | undefined = undefined;

  const dispatch = createEventDispatcher<{
    close: void;
    save: NuevaComandaData;
  }>();

  // Estado local
  let clienteNombre = ordenEditar?.clienteNombre || '';
  let ubicacion = ordenEditar?.ubicacion || '';
  let contacto = ordenEditar?.contacto || '';
  let observaciones = ordenEditar?.observaciones || '';
  let fechaEntrega = ordenEditar?.fechaEntrega || new Date().toISOString().slice(0, 16);
  let items: ComandaItem[] = ordenEditar?.items ? [...ordenEditar.items] : [];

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
      items = items.filter((_, i) => i !== index);
    }
  }

  function cerrarFormulario() {
    if (typeof onClose === 'function') onClose();
    if (typeof onclose === 'function') onclose();
    dispatch('close');
  }

  function enviarACocina() {
    if (items.length === 0) {
      alert('Debes agregar al menos un producto a la comanda.');
      return;
    }

    const orden: NuevaComandaData = {
      id: ordenEditar?.id || Date.now(),
      clienteNombre,
      ubicacion,
      contacto,
      observaciones,
      fechaEntrega,
      items,
      total,
      createdAt: new Date().toISOString()
    };

    if (typeof onSave === 'function') onSave(orden);
    if (typeof onsave === 'function') onsave(orden);
    dispatch('save', orden);
    cerrarFormulario();
  }
</script>

<div class="order-form-container">
  <!-- ENCABEZADO -->
  <header class="form-header">
    <h2>{modo === 'editar' ? 'Editar Comanda' : 'Nueva Comanda'}</h2>
  </header>

  <!-- CUERPO CON SCROLL ACTIVO -->
  <div class="form-body">
    <div class="input-stack">
      <input type="text" placeholder="Nombre del Cliente" bind:value={clienteNombre} />
      <input type="text" placeholder="Ubicación" bind:value={ubicacion} />
      <input type="text" placeholder="Contacto" bind:value={contacto} />
      <input type="text" placeholder="Observaciones" bind:value={observaciones} />
    </div>

    <div class="date-field">
      <label for="fechaEntrega">Fecha y hora de entrega:</label>
      <input id="fechaEntrega" type="datetime-local" bind:value={fechaEntrega} />
    </div>

    <!-- PRESETS -->
    <div class="presets-container">
      {#each presets as preset}
        <button
          type="button"
          class="btn-preset"
          onclick={() => agregarPreset(preset)}
        >
          + {preset.nombre}
        </button>
      {/each}
    </div>

    <!-- RESUMEN -->
    <div class="resumen-card">
      <p class="resumen-title">Resumen:</p>

      {#if items.length === 0}
        <p class="empty-state">No hay productos agregados a la comanda.</p>
      {:else}
        <div class="items-list">
          {#each items as item, i (item.id)}
            <div class="item-row">
              <span class="item-name">{item.nombre}</span>

              <div class="item-actions">
                <div class="counter">
                  <button
                    type="button"
                    onclick={() => cambiarCantidad(i, -1)}
                  >-</button>
                  <span>{item.cantidad}</span>
                  <button
                    type="button"
                    onclick={() => cambiarCantidad(i, 1)}
                  >+</button>
                </div>

                <span class="item-total">${(item.precio * item.cantidad).toFixed(2)}</span>

                <button
                  type="button"
                  class="btn-delete"
                  onclick={() => cambiarCantidad(i, -item.cantidad)}
                >✕</button>
              </div>
            </div>
          {/each}
        </div>
      {/if}

      <div class="total-bar">
        <span>Total:</span>
        <span class="total-price">${total.toFixed(2)}</span>
      </div>
    </div>
  </div>

  <!-- BOTONES DE ACCIÓN -->
  <footer class="form-footer">
    <button
      type="button"
      class="btn-cancel"
      onclick={cerrarFormulario}
    >
      Cancelar
    </button>
    <button
      type="button"
      class="btn-submit"
      onclick={enviarACocina}
    >
      Enviar a Cocina
    </button>
  </footer>
</div>

<style>
  .order-form-container {
    display: flex;
    flex-direction: column;
    height: 100%;
    max-height: 85vh;
    background: #ffffff;
    border-radius: 24px;
    overflow: hidden;
  }

  .form-header {
    flex-shrink: 0;
    padding: 16px 20px;
    border-bottom: 1px solid #f3f4f6;
  }

  .form-header h2 {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 800;
    color: #111827;
  }

  .form-body {
    flex: 1 1 auto;
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch;
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 0;
  }

  .input-stack {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .input-stack input,
  .date-field input {
    width: 100%;
    padding: 10px 14px;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    font-size: 0.875rem;
    color: #1f2937;
    box-sizing: border-box;
    outline: none;
  }

  .date-field label {
    display: block;
    font-size: 0.75rem;
    font-weight: 600;
    color: #4b5563;
    margin-bottom: 4px;
  }

  .presets-container {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .btn-preset {
    background: #fef08a;
    color: #713f12;
    border: none;
    padding: 6px 12px;
    border-radius: 10px;
    font-size: 0.75rem;
    font-weight: 700;
    cursor: pointer;
  }

  .resumen-card {
    flex-shrink: 0;
    background: #f9fafb;
    border-radius: 16px;
    padding: 14px;
    border: 1px solid #f3f4f6;
  }

  .resumen-title {
    font-weight: 700;
    font-size: 0.875rem;
    color: #111827;
    margin: 0 0 8px 0;
  }

  .empty-state {
    font-size: 0.75rem;
    color: #9ca3af;
    font-style: italic;
    margin: 4px 0;
  }

  .items-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 8px 0 12px 0;
  }

  .item-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #ffffff;
    padding: 8px 12px;
    border-radius: 10px;
    border: 1px solid #e5e7eb;
    font-size: 0.85rem;
  }

  .item-name {
    font-weight: 600;
    color: #1f2937;
  }

  .item-actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .counter {
    display: flex;
    align-items: center;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    overflow: hidden;
    background: #ffffff;
  }

  .counter button {
    background: #f3f4f6;
    border: none;
    padding: 2px 8px;
    font-weight: bold;
    cursor: pointer;
  }

  .counter span {
    padding: 0 8px;
    font-weight: bold;
    font-size: 0.75rem;
  }

  .item-total {
    font-weight: 700;
    min-width: 50px;
    text-align: right;
    color: #111827;
  }

  .btn-delete {
    background: transparent;
    border: none;
    color: #ef4444;
    font-weight: bold;
    cursor: pointer;
    padding: 2px;
  }

  .total-bar {
    border-top: 1px dashed #d1d5db;
    padding-top: 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-weight: 700;
    color: #111827;
  }

  .total-price {
    font-size: 1.25rem;
    font-weight: 900;
  }

  .form-footer {
    flex-shrink: 0;
    padding: 14px 20px;
    border-top: 1px solid #f3f4f6;
    display: flex;
    gap: 10px;
    background: #ffffff;
  }

  .btn-cancel {
    flex: 1;
    padding: 12px;
    background: #e5e7eb;
    border: none;
    border-radius: 12px;
    font-weight: 700;
    color: #374151;
    cursor: pointer;
  }

  .btn-submit {
    flex: 1;
    padding: 12px;
    background: #dc2626;
    color: #ffffff;
    border: none;
    border-radius: 12px;
    font-weight: 700;
    cursor: pointer;
  }
</style>