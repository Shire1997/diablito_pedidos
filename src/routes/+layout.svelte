<script lang="ts">
  import { onMount } from 'svelte';
  import { iniciarEscuchaTiempoReal, descargarOrdenesIniciales,sincronizarPendientesOffline } from '$lib/sync';
  // Svelte 5: Extraemos los "children" (las páginas) de las propiedades
  let { children } = $props();

  onMount(async () => {
    console.log('App montada. Lista para inicializar la base de datos local.');
    await sincronizarPendientesOffline();
    await descargarOrdenesIniciales();

    iniciarEscuchaTiempoReal();
  });

onMount(() => {
  iniciarEscuchaTiempoReal();
});

</script>

<div class="app-container">
  {@render children()} 
</div>

<style>
  :global(body) {
    margin: 0;
    font-family: system-ui, -apple-system, sans-serif;
    background-color: #f4f4f5;
    color: #18181b;
  }

  .app-container {
    max-width: 600px;
    margin: 0 auto;
    min-height: 100vh;
    background-color: #ffffff;
    box-shadow: 0 0 10px rgba(0,0,0,0.1);
  }
</style>