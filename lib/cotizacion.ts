/**
 * Vista previa de totales mientras se escribe. El importe que vale es el que
 * calcula la base (save_quote); tests/db/cotizaciones.test.ts comprueba que
 * coinciden. Trabaja con enteros: 1.005 × 100 en coma flotante pierde un céntimo.
 */
export type LineaCalculo = { cantidad: number; precio: number; descuento: number };

const entero = (n: number, decimales: number) => BigInt(Math.round(n * 10 ** decimales));
/** División con redondeo de la mitad hacia arriba, igual que round() de Postgres. Solo positivos. */
const dividir = (a: bigint, b: bigint) => (2n * a + b) / (2n * b);

const decimalesDe = (moneda: string) => (moneda === "CLP" ? 0 : 2);

function lineaEnCentimos(l: LineaCalculo, dec: number) {
  // cantidad ×10³, precio ×10⁴ y descuento ×10² sobre 100 suman 11 decimales.
  const bruto = entero(l.cantidad, 3) * entero(l.precio, 4) * (10_000n - entero(l.descuento, 2));
  return dividir(bruto, 10n ** BigInt(11 - dec));
}

export const totalLinea = (l: LineaCalculo, moneda: string) => {
  const dec = decimalesDe(moneda);
  return Number(lineaEnCentimos(l, dec)) / 10 ** dec;
};

export function totales(lineas: LineaCalculo[], tasa: number, incluido: boolean, moneda: string) {
  const dec = decimalesDe(moneda);
  const suma = lineas.reduce((t, l) => t + lineaEnCentimos(l, dec), 0n);
  const t = entero(tasa, 2);
  const subtotal = incluido ? dividir(suma * 10_000n, 10_000n + t) : suma;
  const impuesto = incluido ? suma - subtotal : dividir(suma * t, 10_000n);
  const n = (x: bigint) => Number(x) / 10 ** dec;
  return { subtotal: n(subtotal), impuesto: n(impuesto), total: n(subtotal + impuesto) };
}

const ZONAS: Record<string, string> = { MX: "America/Mexico_City", CO: "America/Bogota", CL: "America/Santiago", EC: "America/Guayaquil", ES: "Europe/Madrid" };

/** Fecha AAAA-MM-DD de hoy (más `dias`) en el país de la empresa. Igual que private.today_in. */
export function fechaEn(pais: string, dias = 0, ahora = new Date()) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: ZONAS[pais] ?? "America/Lima" }).format(ahora);
  return new Date(Date.parse(hoy) + dias * 86_400_000).toISOString().slice(0, 10);
}
