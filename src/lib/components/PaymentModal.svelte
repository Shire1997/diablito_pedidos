<script lang="ts">
  import { db } from '$lib/db';
  import { toast } from '$lib/toast.svelte';

  // 📥 Svelte 5 Props: Recibimos la orden actual y la función para cerrar el modal
  let { orden, onclose } = $props<{ 
    orden: any | null; 
    onclose: () => void; 
  }>();

  // Estados internos y aislados del modal
  let metodoPagoSeleccionado = $state<'efectivo' | 'transferencia'>('efectivo');
  let dineroRecibido = $state<number | null>(null);

  // 🪙 Cálculo reactivo local
  let cambioADevolver = $derived(
    metodoPagoSeleccionado === 'efectivo' && dineroRecibido && orden && dineroRecibido >= (orden.totalCost || 0)
      ? dineroRecibido - orden.totalCost
      : 0
  );

  async function procesarPagoYFinalizar() {
    if (!orden) return;

    if (metodoPagoSeleccionado === 'efectivo' && (!dineroRecibido || dineroRecibido < orden.totalCost)) {
     toast.show('El dinero recibido es menor al total de la orden', 'error');
      return;
    }

    const datosPago = {
      status: 'entregada' as const,
      paymentMethod: metodoPagoSeleccionado,
      paymentStatus: 'pagado',
      cashReceived: metodoPagoSeleccionado === 'efectivo' ? dineroRecibido : null,
      cashChange: metodoPagoSeleccionado === 'efectivo' ? cambioADevolver : null
    };

    // Actualizamos la base de datos local de Dexie de manera directa
    await db.orders.update(orden.id, datosPago);
    toast.show('¡Orden entregada y cuenta cerrada! 💰', 'success');
    
    // Le avisamos al padre que ya terminamos para que limpie el estado
    onclose(); 
  }
</script>

{#if orden}
  <div class="modal-overlay">
    <div class="modal-content">
      <h2>Cerrar Cuenta: {orden.clientName}</h2>
      <p class="total-texto">Total a Cobrar: <strong>${orden.totalCost || 0}</strong></p>
      
      <div class="selector-metodo">
        <button 
          type="button" 
          class:activo={metodoPagoSeleccionado === 'efectivo'} 
          onclick={() => { metodoPagoSeleccionado = 'efectivo'; dineroRecibido = null; }}
        >
          💵 Efectivo
        </button>
        <button 
          type="button" 
          class:activo={metodoPagoSeleccionado === 'transferencia'} 
          onclick={() => metodoPagoSeleccionado = 'transferencia'}
        >
          📱 Transferencia
        </button>
      </div>

      {#if metodoPagoSeleccionado === 'efectivo'}
        <div class="input-efectivo-box">
          <label for="pago-con">¿Con cuánto dinero paga?</label>
          <input 
            id="pago-con"
            type="number" 
            bind:value={dineroRecibido} 
            placeholder="Ej: 200, 500"
            min={orden.totalCost}
          />
          
          {#if dineroRecibido && dineroRecibido >= orden.totalCost}
            <div class="cambio-box">
              <span>Cambio a entregar:</span>
              <mark>${cambioADevolver}</mark>
            </div>
          {/if}
        </div>
      {/if}

      <div class="modal-acciones">
        <button type="button" class="btn-cancelar" onclick={onclose}>
          Cancelar
        </button>
        <button type="button" class="btn-confirmar" onclick={procesarPagoYFinalizar}>
          Registrar y Concluir
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay {
    position: fixed;
    top: 0; left: 0; width: 100%; height: 100%;
    background: rgba(0, 0, 0, 0.6);
    display: flex; justify-content: center; align-items: center;
    z-index: 999;
  }
  .modal-content {
    background: white; padding: 2rem; border-radius: 12px;
    width: 90%; max-width: 450px; box-shadow: 0 4px 20px rgba(0,0,0,0.25);
    color: #333;
  }
  .total-texto { font-size: 1.4rem; margin: 1rem 0; }
  .selector-metodo { display: flex; gap: 1rem; margin-bottom: 1.5rem; }
  .selector-metodo button {
    flex: 1; padding: 0.75rem; border: 2px solid #e5e7eb;
    border-radius: 8px; font-weight: bold; cursor: pointer; transition: all 0.2s;
  }
  .selector-metodo button.activo {
    background: #ff5722; color: white; border-color: #ff5722;
  }
  .input-efectivo-box { background: #f9fafb; padding: 1rem; border-radius: 8px; margin-bottom: 1.5rem; }
  .input-efectivo-box input {
    width: 100%; padding: 0.5rem; font-size: 1.2rem; margin-top: 0.5rem; border-radius: 4px; border: 1px solid #ccc;
  }
  .cambio-box { margin-top: 1rem; display: flex; justify-content: space-between; align-items: center; }
  .cambio-box mark { background: #10b981; color: white; padding: 0.2rem 0.6rem; border-radius: 4px; font-weight: bold; font-size: 1.2rem; }
  .modal-acciones { display: flex; gap: 1rem; justify-content: flex-end; }
  .btn-cancelar { background: #e5e7eb; border: none; padding: 0.6rem 1.2rem; border-radius: 6px; cursor: pointer; }
  .btn-confirmar { background: #10b981; color: white; border: none; padding: 0.6rem 1.2rem; border-radius: 6px; font-weight: bold; cursor: pointer; }
</style>