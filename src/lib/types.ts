export interface ComandaItem {
  id: string | number;
  nombre: string;
  precio: number;
  cantidad: number;
}

export interface NuevaComandaData {
  id?: string | number;
  clienteNombre: string;
  ubicacion: string;
  contacto: string;
  observaciones: string;
  fechaEntrega: string;
  items: ComandaItem[];
  total: number;
  createdAt: string;
}