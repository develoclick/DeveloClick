"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fechaEn, totales } from "@/lib/cotizacion";
import { mensajeDe } from "@/lib/errores";
import { dinero } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { valoresDe, type Estado } from "@/lib/validacion/comun";
import { comoCliente } from "@/modulos/cotizaciones/esquema";
import { esquemaVenta, type EntradaVenta } from "./esquema";

const refrescar = () => revalidatePath("/dashboard", "layout");

/** `yaEstaba`: un intento anterior sí había llegado, y esa es la venta que vale. */
export type EstadoVenta = Estado & { venta?: string; yaEstaba?: boolean };

export async function registrarVenta(_: EstadoVenta, entrada: EntradaVenta): Promise<EstadoVenta> {
  const { supabase, empresa, apps } = await exigirApp("ventas");
  if (entrada.reintento === true && z.uuid().safeParse(entrada.clave).success) {
    const { data: previa } = await supabase.from("sales").select("id").eq("org_id", empresa.id).eq("client_key", entrada.clave).maybeSingle();
    if (previa) { refrescar(); return { ok: true, venta: previa.id as string, yaEstaba: true }; }
  }
  const r = esquemaVenta(empresa.country, fechaEn(empresa.country)).safeParse(entrada.modo === "completo" ? { ...entrada, pagos: [], vence: "" } : entrada);
  const errores: Record<string, string> = {};
  if (!r.success) {
    for (const i of r.error.issues) errores[i.path.join(".") || "general"] ??= i.message;
    return { ok: false, errores, mensaje: "Revisa los campos marcados. No se registró nada todavía." };
  }
  const d = r.data;
  const total = totales(d.lineas.map((l) => ({ cantidad: l.cantidad, precio: l.precio, descuento: l.descuento })), d.tasa, d.incluido, d.moneda).total;
  const pagos = d.modo === "completo" ? (total > 0 ? [{ method: d.metodo, amount: total, reference: null }] : []) : d.pagos.map((p) => ({ method: p.metodo, amount: p.importe, reference: p.referencia ?? null }));
  const falta = Math.round((total - pagos.reduce((t, p) => t + p.amount, 0)) * 100) / 100;
  if (falta < 0) return { ok: false, mensaje: mensajeDe({ message: "pago_excede" }) };
  if (falta > 0) {
    if (!apps.includes("cuentas-por-cobrar")) return { ok: false, mensaje: mensajeDe({ message: "credito_sin_app" }) };
    if (!d.cliente && !d.nuevo) errores.cliente = "Para vender al crédito elige a quién le vendes";
    if (!d.vence) errores.vence = "Elige cuándo debe pagar";
    if (Object.keys(errores).length) return { ok: false, errores, mensaje: `Quedan ${dinero(falta, d.moneda)} por cobrar: falta completar el crédito.` };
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
  refrescar();
  return { ok: true, venta: data as string };
}

export async function anularVenta(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("ventas");
  const { error } = await supabase.rpc("void_sale", { p_org: empresa.id, p_sale: z.uuid().parse(datos.get("id")), p_reason: String(datos.get("motivo") ?? "").slice(0, 300) });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true };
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
