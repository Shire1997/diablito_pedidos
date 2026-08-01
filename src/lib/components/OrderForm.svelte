<script lang="ts">
  import { db, type Product } from '$lib/db';
  import { menuProducts } from '$lib/ordersStore';
  import { liveQuery } from 'dexie';

  let misProductos = $state<Product[]>([]);
  $effect(() => {
  const sub = liveQuery(() => db.products.toArray()).subscribe({
    next: (result) => { misProductos = result; },
    error: (err) => console.error("Error al cargar menú:", err)
  });
  return () => sub.unsubscribe();
});

// 2. FUNCIÓN: Modificar un producto existente (Cambiar precio o nombre)
async function guardarCambiosProducto(id: number, nuevoNombre: string, nuevoPrecio: number) {
  try {
    await db.products.update(id, {
      name: nuevoNombre,
      price: nuevoPrecio
    });
    console.log("¡Producto actualizado en el menú!");
  } catch (error) {
    console.error("Error al actualizar producto:", error);
  }
}

// 3. FUNCIÓN: Añadir un producto nuevo al menú en el futuro
async function crearProductoNuevo(nombre: string, precio: number) {
  await db.products.add({
    name: nombre,
    price: precio
  });
}

// 4. FUNCIÓN: Eliminar un producto del menú
async function eliminarProductoDelMenu(id: number) {
  await db.products.delete(id);
}
  
  let { onClose, ordenEditar = null, modo = 'crear' } = $props();
  let esSoloLectura = $derived(modo === 'detalle');

  // 💡 FIX CRÍTICO: En Svelte 5, las variables de estado NO se actualizan
  // automáticamente cuando cambia una prop. Si editas la orden A, cierras,
  // y luego abres la orden B, el formulario seguiría mostrando los datos
  // de la orden A. $effect soluciona esto: se ejecuta cada vez que
  // ordenEditar cambia de valor (incluyendo null → orden y orden → null).
  let clientName = $state('');
  let contact = $state('');
  let location = $state('');
  let observations = $state('');
  let details = $state('');
  let deliveryDateStr = $state('');
  let cart = $state<{ productId: string; details: string; name: string; quantity: number; price: number }[]>([]);

  $effect(() => {
    if (ordenEditar) {
      clientName = ordenEditar.clientName || '';
      contact = ordenEditar.contact || '';
      location = ordenEditar.location || '';
      observations = ordenEditar.observations || '';
      
      const offset = ordenEditar.deliveryAt ? new Date(ordenEditar.deliveryAt).getTimezoneOffset() : 0;
      const localDate = ordenEditar.deliveryAt 
        ? new Date(ordenEditar.deliveryAt - (offset * 60 * 1000))
        : new Date(Date.now() + 30 * 60 * 1000);
      deliveryDateStr = localDate.toISOString().slice(0, 16);
      
      cart = ordenEditar.items ? JSON.parse(JSON.stringify(ordenEditar.items)) : [];
    } else {
      // Resetear valores para modo 'crear'
      clientName = '';
      contact = '';
      location = '';
      observations = '';
      deliveryDateStr = obtenerFechaPorDefecto(30);
      cart = [];
    }
  });

  // Helper for timezone-offset adjusted datetime-local string
  function getLocalISOString(date: Date) {
    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - (offset * 60 * 1000));
    return localDate.toISOString().slice(0, 16);
  }

  function obtenerFechaPorDefecto(minutosExtra: number) {
    const d = new Date();
    d.setMinutes(d.getMinutes() + minutosExtra);
    return getLocalISOString(d);
  }

  function agregarAlCarrito(productId: string, name: string, price: number) {
    const itemIndex = cart.findIndex(item => item.productId === productId);
    if (itemIndex >= 0) {
      cart[itemIndex].quantity += 1;
    } else {
      cart.push({ productId, details, name, quantity: 1, price: price || 0 });
    }
  }

  function disminuirCantidad(productId: string) {
    const itemIndex = cart.findIndex(item => item.productId === productId);
    if (itemIndex >= 0) {
      cart[itemIndex].quantity -= 1;
      
      // Si la cantidad llega a 0, eliminamos el producto del carrito
      if (cart[itemIndex].quantity === 0) {
        cart.splice(itemIndex, 1);
      }
    }
  }

  async function guardarComanda() {
    if (!clientName) {
      alert('Falta el nombre del cliente');
      return;
    }
    if (cart.length === 0) {
      alert('Falta agregar productos a la comanda');
      return;
    }

    const totalCost = cart.reduce((total, item) => total + (item.quantity * item.price), 0);
    const deliveryAtMs = new Date(deliveryDateStr).getTime();

    if (modo === 'editar' && ordenEditar) {
      await db.orders.update(ordenEditar.id, {
        clientName,
        contact,
        location,
        observations,
        items: $state.snapshot(cart),
        totalCost,
        deliveryAt: deliveryAtMs,
        syncStatus: 'pending'
      });
    } else {
      await db.orders.add({
        clientName,
        contact,
        location,
        observations,
        items: $state.snapshot(cart),
        totalCost,
        status: 'creada',
        createdAt: Date.now(),
        deliveryAt: deliveryAtMs,
        updatedAt: Date.now(),
        syncStatus: 'pending',
        position: 0
      });
    }

    onClose();
  }
</script>
<div class="modal-backdrop">
  <div class="modal-content">
    <h2>
      {#if modo === 'detalle'}
        Detalle de Orden
      {:else}
        {modo === 'editar' ? 'Editar Orden' : 'Nueva Comanda'}
      {/if}
    </h2>
    
    <div class="form-group">
      <input type="text" placeholder="Nombre del Cliente" bind:value={clientName} disabled={esSoloLectura} />
      <input type="text" placeholder="Ubicación" bind:value={location} disabled={esSoloLectura} />
      <input type="tel" placeholder="Contacto" bind:value={contact} disabled={esSoloLectura} />
      <input type="text" placeholder="Observaciones" bind:value={observations} disabled={esSoloLectura} />
      
      <label class="fecha-label">
        Fecha y hora de entrega:
        <input type="datetime-local" bind:value={deliveryDateStr} disabled={esSoloLectura} />
      </label>
    </div>

    {#if !esSoloLectura}
      <div class="productos-rapidos">
        {#each $menuProducts as producto}
          {#if producto.enabled}
            <button onclick={() => agregarAlCarrito(producto.id, producto.name, producto.price)}>
              + {producto.name}
            </button>
          {/if}
        {/each}
      </div>
    {/if}

    <div class="carrito-resumen">
      <h3>Resumen:</h3>
      {#if cart.length === 0}
        <p>Agrega productos a la orden...</p>
      {:else}
        <div class="cart-list-container">
          <ul class="cart-list" style="padding: 0; list-style: none;">
            {#each cart as item}
              <li class="cart-item-container" style="display: flex; flex-direction: column; margin-bottom: 12px; border-bottom: 1px dashed #eee; padding-bottom: 10px;">
                
                <div class="cart-item" style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
                  <span class="item-name">{item.name}</span>
                  
                  <div class="item-controls">
                    {#if !esSoloLectura}
                      <button class="btn-qty" onclick={() => disminuirCantidad(item.productId)}>-</button>
                    {/if}
                    <span class="qty">{item.quantity}</span>
                    {#if !esSoloLectura}
                      <button class="btn-qty" onclick={() => agregarAlCarrito(item.productId, item.name, item.price)}>+</button>
                    {/if}
                  </div>
                  
                  <span class="item-total">${item.quantity * item.price}</span>
                </div>

                <div class="item-specifications" style="margin-top: 6px; width: 100%;">
                  {#if !esSoloLectura}
                    <input 
                      type="text" 
                      placeholder="Modificaciones (ej: sin catsup, término medio, sin cebolla...)" 
                      bind:value={item.details}
                      style="width: 100%; padding: 5px 10px; font-size: 0.85rem; border: 1px solid #ccc; border-radius: 4px; box-sizing: border-box;"
                    />
                  {:else if item.details}
                    <span class="view-item-details" style="font-size: 0.85rem; color: #d97706; font-weight: 600; font-style: italic; display: block; margin-top: 2px;">
                      ⚠️ Modificaciones: {item.details}
                    </span>
                  {/if}
                </div>

              </li>
            {/each}
          </ul>
        </div>
        
        <div class="gran-total">
          <strong>Total:</strong>
          <strong>${cart.reduce((total, item) => total + (item.quantity * item.price), 0)}</strong>
        </div>
      {/if}
    </div>

    <div class="acciones">
      {#if esSoloLectura}
        <button class="btn-guardar" onclick={onClose}>Cerrar</button>
      {:else}
        <button class="btn-cancelar" onclick={onClose}>Cancelar</button>
        <button class="btn-guardar" onclick={guardarComanda}>
          {modo === 'editar' ? 'Guardar Cambios' : 'Enviar a Cocina'}
        </button>
      {/if}
    </div>
  </div>
</div>

<style>
  .fecha-label {
    display: block;
    font-weight: bold;
    margin-top: 0.5rem;
    font-size: 0.9rem;
    color: #555;
  }
  
  .modal-backdrop { 
    position: fixed; 
    top: 0; 
    left: 0; 
    right: 0; 
    bottom: 0; 
    background: rgba(0,0,0,0.6); 
    display: flex; 
    justify-content: center; 
    align-items: center; 
    z-index: 1000; 
    padding: 1rem;
    box-sizing: border-box;
    overflow-y: auto;
  }
  
  .modal-content { 
    background: white; 
    width: 100%; 
    max-width: 600px; 
    padding: 1.5rem; 
    border-radius: 1rem; 
    box-shadow: 0 10px 40px rgba(0,0,0,0.2); 
    max-height: 90vh; 
    overflow-y: auto; 
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin: auto;
  }
  
  .form-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  
  .form-group input { 
    width: 100%; 
    padding: 0.8rem; 
    border: 1px solid #ccc; 
    border-radius: 0.5rem; 
    box-sizing: border-box; 
    font-size: 1rem;
  }

  .form-group input:disabled {
    background: #f4f4f5;
    color: #27272a;
    border-color: #e4e4e7;
    cursor: not-allowed;
  }
  
  .productos-rapidos { 
    display: flex; 
    gap: 0.5rem; 
    overflow-x: auto; 
    padding-bottom: 0.5rem;
    flex-shrink: 0;
  }
  
  .productos-rapidos button { 
    background: #fef08a; 
    border: none; 
    padding: 0.6rem 0.8rem; 
    border-radius: 0.5rem; 
    font-weight: bold; 
    flex-shrink: 0; 
    white-space: nowrap;
    font-size: 0.85rem;
    cursor: pointer;
  }
  
  .carrito-resumen { 
    background: #f4f4f5; 
    padding: 1rem; 
    border-radius: 0.5rem; 
    flex-shrink: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    max-height: 250px;
  }
  
  .carrito-resumen h3 {
    margin: 0 0 0.5rem 0;
    font-size: 1rem;
  }
  
  .cart-list-container {
    overflow-y: auto;
    flex: 1;
    min-height: 0;
  }
  
  .acciones { 
    display: flex; 
    justify-content: space-between; 
    gap: 1rem; 
    flex-shrink: 0;
    padding-top: 0.5rem;
    border-top: 1px solid #e4e4e7;
  }
  
  .acciones button { 
    flex: 1; 
    padding: 0.9rem; 
    border: none; 
    border-radius: 0.5rem; 
    font-weight: bold; 
    font-size: 1rem; 
    cursor: pointer;
  }
  
  .btn-cancelar { 
    background: #e4e4e7; 
    color: #333; 
  }
  
  .btn-guardar { 
    background: #dc2626; 
    color: white; 
  }
  
  .cart-list { 
    list-style: none; 
    padding: 0; 
    margin: 0; 
  }
  
  .cart-item { 
    display: flex; 
    justify-content: space-between; 
    align-items: center; 
    background: white; 
    padding: 0.5rem; 
    border-radius: 0.25rem; 
    margin-bottom: 0.5rem; 
    box-shadow: 0 1px 2px rgba(0,0,0,0.05); 
  }
  
  .item-name { 
    flex: 1; 
    font-weight: 500; 
    word-break: break-word;
  }
  
  .item-controls { 
    display: flex; 
    align-items: center; 
    gap: 0.5rem; 
    margin: 0 1rem; 
    flex-shrink: 0;
  }
  
  .btn-qty { 
    background: #e4e4e7; 
    border: none; 
    width: 28px; 
    height: 28px; 
    border-radius: 50%; 
    font-weight: bold; 
    cursor: pointer; 
    display: flex; 
    justify-content: center; 
    align-items: center; 
    flex-shrink: 0;
  }
  
  .btn-qty:hover { 
    background: #d4d4d8; 
  }
  
  .qty { 
    min-width: 20px; 
    text-align: center; 
    font-weight: bold; 
  }
  
  .item-total { 
    min-width: 50px; 
    text-align: right; 
    color: #047857; 
    font-weight: bold; 
    flex-shrink: 0;
  }
  
  .gran-total { 
    display: flex; 
    justify-content: space-between; 
    margin-top: 0.5rem; 
    padding-top: 0.5rem; 
    border-top: 2px dashed #ccc; 
    font-size: 1.1rem; 
  }
  
  /* Responsive adjustments for smaller screens */
  @media (max-width: 480px) {
    .modal-backdrop {
      padding: 0.5rem;
      align-items: flex-end;
    }
    
    .modal-content {
      max-height: 85vh;
      padding: 1rem;
      border-radius: 1rem 1rem 0 0;
      margin: auto;
    }
    
    .productos-rapidos button {
      padding: 0.5rem 0.7rem;
      font-size: 0.8rem;
    }
    
    .acciones button {
      padding: 0.8rem;
      font-size: 0.95rem;
    }
    
    .carrito-resumen {
      max-height: 200px;
    }
  }
  
  /* Prevenir scroll del body cuando el modal está abierto */
  :global(body.modal-open) {
    overflow: hidden;
    position: fixed;
    width: 100%;
  }
</style>