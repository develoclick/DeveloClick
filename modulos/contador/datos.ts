import "server-only";
import { redirect } from "next/navigation";
import { fechaEn } from "@/lib/cotizacion";
import { exigirApp } from "@/lib/sesion";
import { armarReporte, mesElegido, rango, type Datos } from "./reporte";

/** El reporte del mes para quien lo pide. Solo Perú: habla de boletas, facturas e IGV. */
export async function reporteContador(pedido: string | undefined | null) {
  const c = await exigirApp("ventas");
  if (c.empresa.country !== "PE") redirect("/dashboard/ventas/reportes");
  const hoy = fechaEn(c.empresa.country), mes = mesElegido(pedido, hoy), { desde, hasta } = rango(mes);
  const { data, error } = await c.supabase.rpc("accountant_report", { p_org: c.empresa.id, p_from: desde, p_to: hasta });
  if (error) throw new Error("No se pudo leer el reporte");
  return { empresa: c.empresa, hoy, mes, abierto: hasta >= hoy, conCompras: c.veCostos && c.apps.includes("inventario"), ...armarReporte(data as Datos) };
}
export type ReporteContador = Awaited<ReturnType<typeof reporteContador>>;
