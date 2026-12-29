"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fechaEn, totales } from "@/lib/cotizacion";
import { mensajeDe } from "@/lib/errores";
import { fallo, numero, opcional, valoresDe, type Estado } from "@/lib/validacion/comun";
import { esMetodo } from "@/modulos/ventas/metodos";
import { exigirCompras, listarProveedores } from "./datos";
import { camposProveedor, comoProveedor, esquemaCompra, type EntradaCompra } from "./esquema";

const refrescar = () => revalidatePath("/dashboard", "layout");
/** `yaEstaba`: un intento anterior sí había llegado, y esa es la compra que vale. */
export type EstadoCompra = Estado & { compra?: string; yaEstaba?: boolean };
export type ProveedorHallado = { id: string; nombre: string; detalle: string };

export async function buscarProveedores(q: string): Promise<ProveedorHallado[]> {
  const { supabase, empresa } = await exigirCompras();
  const { proveedores } = await listarProveedores(supabase, empresa.id, { q: String(q) }, 1, 8);
  return proveedores.map((p) => ({ id: p.id, nombre: p.name, detalle: [p.tax_id, p.contact].filter(Boolean).join(" · ") }));
}

export async function registrarCompra(_: EstadoCompra, entrada: EntradaCompra): Promise<EstadoCompra> {
  const { supabase, empresa, tope } = await exigirCompras();
  if (entrada.reintento === true && z.uuid().safeParse(entrada.clave).success) {
    const { data: previa } = await supabase.from("purchases").select("id").eq("org_id", empresa.id).eq("client_key", entrada.clave).maybeSingle();
    if (previa) { refrescar(); return { ok: true, compra: previa.id as string, yaEstaba: true }; }
  }
  const r = esquemaCompra(empresa.country, fechaEn(empresa.country)).safeParse(entrada);
  if (!r.success) {
    const errores: Record<string, string> = {};
    for (const i of r.error.issues) errores[i.path.join(".") || "general"] ??= i.message;
    return { ok: false, errores, mensaje: "Revisa los campos marcados. No se registró nada todavía." };
  }
  const d = r.data, tasa = d.modo === "sin" ? 0 : d.tasa, incluido = d.modo !== "aparte";
  const total = totales(d.lineas.map((l) => ({ cantidad: l.cantidad, precio: l.precio, descuento: 0 })), tasa, incluido, empresa.currency).total;
  if (d.pago === "credito" && d.adelanto >= total) return { ok: false, errores: { adelanto: "Cubre todo el total: elige «Ya la pagué toda»" }, mensaje: "Revisa los campos marcados. No se registró nada todavía." };
  const { data, error } = await supabase.rpc("register_purchase", {
    p_org: empresa.id, p_key: d.clave,
    p_data: {
      supplier_id: d.proveedor ?? null, supplier: !d.proveedor && d.nuevo ? comoProveedor(d.nuevo) : null, document: d.documento ?? null, bought_on: d.fecha, tax_rate: tasa, tax_included: incluido,
      note: d.nota ?? null, paid: d.pago === "todo" ? total : d.adelanto, due_on: d.pago === "credito" ? d.vence : null, method: d.metodo, reference: d.referencia ?? null, from_cash: d.caja && d.metodo === "cash",
    },
    p_items: d.lineas.map((l) => ({
      product_id: l.producto ?? null, product: l.producto ? null : { name: l.nombre, sku: l.sku ?? null, barcode: l.codigo ?? null },
      unit: l.unidad, quantity: l.cantidad, unit_price: l.precio, new_price: tope === null ? l.venta ?? null : null,
    })),
  });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  return { ok: true, compra: data as string };
}

export async function pagarCompra(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirCompras();
  const r = z.object({
    id: z.uuid(), clave: z.uuid(), importe: numero("Escribe el importe", empresa.country).refine((n) => n > 0, "Mayor que cero"), metodo: z.string().refine(esMetodo, "Elige cómo pagaste"),
    referencia: opcional(80), fecha: z.iso.date("Elige una fecha").refine((v) => v <= fechaEn(empresa.country), "No puede ser una fecha futura"), caja: z.literal("si").optional(),
  }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const d = r.data;
  const { error } = await supabase.rpc("pay_purchase", { p_org: empresa.id, p_purchase: d.id, p_key: d.clave, p_amount: d.importe, p_method: d.metodo, p_reference: d.referencia ?? null, p_paid_on: d.fecha, p_from_cash: d.caja === "si" && d.metodo === "cash" });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Pago registrado." };
}

const motivo = (datos: FormData) => String(datos.get("motivo") ?? "").slice(0, 300);

export async function anularPago(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirCompras();
  const { error } = await supabase.rpc("void_purchase_payment", { p_org: empresa.id, p_payment: z.uuid().parse(datos.get("id")), p_reason: motivo(datos) });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Pago anulado." };
}

export async function anularCompra(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirCompras();
  const { error } = await supabase.rpc("void_purchase", { p_org: empresa.id, p_purchase: z.uuid().parse(datos.get("id")), p_reason: motivo(datos) });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Compra anulada." };
}

export async function guardarProveedor(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirCompras();
  const r = z.object({ id: z.uuid().optional(), notas: opcional(4000), ...camposProveedor }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { id, notas, ...p } = r.data, fila = { ...comoProveedor(p), notes: notas ?? null };
  const { data, error } = id
    ? await supabase.from("suppliers").update(fila).eq("org_id", empresa.id).eq("id", id).select("id")
    : await supabase.from("suppliers").insert({ org_id: empresa.id, ...fila }).select("id");
  if (error || !data.length) return { ok: false, mensaje: mensajeDe(error ?? { message: "sin_permiso" }), valores: valoresDe(datos) };
  refrescar();
  if (!id) redirect(`/dashboard/compras/proveedores/${data[0].id}`);
  return { ok: true, mensaje: "Datos guardados." };
}

export async function archivarProveedor(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirCompras();
  const { data, error } = await supabase.from("suppliers").update({ archived_at: datos.get("archivar") === "si" ? new Date().toISOString() : null }).eq("org_id", empresa.id).eq("id", z.uuid().parse(datos.get("id"))).select("id");
  if (error || !data.length) return { ok: false, mensaje: mensajeDe(error ?? { message: "sin_permiso" }) };
  refrescar();
  return { ok: true, mensaje: datos.get("archivar") === "si" ? "Proveedor archivado." : "Proveedor reactivado." };
}
