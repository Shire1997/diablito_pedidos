<script lang="ts">
  import { toast } from '$lib/toast.svelte';
</script>

{#if toast.visible}
  <div class="toast-notification {toast.type}">
    <span class="icon">
      {#if toast.type === 'success'} ✅ 
      {:else if toast.type === 'error'} ⚠️ 
      {:else} ℹ️ {/if}
    </span>
    <p class="message">{toast.message}</p>
  </div>
{/if}

<style>
  .toast-notification {
    position: fixed;
    bottom: 24px;
    right: 24px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 1rem 1.5rem;
    border-radius: 8px;
    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3), 0 4px 6px -4px rgba(0, 0, 0, 0.3);
    color: white;
    font-weight: 600;
    font-size: 0.95rem;
    z-index: 9999;
    /* Animación rápida de entrada */
    animation: slideIn 0.2s ease-out forwards;
    max-width: 350px;
  }

  /* Colores según el tipo de alerta */
  .success { background-color: #10b981; border-left: 6px solid #059669; }
  .error { background-color: #ef4444; border-left: 6px solid #dc2626; }
  .info { background-color: #3b82f6; border-left: 6px solid #2563eb; }

  .message { margin: 0; }

  @keyframes slideIn {
    from { transform: translateY(100px) scale(0.9); opacity: 0; }
    to { transform: translateY(0) scale(1); opacity: 1; }
  }
</style>