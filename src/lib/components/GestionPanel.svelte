<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db, type InventoryItem, type Expense, type TaskItem } from '$lib/db';

  let { onCerrar } = $props<{ onCerrar: () => void }>();

  type Tab = 'inventario' | 'gastos' | 'tareas';
  let tabActiva = $state<Tab>('inventario');

  // ================= INVENTARIO =================
  let items = $state<InventoryItem[]>([]);
  $effect(() => {
    const sub = liveQuery(() => db.inventoryItems.orderBy('name').toArray()).subscribe(
      (val) => (items = val)
    );
    return () => sub.unsubscribe();
  });

  let nuevoNombre = $state('');
  let nuevaUnidad = $state('pza');
  let nuevoStock = $state(0);
  let nuevoMinimo = $state(0);

  // 🔢 Cantidad a sumar/restar por cada producto (editable, admite
  // decimales: ej. 0.5 para "medio kilo"). Por default es 1.
  let ajustePorItem = $state<Record<number, number>>({});
  function obtenerAjuste(id: number | undefined): number {
    if (id === undefined) return 1;
    return ajustePorItem[id] ?? 1;
  }
  function fijarAjuste(id: number | undefined, valor: string) {
    if (id === undefined) return;
    const n = parseFloat(valor);
    ajustePorItem[id] = Number.isFinite(n) ? n : 0;
  }

  function formatCantidad(n: number) {
    // Redondea a 3 decimales y quita ceros sobrantes (0.500 -> 0.5, 2.000 -> 2)
    return Number(n.toFixed(3)).toString();
  }

  async function agregarItem() {
    if (!nuevoNombre.trim()) return;
    await db.inventoryItems.add({
      name: nuevoNombre.trim(),
      unit: nuevaUnidad,
      stock: nuevoStock,
      minStock: nuevoMinimo,
      updatedAt: Date.now()
    });
    nuevoNombre = '';
    nuevoStock = 0;
    nuevoMinimo = 0;
  }

  async function ajustarStock(item: InventoryItem, delta: number) {
    if (item.id === undefined) return;
    // Redondeamos a 3 decimales para evitar residuos de coma flotante
    // (ej. 0.1 + 0.2 = 0.30000000000000004).
    const nuevoValor = Math.round(Math.max(0, item.stock + delta) * 1000) / 1000;
    await db.inventoryItems.update(item.id, {
      stock: nuevoValor,
      updatedAt: Date.now()
    });
  }

  async function eliminarItem(id: number | undefined) {
    if (id === undefined) return;
    if (confirm('¿Eliminar este producto del inventario?')) {
      await db.inventoryItems.delete(id);
    }
  }

  // ================= GASTOS =================
  let gastos = $state<Expense[]>([]);
  $effect(() => {
    const sub = liveQuery(() =>
      db.expenses.orderBy('createdAt').reverse().toArray()
    ).subscribe((val) => (gastos = val));
    return () => sub.unsubscribe();
  });

  const hoyISO = (() => {
    const h = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${h.getFullYear()}-${pad(h.getMonth() + 1)}-${pad(h.getDate())}`;
  })();

  let descGasto = $state('');
  let montoGasto = $state<number | null>(null);
  let categoriaGasto = $state('Insumos');
  let fechaGasto = $state(hoyISO);

  const categoriasGasto = ['Insumos', 'Renta', 'Servicios', 'Sueldos', 'Transporte', 'Otro'];

  async function agregarGasto() {
    if (!descGasto.trim() || !montoGasto || montoGasto <= 0) return;
    const [y, m, d] = fechaGasto.split('-').map(Number);
    await db.expenses.add({
      description: descGasto.trim(),
      amount: montoGasto,
      category: categoriaGasto,
      createdAt: new Date(y, m - 1, d, 12, 0, 0).getTime()
    });
    descGasto = '';
    montoGasto = null;
  }

  async function eliminarGasto(id: number | undefined) {
    if (id === undefined) return;
    await db.expenses.delete(id);
  }

  // ================= TAREAS =================
  let tareas = $state<TaskItem[]>([]);
  $effect(() => {
    const sub = liveQuery(() =>
      db.tasks.orderBy('createdAt').reverse().toArray()
    ).subscribe((val) => (tareas = val));
    return () => sub.unsubscribe();
  });

  let nuevaTarea = $state('');

  async function agregarTarea() {
    if (!nuevaTarea.trim()) return;
    await db.tasks.add({ text: nuevaTarea.trim(), done: false, createdAt: Date.now() });
    nuevaTarea = '';
  }

  async function toggleTarea(t: TaskItem) {
    if (t.id === undefined) return;
    await db.tasks.update(t.id, { done: !t.done });
  }

  async function eliminarTarea(id: number | undefined) {
    if (id === undefined) return;
    await db.tasks.delete(id);
  }

  function formatMoneda(n: number) {
    return `$${n.toLocaleString('es-MX', { maximumFractionDigits: 0 })}`;
  }
</script>

<div class="panel">
  <div class="encabezado">
    <h2>🗂️ Gestión</h2>
    <button class="btn-volver" onclick={onCerrar}>Pedidos →</button>
  </div>

  <div class="tabs">
    <button class:activo={tabActiva === 'inventario'} onclick={() => (tabActiva = 'inventario')}>📦 Inventario</button>
    <button class:activo={tabActiva === 'gastos'} onclick={() => (tabActiva = 'gastos')}>💸 Gastos</button>
    <button class:activo={tabActiva === 'tareas'} onclick={() => (tabActiva = 'tareas')}>✅ Tareas</button>
  </div>

  {#if tabActiva === 'inventario'}
    <div class="seccion">
      <form class="form-inline" onsubmit={(e) => { e.preventDefault(); agregarItem(); }}>
        <input placeholder="Nombre (ej. Pan, Carne...)" bind:value={nuevoNombre} />
        <input placeholder="Unidad" style="width: 4rem;" bind:value={nuevaUnidad} />
        <input type="number" step="any" placeholder="Stock" style="width: 5rem;" bind:value={nuevoStock} />
        <input type="number" step="any" placeholder="Mínimo" style="width: 5rem;" bind:value={nuevoMinimo} />
        <button type="submit">➕</button>
      </form>

      {#if items.length === 0}
        <p class="vacio">Aún no agregas productos al inventario.</p>
      {:else}
        <ul class="lista-inventario">
          {#each items as item (item.id)}
            <li class:bajo={item.stock <= item.minStock}>
              <div class="info">
                <strong>{item.name}</strong>
                <span class="detalle">{formatCantidad(item.stock)} {item.unit} {item.stock <= item.minStock ? '⚠️ stock bajo' : ''}</span>
              </div>
              <div class="acciones">
                <button onclick={() => ajustarStock(item, -obtenerAjuste(item.id))}>-</button>
                <input
                  class="input-ajuste"
                  type="number"
                  step="any"
                  title="Cantidad a sumar/restar (admite decimales, ej. 0.5)"
                  value={obtenerAjuste(item.id)}
                  oninput={(e) => fijarAjuste(item.id, (e.target as HTMLInputElement).value)}
                />
                <button onclick={() => ajustarStock(item, obtenerAjuste(item.id))}>+</button>
                <button class="borrar" onclick={() => eliminarItem(item.id)}>🗑️</button>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {:else if tabActiva === 'gastos'}
    <div class="seccion">
      <form class="form-gasto" onsubmit={(e) => { e.preventDefault(); agregarGasto(); }}>
        <input placeholder="Descripción" bind:value={descGasto} />
        <div class="fila">
          <input type="number" placeholder="Monto" bind:value={montoGasto} />
          <select bind:value={categoriaGasto}>
            {#each categoriasGasto as c}
              <option value={c}>{c}</option>
            {/each}
          </select>
          <input type="date" bind:value={fechaGasto} />
        </div>
        <button type="submit">➕ Agregar gasto</button>
      </form>

      {#if gastos.length === 0}
        <p class="vacio">Aún no registras gastos.</p>
      {:else}
        <ul class="lista-gastos">
          {#each gastos as g (g.id)}
            <li>
              <div class="info">
                <strong>{g.description}</strong>
                <span class="detalle">{g.category} · {new Date(g.createdAt).toLocaleDateString('es-MX')}</span>
              </div>
              <div class="acciones">
                <span class="monto">{formatMoneda(g.amount)}</span>
                <button class="borrar" onclick={() => eliminarGasto(g.id)}>🗑️</button>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {:else}
    <div class="seccion">
      <form class="form-inline" onsubmit={(e) => { e.preventDefault(); agregarTarea(); }}>
        <input placeholder="Nueva tarea..." bind:value={nuevaTarea} />
        <button type="submit">➕</button>
      </form>

      {#if tareas.length === 0}
        <p class="vacio">No hay tareas pendientes.</p>
      {:else}
        <ul class="lista-tareas">
          {#each tareas as t (t.id)}
            <li class:hecha={t.done}>
              <label>
                <input type="checkbox" checked={t.done} onchange={() => toggleTarea(t)} />
                <span>{t.text}</span>
              </label>
              <button class="borrar" onclick={() => eliminarTarea(t.id)}>🗑️</button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>

<style>
  .panel { padding: 1rem; padding-bottom: 3rem; }
  .encabezado { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
  .btn-volver { background: none; border: none; font-size: 1rem; color: #ea580c; font-weight: bold; cursor: pointer; }
  h2 { margin: 0; }

  .tabs { display: flex; gap: 0.4rem; margin-bottom: 1rem; }
  .tabs button { flex: 1; padding: 0.5rem; border: 1px solid #d1d5db; background: white; border-radius: 6px; cursor: pointer; }
  .tabs button.activo { background: #1e293b; color: white; border-color: #1e293b; }

  .form-inline { display: flex; gap: 0.4rem; margin-bottom: 1rem; flex-wrap: wrap; }
  .form-inline input { flex: 1; min-width: 3rem; padding: 0.4rem; border-radius: 6px; border: 1px solid #d1d5db; }
  .form-inline button { padding: 0.4rem 0.8rem; border-radius: 6px; border: none; background: #ea580c; color: white; cursor: pointer; }

  .form-gasto { display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem; }
  .form-gasto input, .form-gasto select { padding: 0.4rem; border-radius: 6px; border: 1px solid #d1d5db; }
  .form-gasto .fila { display: flex; gap: 0.4rem; }
  .form-gasto .fila input[type="number"] { width: 5rem; }
  .form-gasto button { padding: 0.5rem; border-radius: 6px; border: none; background: #ea580c; color: white; cursor: pointer; }

  .vacio { color: #9ca3af; font-size: 0.9rem; }

  .lista-inventario, .lista-gastos, .lista-tareas { list-style: none; padding: 0; margin: 0; }
  .lista-inventario li, .lista-gastos li, .lista-tareas li {
    display: flex; justify-content: space-between; align-items: center; gap: 0.5rem;
    padding: 0.6rem 0; border-bottom: 1px solid #f0f0f0;
  }
  .lista-inventario li.bajo { background: #fef2f2; }
  .info { display: flex; flex-direction: column; }
  .detalle { font-size: 0.75rem; color: #6b7280; }
  .acciones { display: flex; gap: 0.3rem; align-items: center; }
  .acciones button { padding: 0.2rem 0.5rem; border-radius: 4px; border: 1px solid #d1d5db; background: white; cursor: pointer; }
  .input-ajuste {
    width: 3.4rem; text-align: center; padding: 0.2rem; border-radius: 4px; border: 1px solid #d1d5db;
  }
  .borrar { border-color: #fecaca !important; color: #ef4444; }
  .monto { font-weight: bold; color: #ef4444; }

  .lista-tareas li.hecha span { text-decoration: line-through; color: #9ca3af; }
  .lista-tareas label { display: flex; align-items: center; gap: 0.5rem; flex: 1; }
</style>