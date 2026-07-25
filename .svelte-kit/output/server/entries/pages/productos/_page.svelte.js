import { S as attr, i as ensure_array_like, l as unsubscribe_stores, s as store_get, t as attr_class, w as escape_html } from "../../../chunks/server.js";
import "../../../chunks/db.js";
import { t as menuProducts } from "../../../chunks/ordersStore.js";
//#region src/routes/productos/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		$$renderer.push(`<div class="menu-admin svelte-1gzrr5q"><div class="header svelte-1gzrr5q"><h1 class="svelte-1gzrr5q">Gestión de Menú</h1> <a href="/" class="btn-volver svelte-1gzrr5q">← Volver al Tablero</a></div> <div class="card-agregar svelte-1gzrr5q"><h3>Agregar Nuevo Producto</h3> <input type="text" placeholder="ID (ej: refresco-cola)"${attr("value", "")} class="svelte-1gzrr5q"/> <input type="text" placeholder="Nombre Público (ej: Refresco de Cola)"${attr("value", "")} class="svelte-1gzrr5q"/> <input type="number" placeholder="Precio"${attr("value", 50)} min="0" class="svelte-1gzrr5q"/> <button class="svelte-1gzrr5q">Guardar Producto</button></div> <div class="lista-productos"><h3>Productos Registrados</h3> <!--[-->`);
		const each_array = ensure_array_like(store_get($$store_subs ??= {}, "$menuProducts", menuProducts));
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let prod = each_array[$$index];
			$$renderer.push(`<div class="producto-item svelte-1gzrr5q"><div class="info svelte-1gzrr5q"><strong>${escape_html(prod.name)}</strong> <span class="badge svelte-1gzrr5q">${escape_html(prod.id)}</span></div> <div class="precio-edit svelte-1gzrr5q"><span>$</span> <input type="number"${attr("value", prod.price || 0)} min="0" class="svelte-1gzrr5q"/></div> <div class="controles svelte-1gzrr5q"><button${attr_class(`btn-toggle ${prod.enabled ? "on" : "off"}`, "svelte-1gzrr5q")}>${escape_html(prod.enabled ? "Habilitado" : "Oculto")}</button> <button class="btn-eliminar svelte-1gzrr5q">🗑️</button></div></div>`);
		}
		$$renderer.push(`<!--]--></div></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
//#endregion
export { _page as default };
