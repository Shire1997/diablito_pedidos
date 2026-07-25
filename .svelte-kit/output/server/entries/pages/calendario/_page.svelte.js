import { c as stringify, i as ensure_array_like, l as unsubscribe_stores, r as derived, s as store_get, t as attr_class, w as escape_html } from "../../../chunks/server.js";
import { t as db } from "../../../chunks/db.js";
import { liveQuery } from "dexie";
//#region src/routes/calendario/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let mesActual = (/* @__PURE__ */ new Date()).getMonth();
		let anioActual = (/* @__PURE__ */ new Date()).getFullYear();
		let diaSeleccionado = (/* @__PURE__ */ new Date()).getDate();
		let ordersStore = liveQuery(() => db.orders.toArray());
		let allOrders = derived(() => store_get($$store_subs ??= {}, "$ordersStore", ordersStore) || []);
		const nombresMeses = [
			"Enero",
			"Febrero",
			"Marzo",
			"Abril",
			"Mayo",
			"Junio",
			"Julio",
			"Agosto",
			"Septiembre",
			"Octubre",
			"Noviembre",
			"Diciembre"
		];
		function diasEnMes(mes, anio) {
			return new Date(anio, mes + 1, 0).getDate();
		}
		function primerDiaDelMes(mes, anio) {
			return new Date(anio, mes, 1).getDay();
		}
		function ordenesDelDia(dia) {
			const fechaInicio = new Date(anioActual, mesActual, dia, 0, 0, 0).getTime();
			const fechaFin = new Date(anioActual, mesActual, dia, 23, 59, 59).getTime();
			return allOrders().filter((o) => o.deliveryAt >= fechaInicio && o.deliveryAt <= fechaFin).sort((a, b) => a.deliveryAt - b.deliveryAt);
		}
		let ordenesDetalleInferior = derived(() => diaSeleccionado ? ordenesDelDia(diaSeleccionado) : []);
		let textoFechaLarga = derived(() => {
			if (!diaSeleccionado) return "";
			return new Date(anioActual, mesActual, diaSeleccionado).toLocaleDateString("es-MX", {
				weekday: "long",
				day: "numeric",
				month: "long"
			});
		});
		$$renderer.push(`<div class="calendario-container svelte-1wq69bv"><div class="header svelte-1wq69bv"><a href="/" class="btn-volver svelte-1wq69bv">← Volver al Tablero</a> <div class="controles-mes svelte-1wq69bv"><button class="svelte-1wq69bv">Anterior</button> <h2 class="svelte-1wq69bv">${escape_html(nombresMeses[mesActual])} ${escape_html(anioActual)}</h2> <button class="svelte-1wq69bv">Siguiente</button></div></div> <div class="calendario-grid svelte-1wq69bv"><div class="dia-semana svelte-1wq69bv">Dom</div> <div class="dia-semana svelte-1wq69bv">Lun</div> <div class="dia-semana svelte-1wq69bv">Mar</div> <div class="dia-semana svelte-1wq69bv">Mié</div> <div class="dia-semana svelte-1wq69bv">Jue</div> <div class="dia-semana svelte-1wq69bv">Vie</div> <div class="dia-semana svelte-1wq69bv">Sáb</div> <!--[-->`);
		const each_array = ensure_array_like(Array(primerDiaDelMes(mesActual, anioActual)));
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			each_array[$$index];
			$$renderer.push(`<div class="dia-vacio svelte-1wq69bv"></div>`);
		}
		$$renderer.push(`<!--]--> <!--[-->`);
		const each_array_1 = ensure_array_like(Array(diasEnMes(mesActual, anioActual)));
		for (let i = 0, $$length = each_array_1.length; i < $$length; i++) {
			each_array_1[i];
			const dia = i + 1;
			const ordenes = ordenesDelDia(dia);
			$$renderer.push(`<div role="button" tabindex="0"${attr_class(`dia-celda ${ordenes.length > 0 ? "tiene-ordenes" : ""}`, "svelte-1wq69bv", { "dia-seleccionado": diaSeleccionado === dia })}><span class="numero-dia svelte-1wq69bv">${escape_html(dia)}</span> <div class="lista-ordenes-mini svelte-1wq69bv"><!--[-->`);
			const each_array_2 = ensure_array_like(ordenes);
			for (let $$index_1 = 0, $$length = each_array_2.length; $$index_1 < $$length; $$index_1++) {
				let orden = each_array_2[$$index_1];
				$$renderer.push(`<div${attr_class(`orden-mini estado-${stringify(orden.status)}`, "svelte-1wq69bv")}>${escape_html(new Date(orden.deliveryAt).toLocaleTimeString([], {
					hour: "2-digit",
					minute: "2-digit"
				}))} - ${escape_html(orden.clientName)}</div>`);
			}
			$$renderer.push(`<!--]--></div></div>`);
		}
		$$renderer.push(`<!--]--></div> <div class="panel-detalle-visor svelte-1wq69bv">`);
		if (diaSeleccionado) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<h3 class="titulo-detalle svelte-1wq69bv">Comandas del <span class="fecha-resaltada svelte-1wq69bv">${escape_html(textoFechaLarga())}</span></h3> <div class="grid-detalles-completos svelte-1wq69bv">`);
			const each_array_3 = ensure_array_like(ordenesDetalleInferior());
			if (each_array_3.length !== 0) {
				$$renderer.push("<!--[-->");
				for (let $$index_4 = 0, $$length = each_array_3.length; $$index_4 < $$length; $$index_4++) {
					let orden = each_array_3[$$index_4];
					$$renderer.push(`<div${attr_class(`tarjeta-detalle-extendida estado-borde-${stringify(orden.status)}`, "svelte-1wq69bv")}><div class="detalle-ext-header svelte-1wq69bv"><strong>👤 ${escape_html(orden.clientName)}</strong> <span class="hora-ext svelte-1wq69bv">⏰ ${escape_html(new Date(orden.deliveryAt).toLocaleTimeString([], {
						hour: "2-digit",
						minute: "2-digit"
					}))}</span></div> `);
					if (orden.contact || orden.location) {
						$$renderer.push("<!--[0-->");
						$$renderer.push(`<div class="datos-entrega-mini svelte-1wq69bv">`);
						if (orden.contact) {
							$$renderer.push("<!--[0-->");
							$$renderer.push(`<span>📞 ${escape_html(orden.contact)}</span>`);
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--> `);
						if (orden.location) {
							$$renderer.push("<!--[0-->");
							$$renderer.push(`<span>📍 ${escape_html(orden.location)}</span>`);
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <ul class="items-ext svelte-1wq69bv"><!--[-->`);
					const each_array_4 = ensure_array_like(orden.items);
					for (let $$index_3 = 0, $$length = each_array_4.length; $$index_3 < $$length; $$index_3++) {
						let item = each_array_4[$$index_3];
						$$renderer.push(`<li><strong>${escape_html(item.quantity)}x</strong> ${escape_html(item.name)} `);
						if (item.details) {
							$$renderer.push("<!--[0-->");
							$$renderer.push(`<span class="nota-item-ext svelte-1wq69bv">⚠️ ${escape_html(item.details)}</span>`);
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></li>`);
					}
					$$renderer.push(`<!--]--></ul> `);
					if (orden.observations) {
						$$renderer.push("<!--[0-->");
						$$renderer.push(`<div class="obs-ext svelte-1wq69bv"><strong>Ojo:</strong> ${escape_html(orden.observations)}</div>`);
					} else $$renderer.push("<!--[-1-->");
					$$renderer.push(`<!--]--> <div class="detalle-ext-footer svelte-1wq69bv"><span class="costo-ext svelte-1wq69bv">$${escape_html(orden.totalCost || 0)}</span> <span${attr_class(`badge-estado-ext estado-${stringify(orden.status)}`, "svelte-1wq69bv")}>${escape_html(orden.status)}</span></div></div>`);
				}
			} else {
				$$renderer.push("<!--[!-->");
				$$renderer.push(`<div class="sin-comandas-aviso svelte-1wq69bv">🍔 No hay comandas agendadas para esta fecha. ¡Cocina limpia!</div>`);
			}
			$$renderer.push(`<!--]--></div>`);
		} else {
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<div class="prompt-seleccion svelte-1wq69bv">📅 Selecciona cualquier día de la cuadrícula superior para auditar e inspeccionar sus órdenes.</div>`);
		}
		$$renderer.push(`<!--]--></div></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
//#endregion
export { _page as default };
