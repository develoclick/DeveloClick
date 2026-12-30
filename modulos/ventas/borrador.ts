import type { ClienteHallado } from "@/modulos/cotizaciones/acciones";
import type { ClienteNuevo } from "@/modulos/cotizaciones/esquema";
import type { LineaInicial } from "@/modulos/cotizaciones/partes";
import type { PagoEntrada, TipoElegido } from "./esquema";

/**
 * Venta a medio escribir. Vive en la pestaña (sessionStorage): sobrevive a una
 * recarga o a volver atrás, no se mezcla con otra venta abierta en otra pestaña
 * y desaparece al cerrarla, porque puede llevar datos de un cliente.
 */
export type DatosVenta = { moneda: string; impuesto: string; tasa: string; incluido: boolean; vence: string; nota: string; metodo: string; modo: "completo" | "partes" | "link"; vale?: string; emitirYa?: boolean; comprobante?: TipoElegido; externo?: string };
export type Borrador = {
  /** La misma clave en cada reintento: la base no registra dos veces la misma venta. */
  clave: string; reintento: boolean; d: DatosVenta; cliente: ClienteHallado | null; deuda: string | null; nuevo: ClienteNuevo | null;
  pagos: (PagoEntrada & { clave: number })[]; recibe: string; lineas: LineaInicial[];
};
const DURA = 12 * 3_600_000;

/** Compras guarda el suyo con otra forma. */
export function leerBorrador<T = Borrador>(donde: string): T | null {
  try {
    const x = JSON.parse(sessionStorage.getItem(donde) ?? "null");
    if (x?.v === 2 && Date.now() - x.t < DURA && Array.isArray(x.b?.lineas)) return x.b as T;
    sessionStorage.removeItem(donde);
  } catch { /* Navegación privada o dato dañado: se empieza de cero. */ }
  return null;
}
/** Con nulo lo borra. */
export function guardarBorrador(donde: string, b: object | null) {
  try {
    if (b) sessionStorage.setItem(donde, JSON.stringify({ v: 2, t: Date.now(), b }));
    else sessionStorage.removeItem(donde);
  } catch { /* Sin espacio o bloqueado: vender sigue funcionando. */ }
}
