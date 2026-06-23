<script lang="ts">
  import { db } from '$lib/db';
  import { menuProducts } from '$lib/ordersStore';

  let newId = $state('');
  let newName = $state('');
  let newPrice = $state(50);
  async function agregarProducto() {
    if (!newId || !newName || newPrice < 0) return;
    
    // Convertimos el ID a minúsculas sin espacios para mantener la consistencia
    const idLimpio = newId.toLowerCase().trim().replace(/\s+/g, '-');

    try {
      await db.filterProducts.add({ id: idLimpio, name: newName, enabled: true, price: newPrice });
      newId = '';
      newName = '';
      newPrice = 50;
    } catch (e) {
      alert('Error: Asegúrate de que el ID sea único.');
    }
  }

  async function toggleHabilitado(id: string, currentStatus: boolean) {
    await db.filterProducts.update(id, { enabled: !currentStatus });
  }

  async function eliminarProducto(id: string) {
    if (confirm('¿Seguro que deseas eliminar este producto?')) {
      await db.filterProducts.delete(id);
    }
  }

  // Actualizar el precio en el menú y propagar el cambio a las órdenes activas
  async function actualizarPrecio(id: string, nuevoPrecio: number) {
    if (nuevoPrecio < 0) return;

    // 1. Actualizamos el precio del producto en la tabla de menú
    await db.filterProducts.update(id, { price: nuevoPrecio });

    // 2. Buscamos todas las órdenes que sigan activas (en cocina o por entregar)
    // Usamos el índice 'status' de Dexie para que sea una búsqueda ultra rápida
    const ordenesActivas = await db.orders
      .where('status')
      .anyOf(['creada', 'lista'])
      .toArray();

    // 3. Recorremos cada orden para ver si contiene el producto modificado
    for (const orden of ordenesActivas) {
      let tieneElProducto = false;

      // Mapeamos los items actualizando el precio del producto correspondiente
      orden.items = orden.items.map(item => {
        if (item.productId === id) {
          item.price = nuevoPrecio;
          tieneElProducto = true;
        }
        return item;
      });

      // Si la orden contenía el producto, recalculamos su totalCost y la guardamos
      if (tieneElProducto && orden.id) {
        const nuevoTotal = orden.items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
        
        await db.orders.update(orden.id, {
          items: orden.items,
          totalCost: nuevoTotal
        });
      }
    }
  }
</script>

<div class="menu-admin">
  <div class="header">
    <h1>Gestión de Menú</h1>
    <a href="/" class="btn-volver">← Volver al Tablero</a>
  </div>

  <div class="card-agregar">
    <h3>Agregar Nuevo Producto</h3>
    <input type="text" placeholder="ID (ej: refresco-cola)" bind:value={newId} />
    <input type="text" placeholder="Nombre Público (ej: Refresco de Cola)" bind:value={newName} />
    <input type="number" placeholder="Precio" bind:value={newPrice} min="0" />
    <button on:click={agregarProducto}>Guardar Producto</button>
  </div>

  <div class="lista-productos">
    <h3>Productos Registrados</h3>
    {#each $menuProducts as prod}
      <div class="producto-item">
        <div class="info">
          <strong>{prod.name}</strong>
          <span class="badge">{prod.id}</span>
        </div>

       <div class="precio-edit">
        <span>$</span>
        <input 
        type="number"
        value={prod.price || 0}
        on:change={(e) => actualizarPrecio(prod.id, Number(e.currentTarget.value))}
        min="0"
        />
       </div>
        
        <div class="controles">
          <button 
            class="btn-toggle {prod.enabled ? 'on' : 'off'}" 
            on:click={() => toggleHabilitado(prod.id, prod.enabled)}>
            {prod.enabled ? 'Habilitado' : 'Oculto'}
          </button>
          <button class="btn-eliminar" on:click={() => eliminarProducto(prod.id)}>🗑️</button>
        </div>
      </div>
    {/each}
  </div>
</div>

<style>
  /* Mismos estilos, agregamos solo la clase nueva para el precio */
  .menu-admin { padding: 1rem; }
  .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem; }
  h1 { margin: 0; font-size: 1.5rem; }
  .btn-volver { text-decoration: none; color: #dc2626; font-weight: bold; }
  
  .card-agregar { background: white; padding: 1rem; border-radius: 0.5rem; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 2rem; }
  .card-agregar input { width: 100%; padding: 0.8rem; margin-bottom: 0.5rem; border: 1px solid #ccc; border-radius: 0.5rem; box-sizing: border-box; }
  .card-agregar button { width: 100%; background: #111827; color: white; padding: 0.8rem; border: none; border-radius: 0.5rem; font-weight: bold; cursor: pointer; }

  .producto-item { background: white; padding: 1rem; border-radius: 0.5rem; margin-bottom: 0.5rem; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 1px 3px rgba(0,0,0,0.1); flex-wrap: wrap; gap: 0.5rem; }
  .info { display: flex; flex-direction: column; flex: 1; min-width: 120px; }
  .badge { font-size: 0.8rem; color: #666; font-family: monospace; }
  
  .precio-edit { display: flex; align-items: center; gap: 0.2rem; }
  .precio-edit input { width: 60px; padding: 0.4rem; border: 1px solid #ccc; border-radius: 0.25rem; text-align: right; }

  .controles { display: flex; gap: 0.5rem; }
  .btn-toggle { padding: 0.5rem; border: none; border-radius: 0.25rem; font-weight: bold; cursor: pointer; color: white; }
  .btn-toggle.on { background: #16a34a; }
  .btn-toggle.off { background: #9ca3af; }
  .btn-eliminar { background: transparent; border: none; font-size: 1.2rem; cursor: pointer; }
</style>