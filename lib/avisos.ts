import type { Estado } from "@/lib/validacion/comun";

/** Avisos que flotan abajo a la derecha. Viven fuera de React: sobreviven al cambio de página. */
export type AvisoFlotante = { id: number; tipo: "ok" | "error"; texto: string };

const MAXIMO = 3;
export const VACIA: AvisoFlotante[] = [];
let lista = VACIA;
let siguiente = 0;
const oyentes = new Set<() => void>();
const poner = (nueva: AvisoFlotante[]) => { lista = nueva; oyentes.forEach((f) => f()); };

export const leerAvisos = () => lista;
export const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const quitar = (id: number) => poner(lista.filter((a) => a.id !== id));

export function notificar(tipo: AvisoFlotante["tipo"], texto: string) {
  poner([...lista.filter((a) => a.texto !== texto), { id: ++siguiente, tipo, texto }].slice(-MAXIMO));
}

/** `redirect()` llega al navegador como un error con esta marca. */
const cambiaDePagina = (e: unknown) => typeof e === "object" && e !== null && "digest" in e && String(e.digest).startsWith("NEXT_REDIRECT");

/**
 * Envuelve una Server Action para que su resultado salga también como aviso flotante.
 * Avisa al llegar la respuesta y no desde un efecto: si la página se refresca y el
 * formulario desaparece, el aviso se ve igual. `alIrse`, para las que llevan a otra página.
 */
export function conAviso<R extends Pick<Estado, "ok" | "mensaje">, D>(accion: (previo: R, datos: D) => Promise<R>, alIrse?: string) {
  return async (previo: R, datos: D): Promise<R> => {
    // Un intento nuevo deja atrás los errores del anterior.
    if (lista.some((a) => a.tipo === "error")) poner(lista.filter((a) => a.tipo !== "error"));
    try {
      const r = await accion(previo, datos);
      if (r?.mensaje) notificar(r.ok ? "ok" : "error", r.mensaje);
      return r;
    } catch (e) {
      if (alIrse && cambiaDePagina(e)) notificar("ok", alIrse);
      throw e;
    }
  };
}
