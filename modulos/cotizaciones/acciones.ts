"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { relevancia } from "@/lib/busqueda";
import { fechaEn } from "@/lib/cotizacion";
import { mensajeDe } from "@/lib/errores";
import { CON_CLIENTES, exigirApp } from "@/lib/sesion";
import { fallo, opcional, texto, valoresDe, numero, type Estado } from "@/lib/validacion/comun";
import type { Tarifa } from "@/lib/precios";
import { listarProductos, tarifaDe } from "@/modulos/inventario/datos";
import { comoHallado, leerAjustes, listarClientes } from "./datos";
import { camposCliente, comoCliente, esquemaCotizacion, type EntradaCotizacion } from "./esquema";
import { logoValido } from "./logo";

const RUTA = "/dashboard/cotizaciones";
const refrescar = () => revalidatePath("/dashboard", "layout");

export async function guardarCotizacion(_: Estado, entrada: EntradaCotizacion): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const r = esquemaCotizacion(empresa.country, fechaEn(empresa.country)).safeParse(entrada);
  if (!r.success) {
    const errores: Record<string, string> = {};
    for (const i of r.error.issues) errores[i.path.join(".") || "general"] ??= i.message;
    return { ok: false, errores, mensaje: "Revisa los campos marcados. No se guardó nada todavía." };
  }
  const d = r.data;
  const { data, error } = await supabase.rpc("save_quote", {
    p_org: empresa.id, p_quote: d.id ?? null,
    p_data: {
      customer_id: d.cliente ?? null, customer: !d.cliente && d.nuevo ? comoCliente(d.nuevo) : null,
      subject: d.asunto ?? null, currency: d.moneda, tax_name: d.impuesto, tax_rate: d.tasa, tax_included: d.incluido,
      valid_until: d.vence, terms: d.condiciones ?? null,
    },
    p_items: d.lineas.map((l) => ({
      product_id: l.producto ?? null, sku: l.sku ?? null, description: l.descripcion, unit: l.unidad, quantity: l.cantidad, unit_price: l.precio, discount: l.descuento,
    })),
  });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  redirect(`${RUTA}/${data}`);
}

export async function cambiarEstado(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const r = z.object({ id: z.uuid(), estado: z.enum(["sent", "accepted", "rejected"]) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return { ok: false, mensaje: "Elige un estado válido." };
  const { error } = await supabase.rpc("set_quote_status", { p_org: empresa.id, p_quote: r.data.id, p_status: r.data.estado });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  return { ok: true, mensaje: "Estado actualizado." };
}

/** `version`: corrige la misma cotización. Sin ella, crea otra a partir de esta. */
export async function copiarCotizacion(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const { validity_days } = await leerAjustes(supabase, empresa);
  const { data, error } = await supabase.rpc("copy_quote", {
    p_org: empresa.id, p_quote: z.uuid().parse(datos.get("id")), p_version: datos.get("version") === "si", p_valid_until: fechaEn(empresa.country, validity_days),
  });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  redirect(`${RUTA}/${data}/editar`);
}

export async function eliminarBorrador(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const { data, error } = await supabase.from("quotes").delete().eq("org_id", empresa.id).eq("id", z.uuid().parse(datos.get("id"))).select("id");
  if (error || !data.length) return { ok: false, mensaje: mensajeDe(error ?? { message: "estado_invalido" }) };
  refrescar();
  redirect(RUTA);
}

export async function guardarSeguimiento(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const r = z.object({
    id: z.uuid(), accion: opcional(200),
    fecha: z.preprocess((v) => v || undefined, z.iso.date("Elige una fecha").optional()),
  }).refine((d) => !d.accion || d.fecha, { path: ["fecha"], message: "Elige cuándo hacerlo" })
    .refine((d) => !d.fecha || d.accion, { path: ["accion"], message: "Escribe qué toca hacer" }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { data, error } = await supabase.from("quotes").update({ next_action: r.data.accion ?? null, next_action_on: r.data.fecha ?? null })
    .eq("org_id", empresa.id).eq("id", r.data.id).select("id");
  if (error || !data.length) return { ok: false, mensaje: mensajeDe(error ?? { message: "sin_permiso" }), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: r.data.accion ? "Seguimiento guardado." : "Seguimiento retirado." };
}

export async function guardarAjustes(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const entero = (min: number, max: number) => z.coerce.number({ error: "Escribe un número" }).int("Sin decimales").min(min, `Desde ${min}`).max(max, `Hasta ${max.toLocaleString("es-PE")}`);
  const r = z.object({
    prefijo: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,8}$/, "Usa de 1 a 8 letras o números, sin espacios"),
    inicio: entero(1, 9_999_999), dias: entero(1, 365),
    impuesto: texto(1, 20, "Escribe el nombre del impuesto"), tasa: numero("Escribe un porcentaje", empresa.country, 100),
    incluido: z.enum(["si", "no"]), condiciones: opcional(2000),
  }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const a = r.data;
  const { error } = await supabase.rpc("save_quote_settings", {
    p_org: empresa.id,
    p_data: { prefix: a.prefijo, start_number: a.inicio, validity_days: a.dias, tax_name: a.impuesto, tax_rate: a.tasa, tax_included: a.incluido === "si", terms: a.condiciones ?? null },
  });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Ajustes guardados. Se usarán en las próximas cotizaciones." };
}

export async function guardarLogo(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const logo = String(datos.get("logo") ?? "");
  if (logo && !(await logoValido(logo))) return { ok: false, mensaje: "No pudimos leer esa imagen. Prueba con un PNG o JPG." };
  const { error } = await supabase.rpc("set_quote_logo", { p_org: empresa.id, p_logo: logo || null });
  if (error) return { ok: false, mensaje: mensajeDe(error) };
  refrescar();
  return { ok: true, mensaje: logo ? "Logo guardado." : "Logo retirado." };
}

export type ProductoHallado = { id: string; nombre: string; sku: string | null; tarifa: Tarifa; costo?: number; stock: number; parecido?: boolean };
export async function buscarProductos(q: string): Promise<ProductoHallado[]> {
  const { supabase, empresa, apps } = await exigirApp("cotizaciones", "ventas", "inventario");
  if (!apps.includes("inventario")) return [];
  const texto = String(q), { productos, parecidos } = await listarProductos(supabase, empresa.id, { q: texto }, 1);
  const hallados = productos.map((p) => ({ id: p.id, nombre: p.name, sku: p.sku, tarifa: tarifaDe(p), costo: p.cost ?? undefined, stock: p.stock, parecido: parecidos }));
  // Un código de barras leído con el lector es ese producto y ningún otro.
  const leido = productos.findIndex((p) => p.barcode && p.barcode === texto.trim());
  if (leido >= 0) return [hallados[leido]];
  const orden = new Map(productos.map((p) => [p.id, relevancia(texto, { nombre: p.name, codigos: [p.sku] })]));
  return hallados.sort((a, b) => orden.get(a.id)! - orden.get(b.id)!).slice(0, 8);
}

export type ClienteHallado = { id: string; nombre: string; detalle: string; mayorista: boolean; parecido?: boolean };
export async function buscarClientes(q: string): Promise<ClienteHallado[]> {
  const { supabase, empresa } = await exigirApp(...CON_CLIENTES);
  const { clientes, parecidos } = await listarClientes(supabase, empresa.id, { q: String(q) }, 1, 8);
  return clientes.map((c) => ({ ...comoHallado(c), parecido: parecidos }));
}

export async function guardarCliente(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa, tope } = await exigirApp(...CON_CLIENTES);
  const r = z.object({ id: z.uuid().optional(), notas: opcional(4000), precios: z.enum(["normal", "mayor"]).optional(), ...camposCliente }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const { id, notas, precios, ...c } = r.data;
  const fila = { ...comoCliente(c), notes: notas ?? null, ...(precios && tope === null && { wholesale: precios === "mayor" }) };
  const { data, error } = id
    ? await supabase.from("customers").update(fila).eq("org_id", empresa.id).eq("id", id).select("id")
    : await supabase.from("customers").insert({ org_id: empresa.id, ...fila }).select("id");
  if (error || !data.length) return { ok: false, mensaje: mensajeDe(error ?? { message: "sin_permiso" }), valores: valoresDe(datos) };
  refrescar();
  if (!id) redirect(`/dashboard/clientes/${data[0].id}`);
  return { ok: true, mensaje: "Cliente actualizado. Lo ya emitido conserva los datos anteriores." };
}

export async function archivarCliente(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp(...CON_CLIENTES);
  const archivar = datos.get("archivar") === "si";
  const { data, error } = await supabase.from("customers").update({ archived_at: archivar ? new Date().toISOString() : null })
    .eq("org_id", empresa.id).eq("id", z.uuid().parse(datos.get("id"))).select("id");
  if (error || !data.length) return { ok: false, mensaje: mensajeDe(error ?? { message: "sin_permiso" }) };
  refrescar();
  return { ok: true, mensaje: archivar ? "Cliente archivado. Su historial se conserva." : "Cliente reactivado." };
}
