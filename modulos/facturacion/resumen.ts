import { TIPOS, type EstadoDocumento, type TipoComprobante } from "./comprobante";

/** Lo que se sabe de un comprobante sin abrir la venta. */
export type DocumentoBreve = { id: string; sale_id: string; ref_id: string | null; type: TipoComprobante; series: string; number: number; is_demo: boolean; status: EstadoDocumento; created_at: string };
type VentaBreve = { status: string; collection: string; external_document: string | null; pending_document: 1 | 2 | null };
export type ResumenComprobante = { texto: string; detalle?: string; clase: string };

const DETALLE: Partial<Record<EstadoDocumento, [string, string]>> = {
  pending: ["Sin confirmar", "text-ambar"], sent: ["Falta SUNAT", "text-gris"], rejected: ["Rechazado por SUNAT", "text-rojo"], error: ["No se emitió", "text-rojo"],
  voiding: ["Baja en trámite", "text-ambar"], voided: ["Anulado", "text-gris"],
};
const VIGENTES = ["accepted", "sent", "voiding", "pending"];
/** Lo real antes que lo de prueba, lo vigente antes que lo fallido, lo último antes que lo viejo. */
const peso = (d: DocumentoBreve) => (d.is_demo ? 0 : 2) + (VIGENTES.includes(d.status) ? 1 : 0);

/** Qué boleta o factura tiene una venta, o por qué no tiene. */
export function resumenComprobante(v: VentaBreve, documentos: DocumentoBreve[] = []): ResumenComprobante {
  const d = documentos.filter((x) => x.type !== 3 && x.status !== "discarded").sort((a, b) => peso(b) - peso(a) || b.created_at.localeCompare(a.created_at))[0];
  // Una prueba no tapa la boleta de verdad hecha en otro sistema.
  if (v.external_document && (!d || d.is_demo)) return { texto: v.external_document, detalle: "De otro sistema", clase: "text-gris" };
  if (d) {
    const conNota = documentos.some((x) => x.ref_id === d.id && ["sent", "accepted"].includes(x.status));
    const [detalle, clase] = conNota ? ["Anulado con nota de crédito", "text-gris"] : DETALLE[d.status] ?? [undefined, "text-gris"];
    return { texto: `${TIPOS[d.type]} ${d.series}-${d.number}`, detalle: d.is_demo ? `De prueba${detalle ? `, ${detalle[0].toLowerCase()}${detalle.slice(1)}` : ""}` : detalle, clase };
  }
  if (v.status === "voided") return { texto: "Sin comprobante", clase: "text-gris" };
  if (v.pending_document) return v.collection === "paid"
    ? { texto: "Sin comprobante", detalle: `Falta emitir la ${TIPOS[v.pending_document].toLowerCase()}`, clase: "text-rojo" }
    : { texto: "Sin comprobante", detalle: `${TIPOS[v.pending_document]} al confirmar el pago`, clase: "text-gris" };
  return { texto: "Sin comprobante", clase: "text-gris" };
}
