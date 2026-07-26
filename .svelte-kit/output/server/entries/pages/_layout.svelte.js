import "../../chunks/index-server.js";
import { C as clsx, S as attr, c as stringify, i as ensure_array_like, l as unsubscribe_stores, n as attr_style, r as derived, s as store_get, t as attr_class, w as escape_html } from "../../chunks/server.js";
import { n as registrarDisparadorSync, t as db } from "../../chunks/db.js";
import { i as orderFormState, t as cerrarFormularioOrden } from "../../chunks/ordersStore.js";
import "dexie";
import PocketBase, { ClientResponseError } from "pocketbase";
//#region src/lib/sync.ts
var pb = new PocketBase("http://100.111.252.75:8090");
var estaProcesando = false;
async function procesarColaSincronizacion() {
	if (estaProcesando || !navigator.onLine) return;
	estaProcesando = true;
	try {
		const tarea = await db.syncQueue.orderBy("id").first();
		if (!tarea) {
			estaProcesando = false;
			return;
		}
		const { id: taskId, orderId } = tarea;
		const order = await db.orders.get(orderId);
		if (!order) {
			await db.syncQueue.delete(taskId);
			estaProcesando = false;
			setTimeout(procesarColaSincronizacion, 10);
			return;
		}
		const datosParaNube = {
			clientName: order.clientName,
			contact: order.contact,
			ubication: order.location,
			items: order.items,
			totalCost: order.totalCost,
			status: order.status,
			observations: order.observations,
			deliveryAt: order.deliveryAt ?? null,
			createdAt: order.createdAt ?? Date.now(),
			position: order.position ?? 0,
			paymentMethod: order.paymentMethod ?? null,
			cashReceived: order.cashReceived ?? null,
			cashChange: order.cashChange ?? null
		};
		let record;
		if (order.pocketbaseId) {
			record = await pb.collection("orders").update(order.pocketbaseId, datosParaNube);
			console.log(`🔄 [Cola] Orden #${orderId} sincronizada (Update) en la nube.`);
		} else {
			record = await pb.collection("orders").create(datosParaNube);
			console.log(`✅ [Cola] Orden #${orderId} sincronizada (Create) en la nube.`);
		}
		const serverTimestamp = new Date(record.updated).getTime();
		await db.transaction("rw", db.orders, async (tx) => {
			tx.source = "sync";
			await db.orders.update(orderId, {
				pocketbaseId: record.id,
				syncStatus: "synced",
				updatedAt: serverTimestamp
			});
		});
		await db.syncQueue.delete(taskId);
		estaProcesando = false;
		setTimeout(procesarColaSincronizacion, 10);
	} catch (error) {
		estaProcesando = false;
		console.error("🚨 [Cola] Error crítico procesando tarea de sincronización:", error);
		if (error instanceof ClientResponseError && error.status >= 400 && error.status < 500) {
			console.error("❌ Datos rechazados por validación. Eliminando tarea corrupta:", error.data);
			const tareaFallida = await db.syncQueue.orderBy("id").first();
			if (tareaFallida) await db.syncQueue.delete(tareaFallida.id);
			setTimeout(procesarColaSincronizacion, 10);
		} else console.warn("📶 Error de red. La cola reintentará cuando la conexión se estabilice.");
	}
}
async function sincronizarPendientesOffline() {
	if (!navigator.onLine) return;
	procesarColaSincronizacion();
}
registrarDisparadorSync(procesarColaSincronizacion);
if (typeof window !== "undefined") window.addEventListener("online", sincronizarPendientesOffline);
//#endregion
//#region src/lib/components/EstadisticasPanel.svelte
function EstadisticasPanel($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { onCerrar } = $$props;
		let periodo = "dia";
		const hoy = /* @__PURE__ */ new Date();
		const pad = (n) => String(n).padStart(2, "0");
		let fechaDia = `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`;
		`${hoy.getFullYear()}${pad(hoy.getMonth() + 1)}${pad(hoy.getDate())}`;
		`${hoy.getFullYear()}${pad(hoy.getMonth() + 1)}`;
		let anioSeleccionado = hoy.getFullYear();
		const rango = derived(() => {
			{
				const [y, m, d] = fechaDia.split("-").map(Number);
				return {
					inicio: new Date(y, m - 1, d, 0, 0, 0, 0).getTime(),
					fin: new Date(y, m - 1, d, 23, 59, 59, 999).getTime(),
					etiqueta: `${d}/${m}/${y}`
				};
			}
			return {
				inicio: new Date(anioSeleccionado, 0, 1, 0, 0, 0, 0).getTime(),
				fin: new Date(anioSeleccionado, 11, 31, 23, 59, 59, 999).getTime(),
				etiqueta: String(anioSeleccionado)
			};
		});
		let ventasEntregadas = [];
		let gastosRegistrados = [];
		const ventasEnRango = derived(() => ventasEntregadas.filter((o) => o.deliveryAt >= rango().inicio && o.deliveryAt <= rango().fin));
		const gastosEnRango = derived(() => gastosRegistrados.filter((g) => g.createdAt >= rango().inicio && g.createdAt <= rango().fin));
		const totalVentas = derived(() => ventasEnRango().reduce((sum, o) => sum + (o.totalCost || 0), 0));
		const totalGastos = derived(() => gastosEnRango().reduce((sum, g) => sum + (g.amount || 0), 0));
		const ganancia = derived(() => totalVentas() - totalGastos());
		const buckets = derived(() => {
			{
				const arr = Array.from({ length: 24 }, (_, h) => ({
					etiqueta: `${h}h`,
					monto: 0
				}));
				for (const o of ventasEnRango()) {
					const h = new Date(o.deliveryAt).getHours();
					arr[h].monto += o.totalCost || 0;
				}
				return arr;
			}
			const arr = [
				"Ene",
				"Feb",
				"Mar",
				"Abr",
				"May",
				"Jun",
				"Jul",
				"Ago",
				"Sep",
				"Oct",
				"Nov",
				"Dic"
			].map((n) => ({
				etiqueta: n,
				monto: 0
			}));
			for (const o of ventasEnRango()) {
				const mes = new Date(o.deliveryAt).getMonth();
				arr[mes].monto += o.totalCost || 0;
			}
			return arr;
		});
		const maxBucket = derived(() => Math.max(1, ...buckets().map((b) => b.monto)));
		const distribucionPago = derived(() => {
			let efectivo = 0;
			let transferencia = 0;
			let sinEspecificar = 0;
			for (const o of ventasEnRango()) {
				const monto = o.totalCost || 0;
				if (o.paymentMethod === "efectivo") efectivo += monto;
				else if (o.paymentMethod === "transferencia") transferencia += monto;
				else sinEspecificar += monto;
			}
			const total = efectivo + transferencia + sinEspecificar || 1;
			return [
				{
					etiqueta: "Efectivo",
					valor: efectivo,
					pct: efectivo / total * 100,
					color: "#10b981"
				},
				{
					etiqueta: "Transferencia",
					valor: transferencia,
					pct: transferencia / total * 100,
					color: "#3b82f6"
				},
				{
					etiqueta: "Sin especificar",
					valor: sinEspecificar,
					pct: sinEspecificar / total * 100,
					color: "#9ca3af"
				}
			].filter((s) => s.valor > 0);
		});
		const sliceArcosPago = derived(() => {
			let anguloActual = -90;
			const cx = 60, cy = 60, r = 55;
			return distribucionPago().map((seg) => {
				const anguloInicio = anguloActual;
				const anguloFin = anguloActual + seg.pct / 100 * 360;
				anguloActual = anguloFin;
				const toRad = (deg) => deg * Math.PI / 180;
				const x1 = cx + r * Math.cos(toRad(anguloInicio));
				const y1 = cy + r * Math.sin(toRad(anguloInicio));
				const x2 = cx + r * Math.cos(toRad(anguloFin));
				const y2 = cy + r * Math.sin(toRad(anguloFin));
				const largeArc = anguloFin - anguloInicio > 180 ? 1 : 0;
				const path = seg.pct >= 99.99 ? `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 115 ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy}` : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
				return {
					...seg,
					path
				};
			});
		});
		const movimientos = derived(() => {
			const ventas = ventasEnRango().map((o) => ({
				fecha: o.deliveryAt,
				tipo: "venta",
				descripcion: o.clientName,
				monto: o.totalCost || 0
			}));
			const gastos = gastosEnRango().map((g) => ({
				fecha: g.createdAt,
				tipo: "gasto",
				descripcion: `${g.description} (${g.category})`,
				monto: g.amount
			}));
			return [...ventas, ...gastos].sort((a, b) => b.fecha - a.fecha);
		});
		function formatMoneda(n) {
			return `$${n.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`;
		}
		$$renderer.push(`<div class="panel svelte-1mdtg1b"><div class="encabezado svelte-1mdtg1b"><button class="btn-volver svelte-1mdtg1b">← Pedidos</button> <h2 class="svelte-1mdtg1b">📊 Estadísticas</h2></div> <div class="selector-periodo svelte-1mdtg1b"><!--[-->`);
		const each_array = ensure_array_like([
			"dia",
			"semana",
			"mes",
			"anio"
		]);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let p = each_array[$$index];
			$$renderer.push(`<button${attr_class("svelte-1mdtg1b", void 0, { "activo": periodo === p })}>${escape_html(p === "dia" ? "Día" : p === "semana" ? "Semana" : p === "mes" ? "Mes" : "Año")}</button>`);
		}
		$$renderer.push(`<!--]--></div> <div class="selector-fecha svelte-1mdtg1b">`);
		$$renderer.push("<!--[0-->");
		$$renderer.push(`<input type="date"${attr("value", fechaDia)} class="svelte-1mdtg1b"/>`);
		$$renderer.push(`<!--]--></div> <div class="libro svelte-1mdtg1b"><div class="tarjeta-libro venta svelte-1mdtg1b"><span class="etiqueta svelte-1mdtg1b">Ventas</span> <span class="monto svelte-1mdtg1b">${escape_html(formatMoneda(totalVentas()))}</span></div> <div class="tarjeta-libro gasto svelte-1mdtg1b"><span class="etiqueta svelte-1mdtg1b">Gastos</span> <span class="monto svelte-1mdtg1b">${escape_html(formatMoneda(totalGastos()))}</span></div> <div${attr_class("tarjeta-libro ganancia svelte-1mdtg1b", void 0, { "negativa": ganancia() < 0 })}><span class="etiqueta svelte-1mdtg1b">Ganancia</span> <span class="monto svelte-1mdtg1b">${escape_html(formatMoneda(ganancia()))}</span></div></div> <h3 class="svelte-1mdtg1b">Ventas — ${escape_html(rango().etiqueta)}</h3> <div class="grafica-barras svelte-1mdtg1b"><svg${attr("viewBox", `0 0 ${stringify(buckets().length * 20)} 120`)} preserveAspectRatio="none" class="svg-barras svelte-1mdtg1b"><!--[-->`);
		const each_array_2 = ensure_array_like(buckets());
		for (let i = 0, $$length = each_array_2.length; i < $$length; i++) {
			let b = each_array_2[i];
			$$renderer.push(`<rect${attr("x", i * 20 + 3)}${attr("y", 120 - b.monto / maxBucket() * 110)} width="14"${attr("height", b.monto / maxBucket() * 110)}${attr("fill", b.monto > 0 ? "#ea580c" : "#e5e7eb")}><title>${escape_html(b.etiqueta)}: ${escape_html(formatMoneda(b.monto))}</title></rect>`);
		}
		$$renderer.push(`<!--]--></svg> <div class="etiquetas-eje svelte-1mdtg1b"${attr_style(`grid-template-columns: repeat(${stringify(buckets().length)}, 1fr);`)}><!--[-->`);
		const each_array_3 = ensure_array_like(buckets());
		for (let i = 0, $$length = each_array_3.length; i < $$length; i++) {
			let b = each_array_3[i];
			$$renderer.push(`<span${attr_class("etiqueta-eje svelte-1mdtg1b", void 0, { "oculta": false })}>${escape_html(b.etiqueta)}</span>`);
		}
		$$renderer.push(`<!--]--></div></div> <h3 class="svelte-1mdtg1b">Métodos de pago</h3> `);
		if (distribucionPago().length === 0) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<p class="vacio svelte-1mdtg1b">Sin ventas registradas en este periodo.</p>`);
		} else {
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<div class="fila-pastel svelte-1mdtg1b"><svg viewBox="0 0 120 120" class="svg-pastel svelte-1mdtg1b"><!--[-->`);
			const each_array_4 = ensure_array_like(sliceArcosPago());
			for (let $$index_4 = 0, $$length = each_array_4.length; $$index_4 < $$length; $$index_4++) {
				let s = each_array_4[$$index_4];
				$$renderer.push(`<path${attr("d", s.path)}${attr("fill", s.color)}></path>`);
			}
			$$renderer.push(`<!--]--></svg> <ul class="leyenda-pastel svelte-1mdtg1b"><!--[-->`);
			const each_array_5 = ensure_array_like(distribucionPago());
			for (let $$index_5 = 0, $$length = each_array_5.length; $$index_5 < $$length; $$index_5++) {
				let s = each_array_5[$$index_5];
				$$renderer.push(`<li class="svelte-1mdtg1b"><span class="punto svelte-1mdtg1b"${attr_style(`background:${stringify(s.color)}`)}></span> ${escape_html(s.etiqueta)}: ${escape_html(s.pct.toFixed(1))}% (${escape_html(formatMoneda(s.valor))})</li>`);
			}
			$$renderer.push(`<!--]--></ul></div>`);
		}
		$$renderer.push(`<!--]--> <h3 class="svelte-1mdtg1b">Movimientos (${escape_html(rango().etiqueta)})</h3> `);
		if (movimientos().length === 0) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<p class="vacio svelte-1mdtg1b">No hay ventas ni gastos en este periodo.</p>`);
		} else {
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<ul class="lista-movimientos svelte-1mdtg1b"><!--[-->`);
			const each_array_6 = ensure_array_like(movimientos());
			for (let $$index_6 = 0, $$length = each_array_6.length; $$index_6 < $$length; $$index_6++) {
				let m = each_array_6[$$index_6];
				$$renderer.push(`<li${attr_class(clsx(m.tipo), "svelte-1mdtg1b")}><span class="desc svelte-1mdtg1b">${escape_html(m.descripcion)}</span> <span class="fecha svelte-1mdtg1b">${escape_html(new Date(m.fecha).toLocaleString("es-MX", {
					day: "2-digit",
					month: "2-digit",
					hour: "2-digit",
					minute: "2-digit"
				}))}</span> <span class="monto svelte-1mdtg1b">${escape_html(m.tipo === "gasto" ? "-" : "+")}${escape_html(formatMoneda(m.monto))}</span></li>`);
			}
			$$renderer.push(`<!--]--></ul>`);
		}
		$$renderer.push(`<!--]--></div>`);
	});
}
//#endregion
//#region src/lib/components/GestionPanel.svelte
function GestionPanel($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { onCerrar } = $$props;
		let items = [];
		let nuevoNombre = "";
		let nuevaUnidad = "pza";
		let nuevoStock = 0;
		let nuevoMinimo = 0;
		let ajustePorItem = {};
		function obtenerAjuste(id) {
			if (id === void 0) return 1;
			return ajustePorItem[id] ?? 1;
		}
		function formatCantidad(n) {
			return Number(n.toFixed(3)).toString();
		}
		(() => {
			const h = /* @__PURE__ */ new Date();
			const pad = (n) => String(n).padStart(2, "0");
			return `${h.getFullYear()}-${pad(h.getMonth() + 1)}-${pad(h.getDate())}`;
		})();
		$$renderer.push(`<div class="panel svelte-udkuu5"><div class="encabezado svelte-udkuu5"><h2 class="svelte-udkuu5">🗂️ Gestión</h2> <button class="btn-volver svelte-udkuu5">Pedidos →</button></div> <div class="tabs svelte-udkuu5"><button${attr_class("svelte-udkuu5", void 0, { "activo": true })}>📦 Inventario</button> <button${attr_class("svelte-udkuu5", void 0, { "activo": false })}>💸 Gastos</button> <button${attr_class("svelte-udkuu5", void 0, { "activo": false })}>✅ Tareas</button></div> `);
		$$renderer.push("<!--[0-->");
		$$renderer.push(`<div class="seccion"><form class="form-inline svelte-udkuu5"><input placeholder="Nombre (ej. Pan, Carne...)"${attr("value", nuevoNombre)} class="svelte-udkuu5"/> <input placeholder="Unidad" style="width: 4rem;"${attr("value", nuevaUnidad)} class="svelte-udkuu5"/> <input type="number" step="any" placeholder="Stock" style="width: 5rem;"${attr("value", nuevoStock)} class="svelte-udkuu5"/> <input type="number" step="any" placeholder="Mínimo" style="width: 5rem;"${attr("value", nuevoMinimo)} class="svelte-udkuu5"/> <button type="submit" class="svelte-udkuu5">➕</button></form> `);
		if (items.length === 0) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<p class="vacio svelte-udkuu5">Aún no agregas productos al inventario.</p>`);
		} else {
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<ul class="lista-inventario svelte-udkuu5"><!--[-->`);
			const each_array = ensure_array_like(items);
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let item = each_array[$$index];
				$$renderer.push(`<li${attr_class("svelte-udkuu5", void 0, { "bajo": item.stock <= item.minStock })}><div class="info svelte-udkuu5"><strong>${escape_html(item.name)}</strong> <span class="detalle svelte-udkuu5">${escape_html(formatCantidad(item.stock))} ${escape_html(item.unit)} ${escape_html(item.stock <= item.minStock ? "⚠️ stock bajo" : "")}</span></div> <div class="acciones svelte-udkuu5"><button class="svelte-udkuu5">-</button> <input class="input-ajuste svelte-udkuu5" type="number" step="any" title="Cantidad a sumar/restar (admite decimales, ej. 0.5)"${attr("value", obtenerAjuste(item.id))}/> <button class="svelte-udkuu5">+</button> <button class="borrar svelte-udkuu5">🗑️</button></div></li>`);
			}
			$$renderer.push(`<!--]--></ul>`);
		}
		$$renderer.push(`<!--]--></div>`);
		$$renderer.push(`<!--]--></div>`);
	});
}
//#endregion
//#region src/lib/components/OrderForm.svelte
function OrderForm($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ordenEditar = null, modo = "crear", onClose, onSave } = $$props;
		let clienteNombre = ordenEditar?.clienteNombre || "";
		let ubicacion = ordenEditar?.ubicacion || "";
		let contacto = ordenEditar?.contacto || "";
		let observaciones = ordenEditar?.observaciones || "";
		let fechaEntrega = ordenEditar?.fechaEntrega || (/* @__PURE__ */ new Date()).toISOString().slice(0, 16);
		let items = ordenEditar?.items ? JSON.parse(JSON.stringify(ordenEditar.items)) : [];
		let total = derived(() => items.reduce((acc, item) => acc + item.precio * item.cantidad, 0));
		const presets = [
			{
				nombre: "Carne extra",
				precio: 35
			},
			{
				nombre: "Choripan",
				precio: 65
			},
			{
				nombre: "Especial día",
				precio: 95
			},
			{
				nombre: "Especial día combinada",
				precio: 118
			},
			{
				nombre: "Especial premium",
				precio: 140
			},
			{
				nombre: "Grilled",
				precio: 110
			}
		];
		$$renderer.push(`<div class="order-form-container svelte-1evhwei"><header class="form-header svelte-1evhwei"><h2 class="svelte-1evhwei">${escape_html(modo === "editar" ? "Editar Comanda" : "Nueva Comanda")}</h2></header> <div class="form-body svelte-1evhwei"><div class="input-stack svelte-1evhwei"><input type="text" placeholder="Nombre del Cliente"${attr("value", clienteNombre)} class="svelte-1evhwei"/> <input type="text" placeholder="Ubicación"${attr("value", ubicacion)} class="svelte-1evhwei"/> <input type="text" placeholder="Contacto"${attr("value", contacto)} class="svelte-1evhwei"/> <input type="text" placeholder="Observaciones"${attr("value", observaciones)} class="svelte-1evhwei"/></div> <div class="date-field svelte-1evhwei"><label for="fechaEntrega" class="svelte-1evhwei">Fecha y hora de entrega:</label> <input id="fechaEntrega" type="datetime-local"${attr("value", fechaEntrega)} class="svelte-1evhwei"/></div> <div class="presets-container svelte-1evhwei"><!--[-->`);
		const each_array = ensure_array_like(presets);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let preset = each_array[$$index];
			$$renderer.push(`<button type="button" class="btn-preset svelte-1evhwei">+ ${escape_html(preset.nombre)}</button>`);
		}
		$$renderer.push(`<!--]--></div> <div class="resumen-card svelte-1evhwei"><p class="resumen-title svelte-1evhwei">Resumen:</p> `);
		if (items.length === 0) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<p class="empty-state svelte-1evhwei">No hay productos agregados a la comanda.</p>`);
		} else {
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<div class="items-list svelte-1evhwei"><!--[-->`);
			const each_array_1 = ensure_array_like(items);
			for (let i = 0, $$length = each_array_1.length; i < $$length; i++) {
				let item = each_array_1[i];
				$$renderer.push(`<div class="item-row svelte-1evhwei"><span class="item-name svelte-1evhwei">${escape_html(item.nombre)}</span> <div class="item-actions svelte-1evhwei"><div class="counter svelte-1evhwei"><button type="button" class="svelte-1evhwei">-</button> <span class="svelte-1evhwei">${escape_html(item.cantidad)}</span> <button type="button" class="svelte-1evhwei">+</button></div> <span class="item-total svelte-1evhwei">$${escape_html((item.precio * item.cantidad).toFixed(2))}</span> <button type="button" class="btn-delete svelte-1evhwei">✕</button></div></div>`);
			}
			$$renderer.push(`<!--]--></div>`);
		}
		$$renderer.push(`<!--]--> <div class="total-bar svelte-1evhwei"><span>Total:</span> <span class="total-price svelte-1evhwei">$${escape_html(total().toFixed(2))}</span></div></div></div> <footer class="form-footer svelte-1evhwei"><button type="button" class="btn-cancel svelte-1evhwei">Cancelar</button> <button type="button" class="btn-submit svelte-1evhwei">Enviar a Cocina</button></footer></div>`);
	});
}
//#endregion
//#region src/routes/+layout.svelte
function _layout($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let { children } = $$props;
		let panelActivo = "main";
		const indicePanel = {
			stats: 0,
			main: 1,
			gestion: 2
		};
		$$renderer.push(`<div class="carrusel-contenedor svelte-12qhfyh" role="region" aria-label="Navegación del carrusel">`);
		if (panelActivo === "main") {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<button class="pestana-borde izquierda svelte-12qhfyh" title="Ver estadísticas">📊</button> <button class="pestana-borde derecha svelte-12qhfyh" title="Ver gestión">🗂️</button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="carrusel-pistas svelte-12qhfyh"${attr_style(`transform: translateX(calc(-${stringify(indicePanel[panelActivo] * 100)}% / 3));`)}><div class="panel-carrusel svelte-12qhfyh">`);
		EstadisticasPanel($$renderer, { onCerrar: () => panelActivo = "main" });
		$$renderer.push(`<!----></div> <div class="panel-carrusel app-container svelte-12qhfyh">`);
		children($$renderer);
		$$renderer.push(`<!----></div> <div class="panel-carrusel svelte-12qhfyh">`);
		GestionPanel($$renderer, { onCerrar: () => panelActivo = "main" });
		$$renderer.push(`<!----></div></div></div> `);
		if (panelActivo === "main") {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<button class="fab svelte-12qhfyh">+ Nueva Orden</button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (store_get($$store_subs ??= {}, "$orderFormState", orderFormState).open) {
			$$renderer.push("<!--[0-->");
			OrderForm($$renderer, {
				ordenEditar: store_get($$store_subs ??= {}, "$orderFormState", orderFormState).ordenEditar,
				modo: store_get($$store_subs ??= {}, "$orderFormState", orderFormState).modo,
				onClose: cerrarFormularioOrden
			});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
//#endregion
export { _layout as default };
