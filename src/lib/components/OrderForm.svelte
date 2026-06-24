<script lang="ts">
  import { db } from '$lib/db';
  import { menuProducts } from '$lib/ordersStore';

  let { onClose, ordenEditar=null} = $props();

  let clientName = $state(ordenEditar?.clientName || '');
  let contact = $state(ordenEditar?.contact ||'');
  let location = $state(ordenEditar?.location || '');
  let observations = $state(ordenEditar?.observations || '');
  let date = $state(ordenEditar?.date || obtenerFechaPorDefecto(30));
  let total = $state(ordenEditar?.total || '0');
  
 async function guardar(){
  if(ordenEditar){
    await db.orders.update(ordenEditar.id,{
      clientName,
      contact,
      location,
      observations,
      items: $state.snapshot(cart),
      totalCost,
      status: 'creada',
      createdAt: Date.now(),
      deliveryAt: Date().getTime(),
      syncStatus: 'pending'
    })
  }
 }
 
  // Calcular hora actual + 30 minutos por defecto, ajustando la zona horaria para el input local
  function obtenerFechaPorDefecto(valorAuxiliar: number) {
    const d = new Date();
    d.setMinutes(d.getMinutes() + 30 - valorAuxiliar);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  }

  let deliveryDateStr = $state(obtenerFechaPorDefecto(0));
  let cart = $state<{ productId: string; name: string; quantity: number; price: number }[]>([]);
  let { onClose } = $props();

  function agregarAlCarrito(productId: string, name: string, price: number) {
    const itemIndex = cart.findIndex(item => item.productId === productId);
    if (itemIndex >= 0) {
      cart[itemIndex].quantity += 1;
    } else {
      cart.push({ productId, name, quantity: 1, price:price || 0 });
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
    if (!clientName || cart.length === 0) {
      alert('Falta el nombre del cliente o productos en la comanda');
      return;
    }

    const totalCost = cart.reduce((total, item) => total + (item.quantity * item.price), 0);
    
    // Convertir el string del input a un Timestamp en milisegundos
    const deliveryAtMs = new Date(deliveryDateStr).getTime();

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
      syncStatus: 'pending'
    });

    onClose();
  }
</script>

<div class="modal-backdrop">
  <div class="modal-content">
    <h2>Nueva Comanda</h2>
    
    <div class="form-group">
      <input type="text" placeholder="Nombre del Cliente" bind:value={clientName} />
      <input type="text" placeholder="Ubicación" bind:value={location} />
      <input type="tel" placeholder="Contacto" bind:value={contact} />
      <input type="text" placeholder="Observaciones" bind:value={observations} />
      
      <label class="fecha-label">
        Fecha y hora de entrega:
        <input type="datetime-local" bind:value={deliveryDateStr} />
      </label>
    </div>

    <div class="productos-rapidos">
      {#each $menuProducts as producto}
        {#if producto.enabled}
          <button onclick={() => agregarAlCarrito(producto.id, producto.name, producto.price)}>
            + {producto.name}
          </button>
        {/if}
      {/each}
    </div>

<div class="carrito-resumen">
      <h3>Resumen:</h3>
      {#if cart.length === 0}
        <p>Agrega productos a la orden...</p>
      {/if}
      <ul class="cart-list">
        {#each cart as item}
          <li class="cart-item">
            <span class="item-name">{item.name}</span>
            
            <div class="item-controls">
              <button class="btn-qty" onclick={() => disminuirCantidad(item.productId)}>-</button>
              <span class="qty">{item.quantity}</span>
              <button class="btn-qty" onclick={() => agregarAlCarrito(item.productId, item.name, item.price)}>+</button>
            </div>
            
            <span class="item-total">${item.quantity * item.price}</span>
          </li>
        {/each}
      </ul>
      
      {#if cart.length > 0}
        <div class="gran-total">
          <strong>Total:</strong>
          <strong>${cart.reduce((total, item) => total + (item.quantity * item.price), 0)}</strong>
        </div>
      {/if}
    </div>

    <div class="acciones">
      <button class="btn-cancelar" onclick={onClose}>Cancelar</button>
      <button class="btn-guardar" onclick={guardarComanda}>Enviar a Cocina</button>
    </div>
  </div>
</div>

<style>
  /* Mantén los estilos anteriores y agrega esto: */
  .fecha-label {
    display: block;
    font-weight: bold;
    margin-top: 0.5rem;
    font-size: 0.9rem;
    color: #555;
  }
  
  /* Todo lo demás de OrderForm.svelte sigue igual */
  .modal-backdrop { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; justify-content: center; align-items: flex-end; z-index: 100; }
  .modal-content { background: white; width: 100%; max-width: 600px; padding: 1.5rem; border-radius: 1rem 1rem 0 0; box-shadow: 0 -4px 10px rgba(0,0,0,0.1); }
  .form-group input { width: 100%; padding: 0.8rem; margin-bottom: 0.5rem; border: 1px solid #ccc; border-radius: 0.5rem; box-sizing: border-box; }
  .productos-rapidos { display: flex; gap: 0.5rem; margin: 1rem 0; overflow-x: auto; }
  .productos-rapidos button { background: #fef08a; border: none; padding: 0.8rem; border-radius: 0.5rem; font-weight: bold; flex-shrink: 0; }
  .carrito-resumen { background: #f4f4f5; padding: 1rem; border-radius: 0.5rem; margin-bottom: 1rem; }
  .acciones { display: flex; justify-content: space-between; gap: 1rem; }
  .acciones button { flex: 1; padding: 1rem; border: none; border-radius: 0.5rem; font-weight: bold; font-size: 1rem; }
  .btn-cancelar { background: #e4e4e7; color: #333; }
  .btn-guardar { background: #dc2626; color: white; }

.modal-content {
    background: white;
    width: 100%;
    max-width: 600px;
    padding: 1.5rem;
    border-radius: 1rem 1rem 0 0;
    box-shadow: 0 -4px 10px rgba(0,0,0,0.1);
    /* NUEVO: Limitamos la altura máxima del modal a un 90% de la pantalla */
    max-height: 90vh; 
    /* NUEVO: Si el contenido general sobrepasa, permite scrollear */
    overflow-y: auto; 
  }

  .carrito-resumen {
    background: #f4f4f5;
    padding: 1rem;
    border-radius: 0.5rem;
    margin-bottom: 1rem;
    /* NUEVO: El carrito no crecerá más de 150px, en su lugar mostrará una barra de scroll */
    max-height: 150px; 
    overflow-y: auto; 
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
  }

  .item-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0 1rem;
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
    color: #047857; /* Verde oscuro para el dinero */
    font-weight: bold;
  }

  .gran-total {
    display: flex;
    justify-content: space-between;
    margin-top: 1rem;
    padding-top: 0.5rem;
    border-top: 2px dashed #ccc;
    font-size: 1.2rem;
  }
  
</style>