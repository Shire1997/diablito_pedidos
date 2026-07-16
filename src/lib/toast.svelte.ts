// src/lib/toast.svelte.ts

// Definimos la estructura interna del Toast
interface ToastState {
  message: string;
  type: 'success' | 'error' | 'info';
  visible: boolean;
}

class ToastManager {
  // Creamos un estado global reactivo usando la runa $state
  #state = $state<ToastState>({
    message: '',
    type: 'success',
    visible: false
  });

  // Convertimos el estado en propiedades de solo lectura para los componentes
  get message() { return this.#state.message; }
  get type() { return this.#state.type; }
  get visible() { return this.#state.visible; }

  // Función principal que mandarás a llamar desde cualquier pantalla
  show(message: string, type: 'success' | 'error' | 'info' = 'success', duration = 3500) {
    this.#state.message = message;
    this.#state.type = type;
    this.#state.visible = true;

    // Se oculta automáticamente después del tiempo asignado
    setTimeout(() => {
      this.#state.visible = false;
    }, duration);
  }
}

// Exportamos una única instancia para toda la aplicación
export const toast = new ToastManager();