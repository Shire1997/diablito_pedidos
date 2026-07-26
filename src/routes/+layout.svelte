<script lang="ts">
  import { onMount } from 'svelte';
  import { iniciarEscuchaTiempoReal, descargarOrdenesIniciales,sincronizarPendientesOffline } from '$lib/sync';
  import EstadisticasPanel from '$lib/components/EstadisticasPanel.svelte';
  import GestionPanel from '$lib/components/GestionPanel.svelte';
  import OrderForm from '$lib/components/OrderForm.svelte';
  import { orderFormState, abrirCrearOrden, cerrarFormularioOrden } from '$lib/ordersStore';
  // Svelte 5: Extraemos los "children" (las páginas) de las propiedades
  let { children } = $props();

  onMount(async () => {
    console.log('App montada. Lista para inicializar la base de datos local.');
    await sincronizarPendientesOffline();
    await descargarOrdenesIniciales();

    // ⚠️ FIX: Antes había un segundo onMount que volvía a llamar
    // iniciarEscuchaTiempoReal(). Esto creaba DOS suscripciones simultáneas
    // al canal 'orders' de PocketBase. Cada evento del servidor se procesaba
    // dos veces en paralelo y, al no haber terminado de escribir la primera
    // orden en Dexie, la segunda llamada no la encontraba y la volvía a
    // insertar -> órdenes duplicadas en el dispositivo.
    iniciarEscuchaTiempoReal();
  });

  // ======================= NAVEGACIÓN POR GESTOS =======================
  // 3 pantallas en fila: [Estadísticas] [Pedidos (children)] [Gestión].
  // Deslizar desde el borde IZQUIERDO hacia la derecha → abre Estadísticas.
  // Deslizar desde el borde DERECHO hacia la izquierda → abre Gestión.
  // Estando en un panel lateral, deslizar de regreso (desde cualquier
  // punto) vuelve a Pedidos. También hay botones "← Pedidos"/"Pedidos →"
  // dentro de cada panel como respaldo, por si el gesto no se detecta bien
  // en algún dispositivo (p. ej. si choca con el gesto de "atrás" del
  // sistema operativo en Android).
  type Panel = 'stats' | 'main' | 'gestion';
  let panelActivo = $state<Panel>('main');
  const indicePanel = { stats: 0, main: 1, gestion: 2 } as const;

  const ZONA_BORDE_PX = 40; // ancho de la franja sensible en cada borde
  const UMBRAL_SWIPE_PX = 60; // cuánto debe moverse el dedo/cursor para contar como swipe
  const UMBRAL_INTENCION_PX = 10; // a partir de aquí consideramos que SÍ es un arrastre, no un clic

  let arrastreActivo = false;
  let capturado = false;
  let inicioX = 0;
  let inicioY = 0;
  let deltaXActual = 0;

  function onPointerDownCarrusel(e: PointerEvent) {
    // Si el clic empieza sobre una pestaña de borde (📊/🗂️), no seguimos
    // nada aquí: dejamos que el botón maneje su propio clic.
    if ((e.target as HTMLElement).closest('.pestana-borde')) return;

    const contenedor = e.currentTarget as HTMLElement;
    const rect = contenedor.getBoundingClientRect();
    const cercaDelBordeIzq = e.clientX - rect.left <= ZONA_BORDE_PX;
    const cercaDelBordeDer = rect.right - e.clientX <= ZONA_BORDE_PX;

    if (panelActivo === 'main' && !cercaDelBordeIzq && !cercaDelBordeDer) return;

    // ⚠️ FIX: antes se hacía setPointerCapture() aquí mismo, en CUALQUIER
    // pointerdown dentro de un panel lateral (necesario para poder volver
    // deslizando desde cualquier punto). El problema es que capturar el
    // puntero de inmediato redirige el "click" resultante al contenedor en
    // vez del botón real bajo el dedo/cursor — así que un simple TOQUE en
    // "← Pedidos", una pestaña, o cualquier botón dentro del panel dejaba
    // de funcionar por completo.
    //
    // Ahora solo empezamos a "vigilar" el gesto (arrastreActivo = true),
    // SIN capturar todavía. La captura real se hace más abajo, en
    // onPointerMoveCarrusel, y solo si de verdad hay un arrastre horizontal
    // (más de UMBRAL_INTENCION_PX). Un clic simple (sin movimiento) nunca
    // llega a capturarse, así que el navegador lo entrega normal al botón.
    arrastreActivo = true;
    capturado = false;
    inicioX = e.clientX;
    inicioY = e.clientY;
    deltaXActual = 0;
  }

  function onPointerMoveCarrusel(e: PointerEvent) {
    if (!arrastreActivo) return;
    const dx = e.clientX - inicioX;
    const dy = e.clientY - inicioY;
    // Si el movimiento es más vertical que horizontal, probablemente el
    // usuario solo quiere hacer scroll de una lista: soltamos el gesto.
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 15) {
      arrastreActivo = false;
      return;
    }
    deltaXActual = dx;

    // Solo AHORA, al confirmar que sí es un arrastre horizontal real,
    // capturamos el puntero (para no perder eventos si el cursor se mueve
    // rápido o sale del contenedor).
    if (!capturado && Math.abs(dx) > UMBRAL_INTENCION_PX) {
      capturado = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  }

  function onPointerUpCarrusel() {
    if (!arrastreActivo) return;
    arrastreActivo = false;
    capturado = false;

    if (panelActivo === 'main') {
      if (deltaXActual > UMBRAL_SWIPE_PX) panelActivo = 'stats';
      else if (deltaXActual < -UMBRAL_SWIPE_PX) panelActivo = 'gestion';
    } else if (panelActivo === 'stats' && deltaXActual < -UMBRAL_SWIPE_PX) {
      panelActivo = 'main';
    } else if (panelActivo === 'gestion' && deltaXActual > UMBRAL_SWIPE_PX) {
      panelActivo = 'main';
    }
    deltaXActual = 0;
  }
</script>

<div
  class="carrusel-contenedor"
  role="region"
  aria-label="Navegación del carrusel"
  onpointerdown={onPointerDownCarrusel}
  onpointermove={onPointerMoveCarrusel}
  onpointerup={onPointerUpCarrusel}
  onpointercancel={onPointerUpCarrusel}
>
  <!-- 🔖 Pestañas de borde: respaldo con clic directo, además del gesto de
       swipe. Con mouse (Chromebook) es más fácil acertarle a un botón fijo
       que a un arrastre preciso desde el borde exacto. -->
  {#if panelActivo === 'main'}
    <button class="pestana-borde izquierda" onclick={() => (panelActivo = 'stats')} title="Ver estadísticas">
      📊
    </button>
    <button class="pestana-borde derecha" onclick={() => (panelActivo = 'gestion')} title="Ver gestión">
      🗂️
    </button>
  {/if}

  <div
    class="carrusel-pistas"
    style="transform: translateX(calc(-{indicePanel[panelActivo] * 100}% / 3));"
  >
    <div class="panel-carrusel">
      <EstadisticasPanel onCerrar={() => (panelActivo = 'main')} />
    </div>
    <div class="panel-carrusel app-container">
      {@render children()}
    </div>
    <div class="panel-carrusel">
      <GestionPanel onCerrar={() => (panelActivo = 'main')} />
    </div>
  </div>
</div>

<!--
  ⚠️ El botón "+ Nueva Orden" y el modal de OrderForm viven AQUÍ, como
  hermanos de `.carrusel-contenedor`, y NO dentro de +page.svelte.

  Motivo: `.carrusel-pistas` usa `transform: translateX(...)` para animar
  el swipe entre los 3 paneles (Estadísticas | Pedidos | Gestión). En CSS,
  un ancestro con `transform` se convierte en el "contenedor de referencia"
  para sus descendientes con `position: fixed` o `absolute`. Si el botón y
  el modal viven dentro del carrusel, terminan posicionados respecto a la
  franja completa de los 3 paneles (y no respecto a la pantalla), lo que
  hacía que el botón "se viera" en el panel de Gestión y que el modal
  quedara centrado fuera de la zona visible.

  Al vivir aquí afuera, `position: fixed` funciona de forma normal
  (relativo a la ventana del navegador), y con `{#if panelActivo === 'main'}`
  solo se muestran cuando el usuario está viendo el panel de Pedidos.
-->
{#if panelActivo === 'main'}
  <button class="fab" onclick={abrirCrearOrden}>
    + Nueva Orden
  </button>
{/if}

{#if $orderFormState.open}
  <OrderForm
    ordenEditar={$orderFormState.ordenEditar}
    modo={$orderFormState.modo}
    onClose={cerrarFormularioOrden}
  />
{/if}

<style>
  :global(body) {
    margin: 0;
    font-family: system-ui, -apple-system, sans-serif;
    background-color: #f4f4f5;
    color: #18181b;
    overscroll-behavior-x: none; /* evita el "rebote" del navegador al llegar al borde */
  }

  .carrusel-contenedor {
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
    overflow: hidden;
    position: relative;
    /* pan-y: el navegador maneja el scroll vertical de forma nativa; el
       gesto horizontal lo maneja nuestro JS (Pointer Events). */
    touch-action: pan-y;
  }

  .pestana-borde {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 20;
    width: 28px;
    height: 64px;
    border: none;
    background: rgba(30, 41, 59, 0.55);
    color: white;
    font-size: 1.1rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .pestana-borde.izquierda { left: 0; border-radius: 0 8px 8px 0; }
  .pestana-borde.derecha { right: 0; border-radius: 8px 0 0 8px; }
  .pestana-borde:hover { background: rgba(30, 41, 59, 0.8); }

  .carrusel-pistas {
    display: flex;
    width: 300%;
    transition: transform 0.28s ease;
  }

  .panel-carrusel {
    flex: 0 0 33.3333%;
    width: 33.3333%;
    min-height: 100vh;
    overflow-y: auto;
  }

  .app-container {
    background-color: #ffffff;
    box-shadow: 0 0 10px rgba(0,0,0,0.1);
  }

  /* === BOTÓN FLOTANTE (FAB) "+ Nueva Orden" ===
     Vive fuera de `.carrusel-contenedor`, así que `position: fixed` se
     calcula respecto a la ventana real del navegador (no del carrusel).
     Lo centramos horizontalmente al ancho de la app (max 600px) para que
     en pantallas anchas (Chromebook/desktop) quede alineado con el resto
     de la interfaz, en vez de pegado a la esquina del monitor. */
  .fab {
    position: fixed;
    bottom: 2rem;
    right: max(2rem, calc(50vw - 300px + 2rem));
    background: #111827;
    color: white;
    border: none;
    border-radius: 2rem;
    padding: 0.8rem 1.5rem;
    font-size: 1rem;
    font-weight: bold;
    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);
    z-index: 60;
    cursor: pointer;
  }
  .fab:hover {
    background: #1f2937;
    transform: translateY(-2px);
  }
</style>