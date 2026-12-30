"use server";

import { z } from "zod";
import { cifrar } from "@/lib/cifrado";
import { mensajeDe } from "@/lib/errores";
import { exigirApp } from "@/lib/sesion";
import { fallo, opcional, texto, valoresDe, type Estado } from "@/lib/validacion/comun";
import { FACTURACION_ACTIVA } from "./datos";
import { consultarEstado, pedirBaja } from "./emision";
import { rutaValida } from "./nubefact";
import { CAIDA, documento, emitirVenta, procesar, refrescar } from "./proceso";

const APAGADA: Estado = { ok: false, mensaje: "La facturación electrónica todavía no está activa en DeveloClick." };

export async function guardarFacturacion(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  if (!FACTURACION_ACTIVA) return APAGADA;
  const serie = (letra: string) => z.string().trim().toUpperCase().regex(new RegExp(`^${letra}[A-Z0-9]{3}$`), `Empieza con ${letra} y tiene 4 caracteres`);
  const n = z.coerce.number({ error: "Escribe un número" }).int("Sin decimales").min(1, "Desde 1").max(99_999_999, "Número demasiado grande");
  const r = z.object({
    ruta: opcional(300), token: opcional(300), cuenta: z.enum(["prueba", "real"]), sinImpuesto: z.enum(["8", "9"]),
    f: serie("F"), fn: n, b: serie("B"), bn: n, fc: serie("F"), fcn: n, bc: serie("B"), bcn: n,
  }).refine((d) => Boolean(d.ruta) === Boolean(d.token), { path: ["token"], message: "Escribe la RUTA y el TOKEN juntos" })
    .refine((d) => !d.ruta || rutaValida(d.ruta), { path: ["ruta"], message: "Copia la RUTA completa del panel de Nubefact: empieza con https://api.nubefact.com/api/v1/" })
    .safeParse(Object.fromEntries(datos));
  // Ni la ruta ni el token vuelven a la pantalla.
  const valores = valoresDe(datos);
  delete valores.token;
  if (!r.success) return { ...fallo(r.error), valores };
  const d = r.data;
  const { error } = await supabase.rpc("save_invoice_settings", {
    p_org: empresa.id, p_route_cipher: d.ruta ? cifrar(d.ruta, empresa.id) : null, p_token_cipher: d.token ? cifrar(d.token, empresa.id) : null,
    p_data: { is_demo: d.cuenta === "prueba", zero_tax_code: Number(d.sinImpuesto), series: [
      { type: 1, base: 1, series: d.f, next_number: d.fn }, { type: 2, base: 2, series: d.b, next_number: d.bn },
      { type: 3, base: 1, series: d.fc, next_number: d.fcn }, { type: 3, base: 2, series: d.bc, next_number: d.bcn },
    ] },
  });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores };
  refrescar();
  return { ok: true, mensaje: "Configuración guardada." };
}

/** Factura o boleta de una venta, o la nota de crédito que la anula por completo. */
export async function emitir(_: Estado, datos: FormData): Promise<Estado> {
  const c = await exigirApp("ventas");
  if (!FACTURACION_ACTIVA) return APAGADA;
  const r = z.object({ venta: z.uuid(), tipo: z.enum(["1", "2", "3"]), motivo: opcional(100), entregado: z.literal("si").optional() }).refine((d) => d.tipo !== "3" || (d.motivo?.length ?? 0) >= 3, { path: ["motivo"], message: "Escribe el motivo" }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const x = await emitirVenta(c, r.data.venta, Number(r.data.tipo) as 1 | 2 | 3, r.data.motivo, r.data.entregado === "si");
  return x.ok ? x : { ...x, valores: valoresDe(datos) };
}

/** Un botón para lo que toque: reenviar lo no confirmado o preguntar a SUNAT. */
export async function actualizarDocumento(_: Estado, datos: FormData): Promise<Estado> {
  const c = await exigirApp("ventas");
  if (!FACTURACION_ACTIVA) return APAGADA;
  if (!c.puedeEscribir) return { ok: false, mensaje: mensajeDe({ message: "sin_permiso" }) };
  const d = await documento(c, z.uuid().parse(datos.get("id")));
  if (!d) return { ok: false, mensaje: mensajeDe({ message: "no_encontrado" }) };
  if (d.status === "pending" || d.status === "error") return procesar(c, d);
  if (d.status !== "sent" && d.status !== "voiding") return { ok: true, mensaje: "El estado ya está al día." };
  try {
    const problema = await consultarEstado(c.empresa.id, d);
    refrescar();
    return problema ? { ok: false, mensaje: problema } : { ok: true, mensaje: "Estado consultado." };
  } catch { return CAIDA; }
}

export async function anularDocumento(_: Estado, datos: FormData): Promise<Estado> {
  const c = await exigirApp("ventas");
  if (!FACTURACION_ACTIVA) return APAGADA;
  if (!c.puedeGestionar) return { ok: false, mensaje: mensajeDe({ message: "sin_permiso" }) };
  const r = z.object({ id: z.uuid(), motivo: texto(3, 100, "Escribe el motivo") }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const d = await documento(c, r.data.id);
  if (!d) return { ok: false, mensaje: mensajeDe({ message: "no_encontrado" }) };
  // SUNAT solo da de baja lo que ya tiene registrado.
  if (d.status !== "accepted") return { ok: false, mensaje: "Para comunicar la baja, SUNAT debe haber aceptado el comprobante. Consulta su estado y vuelve a intentarlo.", valores: valoresDe(datos) };
  try {
    const problema = await pedirBaja(c.empresa.id, d, r.data.motivo);
    refrescar();
    return problema ? { ok: false, mensaje: problema, valores: valoresDe(datos) } : { ok: true, mensaje: "Baja enviada. Consulta el estado para saber si SUNAT la aceptó." };
  } catch { return CAIDA; }
}

export async function descartarDocumento(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  const { error } = await supabase.rpc("discard_document", { p_org: empresa.id, p_document: z.uuid().parse(datos.get("id")) });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  return { ok: true, mensaje: "Intento descartado. Ya puedes emitir de nuevo." };
}
