import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { cantidad, dinero, fechaHora, fechaLarga, precioUnitario } from "@/lib/formato";
import type { Emisor } from "@/modulos/cotizaciones/datos";
import { herramientasTexto } from "@/modulos/documentos/pdf";
import { PAISES } from "@/modulos/organizacion/paises";
import type { LineaVenta, Pago, Venta } from "./datos";
import { METODOS } from "./metodos";

const mm = 72 / 25.4;
// Papel de 80 mm; las impresoras térmicas imprimen unos 72.
const ANCHO = 80 * mm, M = 5 * mm, UTIL = ANCHO - 2 * M;
const NEGRO = rgb(0, 0, 0);

/** Nota de venta en una tira de 80 mm, tan larga como haga falta. Solo negro: la impresora térmica no hace grises. */
export async function crearTicket(v: Venta, lineas: LineaVenta[], pagos: Pago[], vence: string | null, emisor: Emisor, logo: string | null) {
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica), negrita = await doc.embedFont(StandardFonts.HelveticaBold);
  const { limpio, partir } = herramientasTexto(normal);
  // Primero se anota qué va y a qué altura; con el largo total ya conocido se crea la hoja.
  const trazos: ((alto: number) => void)[] = [];
  const hoja = () => doc.getPage(0);
  let y = M;
  const escribir = (s: string, x: number, yy: number, f: PDFFont, t: number) => trazos.push((alto) => hoja().drawText(limpio(s), { x, y: alto - yy, size: t, font: f, color: NEGRO }));
  const centrado = (s: string, f = normal, t = 8.5) => { for (const l of partir(s, UTIL, f, t)) { y += t * 1.25; escribir(l, (ANCHO - f.widthOfTextAtSize(l, t)) / 2, y, f, t); } };
  const parrafo = (s: string, f = normal, t = 8.5) => { for (const l of partir(s, UTIL, f, t)) { y += t * 1.25; escribir(l, M, y, f, t); } };
  const fila = (a: string, b: string, f = normal, t = 8.5) => {
    const der = limpio(b), ancho = f.widthOfTextAtSize(der, t);
    partir(a, UTIL - ancho - 8, f, t).forEach((l, i) => { y += t * 1.25; escribir(l, M, y, f, t); if (!i) escribir(der, ANCHO - M - ancho, y, f, t); });
  };
  const raya = () => { y += 6; const yy = y; trazos.push((alto) => hoja().drawLine({ start: { x: M, y: alto - yy }, end: { x: ANCHO - M, y: alto - yy }, thickness: 0.7, color: NEGRO, dashArray: [2, 2] })); y += 2; };

  if (logo) {
    try {
      const img = await doc.embedPng(Buffer.from(logo, "base64"));
      const e = Math.min(110 / img.width, 42 / img.height, 1), [an, al] = [img.width * e, img.height * e];
      y += al;
      const yy = y;
      trazos.push((alto) => hoja().drawImage(img, { x: (ANCHO - an) / 2, y: alto - yy, width: an, height: al }));
      y += 4;
    } catch { /* Sin logo antes que sin ticket. */ }
  }
  const fiscal = PAISES.find((p) => p.codigo === emisor.country)?.fiscal ?? "Id. fiscal";
  centrado(emisor.name, negrita, 11);
  for (const d of [emisor.tax_id && `${fiscal}: ${emisor.tax_id}`, emisor.address, emisor.phone && `Tel. ${emisor.phone}`]) if (d) centrado(d);
  raya();
  const anulada = v.status === "voided";
  centrado(`${anulada ? "VENTA ANULADA" : "NOTA DE VENTA"} ${v.code}`, negrita, 10);
  centrado(fechaHora(v.created_at));
  if (v.customer_data) parrafo(`Cliente: ${v.customer_data.name}${v.customer_data.tax_id ? `, ${fiscal} ${v.customer_data.tax_id}` : ""}`);
  raya();
  for (const l of lineas) {
    parrafo(l.description);
    fila(`${cantidad(l.quantity)} ${l.unit} x ${precioUnitario(l.unit_price, v.currency)}${l.discount > 0 ? `, -${cantidad(l.discount)}%` : ""}`, dinero(l.total, v.currency));
    y += 2;
  }
  raya();
  if (v.tax_rate > 0 && !v.tax_included) { fila("Subtotal", dinero(v.subtotal, v.currency)); fila(`${v.tax_name} (${cantidad(v.tax_rate)}%)`, dinero(v.tax, v.currency)); }
  fila("TOTAL", dinero(v.total, v.currency), negrita, 12);
  y += 2;
  for (const p of pagos) fila(METODOS[p.method], dinero(p.amount, v.currency));
  if (v.credit > 0) fila(vence ? `Al crédito, vence el ${fechaLarga(vence)}` : "Al crédito", dinero(v.credit, v.currency));
  if (v.returned_total > 0) fila("Devuelto después", dinero(-v.returned_total, v.currency));
  raya();
  centrado("Nota de venta. No es un comprobante de pago ni reemplaza a la boleta o factura.", normal, 7.5);
  // Más ancho que alto, algunas impresoras lo girarían.
  y = Math.max(y + 8 * mm, ANCHO + mm);

  doc.addPage([ANCHO, y]);
  for (const t of trazos) t(y);
  doc.setTitle(`Ticket ${v.code}`);
  doc.setAuthor(emisor.name);
  doc.setLanguage("es");
  return doc.save();
}
