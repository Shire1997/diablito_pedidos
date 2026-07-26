<script context="module" lang="ts">
  export type { NuevaComandaData, ComandaItem } from './OrderForm.svelte';
</script>

<script lang="ts">
  import OrderForm from './OrderForm.svelte';
  import type { NuevaComandaData } from './OrderForm.svelte';

  interface Props {
    isOpen?: boolean;
    onClose?: () => void;
    onSave?: (orden: NuevaComandaData) => void;
  }

  let { isOpen = false, onClose, onSave }: Props = $props();

  $effect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = isOpen ? 'hidden' : '';
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
      }
    };
  });
</script>

{#if isOpen}
  <div
    class="modal-backdrop"
    onclick={(e) => e.target === e.currentTarget && onClose?.()}
    onkeydown={(e) => e.key === 'Escape' && onClose?.()}
    tabindex="-1"
    role="dialog"
    aria-modal="true"
  >
    <div class="modal-card">
      <OrderForm {onClose} {onSave} />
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