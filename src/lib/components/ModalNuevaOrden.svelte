<script context="module" lang="ts">
  export type { NuevaComandaData, ComandaItem } from './OrderForm.svelte';
</script>

<script lang="ts">
  import { createEventDispatcher, onDestroy } from 'svelte';
  import OrderForm from './OrderForm.svelte';
  import type { NuevaComandaData } from './OrderForm.svelte';

  export let isOpen: boolean = false;

  const dispatch = createEventDispatcher<{
    close: void;
    save: NuevaComandaData;
  }>();

  $: if (typeof document !== 'undefined') {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  }

  onDestroy(() => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  });

  function handleClose() {
    dispatch('close');
  }

  function handleSave(event: CustomEvent<NuevaComandaData>) {
    dispatch('save', event.detail);
    handleClose();
  }
</script>

{#if isOpen}
  <div
    class="modal-backdrop"
    on:click|self={handleClose}
    on:keydown={(e) => e.key === 'Escape' && handleClose()}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
  >
    <div class="modal-card">
      <OrderForm on:close={handleClose} on:save={handleSave} />
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: rgba(0, 0, 0, 0.7);
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    box-sizing: border-box;
  }

  .modal-card {
    width: 100%;
    max-width: 480px;
    max-height: 85vh;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  }
</style>