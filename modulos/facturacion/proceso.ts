import "server-only";
import { revalidatePath } from "next/cache";
import { fechaEn } from "@/lib/cotizacion";
import { mensajeDe } from "@/lib/errores";
import type { exigirApp } from "@/lib/sesion";
import type { Estado } from "@/lib/validacion/comun";
import { deudaDeVenta } from "@/modulos/cobranzas/datos";
import { leerCliente } from "@/modulos/cotizaciones/datos";
import { leerVenta } from "@/modulos/ventas/datos";
import { impedimento, type VentaFacturable } from "./comprobante";
import { ajustesFactura, DOCUMENTO, documentosDeVenta, FACTURACION_ACTIVA, type Documento } from "./datos";
import { enviar } from "./emision";

/** Emisión compartida por la ficha de la venta y el registro de una venta nueva. */
type Contexto = Awaited<ReturnType<typeof exigirApp>>;
export const CAIDA: Estado = { ok: false, mensaje: "No pudimos completar la emisión. Recarga la página: si quedó «Sin confirmar», usa Reintentar; no se duplicará." };
export const refrescar = () => revalidatePath("/dashboard", "layout");

async function facturable({ supabase, empresa }: Contexto, id: string, nuevo = false): Promise<VentaFacturable | string> {
  const x = await leerVenta(supabase, empresa.id, id);
  if (!x) return mensajeDe({ message: "no_encontrado" });
  const { venta: v, lineas } = x;
  if (nuevo && v.external_document) return `Esta venta ya tiene anotado el comprobante ${v.external_document} de otro sistema. Si fue un error, borra ese número antes de emitir.`;
  // La ficha actual: si faltaba el RUC o la dirección, basta con completarla ahí.
  const cliente = v.customer_id ? await leerCliente(supabase, empresa.id, v.customer_id) : null;
  let credito: VentaFacturable["credito"];
  if (v.credit > 0) {
    const deuda = await deudaDeVenta(supabase, empresa.id, id);
    if (!deuda) return "Esta venta es al crédito y no podemos leer su vencimiento: necesitas Cuentas por cobrar activa.";
    // Si ya terminó de pagar, el comprobante sale al contado.
    if (deuda.balance > 0) credito = { importe: deuda.amount, vence: deuda.due_on };
  }
  return { tax_rate: v.tax_rate, tax_included: v.tax_included, subtotal: v.subtotal, tax: v.tax, total: v.total, lineas, credito, cliente: cliente ?? v.customer_data };
}

export async function documento({ supabase, empresa }: Contexto, id: string) {
  const { data } = await supabase.from("electronic_documents").select(DOCUMENTO).eq("org_id", empresa.id).eq("id", id).maybeSingle();
  return data as Documento | null;
}

export async function procesar(c: Contexto, d: Documento): Promise<Estado> {
  const v = await facturable(c, d.sale_id);
  if (typeof v === "string") return { ok: false, mensaje: v };
  const modifica = d.ref_id ? await documento(c, d.ref_id) : null;
  try {
    const problema = await enviar(c.empresa.id, c.empresa.country, d, v, modifica ?? undefined);
    refrescar();
    return problema ? { ok: false, mensaje: problema } : { ok: true, mensaje: "Comprobante emitido." };
  } catch (e) {
    console.error("Emisión sin completar", e instanceof Error ? e.message : e);
    refrescar();
    return CAIDA;
  }
}

/** Al confirmar un pago: emite lo que se eligió al vender. Nulo si no hay nada que emitir. */
export async function emitirAlPagar(c: Contexto, venta: string): Promise<Estado | null> {
  if (!FACTURACION_ACTIVA || !c.apps.includes("ventas")) return null;
  const x = await leerVenta(c.supabase, c.empresa.id, venta);
  const v = x?.venta;
  if (!v?.pending_document || v.collection !== "paid" || v.external_document || v.returned_total > 0) return null;
  if (!(await ajustesFactura(c.supabase, c.empresa.id)) || (await documentosDeVenta(c.supabase, c.empresa.id, venta)).length) return null;
  const r = await emitirVenta(c, venta, v.pending_document);
  if (!r.ok) return r;
  // Sin respuesta de Nubefact queda reservado, no emitido: no se da por hecho.
  const d = (await documentosDeVenta(c.supabase, c.empresa.id, venta)).at(-1);
  return d && ["accepted", "sent"].includes(d.status) ? r : { ok: false, mensaje: "Quedó sin confirmar: abre la venta y pulsa «Reintentar». No se duplica." };
}

/** Reserva el número y envía. Quien llama ya comprobó que la facturación está activa. */
export async function emitirVenta(c: Contexto, venta: string, tipo: 1 | 2 | 3, motivo?: string, entregado = false): Promise<Estado> {
  if (tipo !== 3) {
    // Antes de gastar un número, se comprueba lo que SUNAT va a exigir.
    const v = await facturable(c, venta, true);
    const no = typeof v === "string" ? v : impedimento(tipo, v, fechaEn(c.empresa.country));
    if (no) return { ok: false, mensaje: no };
  }
  const { data, error } = await c.supabase.rpc("reserve_document", { p_org: c.empresa.id, p_sale: venta, p_type: tipo, p_reason: motivo ?? null, p_delivered: entregado });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  const d = await documento(c, data as string);
  if (!d) return CAIDA;
  // Ya estaba emitido: otra pestaña o un doble envío llegó antes.
  return d.status === "pending" || d.status === "error" ? procesar(c, d) : (refrescar(), { ok: true, mensaje: "El comprobante ya estaba emitido." });
}
