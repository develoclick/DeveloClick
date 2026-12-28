"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDe, mensajeDe } from "@/lib/errores";
import { exigirApp } from "@/lib/sesion";
import { fallo, leerNumero, numero, opcional, texto, valoresDe, type Estado } from "@/lib/validacion/comun";
import { leerProductos, MAX_FILAS } from "./importar";

const RUTA = "/dashboard/inventario";
const campos = (pais: string) => ({
  nombre: texto(1, 160, "Escribe el nombre del producto"),
  sku: opcional(60), barras: opcional(60), categoria: opcional(60),
  unidad: texto(1, 20, "Escribe la unidad, por ejemplo: metro"),
  costo: numero("Escribe un número", pais), precio: numero("Escribe un número", pais), minimo: numero("Escribe un número", pais),
});

const refrescar = () => revalidatePath("/dashboard", "layout");

export async function crearProducto(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("inventario");
  const r = z.object({ ...campos(empresa.country), stock: numero("Escribe un número", empresa.country) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const p = r.data;
  const { error } = await supabase.rpc("create_products", {
    p_org: empresa.id,
    p_items: [{ name: p.nombre, sku: p.sku, barcode: p.barras, category: p.categoria, unit: p.unidad, cost: p.costo, price: p.precio, min_stock: p.minimo, stock: p.stock }],
  });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  if (datos.get("otro")) return { ok: true, mensaje: `«${p.nombre}» se guardó. Puedes agregar otro.` };
  redirect(`${RUTA}?q=${encodeURIComponent(p.sku ?? p.nombre)}`);
}

export async function editarProducto(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa, veCostos, tope } = await exigirApp("inventario");
  const r = z.object({ id: z.uuid(), ...campos(empresa.country) }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const p = r.data;

  let categoria: string | null = null;
  if (p.categoria) {
    const { data: lista } = await supabase.from("categories").select("id, name").eq("org_id", empresa.id);
    categoria = lista?.find((c) => c.name.toLowerCase() === p.categoria!.toLowerCase())?.id ?? null;
    if (!categoria) {
      const { data, error } = await supabase.from("categories").insert({ org_id: empresa.id, name: p.categoria }).select("id").single();
      if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
      categoria = data.id;
    }
  }
  const { data, error } = await supabase.from("products")
    .update({ name: p.nombre, sku: p.sku ?? null, barcode: p.barras ?? null, category_id: categoria, unit: p.unidad, min_stock: p.minimo, ...(veCostos && { cost: p.costo }), ...(tope === null && { price: p.precio }) })
    .eq("org_id", empresa.id).eq("id", p.id).select("id");
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  // Con RLS, un UPDATE sin permiso no falla: simplemente no cambia nada.
  if (!data.length) return { ok: false, mensaje: mensajeDe({ message: "sin_permiso" }), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Producto actualizado." };
}

export async function archivarProducto(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("inventario");
  const archivar = datos.get("archivar") === "si";
  const { data, error } = await supabase.from("products").update({ archived_at: archivar ? new Date().toISOString() : null })
    .eq("org_id", empresa.id).eq("id", z.uuid().parse(datos.get("id"))).select("id");
  if (error || !data.length) return { ok: false, mensaje: mensajeDe(error ?? { message: "sin_permiso" }) };
  refrescar();
  return { ok: true, mensaje: archivar ? "Producto archivado. Su historial se conserva." : "Producto reactivado." };
}

export async function registrarMovimiento(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("inventario");
  const num = (v: unknown) => (typeof v === "string" && v.trim() ? (leerNumero(v, empresa.country) ?? NaN) : undefined);
  const r = z.object({
    producto: z.uuid(),
    tipo: z.enum(["in", "out", "adjust"], { error: "Elige el tipo de movimiento" }),
    cantidad: z.preprocess(num, z.number({ error: "Escribe una cantidad" }).min(0, "No puede ser negativa").max(9_999_999_999, "Demasiado grande")),
    costo: z.preprocess(num, z.number({ error: "Escribe un número" }).min(0, "No puede ser negativo").max(9_999_999_999, "Demasiado grande").optional()),
    nota: opcional(300),
  }).safeParse(Object.fromEntries(datos));
  if (!r.success) return fallo(r.error, datos);
  const m = r.data;
  const { error } = await supabase.rpc("record_movement", {
    p_org: empresa.id, p_product: m.producto, p_type: m.tipo, p_quantity: m.cantidad, p_unit_cost: m.tipo === "in" ? (m.costo ?? null) : null, p_note: m.nota ?? null,
  });
  if (error) return { ok: false, mensaje: mensajeDe(error), valores: valoresDe(datos) };
  refrescar();
  return { ok: true, mensaje: "Movimiento registrado." };
}

export async function importarProductos(_: Estado, datos: FormData): Promise<Estado> {
  const { supabase, empresa } = await exigirApp("inventario");
  const { filas } = leerProductos(String(datos.get("texto") ?? "").slice(0, 900_000), empresa.country);
  if (!filas.length) return { ok: false, mensaje: "Pega al menos una fila de productos." };
  if (filas.length > MAX_FILAS) return { ok: false, mensaje: `Pega como máximo ${MAX_FILAS.toLocaleString("es-PE")} filas por vez.` };
  const malas = filas.filter((f) => f.error);
  if (malas.length) return { ok: false, mensaje: `Corrige ${malas.length === 1 ? "la fila marcada" : `las ${malas.length} filas marcadas`} y vuelve a pegar la lista.` };
  const { error } = await supabase.rpc("create_products", { p_org: empresa.id, p_items: filas.map((f) => f.producto) });
  if (error) {
    const fila = codigoDe(error) === "codigo_repetido" ? filas[Number(error.details) - 1] : undefined;
    return { ok: false, mensaje: fila ? `La fila ${fila.linea} («${fila.producto.name}») usa un SKU o código de barras que ya existe en tu inventario. No se guardó ninguna.` : mensajeDe(error) };
  }
  refrescar();
  redirect(`${RUTA}?importados=${filas.length}`);
}
