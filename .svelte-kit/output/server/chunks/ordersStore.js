import { D as derived, O as readable, k as writable } from "./server.js";
import "./index-server2.js";
import { t as db } from "./db.js";
import { liveQuery } from "dexie";
//#region src/lib/ordersStore.ts
var orderFormState = writable({
	open: false,
	modo: "crear",
	ordenEditar: null
});
function cerrarFormularioOrden() {
	orderFormState.set({
		open: false,
		modo: "crear",
		ordenEditar: null
	});
}
var orderBy = writable("deliveryAt");
var selectedProductFilter = writable("todos");
derived([
	readable([], (set) => {
		const subscription = liveQuery(() => db.orders.where("status").anyOf(["creada", "lista"]).toArray()).subscribe(set);
		return () => subscription.unsubscribe();
	}),
	orderBy,
	selectedProductFilter
], ([$orders, $orderBy, $productFilter]) => {
	let result = [...$orders];
	if ($productFilter !== "todos") result = result.filter((order) => order.items.some((item) => item.productId === $productFilter));
	result.sort((a, b) => {
		if ($orderBy === "deliveryAt") return a.deliveryAt - b.deliveryAt;
		return a.createdAt - b.createdAt;
	});
	return result;
});
readable([], (set) => {
	const subscription = liveQuery(() => db.orders.where("status").equals("entregada").sortBy("deliveryAt")).subscribe(set);
	return () => subscription.unsubscribe();
});
var menuProducts = readable([], (set) => {
	const subscription = liveQuery(() => db.filterProducts.toArray()).subscribe(set);
	return () => subscription.unsubscribe();
});
//#endregion
export { selectedProductFilter as a, orderFormState as i, menuProducts as n, orderBy as r, cerrarFormularioOrden as t };
