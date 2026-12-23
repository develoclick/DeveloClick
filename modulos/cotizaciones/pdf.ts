import "server-only";
import { cantidad, fechaLarga } from "@/lib/formato";
import { crearDocumento } from "@/modulos/documentos/pdf";
import type { Cotizacion, DatosCliente, Emisor, Linea } from "./datos";

export function crearPdf(c: Cotizacion, lineas: Linea[], cliente: DatosCliente, emisor: Emisor, logo: string | null) {
  const borrador = c.state === "draft", codigo = c.code ?? "Sin número", conImpuesto = c.tax_rate > 0;
  return crearDocumento({
    titulo: borrador ? "BORRADOR" : "COTIZACIÓN", alerta: borrador, codigo, nombre: `Cotización ${codigo}`,
    datos: [`Fecha: ${fechaLarga(c.sent_at ?? c.created_at)}`, `Válida hasta: ${fechaLarga(c.valid_until)}`],
    asunto: c.subject, moneda: c.currency, total: c.total, condiciones: c.terms,
    desglose: conImpuesto ? [["Subtotal", c.subtotal], [`${c.tax_name} (${cantidad(c.tax_rate)}%)`, c.tax]] : [],
    aclaracion: conImpuesto ? (c.tax_included ? `Los precios incluyen ${c.tax_name}.` : `Los precios unitarios no incluyen ${c.tax_name}.`) : undefined,
    pie: "Este documento es una cotización. No es un comprobante de pago.",
  }, lineas, cliente, emisor, logo);
}
