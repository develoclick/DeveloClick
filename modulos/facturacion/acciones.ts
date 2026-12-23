"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cifrar } from "@/lib/cifrado";
import { mensajeDe } from "@/lib/errores";
import { exigirApp } from "@/lib/sesion";
import { fallo, opcional, texto, valoresDe, type Estado } from "@/lib/validacion/comun";
import { deudaDeVenta } from "@/modulos/cobranzas/datos";
import { leerCliente } from "@/modulos/cotizaciones/datos";
import { leerVenta } from "@/modulos/ventas/datos";
import { impedimento, type VentaFacturable } from "./comprobante";
import { DOCUMENTO, FACTURACION_ACTIVA, type Documento } from "./datos";
import { consultarEstado, enviar, pedirBaja } from "./emision";
import { rutaValida } from "./nubefact";

type Contexto = Awaited<ReturnType<typeof exigirApp>>;
const APAGADA: Estado = { ok: false, mensaje: "La facturación electrónica todavía no está activa en DeveloClick." };
const CAIDA: Estado = { ok: false, mensaje: "No pudimos completar la emisión. Recarga la página: si quedó «Sin confirmar», usa Reintentar; no se duplicará." };
const refrescar = () => revalidatePath("/dashboard", "layout");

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

async function facturable({ supabase, empresa }: Contexto, id: string): Promise<VentaFacturable | string> {
  const x = await leerVenta(supabase, empresa.id, id);
  if (!x) return mensajeDe({ message: "no_encontrado" });
  const { venta: v, lineas } = x;
  // La ficha actual: si faltaba el RUC o la dirección, basta con completarla ahí.
  const cliente = v.customer_id ? await leerCliente(supabase, empresa.id, v.customer_id) : null;
  let credito: VentaFacturable["credito"];
  if (v.credit > 0) {
    const deuda = await deudaDeVenta(supabase, empresa.id, id);
    if (!deuda) return "Esta venta es al crédito y no podemos leer su vencimiento: necesitas Cuentas por cobrar activa.";
    credito = { importe: deuda.amount, vence: deuda.due_on };
  }
  return { tax_rate: v.tax_rate, tax_included: v.tax_included, subtotal: v.subtotal, tax: v.tax, total: v.total, lineas, credito, cliente: cliente ?? v.customer_data };
}

async function documento({ supabase, empresa }: Contexto, id: string) {
  const { data } = await supabase.from("electronic_documents").select(DOCUMENTO).eq("org_id", empresa.id).eq("id", id).maybeSingle();
  return data as Documento | null;
}

async function procesar(c: Contexto, d: Documento): Promise<Estado> {
  const v = await facturable(c, d.sale_id);
  if (typeof v === "string") return { ok: false, mensaje: v };
  const modifica = d.ref_id ? await documento(c, d.ref_id) : null;
  try {
    const problema = await enviar(c.empresa.id, c.empresa.country, d, v, modifica ?? undefined);
    refrescar();
    return problema ? { ok: false, mensaje: problema } : { ok: true };
  } catch (e) {
    console.error("Emisión sin completar", e instanceof Error ? e.message : e);
    refrescar();
    return CAIDA;
  }
}

/** Factura o boleta de una venta, o la nota de crédito que la anula por completo. */
export async function emitir(_: Estado, datos: FormData): Promise<Estado> {
  const c = await exigirApp("ventas");
  if (!FACTURACION_ACTIVA) return APAGADA;
  const r = z.object({ venta: z.uuid(), tipo: z.enum(["1", "2", "3"]), motivo: opcional(100) }).refine((d) => d.tipo !== "3" || (d.motivo?.length ?? 0) >= 3, { path: ["motivo"], message: "Escribe el motivo" }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const tipo = Number(r.data.tipo) as 1 | 2 | 3;
  if (tipo !== 3) {
    // Antes de gastar un número, se comprueba lo que SUNAT va a exigir.
    const v = await facturable(c, r.data.venta);
    const no = typeof v === "string" ? v : impedimento(tipo, v);
    if (no) return { ok: false, mensaje: no };
  }
  const { data, error } = await c.supabase.rpc("reserve_document", { p_org: c.empresa.id, p_sale: r.data.venta, p_type: tipo, p_reason: r.data.motivo ?? null });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  const d = await documento(c, data as string);
  if (!d) return CAIDA;
  // Ya estaba emitido: otra pestaña o un doble envío llegó antes.
  return d.status === "pending" || d.status === "error" ? procesar(c, d) : (refrescar(), { ok: true });
}

/** Un botón para lo que toque: reenviar lo no confirmado o preguntar a SUNAT. */
export async function actualizarDocumento(_: Estado, datos: FormData): Promise<Estado> {
  const c = await exigirApp("ventas");
  if (!FACTURACION_ACTIVA) return APAGADA;
  if (!c.puedeEscribir) return { ok: false, mensaje: mensajeDe({ message: "sin_permiso" }) };
  const d = await documento(c, z.uuid().parse(datos.get("id")));
  if (!d) return { ok: false, mensaje: mensajeDe({ message: "no_encontrado" }) };
  if (d.status === "pending" || d.status === "error") return procesar(c, d);
  if (d.status !== "sent" && d.status !== "voiding") return { ok: true };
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
  return { ok: true };
}
