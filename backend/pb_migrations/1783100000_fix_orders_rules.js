/// <reference path="../pb_data/types.d.ts" />
migrate((db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("p54hv1augbpsom8")

  // La app no tiene autenticación de usuarios: todos los dispositivos operan
  // como clientes anónimos. Antes solo "createRule" era público, por lo que
  // listar, ver, actualizar y borrar quedaban restringidos a admin y jamás
  // sincronizaban entre dispositivos. Las igualamos a públicas ("").
  collection.listRule = ""
  collection.viewRule = ""
  collection.updateRule = ""
  collection.deleteRule = ""

  return dao.saveCollection(collection)
}, (db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("p54hv1augbpsom8")

  collection.listRule = null
  collection.viewRule = null
  collection.updateRule = null
  collection.deleteRule = null

  return dao.saveCollection(collection)
})
