import "server-only";
import { cantidad, fechaLarga } from "@/lib/formato";
import type { Emisor } from "@/modulos/cotizaciones/datos";
import { crearDocumento } from "@/modulos/documentos/pdf";
import { nombreSaldo } from "./cobro";
import type { LineaVenta, Pago, Venta } from "./datos";
import { METODOS } from "./metodos";

/**
 * Nota de venta para entregar al cliente. No es comprobante de pago: por eso no
 * desglosa el impuesto, salvo que se sume aparte y sin él no cuadre el total.
 * La nota interna de la venta nunca se imprime.
 */
export function crearNota(v: Venta, lineas: LineaVenta[], pagos: Pago[], vence: string | null, emisor: Emisor, logo: string | null) {
  const anulada = v.status === "voided";
  return crearDocumento({
    titulo: anulada ? "VENTA ANULADA" : "NOTA DE VENTA", alerta: anulada, codigo: v.code, nombre: `Nota de venta ${v.code}`,
    datos: [`Fecha: ${fechaLarga(v.created_at)}`, ...(anulada && v.voided_at ? [`Anulada: ${fechaLarga(v.voided_at)}`] : [])],
    moneda: v.currency, total: v.total,
    desglose: v.tax_rate > 0 && !v.tax_included ? [["Subtotal", v.subtotal], [`${v.tax_name} (${cantidad(v.tax_rate)}%)`, v.tax]] : [],
    pagos: [...pagos.map((p): [string, number] => [METODOS[p.method], p.amount]), ...(v.credit > 0 ? [[nombreSaldo(v.collection, vence), v.credit] as [string, number]] : []), ...(v.returned_total > 0 ? [["Devuelto después", -v.returned_total] as [string, number]] : [])],
    pie: "Nota de venta. No es un comprobante de pago ni reemplaza a la boleta o factura.",
  }, lineas, v.customer_data ?? null, emisor, logo);
}
