import Dexie from "dexie";
//#region src/lib/db.ts
var DiablitoDB = class extends Dexie {
	orders;
	products;
	filterProducts;
	syncQueue;
	expenses;
	tasks;
	inventoryItems;
	constructor() {
		super("DiablitoPedidosDB");
		this.on("populate", (tx) => {
			tx.table("filterProducts").bulkAdd([
				{
					id: "sencilla",
					name: "Sencilla",
					price: 120,
					enabled: true
				},
				{
					id: "papas-chicas",
					name: "Papas chicas",
					price: 30,
					enabled: true
				},
				{
					id: "papas-grandes",
					name: "Papas grandes",
					price: 50,
					enabled: true
				},
				{
					id: "especial-dia",
					name: "Especial día",
					price: 150,
					enabled: true
				},
				{
					id: "especial-dia-combinada",
					name: "Especial día combinada",
					price: 180,
					enabled: true
				},
				{
					id: "montecristo",
					name: "Montecristo",
					price: 200,
					enabled: true
				},
				{
					id: "grilled-cheese",
					name: "Grilled cheese",
					price: 100,
					enabled: true
				},
				{
					id: "choripan",
					name: "Choripan",
					price: 80,
					enabled: true
				},
				{
					id: "carne-extra",
					name: "Carne extra",
					price: 50,
					enabled: true
				},
				{
					id: "sandwich-tocino",
					name: "Sandwich tocino",
					price: 120,
					enabled: true
				},
				{
					id: "sandwich-PB&J",
					name: "PB&J",
					price: 80,
					enabled: true
				}
			]);
		});
		this.version(5).stores({
			orders: "++id, status, createdAt, deliveryAt, updatedAt, syncStatus, position, pocketbaseId",
			products: "++id, name, price",
			filterProducts: "id, name, enabled",
			syncQueue: "++id, orderId, action"
		});
		this.version(6).stores({
			orders: "++id, status, createdAt, deliveryAt, updatedAt, syncStatus, position, pocketbaseId",
			products: "++id, name, price",
			filterProducts: "id, name, enabled",
			syncQueue: "++id, orderId, action",
			expenses: "++id, createdAt, category",
			tasks: "++id, done, createdAt",
			inventoryItems: "++id, name"
		});
	}
};
var db = new DiablitoDB();
var dispararSincronizacion = () => {};
function registrarDisparadorSync(callback) {
	dispararSincronizacion = callback;
}
db.orders.hook("creating", function(primKey, obj, transaction) {
	if (transaction.source === "sync") return;
	obj.updatedAt = Date.now();
	obj.syncStatus = "pending";
	if (!obj.createdAt) obj.createdAt = Date.now();
	this.onsuccess = function(actualPrimaryKey) {
		db.syncQueue.add({
			orderId: actualPrimaryKey,
			action: "create",
			timestamp: Date.now()
		}).then(() => {
			dispararSincronizacion();
		});
	};
});
db.orders.hook("updating", function(mods, primKey, obj, transaction) {
	if (transaction.source === "sync") return;
	const camposModificados = Object.keys(mods);
	if (camposModificados.length > 0 && camposModificados.every((campo) => campo === "position")) return;
	mods.updatedAt = Date.now();
	mods.syncStatus = "pending";
	this.onsuccess = function() {
		db.syncQueue.add({
			orderId: primKey,
			action: "update",
			timestamp: Date.now()
		}).then(() => {
			dispararSincronizacion();
		});
	};
});
//#endregion
export { registrarDisparadorSync as n, db as t };
