/// <reference path="../pb_data/types.d.ts" />
migrate((db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("p54hv1augbpsom8")

  // El frontend (Dexie) maneja "createdAt" y "position" para cada orden,
  // pero la colección de PocketBase nunca tuvo esos campos. Antes se
  // enviaban igual en cada create/update y PocketBase los descartaba en
  // silencio (sin error), así que la fecha real de creación y el orden de
  // arrastre (drag & drop) nunca viajaban entre dispositivos.
  collection.schema.addField(new SchemaField({
    "system": false,
    "id": "crdatts1",
    "name": "createdAt",
    "type": "number",
    "required": false,
    "presentable": false,
    "unique": false,
    "options": { "min": null, "max": null, "noDecimal": false }
  }))

  collection.schema.addField(new SchemaField({
    "system": false,
    "id": "posifld1",
    "name": "position",
    "type": "number",
    "required": false,
    "presentable": false,
    "unique": false,
    "options": { "min": null, "max": null, "noDecimal": true }
  }))

  return dao.saveCollection(collection)
}, (db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("p54hv1augbpsom8")

  collection.schema.removeField("crdatts1")
  collection.schema.removeField("posifld1")

  return dao.saveCollection(collection)
})
