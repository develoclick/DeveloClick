import "server-only";
import type { Respuesta } from "./comprobante";

const BASE = process.env.NUBEFACT_BASE ?? "https://api.nubefact.com";

/** Solo la API de Nubefact o la de sus revendedores: el servidor no visita otra dirección que alguien escriba. */
export function rutaValida(ruta: string) {
  let u: URL;
  try { u = new URL(ruta); } catch { return false; }
  if (u.username || u.password || u.search || u.hash || !/^\/api\/v1\/[\w-]{8,100}$/.test(u.pathname)) return false;
  return u.origin === new URL(BASE).origin || (u.protocol === "https:" && !u.port && u.hostname.endsWith(".pse.pe"));
}

export type Resultado = { tipo: "ok"; datos: Respuesta } | { tipo: "error"; codigo: number; mensaje: string } | { tipo: "incierto"; mensaje: string };

/** Con estos códigos Nubefact confirma que no registró nada. Con otros, no se sabe. */
const SIN_REGISTRAR = [10, 11, 12, 20, 21, 22, 23, 24, 50, 51];

export async function llamar(c: { ruta: string; token: string }, cuerpo: object): Promise<Resultado> {
  if (!rutaValida(c.ruta)) return { tipo: "error", codigo: 11, mensaje: "La RUTA de Nubefact no es válida." };
  try {
    const r = await fetch(c.ruta, {
      method: "POST", headers: { Authorization: `Token token="${c.token}"`, "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(25_000), cache: "no-store", redirect: "error",
    });
    const d = (await r.json()) as Respuesta;
    if (r.ok && !d.errors) return { tipo: "ok", datos: d };
    const codigo = Number(d.codigo ?? 0), mensaje = String(d.errors ?? "Error de Nubefact").slice(0, 400);
    if (SIN_REGISTRAR.includes(codigo)) return { tipo: "error", codigo, mensaje };
    return { tipo: "incierto", mensaje };
  } catch {
    return { tipo: "incierto", mensaje: "Nubefact no respondió." };
  }
}
