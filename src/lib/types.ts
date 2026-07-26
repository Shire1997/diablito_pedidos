export interface ComandaItem {
  id: number;
  nombre: string;
  precio: number;
  cantidad: number;
}

export interface NuevaOrden {
  id?: number | string;
  clienteNombre: string;
  clienteDireccion: string;
  notas: string;
  items: ComandaItem[];
  total: number;
  createdAt: string;
}