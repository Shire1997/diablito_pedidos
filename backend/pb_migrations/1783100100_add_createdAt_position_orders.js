/// <reference path="../pb_data/types.d.ts" />
migrate((db) => {
  const dao = new Dao(db)
  // Se busca por NOMBRE, no por ID fijo: el ID de la colección puede variar
  // entre el proyecto local y el servidor real en producción.
  const collection = dao.findCollectionByNameOrId("orders")

  // Idempotente: en producción "position" YA EXISTIA antes de esta
  // migracion (se agrego manualmente en algun momento). Si la
  // agregaramos de nuevo por nombre quedan dos entradas de schema
  // apuntando a la misma columna SQL - sucio, aunque no rompe la app.
  // Por eso solo se agrega "createdAt" si de verdad falta, y "position"
  // se deja completamente intacto si ya existe.
  if (!collection.schema.getFieldByName("createdAt")) {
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
  }

  if (!collection.schema.getFieldByName("position")) {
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
  }

  return dao.saveCollection(collection)
}, (db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("orders")

  const createdAtField = collection.schema.getFieldByName("createdAt")
  if (createdAtField) {
    collection.schema.removeField(createdAtField.id)
  }

  return dao.saveCollection(collection)
})