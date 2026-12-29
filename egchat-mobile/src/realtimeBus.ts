/**
 * Bus local para repartir los eventos del stream SSE global (app/_layout) a las
 * pantallas. Así mitaxi y modo conductor reciben avisos al instante sin abrir
 * una segunda conexión SSE cada una.
 */
type RealtimeEvent = { type?: string; [k: string]: any };
type Listener = (event: RealtimeEvent) => void;

const listeners = new Set<Listener>();

export const onRealtime = (fn: Listener): (() => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

export const emitRealtime = (event: RealtimeEvent): void => {
  for (const fn of listeners) {
    try { fn(event); } catch { /* una pantalla rota no tumba el stream */ }
  }
};
