"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fechaEn, totales, totalLinea } from "@/lib/cotizacion";
import { mensajeDe } from "@/lib/errores";
import { dinero } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { fallo, leerNumero, opcional, valoresDe, type Estado } from "@/lib/validacion/comun";
import { leerCliente } from "@/modulos/cotizaciones/datos";
import { comoCliente } from "@/modulos/cotizaciones/esquema";
import { impedimento } from "@/modulos/facturacion/comprobante";
import { ajustesFactura, FACTURACION_ACTIVA } from "@/modulos/facturacion/datos";
import { emitirVenta } from "@/modulos/facturacion/proceso";
import { listarCuentas } from "@/modulos/links/datos";
import { esquemaVenta, type EntradaVenta } from "./esquema";
import { esMetodo } from "./metodos";

const refrescar = () => revalidatePath("/dashboard", "layout");

/** `yaEstaba`: un intento anterior sí había llegado, y esa es la venta que vale. */
export type EstadoVenta = Estado & { venta?: string; yaEstaba?: boolean };

export async function registrarVenta(_: EstadoVenta, entrada: EntradaVenta): Promise<EstadoVenta> {
  const contexto = await exigirApp("ventas");
  const { supabase, empresa, apps } = contexto;
  // Si un intento anterior ya llegó, no se emite nada solo: la venta guardada puede no ser la que ahora está en pantalla.
  if (entrada.reintento === true && z.uuid().safeParse(entrada.clave).success) {
    const { data: previa } = await supabase.from("sales").select("id").eq("org_id", empresa.id).eq("client_key", entrada.clave).maybeSingle();
    if (previa) { refrescar(); return { ok: true, venta: previa.id as string, yaEstaba: true }; }
  }
  const r = esquemaVenta(empresa.country, fechaEn(empresa.country)).safeParse(entrada.modo === "completo" ? { ...entrada, pagos: [], vence: "" } : entrada.modo === "link" ? { ...entrada, pagos: [], vence: entrada.vale } : entrada);
  const errores: Record<string, string> = {};
  if (!r.success) {
    for (const i of r.error.issues) errores[i.path.join(".") || "general"] ??= i.message;
    return { ok: false, errores, mensaje: "Revisa los campos marcados. No se registró nada todavía." };
  }
  const d = r.data;
  const total = totales(d.lineas, d.tasa, d.incluido, d.moneda).total;
  const tipo = d.comprobante ? (Number(d.comprobante) as 1 | 2) : null;
  if (tipo) {
    // Lo que SUNAT va a exigir se comprueba antes de registrar: la venta no queda a medias.
    let no: string | null = null;
    if (d.moneda !== "PEN") no = mensajeDe({ message: "comprobante_solo_soles" });
    else if (empresa.country !== "PE" || !FACTURACION_ACTIVA || !(await ajustesFactura(supabase, empresa.id))) no = mensajeDe({ message: "facturacion_sin_configurar" });
    else no = impedimento(tipo, {
      total, tax_rate: d.tasa, lineas: d.lineas.map((l) => ({ total: totalLinea(l, d.moneda) })),
      cliente: d.cliente ? await leerCliente(supabase, empresa.id, d.cliente) : d.nuevo ? comoCliente(d.nuevo) : null,
    }, fechaEn(empresa.country));
    if (no) return { ok: false, errores: { comprobante: no }, mensaje: `${no} No se registró nada todavía.` };
  }
  const pagos = d.modo === "completo" ? (total > 0 ? [{ method: d.metodo, amount: total, reference: null }] : []) : d.pagos.map((p) => ({ method: p.metodo, amount: p.importe, reference: p.referencia ?? null }));
  const falta = Math.round((total - pagos.reduce((t, p) => t + p.amount, 0)) * 100) / 100;
  if (falta < 0) return { ok: false, mensaje: mensajeDe({ message: "pago_excede" }) };
  const conLink = d.modo === "link";
  if (conLink) {
    // Se comprueba antes de registrar: la venta no queda sin su link.
    if (!apps.includes("links-de-pago")) return { ok: false, mensaje: mensajeDe({ message: "app_no_contratada" }) };
    if (falta <= 0) return { ok: false, mensaje: "Esta venta suma cero: no hay nada que cobrar con un link." };
    if (!(await listarCuentas(supabase, empresa.id)).some((x) => x.currency === d.moneda)) return { ok: false, mensaje: `${mensajeDe({ message: "sin_cuenta_de_cobro" })} No se registró nada todavía.` };
  }
  if (falta > 0) {
    if (!apps.includes("cuentas-por-cobrar")) return { ok: false, mensaje: mensajeDe({ message: "credito_sin_app" }) };
    if (!d.cliente && !d.nuevo) errores.cliente = conLink ? "Elige a quién le mandas el link" : "Para vender al crédito elige a quién le vendes";
    if (!d.vence) errores.vence = "Elige cuándo debe pagar";
    if (Object.keys(errores).length) return { ok: false, errores, mensaje: conLink ? "Para crear el link falta completar los datos marcados." : `Quedan ${dinero(falta, d.moneda)} por cobrar: falta completar el crédito.` };
  }
  const { data, error } = await supabase.rpc("register_sale", {
    p_org: empresa.id, p_key: d.clave,
    p_data: {
      quote_id: d.cotizacion ?? null, customer_id: d.cliente ?? null, customer: !d.cliente && d.nuevo ? comoCliente(d.nuevo) : null,
      currency: d.moneda, tax_name: d.impuesto, tax_rate: d.tasa, tax_included: d.incluido, note: d.nota ?? null, due_on: falta > 0 ? d.vence : null,
    },
    p_items: d.lineas.map((l) => ({ product_id: l.producto ?? null, sku: l.sku ?? null, description: l.descripcion, unit: l.unidad, quantity: l.cantidad, unit_price: l.precio, discount: l.descuento })),
    p_payments: pagos,
  });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  if (d.externo && !tipo) {
    // Si no se guarda, la ficha lo avisa y se escribe ahí.
    const x = await supabase.rpc("set_external_document", { p_org: empresa.id, p_sale: data as string, p_number: d.externo });
    if (x.error) console.error("La venta se registró sin el número del comprobante:", x.error.message);
  }
  if (conLink) {
    // Si falla, la venta queda al crédito y el link se crea desde su ficha.
    const x = await supabase.rpc("charge_sale_with_link", { p_org: empresa.id, p_sale: data as string, p_expires: d.vence, p_document: tipo, p_pay_first: true });
    if (x.error) console.error("La venta se registró sin su link:", x.error.message);
  }
  // Con link espera al pago. La venta ya vale: si la emisión falla, la ficha lo dice y desde ahí se reintenta.
  if (tipo && !conLink) {
    try {
      const x = await emitirVenta(contexto, data as string, tipo);
      if (!x.ok) console.error("La venta se registró sin comprobante:", x.mensaje);
    } catch (e) { console.error("La venta se registró sin comprobante:", e instanceof Error ? e.message : e); }
  }
  refrescar();
  return { ok: true, venta: data as string };
}

/** Anota el número de una boleta o factura hecha fuera de DeveloClick. Vacío lo borra. */
export async function anotarComprobante(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  const r = z.object({ id: z.uuid(), numero: opcional(40) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { error } = await supabase.rpc("set_external_document", { p_org: empresa.id, p_sale: r.data.id, p_number: r.data.numero ?? null });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Número guardado." };
}

export async function anularVenta(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  const { error } = await supabase.rpc("void_sale", { p_org: empresa.id, p_sale: z.uuid().parse(datos.get("id")), p_reason: String(datos.get("motivo") ?? "").slice(0, 300) });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Venta anulada." };
}

export type EntradaDevolucion = { venta: string; clave: string; motivo: string; metodo: string; referencia: string; lineas: { id: number; cantidad: string; stock: boolean }[] };
/** Devuelve una parte o todo lo vendido. Si salió bien, la ficha se refresca con la devolución ya anotada. */
export async function registrarDevolucion(_: Estado, entrada: EntradaDevolucion): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  const r = z.object({
    venta: z.uuid(), clave: z.uuid(), motivo: z.string().trim().min(3, "Escribe el motivo").max(300), metodo: z.string().refine(esMetodo), referencia: opcional(80),
    lineas: z.array(z.object({ id: z.int(), cantidad: z.string(), stock: z.boolean() })).max(200),
  }).safeParse(entrada);
  const errores: Record<string, string> = {};
  if (!r.success) for (const i of r.error.issues) errores[String(i.path[0])] ??= i.message;
  const items = (r.data?.lineas ?? []).flatMap((l) => {
    const n = leerNumero(l.cantidad, empresa.country);
    if (n === null || n < 0) errores[l.id] = "No es una cantidad";
    return n ? [{ item: l.id, quantity: n, restock: l.stock }] : [];
  });
  if (Object.keys(errores).length || !r.success) return { ok: false, errores, mensaje: "Revisa los campos marcados. No se registró nada todavía." };
  if (!items.length) return { ok: false, mensaje: mensajeDe({ message: "devolucion_vacia" }) };
  const d = r.data;
  const { error } = await supabase.rpc("register_return", { p_org: empresa.id, p_sale: d.venta, p_key: d.clave, p_items: items, p_method: d.metodo, p_reference: d.referencia ?? null, p_reason: d.motivo });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  return { ok: true, mensaje: "Devolución registrada." };
}

/** Lo que ya debe este cliente, para verlo antes de volver a venderle. Nulo si no usa Cuentas por cobrar. */
export async function deudaDe(cliente: string): Promise<string | null> {
  const { supabase, empresa, apps } = await exigirApp("ventas");
  if (!apps.includes("cuentas-por-cobrar") || !z.uuid().safeParse(cliente).success) return null;
  const { data } = await supabase.from("receivable_list").select("currency, balance, days_overdue").eq("org_id", empresa.id).eq("customer_id", cliente).eq("pending", true);
  if (!data?.length) return null;
  const suma = new Map<string, number>();
  for (const x of data) suma.set(x.currency, (suma.get(x.currency) ?? 0) + x.balance);
  const atraso = Math.max(...data.map((x) => x.days_overdue));
  return `Ya te debe ${[...suma].map(([m, n]) => dinero(n, m)).join(" + ")}${atraso > 0 ? `, con ${atraso} ${atraso === 1 ? "día" : "días"} de atraso` : ", todavía sin vencer"}.`;
}
