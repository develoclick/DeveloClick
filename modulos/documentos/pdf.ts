import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { cantidad, dinero, precioUnitario } from "@/lib/formato";
import { PAISES } from "@/modulos/organizacion/paises";
import type { DatosCliente, Emisor, Linea } from "@/modulos/cotizaciones/datos";

const [ANCHO, ALTO, M] = [595.28, 841.89, 48]; // A4, en puntos
const PIE = 62;
const NAVY = rgb(0.039, 0.082, 0.149), GRIS = rgb(0.365, 0.404, 0.475), BORDE = rgb(0.79, 0.81, 0.84), ROJO = rgb(0.741, 0.122, 0.137);
const DERECHA = ANCHO - M;
/** Borde derecho de cada columna numérica. */
const COL = { cantidad: 322, unidad: 330, precio: 446, descuento: 484, importe: DERECHA };
const ANCHO_DESCRIPCION = 218;

export type Documento = {
  titulo: string; alerta?: boolean; codigo: string;
  /** Hasta dos renglones bajo el código. */
  datos: string[];
  asunto?: string | null; moneda: string; desglose: [string, number][]; total: number; aclaracion?: string;
  /** Cómo se pagó, debajo del total. */
  pagos?: [string, number][]; condiciones?: string | null; pie: string; nombre: string;
};

/** Limpieza y corte de texto que comparten la hoja A4 y el ticket. */
export function herramientasTexto(normal: PDFFont) {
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
  return { limpio, partir };
}

/** Hoja A4 que comparten la cotización y la nota de venta. */
export async function crearDocumento(c: Documento, lineas: Linea[], cliente: DatosCliente | null, emisor: Emisor, logo: string | null) {
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
  const { limpio, partir } = herramientasTexto(normal);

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
  poner(c.titulo, DERECHA, y - 12, { f: negrita, t: 15, color: c.alerta ? ROJO : NAVY, der: true });
  [c.codigo, ...c.datos].forEach((x, i) => poner(x, DERECHA, y - 28 - i * 13, { f: i ? normal : negrita, der: true, color: i ? GRIS : NAVY }));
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

  if (cliente) {
    poner("Cliente", M, y, { t: 8.5, color: GRIS });
    y -= 14;
    for (const l of partir(cliente.name, DERECHA - M, negrita, 11)) { poner(l, M, y, { f: negrita, t: 11 }); y -= 14; }
    const contacto = [cliente.contact && `Atención: ${cliente.contact}`, cliente.phone, cliente.email].filter(Boolean).join("  ·  ");
    for (const dato of [cliente.tax_id && `${fiscal}: ${cliente.tax_id}`, cliente.address, contacto])
      if (dato) for (const l of partir(dato, DERECHA - M, normal, 9.5)) { poner(l, M, y, { color: GRIS }); y -= 12.5; }
  }
  if (c.asunto) {
    y -= 8;
    for (const l of partir(c.asunto, DERECHA - M, negrita, 10.5)) { poner(l, M, y, { f: negrita, t: 10.5 }); y -= 14; }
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
    poner(precioUnitario(l.unit_price, c.moneda), COL.precio, y, { der: true });
    if (l.discount > 0) poner(`${cantidad(l.discount)}%`, COL.descuento, y, { der: true });
    poner(dinero(l.total, c.moneda), COL.importe, y, { der: true });
    for (const t of texto) { poner(t, M, y); y -= 12.5; }
    if (l.sku) { poner(l.sku, M, y, { t: 8, color: GRIS }); y -= 11; }
    raya(y + 3);
    y -= 11;
  }

  caben(76);
  y -= 6;
  for (const [t, v] of c.desglose) { poner(t, 420, y, { color: GRIS, der: true }); poner(dinero(v, c.moneda), DERECHA, y, { der: true }); y -= 15; }
  y -= 3;
  poner("Total", 420, y, { f: negrita, t: 12, der: true });
  poner(dinero(c.total, c.moneda), DERECHA, y, { f: negrita, t: 12, der: true });
  y -= 18;
  if (c.aclaracion) poner(c.aclaracion, DERECHA, y, { t: 8.5, color: GRIS, der: true });
  for (const [t, v] of c.pagos ?? []) { caben(16); poner(t, 420, y, { color: GRIS, der: true }); poner(dinero(v, c.moneda), DERECHA, y, { der: true }); y -= 15; }
  y -= 26;

  if (c.condiciones) {
    caben(40);
    poner("Condiciones", M, y, { f: negrita });
    y -= 15;
    for (const l of partir(c.condiciones, DERECHA - M, normal, 9.5)) { caben(14); poner(l, M, y); y -= 13; }
  }

  const hojas = doc.getPages();
  hojas.forEach((h, i) => {
    hoja = h;
    raya(PIE - 14);
    poner(c.pie, M, PIE - 28, { t: 8, color: GRIS });
    poner(`${c.codigo}  ·  Página ${i + 1} de ${hojas.length}`, DERECHA, PIE - 28, { t: 8, color: GRIS, der: true });
  });
  doc.setTitle(c.nombre);
  doc.setAuthor(emisor.name);
  doc.setLanguage("es");
  return doc.save();
}
