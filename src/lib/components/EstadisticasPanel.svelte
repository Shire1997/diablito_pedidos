<script lang="ts">
  import { liveQuery } from 'dexie';
  import { db, type Order, type Expense } from '$lib/db';

  let { onCerrar } = $props<{ onCerrar: () => void }>();

  // ---------- Selección de periodo ----------
  type Periodo = 'dia' | 'semana' | 'mes' | 'anio';
  let periodo = $state<Periodo>('dia');

  const hoy = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');

  let fechaDia = $state(`${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`);
  let fechaSemana = $state(`${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`);
  let mesSeleccionado = $state(`${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}`);
  let anioSeleccionado = $state(hoy.getFullYear());

  // ---------- Rango de fechas según el periodo elegido ----------
  const rango = $derived.by(() => {
    if (periodo === 'dia') {
      const [y, m, d] = fechaDia.split('-').map(Number);
      const inicio = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
      const fin = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
      return { inicio, fin, etiqueta: `${d}/${m}/${y}` };
    }
    if (periodo === 'semana') {
      const [y, m, d] = fechaSemana.split('-').map(Number);
      const base = new Date(y, m - 1, d);
      // Lunes como inicio de semana
      const diaSemana = (base.getDay() + 6) % 7; // 0 = lunes ... 6 = domingo
      const lunes = new Date(base);
      lunes.setDate(base.getDate() - diaSemana);
      lunes.setHours(0, 0, 0, 0);
      const domingo = new Date(lunes);
      domingo.setDate(lunes.getDate() + 6);
      domingo.setHours(23, 59, 59, 999);
      return {
        inicio: lunes.getTime(),
        fin: domingo.getTime(),
        etiqueta: `${lunes.getDate()}/${lunes.getMonth() + 1} – ${domingo.getDate()}/${domingo.getMonth() + 1}`
      };
    }
    if (periodo === 'mes') {
      const [y, m] = mesSeleccionado.split('-').map(Number);
      const inicio = new Date(y, m - 1, 1, 0, 0, 0, 0).getTime();
      const fin = new Date(y, m, 0, 23, 59, 59, 999).getTime();
      return { inicio, fin, etiqueta: mesSeleccionado };
    }
    // anio
    const inicio = new Date(anioSeleccionado, 0, 1, 0, 0, 0, 0).getTime();
    const fin = new Date(anioSeleccionado, 11, 31, 23, 59, 59, 999).getTime();
    return { inicio, fin, etiqueta: String(anioSeleccionado) };
  });

  // ---------- Datos en vivo desde Dexie ----------
  let ventasEntregadas = $state<Order[]>([]);
  let gastosRegistrados = $state<Expense[]>([]);

  $effect(() => {
    const sub = liveQuery(() =>
      db.orders.where('status').equals('entregada').toArray()
    ).subscribe((val) => (ventasEntregadas = val));
    return () => sub.unsubscribe();
  });

  $effect(() => {
    const sub = liveQuery(() => db.expenses.toArray()).subscribe(
      (val) => (gastosRegistrados = val)
    );
    return () => sub.unsubscribe();
  });

  // ---------- Filtrado al rango elegido ----------
  const ventasEnRango = $derived(
    ventasEntregadas.filter((o) => o.deliveryAt >= rango.inicio && o.deliveryAt <= rango.fin)
  );
  const gastosEnRango = $derived(
    gastosRegistrados.filter((g) => g.createdAt >= rango.inicio && g.createdAt <= rango.fin)
  );

  const totalVentas = $derived(ventasEnRango.reduce((sum, o) => sum + (o.totalCost || 0), 0));
  const totalGastos = $derived(gastosEnRango.reduce((sum, g) => sum + (g.amount || 0), 0));
  const ganancia = $derived(totalVentas - totalGastos);

  // ---------- Buckets para la gráfica de barras ----------
  type Bucket = { etiqueta: string; monto: number };

  const buckets = $derived.by((): Bucket[] => {
    if (periodo === 'dia') {
      const arr: Bucket[] = Array.from({ length: 24 }, (_, h) => ({
        etiqueta: `${h}h`,
        monto: 0
      }));
      for (const o of ventasEnRango) {
        const h = new Date(o.deliveryAt).getHours();
        arr[h].monto += o.totalCost || 0;
      }
      return arr;
    }
    if (periodo === 'semana') {
      const nombres = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      const arr: Bucket[] = nombres.map((n) => ({ etiqueta: n, monto: 0 }));
      for (const o of ventasEnRango) {
        const dia = (new Date(o.deliveryAt).getDay() + 6) % 7;
        arr[dia].monto += o.totalCost || 0;
      }
      return arr;
    }
    if (periodo === 'mes') {
      const [y, m] = mesSeleccionado.split('-').map(Number);
      const dias = new Date(y, m, 0).getDate();
      const arr: Bucket[] = Array.from({ length: dias }, (_, i) => ({
        etiqueta: String(i + 1),
        monto: 0
      }));
      for (const o of ventasEnRango) {
        const d = new Date(o.deliveryAt).getDate();
        arr[d - 1].monto += o.totalCost || 0;
      }
      return arr;
    }
    // anio
    const nombres = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const arr: Bucket[] = nombres.map((n) => ({ etiqueta: n, monto: 0 }));
    for (const o of ventasEnRango) {
      const mes = new Date(o.deliveryAt).getMonth();
      arr[mes].monto += o.totalCost || 0;
    }
    return arr;
  });

  const maxBucket = $derived(Math.max(1, ...buckets.map((b) => b.monto)));

  // ---------- Distribución por método de pago (pastel) ----------
  const distribucionPago = $derived.by(() => {
    let efectivo = 0;
    let transferencia = 0;
    let sinEspecificar = 0;
    for (const o of ventasEnRango) {
      const monto = o.totalCost || 0;
      if (o.paymentMethod === 'efectivo') efectivo += monto;
      else if (o.paymentMethod === 'transferencia') transferencia += monto;
      else sinEspecificar += monto;
    }
    const total = efectivo + transferencia + sinEspecificar || 1;
    return [
      { etiqueta: 'Efectivo', valor: efectivo, pct: (efectivo / total) * 100, color: '#10b981' },
      { etiqueta: 'Transferencia', valor: transferencia, pct: (transferencia / total) * 100, color: '#3b82f6' },
      { etiqueta: 'Sin especificar', valor: sinEspecificar, pct: (sinEspecificar / total) * 100, color: '#9ca3af' }
    ].filter((s) => s.valor > 0);
  });

  // Construye los "slices" del pastel como arcos SVG
  const sliceArcosPago = $derived.by(() => {
    let anguloActual = -90; // empezamos arriba
    const cx = 60, cy = 60, r = 55;
    return distribucionPago.map((seg) => {
      const anguloInicio = anguloActual;
      const anguloFin = anguloActual + (seg.pct / 100) * 360;
      anguloActual = anguloFin;

      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(toRad(anguloInicio));
      const y1 = cy + r * Math.sin(toRad(anguloInicio));
      const x2 = cx + r * Math.cos(toRad(anguloFin));
      const y2 = cy + r * Math.sin(toRad(anguloFin));
      const largeArc = anguloFin - anguloInicio > 180 ? 1 : 0;

      const path = seg.pct >= 99.99
        ? `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy}` // círculo completo
        : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;

      return { ...seg, path };
    });
  });

  // ---------- Movimientos recientes (ventas + gastos mezclados) ----------
  type Movimiento = { fecha: number; tipo: 'venta' | 'gasto'; descripcion: string; monto: number };
  const movimientos = $derived.by((): Movimiento[] => {
    const ventas: Movimiento[] = ventasEnRango.map((o) => ({
      fecha: o.deliveryAt,
      tipo: 'venta',
      descripcion: o.clientName,
      monto: o.totalCost || 0
    }));
    const gastos: Movimiento[] = gastosEnRango.map((g) => ({
      fecha: g.createdAt,
      tipo: 'gasto',
      descripcion: `${g.description} (${g.category})`,
      monto: g.amount
    }));
    return [...ventas, ...gastos].sort((a, b) => b.fecha - a.fecha);
  });

  function formatMoneda(n: number) {
    return `$${n.toLocaleString('es-MX', { maximumFractionDigits: 0 })}`;
  }
</script>

<div class="panel">
  <div class="encabezado">
    <button class="btn-volver" onclick={onCerrar}>← Pedidos</button>
    <h2>📊 Estadísticas</h2>
  </div>

  <div class="selector-periodo">
    {#each (['dia', 'semana', 'mes', 'anio'] as const) as p}
      <button class:activo={periodo === p} onclick={() => (periodo = p)}>
        {p === 'dia' ? 'Día' : p === 'semana' ? 'Semana' : p === 'mes' ? 'Mes' : 'Año'}
      </button>
    {/each}
  </div>

  <div class="selector-fecha">
    {#if periodo === 'dia'}
      <input type="date" bind:value={fechaDia} />
    {:else if periodo === 'semana'}
      <input type="date" bind:value={fechaSemana} />
      <span class="hint">(semana Lun–Dom que contiene esa fecha)</span>
    {:else if periodo === 'mes'}
      <input type="month" bind:value={mesSeleccionado} />
    {:else}
      <select bind:value={anioSeleccionado}>
        {#each Array.from({ length: 6 }, (_, i) => hoy.getFullYear() - i) as y}
          <option value={y}>{y}</option>
        {/each}
      </select>
    {/if}
  </div>

  <div class="libro">
    <div class="tarjeta-libro venta">
      <span class="etiqueta">Ventas</span>
      <span class="monto">{formatMoneda(totalVentas)}</span>
    </div>
    <div class="tarjeta-libro gasto">
      <span class="etiqueta">Gastos</span>
      <span class="monto">{formatMoneda(totalGastos)}</span>
    </div>
    <div class="tarjeta-libro ganancia" class:negativa={ganancia < 0}>
      <span class="etiqueta">Ganancia</span>
      <span class="monto">{formatMoneda(ganancia)}</span>
    </div>
  </div>

  <h3>Ventas — {rango.etiqueta}</h3>
  <div class="grafica-barras">
    <svg viewBox="0 0 {buckets.length * 20} 120" preserveAspectRatio="none" class="svg-barras">
      {#each buckets as b, i}
        <rect
          x={i * 20 + 3}
          y={120 - (b.monto / maxBucket) * 110}
          width="14"
          height={(b.monto / maxBucket) * 110}
          fill={b.monto > 0 ? '#ea580c' : '#e5e7eb'}
        >
          <title>{b.etiqueta}: {formatMoneda(b.monto)}</title>
        </rect>
      {/each}
    </svg>
    <div class="etiquetas-eje" style="grid-template-columns: repeat({buckets.length}, 1fr);">
      {#each buckets as b, i}
        <span class="etiqueta-eje" class:oculta={periodo === 'mes' && i % 3 !== 0}>{b.etiqueta}</span>
      {/each}
    </div>
  </div>

  <h3>Métodos de pago</h3>
  {#if distribucionPago.length === 0}
    <p class="vacio">Sin ventas registradas en este periodo.</p>
  {:else}
    <div class="fila-pastel">
      <svg viewBox="0 0 120 120" class="svg-pastel">
        {#each sliceArcosPago as s}
          <path d={s.path} fill={s.color} />
        {/each}
      </svg>
      <ul class="leyenda-pastel">
        {#each distribucionPago as s}
          <li>
            <span class="punto" style="background:{s.color}"></span>
            {s.etiqueta}: {s.pct.toFixed(1)}% ({formatMoneda(s.valor)})
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  <h3>Movimientos ({rango.etiqueta})</h3>
  {#if movimientos.length === 0}
    <p class="vacio">No hay ventas ni gastos en este periodo.</p>
  {:else}
    <ul class="lista-movimientos">
      {#each movimientos as m}
        <li class={m.tipo}>
          <span class="desc">{m.descripcion}</span>
          <span class="fecha">{new Date(m.fecha).toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
          <span class="monto">{m.tipo === 'gasto' ? '-' : '+'}{formatMoneda(m.monto)}</span>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .panel { padding: 1rem; padding-bottom: 3rem; }
  .encabezado { display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem; }
  .btn-volver { background: none; border: none; font-size: 1rem; color: #ea580c; font-weight: bold; cursor: pointer; }
  h2 { margin: 0; }
  h3 { margin: 1.5rem 0 0.5rem; font-size: 1rem; color: #374151; }

  .selector-periodo { display: flex; gap: 0.4rem; margin-bottom: 0.6rem; }
  .selector-periodo button {
    flex: 1; padding: 0.5rem; border: 1px solid #d1d5db; background: white; border-radius: 6px; cursor: pointer;
  }
  .selector-periodo button.activo { background: #ea580c; color: white; border-color: #ea580c; }

  .selector-fecha { margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem; }
  .selector-fecha input, .selector-fecha select { padding: 0.4rem; border-radius: 6px; border: 1px solid #d1d5db; }
  .hint { font-size: 0.75rem; color: #6b7280; }

  .libro { display: flex; gap: 0.6rem; margin-bottom: 1rem; }
  .tarjeta-libro {
    flex: 1; padding: 0.7rem; border-radius: 8px; display: flex; flex-direction: column; gap: 2px;
    background: #f3f4f6;
  }
  .tarjeta-libro .etiqueta { font-size: 0.75rem; color: #6b7280; }
  .tarjeta-libro .monto { font-size: 1.1rem; font-weight: bold; }
  .tarjeta-libro.venta .monto { color: #10b981; }
  .tarjeta-libro.gasto .monto { color: #ef4444; }
  .tarjeta-libro.ganancia .monto { color: #1d4ed8; }
  .tarjeta-libro.ganancia.negativa .monto { color: #ef4444; }

  .grafica-barras { overflow-x: auto; }
  .svg-barras { width: 100%; height: 120px; min-width: 100%; }
  .etiquetas-eje { display: grid; font-size: 0.6rem; color: #6b7280; text-align: center; }
  .etiqueta-eje.oculta { visibility: hidden; }

  .fila-pastel { display: flex; align-items: center; gap: 1rem; }
  .svg-pastel { width: 120px; height: 120px; flex-shrink: 0; }
  .leyenda-pastel { list-style: none; padding: 0; margin: 0; font-size: 0.85rem; }
  .leyenda-pastel li { display: flex; align-items: center; gap: 0.4rem; margin-bottom: 0.3rem; }
  .punto { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }

  .vacio { color: #9ca3af; font-size: 0.9rem; }

  .lista-movimientos { list-style: none; padding: 0; margin: 0; }
  .lista-movimientos li {
    display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.5rem 0;
    border-bottom: 1px solid #f0f0f0; font-size: 0.85rem;
  }
  .lista-movimientos li .desc { flex: 1; }
  .lista-movimientos li .fecha { color: #9ca3af; font-size: 0.75rem; }
  .lista-movimientos li.venta .monto { color: #10b981; font-weight: bold; }
  .lista-movimientos li.gasto .monto { color: #ef4444; font-weight: bold; }
</style>
