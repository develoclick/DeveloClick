import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CIFRADO_ACTIVO } from "@/lib/cifrado";
import type { EstadoDocumento, TipoComprobante } from "./comprobante";
import type { DocumentoBreve } from "./resumen";

/** Sin clave de cifrado y de servicio no se pueden guardar credenciales ni resultados: la función no se ofrece. */
export const FACTURACION_ACTIVA = CIFRADO_ACTIVO && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

export type Documento = {
  id: string; sale_id: string; ref_id: string | null; type: TipoComprobante; series: string; number: number; is_demo: boolean; status: EstadoDocumento;
  issued_on: string; currency: string; total: number; reason: string | null; message: string | null; link: string | null; pdf_url: string | null; xml_url: string | null; cdr_url: string | null; created_at: string; created_by_email: string | null; /** Se emitió sin cobrar porque ya se había entregado. */ before_payment: boolean;
};
export const DOCUMENTO = "id, sale_id, ref_id, type, series, number, is_demo, status, issued_on, currency, total, reason, message, link, pdf_url, xml_url, cdr_url, created_at, created_by_email, before_payment";
export type AjustesFactura = { is_demo: boolean; zero_tax_code: 8 | 9; series: { type: number; base: number; series: string; next_number: number }[] };

export const ESTADOS: Record<EstadoDocumento, { texto: string; clase: string }> = {
  pending: { texto: "Sin confirmar", clase: "text-ambar" },
  sent: { texto: "Enviado, falta SUNAT", clase: "text-ambar" },
  accepted: { texto: "Aceptado por SUNAT", clase: "text-verde" },
  rejected: { texto: "Rechazado por SUNAT", clase: "text-rojo" },
  error: { texto: "No se emitió", clase: "text-rojo" },
  voiding: { texto: "Baja en trámite", clase: "text-ambar" },
  voided: { texto: "Anulado", clase: "text-gris" },
  discarded: { texto: "Descartado", clase: "text-gris" },
};

export async function ajustesFactura(db: SupabaseClient, org: string): Promise<AjustesFactura | null> {
  const [a, s] = await Promise.all([
    db.from("invoice_settings").select("is_demo, zero_tax_code").eq("org_id", org).maybeSingle(),
    db.from("invoice_series").select("type, base, series, next_number").eq("org_id", org).order("type").order("base"),
  ]);
  if (a.error || s.error) throw new Error("No se pudo leer la facturación");
  return a.data && { ...(a.data as Omit<AjustesFactura, "series">), series: s.data as AjustesFactura["series"] };
}

export async function documentosDeVenta(db: SupabaseClient, org: string, venta: string) {
  const { data, error } = await db.from("electronic_documents").select(DOCUMENTO).eq("org_id", org).eq("sale_id", venta).neq("status", "discarded").order("created_at");
  if (error) throw new Error("No se pudieron leer los comprobantes");
  return data as Documento[];
}

/** Lo que no salió y lo que lleva más de tres días sin respuesta. */
export async function comprobantesPorAtender(db: SupabaseClient, org: string) {
  const { data, error } = await db.rpc("documents_attention", { p_org: org });
  if (error) throw new Error("No se pudieron leer los comprobantes");
  return data as { failed: number; waiting: number };
}

/** Comprobantes de varias ventas, agrupados por venta. */
export async function documentosDeVentas(db: SupabaseClient, org: string, ventas: string[]) {
  const mapa = new Map<string, DocumentoBreve[]>(), partes: string[][] = [];
  // De 100 en 100: la lista de ids viaja en la dirección.
  for (let i = 0; i < ventas.length; i += 100) partes.push(ventas.slice(i, i + 100));
  for (let i = 0; i < partes.length; i += 5) {
    const lote = await Promise.all(partes.slice(i, i + 5).map((ids) => db.from("electronic_documents").select("id, sale_id, ref_id, type, series, number, is_demo, status, created_at").eq("org_id", org).in("sale_id", ids).neq("status", "discarded")));
    for (const { data, error } of lote) {
      if (error) throw new Error("No se pudieron leer los comprobantes");
      for (const d of data as DocumentoBreve[]) mapa.set(d.sale_id, [...(mapa.get(d.sale_id) ?? []), d]);
    }
  }
  return mapa;
}

export async function listarDocumentos(db: SupabaseClient, org: string, ver: string, pagina = 1, porPagina = 50) {
  const desde = (pagina - 1) * porPagina;
  let c = db.from("electronic_documents").select(DOCUMENTO, { count: "exact" }).eq("org_id", org).neq("status", "discarded");
  if (ver === "pendientes") c = c.in("status", ["pending", "sent", "error", "rejected", "voiding"]);
  const { data, count, error } = await c.order("created_at", { ascending: false }).order("id").range(desde, desde + porPagina - 1);
  if (error && error.code !== "PGRST103") throw new Error("No se pudieron leer los comprobantes");
  return { documentos: (data ?? []) as Documento[], total: count ?? 0 };
}
