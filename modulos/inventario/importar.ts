import { leerNumero } from "@/lib/validacion/comun";

/** Lee productos pegados desde Excel (tabuladores) o de un CSV. Función pura:
 *  la usa la vista previa en el navegador y, otra vez, el servidor al guardar. */

export type Producto = { name: string; sku?: string; barcode?: string; category?: string; unit?: string; cost: number; price: number; stock: number; min_stock: number; wholesale_price?: number; wholesale_from?: number };
export type Fila = { linea: number; producto: Producto; error?: string };
export const MAX_FILAS = 2000;

type Clave = keyof Producto;
const SINONIMOS: Record<Clave, string[]> = {
  name: ["nombre", "producto", "descripcion", "articulo", "item"],
  sku: ["sku", "codigo", "cod", "codigo interno", "referencia"],
  barcode: ["codigo de barras", "barras", "ean", "barcode"],
  category: ["categoria", "familia", "linea", "rubro"],
  unit: ["unidad", "und", "um", "medida", "unidad de medida"],
  cost: ["costo", "costo unitario", "precio compra", "precio de compra", "coste"],
  price: ["precio", "precio venta", "precio de venta", "pvp"],
  stock: ["stock", "cantidad", "existencias", "existencia", "saldo", "stock actual"],
  min_stock: ["minimo", "stock minimo", "min", "stock min"],
  wholesale_price: ["precio por mayor", "por mayor", "precio mayor", "precio mayorista", "mayorista", "precio al maestro", "precio maestro"],
  wholesale_from: ["por mayor desde", "mayor desde", "desde", "cantidad por mayor"],
};
export const ORDEN: Clave[] = ["name", "sku", "category", "unit", "cost", "price", "stock", "min_stock"];
const NUMERICAS: [Clave, string][] = [["cost", "El costo"], ["price", "El precio"], ["stock", "El stock"], ["min_stock", "El mínimo"], ["wholesale_price", "El precio por mayor"], ["wholesale_from", "La cantidad por mayor"]];
const LARGOS: [Clave, number, string][] = [["name", 160, "El nombre"], ["sku", 60, "El SKU"], ["barcode", 60, "El código de barras"], ["category", 60, "La categoría"], ["unit", 20, "La unidad"]];

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.:_]/g, " ").replace(/\s+/g, " ").trim();

/** Separa en celdas respetando comillas, que Excel usa si hay saltos de línea. */
function celdas(texto: string): string[][] {
  const primera = texto.slice(0, texto.indexOf("\n") + 1 || undefined);
  const sep = primera.includes("\t") ? "\t" : (primera.split(";").length > primera.split(",").length ? ";" : ",");
  const filas: string[][] = [];
  let fila: string[] = [], celda = "", dentro = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (dentro) {
      if (c === '"' && texto[i + 1] === '"') { celda += '"'; i++; }
      else if (c === '"') dentro = false;
      else celda += c;
    } else if (c === '"' && celda === "") dentro = true;
    else if (c === sep) { fila.push(celda); celda = ""; }
    else if (c === "\n") { fila.push(celda); filas.push(fila); fila = []; celda = ""; }
    else if (c !== "\r") celda += c;
  }
  if (celda !== "" || fila.length) { fila.push(celda); filas.push(fila); }
  return filas.map((f) => f.map((x) => x.replace(/\s+/g, " ").trim()));
}

export function leerProductos(texto: string, pais = "PE"): { filas: Fila[]; columnas: Clave[]; conTitulos: boolean } {
  const todas = celdas(texto.replace(/^\ufeff/, ""));
  const inicio = todas.findIndex((f) => f.some(Boolean));
  if (inicio < 0) return { filas: [], columnas: [], conTitulos: false };

  const titulos = todas[inicio].map((t) => (Object.keys(SINONIMOS) as Clave[]).find((k) => SINONIMOS[k].includes(normalizar(t))));
  const conTitulos = titulos.includes("name");
  const mapa = conTitulos ? titulos : ORDEN;
  const vistos = new Map<string, number>();
  const filas: Fila[] = [];

  todas.forEach((f, i) => {
    if (i < inicio + (conTitulos ? 1 : 0) || !f.some(Boolean)) return;
    const crudo: Partial<Record<Clave, string>> = {};
    mapa.forEach((k, j) => { if (k && f[j] && crudo[k] === undefined) crudo[k] = f[j]; });
    const producto: Producto = {
      name: crudo.name ?? "", sku: crudo.sku, barcode: crudo.barcode, category: crudo.category, unit: crudo.unit,
      cost: 0, price: 0, stock: 0, min_stock: 0,
    };
    let error = producto.name ? undefined : "Falta el nombre";
    for (const [k, max, n] of LARGOS) if ((crudo[k]?.length ?? 0) > max) error ??= `${n} supera ${max} caracteres`;
    for (const [k, n] of NUMERICAS) {
      if (crudo[k] === undefined) continue;
      const v = leerNumero(crudo[k], pais);
      if (v === null) error ??= `${n} no es un número: «${crudo[k]!.slice(0, 20)}»`;
      else if (v < 0) error ??= `${n} es negativo`;
      else if (v > 9_999_999_999) error ??= `${n} es demasiado grande`;
      else (producto[k] as number) = v;
    }
    if (producto.wholesale_from && !producto.wholesale_price) error ??= "Falta el precio por mayor";
    if (producto.price && producto.wholesale_price && producto.wholesale_price >= producto.price) error ??= "El precio por mayor no es menor que el normal";
    for (const k of ["sku", "barcode"] as const) {
      const clave = producto[k] && `${k}:${producto[k].toLowerCase()}`;
      if (!clave) continue;
      const antes = vistos.get(clave);
      if (antes) error ??= `${k === "sku" ? "SKU" : "Código de barras"} repetido en la fila ${antes}`;
      else vistos.set(clave, i + 1);
    }
    filas.push({ linea: i + 1, producto, error });
  });
  return { filas, columnas: mapa.filter((k): k is Clave => !!k), conTitulos };
}
