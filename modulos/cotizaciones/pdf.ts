import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { cantidad, dinero, fechaLarga, precioUnitario } from "@/lib/formato";
import { PAISES } from "@/modulos/organizacion/paises";
import type { Cotizacion, DatosCliente, Emisor, Linea } from "./datos";

const [ANCHO, ALTO, M] = [595.28, 841.89, 48]; // A4, en puntos
const PIE = 62;
const NAVY = rgb(0.039, 0.082, 0.149), GRIS = rgb(0.365, 0.404, 0.475), BORDE = rgb(0.79, 0.81, 0.84), ROJO = rgb(0.741, 0.122, 0.137);
const DERECHA = ANCHO - M;
/** Borde derecho de cada columna numérica. */
const COL = { cantidad: 322, unidad: 330, precio: 446, descuento: 484, importe: DERECHA };
const ANCHO_DESCRIPCION = 218;

export async function crearPdf(c: Cotizacion, lineas: Linea[], cliente: DatosCliente, emisor: Emisor, logo: string | null) {
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
  // Las fuentes estándar cubren español y €, pero no emojis ni otros alfabetos: sin este filtro el PDF fallaría entero.
  const admitidos = new Set(normal.getCharacterSet());
  const limpio = (s: string) => [...s.normalize("NFC").replace(/[\t\u202f\u2009]/g, " ")].map((x) => (admitidos.has(x.codePointAt(0)!) ? x : "?")).join("");

  function partir(s: string, ancho: number, f: PDFFont, t: number) {
    const salida: string[] = [];
    for (const parrafo of s.replace(/\r/g, "").split("\n")) {
      let linea = "";
      for (let palabra of limpio(parrafo).split(" ")) {
        const junta = linea ? `${linea} ${palabra}` : palabra;
        if (f.widthOfTextAtSize(junta, t) <= ancho) { linea = junta; continue; }
        if (linea) salida.push(linea);
        // Una palabra más ancha que la columna se corta por letras.
        while (f.widthOfTextAtSize(palabra, t) > ancho) {
          let n = palabra.length - 1;
          while (n > 1 && f.widthOfTextAtSize(palabra.slice(0, n), t) > ancho) n--;
          salida.push(palabra.slice(0, n));
          palabra = palabra.slice(n);
        }
        linea = palabra;
      }
      salida.push(linea);
    }
    return salida;
  }

  let hoja!: PDFPage;
  let y = 0;
  type Opc = { f?: PDFFont; t?: number; color?: typeof NAVY; der?: boolean };
  const poner = (s: string, x: number, yy: number, { f = normal, t = 9.5, color = NAVY, der }: Opc = {}) => {
    const v = limpio(s);
    hoja.drawText(v, { x: der ? x - f.widthOfTextAtSize(v, t) : x, y: yy, size: t, font: f, color });
  };
  const raya = (yy: number, color = BORDE, grosor = 0.7) => hoja.drawLine({ start: { x: M, y: yy }, end: { x: DERECHA, y: yy }, thickness: grosor, color });
  const nueva = () => { hoja = doc.addPage([ANCHO, ALTO]); y = ALTO - M; };
  const caben = (alto: number, alSaltar?: () => void) => { if (y - alto < PIE) { nueva(); alSaltar?.(); } };

  nueva();
  const borrador = c.state === "draft";
  const codigo = c.code ?? "Sin número";
  poner(borrador ? "BORRADOR" : "COTIZACIÓN", DERECHA, y - 12, { f: negrita, t: 15, color: borrador ? ROJO : NAVY, der: true });
  [[codigo, negrita], [`Fecha: ${fechaLarga(c.sent_at ?? c.created_at)}`, normal], [`Válida hasta: ${fechaLarga(c.valid_until)}`, normal]].forEach(([s, f], i) =>
    poner(s as string, DERECHA, y - 28 - i * 13, { f: f as PDFFont, der: true, color: i ? GRIS : NAVY }));
  const pisoDerecho = y - 58;

  if (logo) {
    try {
      const img = await doc.embedPng(Buffer.from(logo, "base64"));
      const e = Math.min(170 / img.width, 54 / img.height, 1);
      hoja.drawImage(img, { x: M, y: y - img.height * e, width: img.width * e, height: img.height * e });
      y -= img.height * e + 16;
    } catch { /* Sin logo antes que sin PDF. */ }
  }
  const fiscal = PAISES.find((p) => p.codigo === emisor.country)?.fiscal ?? "Id. fiscal";
  for (const l of partir(emisor.name, 290, negrita, 12.5)) { poner(l, M, y - 9, { f: negrita, t: 12.5 }); y -= 15; }
  for (const dato of [emisor.tax_id && `${fiscal}: ${emisor.tax_id}`, emisor.address, emisor.phone && `Tel. ${emisor.phone}`])
    if (dato) for (const l of partir(dato, 290, normal, 9.5)) { poner(l, M, y - 9, { color: GRIS }); y -= 12.5; }
  y = Math.min(y, pisoDerecho) - 16;
  raya(y, NAVY, 1);
  y -= 18;

  poner("Cliente", M, y, { t: 8.5, color: GRIS });
  y -= 14;
  for (const l of partir(cliente.name, DERECHA - M, negrita, 11)) { poner(l, M, y, { f: negrita, t: 11 }); y -= 14; }
  const contacto = [cliente.contact && `Atención: ${cliente.contact}`, cliente.phone, cliente.email].filter(Boolean).join("  ·  ");
  for (const dato of [cliente.tax_id && `${fiscal}: ${cliente.tax_id}`, cliente.address, contacto])
    if (dato) for (const l of partir(dato, DERECHA - M, normal, 9.5)) { poner(l, M, y, { color: GRIS }); y -= 12.5; }
  if (c.subject) {
    y -= 8;
    for (const l of partir(c.subject, DERECHA - M, negrita, 10.5)) { poner(l, M, y, { f: negrita, t: 10.5 }); y -= 14; }
  }
  y -= 12;

  const conDescuento = lineas.some((l) => l.discount > 0);
  const cabecera = () => {
    const o = { t: 8.5, color: GRIS };
    poner("Descripción", M, y, o);
    poner("Cantidad", COL.cantidad, y, { ...o, der: true });
    poner("Precio unit.", COL.precio, y, { ...o, der: true });
    if (conDescuento) poner("Desc.", COL.descuento, y, { ...o, der: true });
    poner("Importe", COL.importe, y, { ...o, der: true });
    raya(y - 6);
    y -= 20;
  };
  cabecera();
  for (const l of lineas) {
    const texto = partir(l.description, ANCHO_DESCRIPCION, normal, 9.5);
    const alto = texto.length * 12.5 + (l.sku ? 11 : 0) + 8;
    caben(alto, cabecera);
    poner(cantidad(l.quantity), COL.cantidad, y, { der: true });
    poner(partir(l.unit, 52, normal, 8.5)[0], COL.unidad, y, { t: 8.5, color: GRIS });
    poner(precioUnitario(l.unit_price, c.currency), COL.precio, y, { der: true });
    if (l.discount > 0) poner(`${cantidad(l.discount)}%`, COL.descuento, y, { der: true });
    poner(dinero(l.total, c.currency), COL.importe, y, { der: true });
    for (const t of texto) { poner(t, M, y); y -= 12.5; }
    if (l.sku) { poner(l.sku, M, y, { t: 8, color: GRIS }); y -= 11; }
    raya(y + 3);
    y -= 11;
  }

  caben(76);
  y -= 6;
  const etiqueta = `${c.tax_name} (${cantidad(c.tax_rate)}%)`;
  const filas: [string, number][] = c.tax_rate > 0 ? [["Subtotal", c.subtotal], [etiqueta, c.tax]] : [];
  for (const [t, v] of filas) { poner(t, 420, y, { color: GRIS, der: true }); poner(dinero(v, c.currency), DERECHA, y, { der: true }); y -= 15; }
  y -= 3;
  poner("Total", 420, y, { f: negrita, t: 12, der: true });
  poner(dinero(c.total, c.currency), DERECHA, y, { f: negrita, t: 12, der: true });
  y -= 18;
  if (c.tax_rate > 0) poner(c.tax_included ? `Los precios incluyen ${c.tax_name}.` : `Los precios unitarios no incluyen ${c.tax_name}.`, DERECHA, y, { t: 8.5, color: GRIS, der: true });
  y -= 26;

  if (c.terms) {
    caben(40);
    poner("Condiciones", M, y, { f: negrita });
    y -= 15;
    for (const l of partir(c.terms, DERECHA - M, normal, 9.5)) { caben(14); poner(l, M, y); y -= 13; }
  }

  const hojas = doc.getPages();
  hojas.forEach((h, i) => {
    hoja = h;
    raya(PIE - 14);
    poner("Este documento es una cotización. No es un comprobante de pago.", M, PIE - 28, { t: 8, color: GRIS });
    poner(`${codigo}  ·  Página ${i + 1} de ${hojas.length}`, DERECHA, PIE - 28, { t: 8, color: GRIS, der: true });
  });
  doc.setTitle(`Cotización ${codigo}`);
  doc.setAuthor(emisor.name);
  doc.setLanguage("es");
  return doc.save();
}
