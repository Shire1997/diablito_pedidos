<script lang="ts">
  
  import PaymentModal from '$lib/components/PaymentModal.svelte';
  import { orderBy, selectedProductFilter, menuProducts } from '$lib/ordersStore';
  import VistaChef from '$lib/components/VistaChef.svelte';
  import { db, type Order } from '$lib/db';
  import OrderForm from '$lib/components/OrderForm.svelte';
  import { liveQuery } from 'dexie';
  import ToastContainer from '$lib/components/ToastContainer.svelte';
  import { toast } from '$lib/toast.svelte';

  let ordenParaCobrar = $state<any| null>(null);  
  let appState = $state({ modo: 'shopper' });

  // Variable de estado para controlar si el modal se muestra o no
  let mostrarFormulario = $state(false);
  let vistaActual = $state('lista');
  let ordenEditando = $state<Order | null>(null);
  let modoFormulario = $state<'crear' | 'editar' | 'detalle'>('editar'); 
  
  let ordenesPendientes = $state<Order[]>([]);
  let ordenesCompletadas = $state<Order[]>([]);

  // 👈 NUEVO: Estado para controlar el filtro de vista activo ('today' por defecto)
  let viewMode = $state<'today' | 'all'>('today'); 

  // Estados para selección y arrastre con Runes de Svelte 5
  let selectedOrderIds = $state<any[]>([]);
  let draggedIndex = $state<number | null>(null);
  // 👆 'overIndex' marca sobre qué tarjeta está el dedo/cursor mientras se
  // arrastra, para resaltarla. Se usa con Pointer Events (ver más abajo),
  // que sí funcionan igual en mouse (Chromebook) y en touch (Android).
  let overIndex = $state<number | null>(null);
  


  // 📲 Función auxiliar para generar el mensaje de camino
  async function copiarMensajeEnvio(nombreCliente: string) {
    const texto = `Hola ${nombreCliente}, tu pedido de diablito burger está en camino 🍔👹`;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(texto);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = texto;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.show('Mensaje de camino copiado 📲', 'success');
    } catch (err) {
      console.error('Error al copiar:', err);
    }
  }

  // 🛠️ Tu función marcarListo ahora es multi-etapa
 async function marcarListo(orden: any) {
    // Si la orden no tiene ID o viene corrupta, frenamos de inmediato
    if (!orden || !orden.id) {
      console.error("La orden no tiene un ID válido:", orden);
      toast.show("Error: Orden inválida ⚠️", "error");
      return;
    }

    try {
      const estadoActual = orden.status || 'creada';

      if (estadoActual === 'creada') {
        // 1. De la cocina a la barra
        await db.orders.update(orden.id, { status: 'lista' });
        toast.show('¡Pedido listo en barra! 📦', 'success');
        
      } else if (estadoActual === 'lista') {
        // 2. De la barra al repartidor
        // 💡 Si aquí se congela, el 'catch' nos dirá el motivo exacto en la consola
        await db.orders.update(orden.id, { status: 'en entrega' }); 
        await copiarMensajeEnvio(orden.clientName); 
        
      } else if (estadoActual === 'en entrega') {
        // 3. Abrir el modal de cobro
        ordenParaCobrar = orden; 
      }
    } catch (error) {
      // 🔥 Salvavidas: Esto evita que el botón se quede congelado si la DB falla
      console.error("Error detectado en el flujo de marcarListo:", error);
      toast.show("No se pudo actualizar el estado en la base de datos ⚠️", "error");
    }
  }

  async function cargarHistorial(){
    ordenesCompletadas = await db.orders
    .where('status').equals('entregada')
    .limit(20)
    .toArray();
  }

  //$effect escucha los cambios de la BD constantemente y sincroniza el estado global de la aplicación con la misma
  $effect(() => {
    // Definimos una consulta a la BD
    const sub = liveQuery(() =>
      db.orders
      .where('status').anyOf(['creada', 'lista', 'en entrega'])
      .toArray()).subscribe({
        next: (result: Order[]) =>{
          ordenesPendientes = result;
        },
        error: (err) => console.error("Error en query", err)
      });
      
    return () => sub.unsubscribe();
  });

  // 🕒 Formatea el tiempo de entrega comparándolo con el día de creación de la comanda
  function obtenerFechaEntregaTexto(deliveryAt: number, createdAt: number) {
    const fEntrega = new Date(deliveryAt);
    // Si por alguna razón la comanda vieja no tiene 'createdAt', usamos el momento actual como fallback
    const fCreacion = new Date(createdAt || Date.now()); 
    
    const hora = fEntrega.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    // Normalizamos ambas fechas a las 00:00:00 para comparar únicamente días calendario enteros
    const dEntrega = new Date(fEntrega.getFullYear(), fEntrega.getMonth(), fEntrega.getDate());
    const dCreacion = new Date(fCreacion.getFullYear(), fCreacion.getMonth(), fCreacion.getDate());
    
    // Calculamos la diferencia en días
    const diferenciaMs = dEntrega.getTime() - dCreacion.getTime();
    const diferenciaDias = Math.round(diferenciaMs / (1000 * 60 * 60 * 24));
    
    if (diferenciaDias === 0) {
      return `Hoy a las ${hora}`;
    } else if (diferenciaDias === 1) {
      return `Mañana a las ${hora}`;
    } else {
      // Formato para días más lejanos: "Viernes, 10 de jul a las 20:30"
      const opciones: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'short' };
      const fechaFormateada = fEntrega.toLocaleDateString('es-MX', opciones);
      // Capitalizamos la primera letra del día de la semana
      return `${fechaFormateada.charAt(0).toUpperCase() + fechaFormateada.slice(1)} a las ${hora}`;
    }
  }

  // 👈 NUEVA FUNCIÓN: Evalúa con precisión matemática los días naturales restantes
  function getOrderTiming(timestamp: number) {
    const today = new Date();
    const delivery = new Date(timestamp);

    // Forzamos las horas a medianoche para comparar únicamente días del calendario
    const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const deliveryZero = new Date(delivery.getFullYear(), delivery.getMonth(), delivery.getDate()).getTime();

    const diffDays = Math.round((deliveryZero - todayZero) / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) {
      // Pedidos de hoy o retrasados: Diseño limpio y llamativo
      return { isFuture: false, badge: 'Hoy', cssClass: 'border-l-orange-600 bg-white' };
    }
    if (diffDays === 1) {
      // Pedidos de mañana: Atenuación ligera y borde informativo azul
      return { isFuture: true, badge: 'Mañana', cssClass: 'border-l-blue-500 bg-slate-50/90 opacity-75' };
    }
    
    // Pedidos posteriores: Mayor opacidad y badge con la fecha corta (ej: "12 jul")
    const dateLabel = delivery.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    return { isFuture: true, badge: dateLabel, cssClass: 'border-l-purple-500 bg-slate-50/70 opacity-65' };
  }

  // 🎯 FILTRO DEFINITIVO: Reactividad cruzada corregida para Svelte 5
  let ordenesFiltradas = $derived.by(() => {
    // 1. REGISTRO DE DEPENDENCIAS EXTRAÍDAS AL INICIO (Crucial para que Svelte rastree los cambios siempre)
    const filtroProducto = $selectedProductFilter;
    const productosMenu = $menuProducts;
    const modoVista = viewMode;
    const poolOrdenes = ordenesPendientes;
    // ⚠️ FIX: 'campoOrden' faltaba aquí. Sin leerlo dentro del $derived.by,
    // Svelte nunca detectaba que $orderBy había cambiado al hacer clic en
    // el botón "Ordenar por: Hora de Entrega/Creación", así que la lista
    // jamás se volvía a calcular ni a reordenar.
    const campoOrden = $orderBy;

    // Desglosamos la fecha de hoy local para comparar limpiamente año, mes y día
    const ahora = new Date();
    const anioHoy = ahora.getFullYear();
    const mesHoy = ahora.getMonth();
    const diaHoy = ahora.getDate();

    return poolOrdenes
      .filter(order => {
        // --- FASE 1: EVALUACIÓN DE TIEMPO (Hoy vs Todas) ---
        if (modoVista === 'today') {
          const fechaOrden = new Date(order.deliveryAt);
          const esDeHoy = fechaOrden.getFullYear() === anioHoy &&
                            fechaOrden.getMonth() === mesHoy &&
                            fechaOrden.getDate() === diaHoy;
          
          if (!esDeHoy) return false; // Si estamos en modo "Hoy" y no coincide el día, se descarta
        }

        // --- FASE 2: EVALUACIÓN DE PRODUCTO SELECCIONADO ---
        if (filtroProducto !== 'todos') {
          const productoEnCatalogo = productosMenu?.find(p => p.id == filtroProducto);
          
          // Buscamos por nombre limpio (retrocompatible) o por ID exacto
          const nombreTarget = productoEnCatalogo 
            ? productoEnCatalogo.name.toLowerCase().trim() 
            : String(filtroProducto).toLowerCase().trim();

          const contieneProducto = order.items?.some(item => {
            if (!item) return false;

            // Validación por ID (Órdenes nuevas)
            if (item.id == filtroProducto || item.productId == filtroProducto) {
              return true;
            }

            // Validación por Nombre parcial (Órdenes antiguas de Dexie)
            if (item.name) {
              return item.name.toLowerCase().trim().includes(nombreTarget);
            }

            return false;
          });

          if (!contieneProducto) return false; // Si no tiene el producto de la botonera, se descarta
        }

        return true; // Pasa ambas pruebas con éxito
      })
      .sort((a, b) => {
        // Orden principal: el campo elegido con el botón (hora de creación
        // o de entrega). Si son iguales (raro, pero posible), se usa
        // 'position' (el orden manual del drag & drop) como desempate.
        const diferencia = (a[campoOrden] ?? 0) - (b[campoOrden] ?? 0);
        return diferencia !== 0 ? diferencia : (a.position ?? 0) - (b.position ?? 0);
      });
  });

  function abrirCrear() {
    ordenEditando = null;
    modoFormulario = 'crear';
    mostrarFormulario = true;
  }
  
  function abrirDetalle(order: Order){
    ordenEditando = order;
    modoFormulario = 'detalle';
    mostrarFormulario = true;
  }
  
  function editarOrden(order: Order){
    ordenEditando = order;
    modoFormulario = 'editar';
    mostrarFormulario = true;
  }

  async function cambiarEstado(id: number | undefined, nuevoEstado: 'creada' | 'lista' | 'entregada' | 'cancelada'){
    if(id){
      await db.orders.update(id, { status: nuevoEstado});
    }
  }  

  function toggleOrden() {
    $orderBy = $orderBy === 'deliveryAt' ? 'createdAt' : 'deliveryAt';
  }

  // Formateador simple de hora
  function formatTime(ms: number) {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  // --- MODIFICADO: COPIAR COMANDAS A PORTAPAPELES (Ahora lee de ordenesFiltradas) ---
  async function copiarComandasAlPortapapeles(ordenesACopiar: any[]) {
    // SALVAVIDAS: Si lo que llegó no es un arreglo (ej: llegó un MouseEvent), lo frenamos
    if (!Array.isArray(ordenesACopiar)) {
      console.warn("Se esperaba un arreglo de órdenes.");
      return;
    }
    
    if (ordenesACopiar.length === 0) return;

    let textoCompleto = "";

    ordenesACopiar.forEach((orden, index) => {
      // 👈 Aquí integramos el formateador inteligente pasándole ambos timestamps
      const tiempoEntregaTexto = obtenerFechaEntregaTexto(orden.deliveryAt, orden.createdAt);

      textoCompleto += `🍔 *DIABLITO BURGER* 🍔\n`;
      textoCompleto += `👤 *Cliente:* ${orden.clientName}\n`;
      textoCompleto += `⏰ *Entrega:* ${tiempoEntregaTexto}\n`; // <-- Resultado dinámico
      
      if (orden.contact) textoCompleto += `📞 *Teléfono:* ${orden.contact}\n`;
      if (orden.location) textoCompleto += `📍 *Dirección:* ${orden.location}\n`;
      
      textoCompleto += `--------------------------------\n`;
      
      orden.items.forEach((item: any) => {
        textoCompleto += `▪️ ${item.quantity}x ${item.name}\n`;
        if (item.details) textoCompleto += `   ↳ ⚠️ _${item.details}_\n`;
      });
      
      if (orden.observations) {
        textoCompleto += `--------------------------------\n`;
        textoCompleto += `📝 *Notas:* ${orden.observations}\n`;
      }
      
      textoCompleto += `--------------------------------\n`;
      textoCompleto += `💰 *Total a pagar:* $${orden.totalCost || 0}\n`;
      
      // Separador entre comandas si se copian varias juntas
      if (index < ordenesACopiar.length - 1) {
        textoCompleto += `\n============ NEXT ORDER ============\n\n`;
      }
    });

    // 2. SISTEMA DE COPIADO HÍBRIDO (Resistente a entornos no seguros)
    try {
      // Intento A: Método moderno (Solo funciona en localhost o HTTPS)
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(textoCompleto);
        //
        toast.show('Comanda copiada al portapapeles 📋', 'success');
      } 
      // Intento B: Fallback de emergencia (Funciona en IPs locales, HTTP y móviles viejos)
      else {
        const textarea = document.createElement('textarea');
        textarea.value = textoCompleto;
        
        // Lo hacemos invisible pero presente en el documento
        textarea.style.position = 'fixed';
        textarea.style.top = '0';
        textarea.style.left = '0';
        textarea.style.opacity = '0';
        
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        
        // Ejecutamos el comando clásico de copiado
        const copiadoExitoso = document.execCommand('copy');
        document.body.removeChild(textarea);

        if (copiadoExitoso) {
          toast.show('Comanda copiada con éxito 📋', 'success');
        } else {
          throw new Error('El navegador denegó el comando execCommand');
        }
      }
    } catch (err) {
      console.error('Error al intentar copiar al portapapeles:', err);
      toast.show('No se pudo copiar automáticamente ⚠️', 'error');
      
      // Fallback definitivo: Si todo falla, abrimos un prompt para que puedas copiar a mano
      // Esto salva el día en tablets de cocina muy viejas si llega a fallar el DOM
      window.prompt("Tu navegador bloqueó el portapapeles automático. Copia el texto aquí abajo:", textoCompleto);
    }
  }

  function toggleSelect(id: any) {
    if (selectedOrderIds.includes(id)) {
      selectedOrderIds = selectedOrderIds.filter(sid => sid !== id);
    } else {
      selectedOrderIds = [...selectedOrderIds, id];
    }
  }

  // --- MODIFICADO: DRAG & DROP SEGURO (Ahora interactúa directo con los índices visibles de ordenesFiltradas) ---
  // ⚠️ FIX CRÍTICO (Android): el drag & drop nativo de HTML5
  // (draggable="true" + ondragstart/ondragover/ondrop) es un API basado en
  // eventos de mouse. La mayoría de los WebView de Android (incluido el que
  // usa Capacitor) NO lo soportan con el dedo: el navegador no reconoce el
  // gesto como "arrastre" y hace scroll de la pantalla en su lugar — por
  // eso funcionaba perfecto en la Chromebook (mouse/trackpad) pero no en el
  // teléfono. Pointer Events sí funcionan igual para mouse, touch y stylus.
  function iniciarArrastre(e: PointerEvent, index: number) {
    e.preventDefault();
    draggedIndex = index;
    overIndex = index;

    const handle = e.currentTarget as HTMLElement;
    // Capturamos el puntero en el handle: así seguimos recibiendo
    // pointermove/pointerup aunque el dedo se mueva fuera de sus límites.
    handle.setPointerCapture(e.pointerId);

    window.addEventListener('pointermove', moverArrastre);
    window.addEventListener('pointerup', soltarArrastre);
  }

  function moverArrastre(e: PointerEvent) {
    if (draggedIndex === null) return;
    // Buscamos sobre qué tarjeta está el dedo/cursor ahora mismo.
    const elemento = document.elementFromPoint(e.clientX, e.clientY);
    const tarjeta = elemento?.closest('[data-order-index]') as HTMLElement | null;
    if (tarjeta?.dataset.orderIndex !== undefined) {
      overIndex = Number(tarjeta.dataset.orderIndex);
    }
  }

  async function soltarArrastre() {
    window.removeEventListener('pointermove', moverArrastre);
    window.removeEventListener('pointerup', soltarArrastre);

    if (draggedIndex !== null && overIndex !== null) {
      await handleDrop(overIndex);
    }
    draggedIndex = null;
    overIndex = null;
  }

  async function handleDrop(targetIndex: number) {
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    // Tomamos la captura del estado visible actual para calcular el nuevo orden de posiciones
    const listaLimpia = $state.snapshot(ordenesFiltradas);
    
    if (draggedIndex < 0 || draggedIndex >= listaLimpia.length || 
        targetIndex < 0 || targetIndex >= listaLimpia.length) {
      draggedIndex = null;
      return;
    }

    const [movedOrder] = listaLimpia.splice(draggedIndex, 1);
    if (!movedOrder) {
      draggedIndex = null;
      return;
    }
    listaLimpia.splice(targetIndex, 0, movedOrder);
    draggedIndex = null;

    const idsOrdenados = listaLimpia
      .map(order => order?.id)
      .filter(id => id !== undefined && id !== null);

    try {
      await db.transaction('rw', db.orders, () => {
        const promesasActualizacion = idsOrdenados.map((id, i) => 
          db.orders.update(id, { position: i })
        );
        return Promise.all(promesasActualizacion);
      });
    } catch (err) {
      console.error("Error al guardar el nuevo orden en Dexie:", err);
    }
  }

</script>

<div class="modo-switcher" style="padding: 1rem; background: #eee;">
  <button onclick={() => appState.modo = 'shopper'}>🛵 Shopper</button>
  <button onclick={() => appState.modo = 'chef'}>👨‍🍳 Chef</button>
</div>

{#if appState.modo === 'chef'}
  <VistaChef 
    ordenes={ordenesFiltradas} 
    alMarcarListo={marcarListo} 
  />
{:else}
<div class="header">
  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
    <h1>Diablito Burger</h1>
    <div style="display: flex; gap: 1rem; align-items: center;">
      {#if selectedOrderIds.length > 0}
        <button onclick={() => {
          // ⚠️ FIX: antes se hacía "ordenesPendientes.filter(...)", lo cual
          // preserva el orden en que las órdenes viven en la base de datos,
          // NO el orden en que las fuiste marcando. 'selectedOrderIds' ya
          // guarda el orden exacto de selección (se va agregando al final
          // cada vez que marcas una casilla), así que ahora se recorre ESE
          // arreglo y se busca cada orden correspondiente, en ese orden.
          const seleccionadas = selectedOrderIds
            .map(id => ordenesPendientes.find(o => o.id === id))
            .filter((o): o is Order => o !== undefined);
          copiarComandasAlPortapapeles(seleccionadas);
        }} 
        disabled={selectedOrderIds.length === 0}
        class="btn-copiar-global">
          📋 Copiar ({selectedOrderIds.length})
        </button>
      {/if}
      <a href="/calendario" style="color: white; font-weight: bold; text-decoration: none;">📅 Calendario</a>
      <a href="/productos" style="color: white; font-weight: bold; text-decoration: none;">⚙️ Menú</a>
    </div>
  </div>
  
  <div class="controles-vista" style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
    <button class:activo={vistaActual === 'lista'} onclick={() => vistaActual = 'lista'}>📋 Lista</button>
    <button class:activo={vistaActual === 'cuadricula'} onclick={() => vistaActual = 'cuadricula'}>🔲 Cuadrícula</button>
    
    <button 
      style="margin-left: auto; font-weight: bold; {viewMode === 'today' ? 'background: #ea580c; color: white;' : ''}" 
      onclick={() => viewMode = 'today'}
    >
      🔥 Hoy
    </button>
    <button 
      style="font-weight: bold; {viewMode === 'all' ? 'background: #1e293b; color: white;' : ''}" 
      onclick={() => viewMode = 'all'}
    >
      📅 Ver Todas ({ordenesPendientes.length})
    </button>
  </div>

  <div class="filtros">
    <button 
      class:activo={$selectedProductFilter === 'todos'} 
      onclick={() => $selectedProductFilter = 'todos'}>Todos</button>
      
    {#each $menuProducts as producto}
      {#if producto.enabled}
        <button 
          class:activo={$selectedProductFilter === producto.id} 
          onclick={() => $selectedProductFilter = producto.id}>{producto.name}</button>
      {/if}
    {/each}
  </div>

  <div class="ordenacion">
    <button onclick={toggleOrden}>
      Ordenar por: {$orderBy === 'deliveryAt' ? 'Hora de Entrega' : 'Hora de Creación'}
    </button>
  </div>
</div>
{/if}

<div class="contenedor-ordenes {vistaActual === 'lista' ? 'layout-lista' : 'layout-cuadricula'}">
  {#each ordenesFiltradas as order, index (order.id)}
    
    {@const timing = getOrderTiming(order.deliveryAt)}

    <div 
      data-order-index={index}
      class="tarjeta-comanda estado-{order.status} {timing.cssClass} {draggedIndex === index ? 'arrastrando' : ''} {overIndex === index && draggedIndex !== null && draggedIndex !== index ? 'objetivo-arrastre' : ''}"
      style="border-left: 5px solid; transition: all 0.2s;"
    >
      <div class="comanda-header">
        <div style="display: flex; gap: 0.5rem; align-items: center;">
          <span
            class="handle-arrastre"
            onpointerdown={(e) => iniciarArrastre(e, index)}
            title="Arrastra para reordenar"
          >⠿</span>
          <input 
            type="checkbox" 
            checked={selectedOrderIds.includes(order.id)} 
            onchange={() => toggleSelect(order.id)}
            style="width: 1.1rem; height: 1.1rem; cursor: pointer;"
          />
          <strong>{order.clientName}</strong>
        </div>
        
        <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 2px;">
          <span class="hora-entrega">Entrega: {new Date(order.deliveryAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
          <span style="font-size: 0.7rem; font-weight: bold; padding: 2px 6px; border-radius: 4px; {timing.isFuture ? 'background: #dbeafe; color: #1d4ed8;' : 'background: #ffedd5; color: #c2410c;'}">
            {timing.badge}
          </span>
        </div>
      </div>
      
      <ul class="items">
        {#each order.items as item}
          <li style="margin-bottom: 4px;">
            <strong>{item.quantity}x</strong> {item.name}
            
            {#if item.details}
              <span style="display: block; font-size: 0.8rem; color: #b45309; font-style: italic; font-weight: 600; margin-left: 15px;">
                ⚠️ {item.details}
              </span>
            {/if}
          </li>
        {/each}
      </ul>

      {#if order.observations}
        <div class="observaciones">
          <strong>Ojo:</strong> {order.observations}
        </div>
      {/if}
      
      <div class="comanda-footer">
        <span class="total">${order.totalCost}</span>
       <div class="acciones-estado">
          {#if order.status === 'creada'}
            <button onclick={() => abrirDetalle(order)}>👁️</button>
            <button class="btn-editar" onclick={() => editarOrden(order)}>✏️</button>
            <button class="btn-cancelar" onclick={() => cambiarEstado(order.id, 'cancelada')}>Cancelar</button>
          {/if}

          {#if order.status !== 'cancelada' && order.status !== 'entregada'}
            <button class="btn-accion {order.status}" onclick={() => marcarListo(order)}>
              {#if order.status === 'creada'}
                👨‍🍳 Marcar Listo
              {:else if order.status === 'lista'}
                🛵 Enviar Pedido
              {:else if order.status === 'en entrega'}
                ✅ Entregado
              {/if}
            </button>
          {/if}

          {#if order.status === 'cancelada'}
            <span class="etiqueta-roja">Cancelada</span>
          {/if}
        </div>
      </div>
    </div>
  {:else}
    <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: #94a3b8; border: 2px dashed #cbd5e1; border-radius: 0.5rem; margin-top: 1rem;">
      <p style="font-size: 1.1rem; margin: 0;">No hay comandas registradas para esta sección.</p>
    </div>
  {/each}
</div>

<button class="fab" onclick={abrirCrear}>
  + Nueva Orden
</button>

{#if mostrarFormulario}
  <OrderForm 
    ordenEditar={ordenEditando} 
    modo={modoFormulario} 
    onClose={() => { mostrarFormulario = false; ordenEditando = null; }} 
  />
{/if}

<PaymentModal 
  orden={ordenParaCobrar} 
  onclose={() => { ordenParaCobrar = null; }} 
/>

<main>
  <slot /></main>
<ToastContainer />

<style>
  /* === NUEVO ESTILO: BOTÓN COPIAR EN HEADER === */
  .btn-copiar-global {
    background: #10b981 !important;
    color: white !important;
    font-size: 0.9rem;
    padding: 0.4rem 0.8rem;
    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    transition: background 0.2s;
  }
  .btn-copiar-global:hover {
    background: #059669 !important;
  }

  /* === HEADER Y NAVEGACIÓN === */
  .header {
    background: #dc2626; /* Rojo Diablito Burger */
    color: white;
    padding: 1rem;
    border-radius: 0 0 1rem 1rem;
    margin-bottom: 1rem;
    box-shadow: 0 4px 6px rgba(0,0,0,0.05);
  }
  
  h1 { 
    margin: 0; 
    font-size: 1.6rem; 
    text-align: center; 
    font-weight: 800;
    letter-spacing: -0.025em;
  }
  
  .filtros, .ordenacion {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  /* Scrollbars sutiles para los filtros en Chromebook/móviles */
  .filtros::-webkit-scrollbar {
    height: 4px;
  }
  .filtros::-webkit-scrollbar-thumb {
    background: rgba(255,255,255,0.3);
    border-radius: 10px;
  }

  button {
    background: white;
    color: #dc2626;
    border: none;
    padding: 0.5rem 1rem;
    border-radius: 2rem;
    font-weight: bold;
    cursor: pointer;
    transition: all 0.2s ease;
  }
  
  button.activo {
    background: #111827;
    color: white;
  }

  /* === CONTROLES DE VISTA Y TIEMPO === */
  .btn-editar { background: #f59e0b; color: white; border: none; padding: 0.5rem; border-radius: 0.25rem; cursor: pointer; }

  .controles-vista { 
    display: flex; 
    gap: 0.5rem; 
    margin-bottom: 1rem; 
    align-items: center;
  }
  
  .controles-vista button { 
    padding: 0.5rem 1rem; 
    border: none; 
    border-radius: 0.5rem; 
    background: #374151; 
    color: white; 
    cursor: pointer; 
    font-size: 0.9rem;
  }
  
  .controles-vista button.activo { 
    background: #ef4444; 
    font-weight: bold; 
  }

  /* === CONTENEDOR PRINCIPAL === */
  .contenedor-ordenes {
    width: 100%;
    display: grid !important;
    gap: 1rem;
    padding-bottom: 5rem; /* Espacio para que el FAB no tape la última orden */
  }

  /* Vista de lista: 1 sola columna de ancho completo */
  .contenedor-ordenes.layout-lista {
    grid-template-columns: 1fr;
  }

  /* Vista de cuadrícula: 2 columnas */
  .contenedor-ordenes.layout-cuadricula {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* En teléfonos muy angostos, la cuadrícula baja a 1 columna */
  @media (max-width: 480px) {
    .contenedor-ordenes.layout-cuadricula {
      grid-template-columns: 1fr;
    }
  }

  /* Optimizaciones estructurales para que las tarjetas no se desborden en cuadrícula */
  .contenedor-ordenes.layout-cuadricula .comanda-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .contenedor-ordenes.layout-cuadricula .comanda-header div:last-child {
    align-self: flex-end;
  }

  .contenedor-ordenes.layout-cuadricula .comanda-footer {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
  }

  .contenedor-ordenes.layout-cuadricula .acciones-estado {
    width: 100%;
    justify-content: space-between;
    flex-wrap: wrap;
  }

  .contenedor-ordenes.layout-cuadricula .acciones-estado button {
    flex: 1;
    text-align: center;
    padding: 0.4rem 0.5rem;
    font-size: 0.85rem;
    min-width: 40px;
  }

  /* === TARJETAS DE COMANDAS Y ATENUACIÓN DE TIEMPO === */
  .tarjeta-comanda { 
    background: white; 
    padding: 1rem; 
    border-radius: 0.6rem; 
    box-shadow: 0 2px 5px rgba(0,0,0,0.06); 
    border-left: 5px solid transparent;
    width: 100%;
    box-sizing: border-box;
    user-select: none;
    transition: transform 0.2s ease, opacity 0.3s ease, box-shadow 0.2s ease;
  }

  /* Efecto visual al levantar una comanda para reordenar */
  .tarjeta-comanda:active {
    transform: scale(0.98);
    box-shadow: 0 4px 10px rgba(0,0,0,0.15);
  }

  /* 🖐️ Handle de agarre para arrastrar (Pointer Events).
     touch-action: none es CLAVE: le dice al navegador/WebView que no debe
     interpretar el gesto como scroll de la página mientras el dedo está
     sobre este elemento — sin esto, Android sigue haciendo scroll aunque
     el resto del código de arrastre esté bien. */
  .handle-arrastre {
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    padding: 0 0.3rem;
    font-size: 1.2rem;
    color: #9ca3af;
    line-height: 1;
  }
  .handle-arrastre:active {
    cursor: grabbing;
  }

  /* Tarjeta que se está arrastrando actualmente */
  .tarjeta-comanda.arrastrando {
    opacity: 0.5;
    box-shadow: 0 6px 14px rgba(0,0,0,0.2);
  }

  /* Tarjeta sobre la que está el dedo/cursor mientras se arrastra otra */
  .tarjeta-comanda.objetivo-arrastre {
    outline: 2px dashed #ff5722;
    outline-offset: 2px;
  }

  /* Colores por defecto según el estado base de Dexie */
  .estado-creada { border-left-color: #f59e0b; }
  .estado-lista { border-left-color: #10b981; background-color: #ecfdf5; }
  .estado-cancelada { border-left-color: #ef4444; background-color: #fef2f2; opacity: 0.5 !important; }

  /* 👈 SOPORTE EN LÍNEA: Inyección de utilidades de tiempo dinámicas */
  :global(.border-l-orange-600) { border-left-color: #ea580c !important; }
  :global(.border-l-blue-500)   { border-left-color: #3b82f6 !important; }
  :global(.border-l-purple-500) { border-left-color: #a855f7 !important; }
  
  :global(.bg-white)            { background-color: #ffffff !important; }
  :global(.bg-slate-50\/90)     { background-color: rgba(248, 250, 252, 0.92) !important; }
  :global(.bg-slate-50\/70)     { background-color: rgba(248, 250, 252, 0.75) !important; }
  
  :global(.opacity-75)          { opacity: 0.75; }
  :global(.opacity-65)          { opacity: 0.60; }

  /* Elementos internos de la tarjeta */
  .comanda-header {
    display: flex;
    justify-content: space-between;
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 0.5rem;
    margin-bottom: 0.6rem;
  }

  .hora-entrega { font-weight: 700; color: #dc2626; font-size: 0.95rem; }
  
  .items { margin: 0; padding-left: 1.2rem; color: #1f2937; }
  .items li { margin-bottom: 0.25rem; }
  
  .observaciones {
    background-color: #fff7ed;
    color: #c2410c;
    padding: 0.5rem;
    border-radius: 0.35rem;
    margin: 0.6rem 0;
    font-size: 0.88rem;
    border-left: 3px solid #f97316;
    font-weight: 500;
  }

  .comanda-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 1rem;
    border-top: 1px solid #f1f5f9;
    padding-top: 0.6rem;
  }
  
  .total { font-size: 1.25rem; font-weight: 900; color: #111827; }
  
  /* === BOTONES DE ACCIÓN === */
  .acciones-estado { display: flex; gap: 0.4rem; }
  
  .acciones-estado button {
    border-radius: 0.35rem;
    font-size: 0.9rem;
    padding: 0.4rem 0.8rem;
    color: #374151;
    background: #f3f4f6;
  }
  
  .btn-listo { background: #10b981 !important; color: white !important; font-weight: bold; }
  .btn-listo:hover { background: #059669 !important; }
  
  .btn-cancelar { background: transparent !important; color: #ef4444 !important; border: 1px solid #fee2e2 !important; }
  .btn-cancelar:hover { background: #fef2f2 !important; border-color: #fca5a5 !important; }
  
  .btn-entregar { background: #3b82f6 !important; color: white !important; font-weight: bold; }
  .btn-entregar:hover { background: #2563eb !important; }
  
  .etiqueta-roja { color: #ef4444; font-weight: bold; align-self: center; font-size: 0.9rem; }

  /* === BOTÓN FLOTANTE (FAB) === */
  .fab {
    position: fixed;
    bottom: 2rem;
    right: 2rem;
    background: #111827;
    color: white;
    border-radius: 2rem;
    padding: 0.8rem 1.5rem;
    font-size: 1rem;
    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);
    z-index: 50;
  }
  .fab:hover {
    background: #1f2937;
    transform: translateY(-2px);
  }
</style>