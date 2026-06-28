<script>
    import { db } from "$lib/db";

  let { ordenes, alMarcarListo } = $props(); // Recibimos datos y una función

  
</script>

<div class="grid-cocina">
  {#each ordenes as orden (orden.id)}
    <div class="tarjeta-cocina">
      <h3>{orden.clientName}</h3>
      <ul>
        {#each orden.items as item}
          <li>{item.quantity} x {item.name}</li>
        {/each}
      </ul>
      <button onclick={() => alMarcarListo(orden.id)}>✅ Marcar como Lista</button>
    </div>
  {/each}
</div>

<style>
  .grid-cocina { display: grid; gap: 1rem; padding: 1rem; }
  .tarjeta-cocina { background: #374151; padding: 1rem; border-radius: 8px; color: white; }
</style>