import { S as attr, c as stringify, i as ensure_array_like, l as unsubscribe_stores, n as attr_style, o as slot, r as derived, s as store_get, t as attr_class, w as escape_html } from "../../chunks/server.js";
import { t as db } from "../../chunks/db.js";
import { a as selectedProductFilter, n as menuProducts, r as orderBy } from "../../chunks/ordersStore.js";
import "dexie";
//#region src/lib/toast.svelte.ts
var ToastManager = class {
	#state = {
		message: "",
		type: "success",
		visible: false
	};
	get message() {
		return this.#state.message;
	}
	get type() {
		return this.#state.type;
	}
	get visible() {
		return this.#state.visible;
	}
	show(message, type = "success", duration = 3500) {
		this.#state.message = message;
		this.#state.type = type;
		this.#state.visible = true;
		setTimeout(() => {
			this.#state.visible = false;
		}, duration);
	}
};
var toast = new ToastManager();
//#endregion
//#region src/lib/components/PaymentModal.svelte
function PaymentModal($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { orden, onclose } = $$props;
		let dineroRecibido = null;
		derived(() => 0);
		if (orden) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<div class="modal-overlay svelte-1gljcgx"><div class="modal-content svelte-1gljcgx"><h2>Cerrar Cuenta: ${escape_html(orden.clientName)}</h2> <p class="total-texto svelte-1gljcgx">Total a Cobrar: <strong>$${escape_html(orden.totalCost || 0)}</strong></p> <div class="selector-metodo svelte-1gljcgx"><button type="button"${attr_class("svelte-1gljcgx", void 0, { "activo": true })}>💵 Efectivo</button> <button type="button"${attr_class("svelte-1gljcgx", void 0, { "activo": false })}>📱 Transferencia</button></div> `);
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<div class="input-efectivo-box svelte-1gljcgx"><label for="pago-con">¿Con cuánto dinero paga?</label> <input id="pago-con" type="number"${attr("value", dineroRecibido)} placeholder="Ej: 200, 500"${attr("min", orden.totalCost)} class="svelte-1gljcgx"/> `);
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
			$$renderer.push(`<!--]--> <div class="modal-acciones svelte-1gljcgx"><button type="button" class="btn-cancelar svelte-1gljcgx">Cancelar</button> <button type="button" class="btn-confirmar svelte-1gljcgx">Registrar y Concluir</button></div></div></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
//#endregion
//#region src/lib/components/VistaChef.svelte
function VistaChef($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let { ordenes, alMarcarListo } = $$props;
		$$renderer.push(`<div class="grid-cocina svelte-q696v5"><!--[-->`);
		const each_array = ensure_array_like(ordenes);
		for (let $$index_1 = 0, $$length = each_array.length; $$index_1 < $$length; $$index_1++) {
			let orden = each_array[$$index_1];
			$$renderer.push(`<div class="tarjeta-cocina svelte-q696v5"><h3>${escape_html(orden.clientName)}</h3> <ul><!--[-->`);
			const each_array_1 = ensure_array_like(orden.items);
			for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
				let item = each_array_1[$$index];
				$$renderer.push(`<li>${escape_html(item.quantity)} x ${escape_html(item.name)}</li>`);
			}
			$$renderer.push(`<!--]--></ul> <button>✅ Marcar como Lista</button></div>`);
		}
		$$renderer.push(`<!--]--></div>`);
	});
}
//#endregion
//#region src/lib/components/ToastContainer.svelte
function ToastContainer($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		if (toast.visible) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<div${attr_class(`toast-notification ${stringify(toast.type)}`, "svelte-cqwvc2")}><span class="icon">`);
			if (toast.type === "success") {
				$$renderer.push("<!--[0-->");
				$$renderer.push(`✅`);
			} else if (toast.type === "error") {
				$$renderer.push("<!--[1-->");
				$$renderer.push(`⚠️`);
			} else {
				$$renderer.push("<!--[-1-->");
				$$renderer.push(`ℹ️`);
			}
			$$renderer.push(`<!--]--></span> <p class="message svelte-cqwvc2">${escape_html(toast.message)}</p></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
	});
}
//#endregion
//#region src/routes/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let ordenParaCobrar = null;
		let appState = { modo: "shopper" };
		let ordenesPendientes = [];
		let selectedOrderIds = [];
		let draggedIndex = null;
		let overIndex = null;
		async function copiarMensajeEnvio(nombreCliente) {
			const texto = `Hola ${nombreCliente}, tu pedido de diablito burger está en camino 🍔👹`;
			try {
				if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(texto);
				else {
					const textarea = document.createElement("textarea");
					textarea.value = texto;
					textarea.style.position = "fixed";
					textarea.style.opacity = "0";
					document.body.appendChild(textarea);
					textarea.focus();
					textarea.select();
					document.execCommand("copy");
					document.body.removeChild(textarea);
				}
				toast.show("Mensaje de camino copiado 📲", "success");
			} catch (err) {
				console.error("Error al copiar:", err);
			}
		}
		async function marcarListo(orden) {
			if (!orden || !orden.id) {
				console.error("La orden no tiene un ID válido:", orden);
				toast.show("Error: Orden inválida ⚠️", "error");
				return;
			}
			try {
				const estadoActual = orden.status || "creada";
				if (estadoActual === "creada") {
					await db.orders.update(orden.id, { status: "lista" });
					toast.show("¡Pedido listo en barra! 📦", "success");
				} else if (estadoActual === "lista") {
					await db.orders.update(orden.id, { status: "en entrega" });
					await copiarMensajeEnvio(orden.clientName);
				} else if (estadoActual === "en entrega") ordenParaCobrar = orden;
			} catch (error) {
				console.error("Error detectado en el flujo de marcarListo:", error);
				toast.show("No se pudo actualizar el estado en la base de datos ⚠️", "error");
			}
		}
		function getOrderTiming(timestamp) {
			const today = /* @__PURE__ */ new Date();
			const delivery = new Date(timestamp);
			const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
			const deliveryZero = new Date(delivery.getFullYear(), delivery.getMonth(), delivery.getDate()).getTime();
			const diffDays = Math.round((deliveryZero - todayZero) / (1e3 * 60 * 60 * 24));
			if (diffDays <= 0) return {
				isFuture: false,
				badge: "Hoy",
				cssClass: "border-l-orange-600 bg-white"
			};
			if (diffDays === 1) return {
				isFuture: true,
				badge: "Mañana",
				cssClass: "border-l-blue-500 bg-slate-50/90 opacity-75"
			};
			return {
				isFuture: true,
				badge: delivery.toLocaleDateString("es-MX", {
					day: "numeric",
					month: "short"
				}),
				cssClass: "border-l-purple-500 bg-slate-50/70 opacity-65"
			};
		}
		let ordenesFiltradas = derived(() => {
			const filtroProducto = store_get($$store_subs ??= {}, "$selectedProductFilter", selectedProductFilter);
			const productosMenu = store_get($$store_subs ??= {}, "$menuProducts", menuProducts);
			const poolOrdenes = ordenesPendientes;
			const campoOrden = store_get($$store_subs ??= {}, "$orderBy", orderBy);
			const ahora = /* @__PURE__ */ new Date();
			const anioHoy = ahora.getFullYear();
			const mesHoy = ahora.getMonth();
			const diaHoy = ahora.getDate();
			return poolOrdenes.filter((order) => {
				{
					const fechaOrden = new Date(order.deliveryAt);
					if (!(fechaOrden.getFullYear() === anioHoy && fechaOrden.getMonth() === mesHoy && fechaOrden.getDate() === diaHoy)) return false;
				}
				if (filtroProducto !== "todos") {
					const productoEnCatalogo = productosMenu?.find((p) => p.id == filtroProducto);
					const nombreTarget = productoEnCatalogo ? productoEnCatalogo.name.toLowerCase().trim() : String(filtroProducto).toLowerCase().trim();
					if (!order.items?.some((item) => {
						if (!item) return false;
						if (item.id == filtroProducto || item.productId == filtroProducto) return true;
						if (item.name) return item.name.toLowerCase().trim().includes(nombreTarget);
						return false;
					})) return false;
				}
				return true;
			}).sort((a, b) => {
				const diferencia = (a[campoOrden] ?? 0) - (b[campoOrden] ?? 0);
				return diferencia !== 0 ? diferencia : (a.position ?? 0) - (b.position ?? 0);
			});
		});
		function moverArrastre(e) {
			if (draggedIndex === null) return;
			const tarjeta = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-order-index]");
			if (tarjeta?.dataset.orderIndex !== void 0) overIndex = Number(tarjeta.dataset.orderIndex);
		}
		async function soltarArrastre() {
			window.removeEventListener("pointermove", moverArrastre);
			window.removeEventListener("pointerup", soltarArrastre);
			if (draggedIndex !== null && overIndex !== null) await handleDrop(overIndex);
			draggedIndex = null;
			overIndex = null;
		}
		async function handleDrop(targetIndex) {
			if (draggedIndex === null || draggedIndex === targetIndex) return;
			const listaLimpia = ordenesFiltradas();
			if (draggedIndex < 0 || draggedIndex >= listaLimpia.length || targetIndex < 0 || targetIndex >= listaLimpia.length) {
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
			const idsOrdenados = listaLimpia.map((order) => order?.id).filter((id) => id !== void 0 && id !== null);
			try {
				await db.transaction("rw", db.orders, () => {
					const promesasActualizacion = idsOrdenados.map((id, i) => db.orders.update(id, { position: i }));
					return Promise.all(promesasActualizacion);
				});
			} catch (err) {
				console.error("Error al guardar el nuevo orden en Dexie:", err);
			}
		}
		$$renderer.push(`<div class="modo-switcher" style="padding: 1rem; background: #eee;"><button class="svelte-1uha8ag">🛵 Shopper</button> <button class="svelte-1uha8ag">👨‍🍳 Chef</button></div> `);
		if (appState.modo === "chef") {
			$$renderer.push("<!--[0-->");
			VistaChef($$renderer, {
				ordenes: ordenesFiltradas(),
				alMarcarListo: marcarListo
			});
		} else {
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<div class="header svelte-1uha8ag"><div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;"><h1 class="svelte-1uha8ag">Diablito Burger</h1> <div style="display: flex; gap: 1rem; align-items: center;">`);
			if (selectedOrderIds.length > 0) {
				$$renderer.push("<!--[0-->");
				$$renderer.push(`<button${attr("disabled", selectedOrderIds.length === 0, true)} class="btn-copiar-global svelte-1uha8ag">📋 Copiar (${escape_html(selectedOrderIds.length)})</button>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> <a href="/calendario" style="color: white; font-weight: bold; text-decoration: none;">📅 Calendario</a> <a href="/productos" style="color: white; font-weight: bold; text-decoration: none;">⚙️ Menú</a></div></div> <div class="controles-vista svelte-1uha8ag" style="display: flex; gap: 0.5rem; flex-wrap: wrap;"><button${attr_class("svelte-1uha8ag", void 0, { "activo": true })}>📋 Lista</button> <button${attr_class("svelte-1uha8ag", void 0, { "activo": false })}>🔲 Cuadrícula</button> <button${attr_style(`margin-left: auto; font-weight: bold; background: #ea580c; color: white;`)} class="svelte-1uha8ag">🔥 Hoy</button> <button${attr_style(`font-weight: bold; `)} class="svelte-1uha8ag">📅 Ver Todas (${escape_html(ordenesPendientes.length)})</button></div> <div class="filtros svelte-1uha8ag"><button${attr_class("svelte-1uha8ag", void 0, { "activo": store_get($$store_subs ??= {}, "$selectedProductFilter", selectedProductFilter) === "todos" })}>Todos</button> <!--[-->`);
			const each_array = ensure_array_like(store_get($$store_subs ??= {}, "$menuProducts", menuProducts));
			for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
				let producto = each_array[$$index];
				if (producto.enabled) {
					$$renderer.push("<!--[0-->");
					$$renderer.push(`<button${attr_class("svelte-1uha8ag", void 0, { "activo": store_get($$store_subs ??= {}, "$selectedProductFilter", selectedProductFilter) === producto.id })}>${escape_html(producto.name)}</button>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			}
			$$renderer.push(`<!--]--></div> <div class="ordenacion svelte-1uha8ag"><button class="svelte-1uha8ag">Ordenar por: ${escape_html(store_get($$store_subs ??= {}, "$orderBy", orderBy) === "deliveryAt" ? "Hora de Entrega" : "Hora de Creación")}</button></div></div>`);
		}
		$$renderer.push(`<!--]--> <div${attr_class(`contenedor-ordenes layout-lista`, "svelte-1uha8ag")}>`);
		const each_array_1 = ensure_array_like(ordenesFiltradas());
		if (each_array_1.length !== 0) {
			$$renderer.push("<!--[-->");
			for (let index = 0, $$length = each_array_1.length; index < $$length; index++) {
				let order = each_array_1[index];
				const timing = getOrderTiming(order.deliveryAt);
				$$renderer.push(`<div${attr("data-order-index", index)}${attr_class(`tarjeta-comanda estado-${stringify(order.status)} ${stringify(timing.cssClass)} ${draggedIndex === index ? "arrastrando" : ""} ${overIndex === index && draggedIndex !== null && draggedIndex !== index ? "objetivo-arrastre" : ""}`, "svelte-1uha8ag")} style="border-left: 5px solid; transition: all 0.2s;"><div class="comanda-header svelte-1uha8ag"><div style="display: flex; gap: 0.5rem; align-items: center;" class="svelte-1uha8ag"><span class="handle-arrastre svelte-1uha8ag" role="button" tabindex="0" title="Arrastra para reordenar">⠿</span> <input type="checkbox"${attr("checked", selectedOrderIds.includes(order.id), true)} style="width: 1.1rem; height: 1.1rem; cursor: pointer;"/> <strong>${escape_html(order.clientName)}</strong></div> <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 2px;" class="svelte-1uha8ag"><span class="hora-entrega svelte-1uha8ag">Entrega: ${escape_html(new Date(order.deliveryAt).toLocaleTimeString([], {
					hour: "2-digit",
					minute: "2-digit"
				}))}</span> <span${attr_style(`font-size: 0.7rem; font-weight: bold; padding: 2px 6px; border-radius: 4px; ${timing.isFuture ? "background: #dbeafe; color: #1d4ed8;" : "background: #ffedd5; color: #c2410c;"}`)}>${escape_html(timing.badge)}</span></div></div> <ul class="items svelte-1uha8ag"><!--[-->`);
				const each_array_2 = ensure_array_like(order.items);
				for (let $$index_1 = 0, $$length = each_array_2.length; $$index_1 < $$length; $$index_1++) {
					let item = each_array_2[$$index_1];
					$$renderer.push(`<li style="margin-bottom: 4px;" class="svelte-1uha8ag"><strong>${escape_html(item.quantity)}x</strong> ${escape_html(item.name)} `);
					if (item.details) {
						$$renderer.push("<!--[0-->");
						$$renderer.push(`<span style="display: block; font-size: 0.8rem; color: #b45309; font-style: italic; font-weight: 600; margin-left: 15px;">⚠️ ${escape_html(item.details)}</span>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></li>`);
				}
				$$renderer.push(`<!--]--></ul> `);
				if (order.observations) {
					$$renderer.push("<!--[0-->");
					$$renderer.push(`<div class="observaciones svelte-1uha8ag"><strong>Ojo:</strong> ${escape_html(order.observations)}</div>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> <div class="comanda-footer svelte-1uha8ag"><span class="total svelte-1uha8ag">$${escape_html(order.totalCost)}</span> <div class="acciones-estado svelte-1uha8ag">`);
				if (order.status === "creada") {
					$$renderer.push("<!--[0-->");
					$$renderer.push(`<button class="svelte-1uha8ag">👁️</button> <button class="btn-editar svelte-1uha8ag">✏️</button> <button class="btn-cancelar svelte-1uha8ag">Cancelar</button>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (order.status !== "cancelada" && order.status !== "entregada") {
					$$renderer.push("<!--[0-->");
					$$renderer.push(`<button${attr_class(`btn-accion ${stringify(order.status)}`, "svelte-1uha8ag")}>`);
					if (order.status === "creada") {
						$$renderer.push("<!--[0-->");
						$$renderer.push(`👨‍🍳 Marcar Listo`);
					} else if (order.status === "lista") {
						$$renderer.push("<!--[1-->");
						$$renderer.push(`🛵 Enviar Pedido`);
					} else if (order.status === "en entrega") {
						$$renderer.push("<!--[2-->");
						$$renderer.push(`✅ Entregado`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--></button>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--> `);
				if (order.status === "cancelada") {
					$$renderer.push("<!--[0-->");
					$$renderer.push(`<span class="etiqueta-roja svelte-1uha8ag">Cancelada</span>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]--></div></div></div>`);
			}
		} else {
			$$renderer.push("<!--[!-->");
			$$renderer.push(`<div style="grid-column: 1 / -1; text-align: center; padding: 3rem; color: #94a3b8; border: 2px dashed #cbd5e1; border-radius: 0.5rem; margin-top: 1rem;"><p style="font-size: 1.1rem; margin: 0;">No hay comandas registradas para esta sección.</p></div>`);
		}
		$$renderer.push(`<!--]--></div> `);
		PaymentModal($$renderer, {
			orden: ordenParaCobrar,
			onclose: () => {
				ordenParaCobrar = null;
			}
		});
		$$renderer.push(`<!----> <main><!--[-->`);
		slot($$renderer, $$props, "default", {}, null);
		$$renderer.push(`<!--]--></main> `);
		ToastContainer($$renderer, {});
		$$renderer.push(`<!---->`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
//#endregion
export { _page as default };
