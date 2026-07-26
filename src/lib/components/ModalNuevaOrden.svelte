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

  // Acción de Portal: Mueve el modal fuera del carrusel con transform
  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
      destroy() {
        if (node.parentNode) {
          node.parentNode.removeChild(node);
        }
      }
    };
  }

  // Bloquea el scroll del fondo cuando el modal está abierto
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
    use:portal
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
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    height: 100dvh !important;
    background: rgba(0, 0, 0, 0.75);
    z-index: 99999 !important;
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
    max-height: 85dvh;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    border-radius: 24px;
    overflow: hidden;
  }
</style>