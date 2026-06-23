<script lang="ts">
  import { db } from '$lib/db';
  import { liveQuery } from 'dexie';

  // Filtramos solo las órdenes que el Chef debe trabajar
  let ordenesCocina = liveQuery(() => 
    db.orders.where('status').equals('creada').toArray()
  );

  async function marcarListo(id: number) {
    // 1. Actualizamos localmente (respuesta inmediata)
    await db.orders.update(id, { 
      status: 'lista',
      syncStatus: 'pending' // Esto lo detectará nuestro futuro sync.ts
    });
    
    // Aquí invocaremos la función de sincronización cuando la tengamos lista
  }
</script>

<div class="pantalla-cocina">
  <header>
    <h1>🔥 Diablito Chef</h1>
  </header>

  <div class="grid-cocina">
    {#if $ordenesCocina?.length === 0}
      <div class="vacio">No hay comandas pendientes. ¡Relájate!</div>
    {:else}
      {#each ($ordenesCocina || []) as orden}
        <div class="tarjeta-cocina">
          <div class="cliente">{orden.clientName}</div>
          <ul class="items-cocina">
            {#each orden.items as item}
              <li><strong>{item.quantity}x</strong> {item.name}</li>
            {/each}
          </ul>
          {#if orden.observations}
            <div class="notas">{orden.observations}</div>
          {/if}
          <button class="btn-listo-cocina" onclick={() => marcarListo(orden.id!)}>
            MARCAR COMO LISTO
          </button>
        </div>
      {/each}
    {/if}
  </div>
</div>

<style>
  .pantalla-cocina { padding: 1rem; background: #1f2937; min-height: 100vh; color: white; }
  .grid-cocina { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem; }
  .tarjeta-cocina { background: #374151; padding: 1.5rem; border-radius: 1rem; border-left: 8px solid #f59e0b; }
  .cliente { font-size: 1.5rem; font-weight: bold; margin-bottom: 1rem; }
  .items-cocina { list-style: none; padding: 0; font-size: 1.2rem; }
  .notas { background: #7f1d1d; padding: 0.5rem; border-radius: 0.5rem; margin: 1rem 0; font-weight: bold; }
  .btn-listo-cocina { width: 100%; padding: 1rem; background: #10b981; color: white; font-weight: bold; border: none; border-radius: 0.5rem; cursor: pointer; }
</style>