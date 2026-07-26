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

  // Props requeridas por +layout.svelte
  export let ordenEditar: any = null;
  export let modo: 'crear' | 'editar' | 'detalle' = 'crear';
  export let onClose: (() => void) | undefined = undefined;
  export let onSave: ((orden: NuevaComandaData) => void) | undefined = undefined;

  const dispatch = createEventDispatcher<{
    close: void;
    save: NuevaComandaData;
  }>();

  // Inicialización de campos con datos de ordenEditar si existe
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
    if (onClose) onClose();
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

    if (onSave) onSave(orden);
    dispatch('save', orden);
  }
</script>