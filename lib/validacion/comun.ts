import { z } from "zod";

/** Campo de texto de un formulario: recorta y convierte el vacío en undefined. */
export const opcional = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined), z.string().max(max, `Máximo ${max} caracteres`).optional());

export const texto = (min: number, max: number, mensaje: string) =>
  z.string({ error: mensaje }).trim().min(min, mensaje).max(max, `Máximo ${max} caracteres`);

export const correo = z.string({ error: "Escribe tu correo" }).trim().toLowerCase().max(254, "Correo demasiado largo").pipe(z.email("Revisa el correo: parece incompleto"));

/** Países donde el punto separa decimales. En el resto separa miles. */
const PUNTO_DECIMAL = ["PE", "MX"];

/**
 * Lee números como los escribe la gente: «1,234.50», «1.234,50», «S/ 12.5».
 * Devuelve null si no es un número, para no guardar un dato inventado.
 *
 * Con un solo separador y tres cifras detrás («1.500») el valor depende del
 * país: 1.5 en Perú, 1500 en España. Por eso recibe el de la empresa.
 */
export function leerNumero(valor: unknown, pais = "PE"): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string") return null;
  const s = valor.replace(/^\s*(s\/\.?|us\$|\$|€|pen|usd)\s*/i, "").replace(/[\s\u00a0]/g, "");
  if (!/^-?\d[\d.,]*$/.test(s)) return null;

  const decimalPais = PUNTO_DECIMAL.includes(pais) ? "." : ",";
  const coma = s.lastIndexOf(",");
  const punto = s.lastIndexOf(".");
  let decimal = decimalPais;
  if (coma >= 0 && punto >= 0) decimal = coma > punto ? "," : ".";
  else if (coma >= 0 || punto >= 0) {
    const sep = coma >= 0 ? "," : ".";
    const partes = s.split(sep);
    const pareceMiles = partes.slice(1).every((p) => p.length === 3);
    // El separador de miles del país usado como decimal («12,5» en Perú) también vale.
    if (sep !== decimalPais && partes.length === 2 && !pareceMiles) decimal = sep;
  }
  const [entero, fraccion, ...resto] = s.split(decimal);
  if (resto.length > 0) return null;
  const miles = decimal === "." ? "," : ".";
  if (fraccion?.includes(miles)) return null;
  const grupos = entero.split(miles);
  if (grupos.length > 1 && (grupos.slice(1).some((g) => g.length !== 3) || grupos[0].replace("-", "").length > 3)) return null;
  const n = Number(`${grupos.join("")}.${fraccion || "0"}`);
  return Number.isFinite(n) ? n : null;
}

export const numero = (mensaje: string, pais = "PE", max = 9_999_999_999) =>
  z.preprocess((v) => (v === "" || v == null ? 0 : (leerNumero(v, pais) ?? NaN)), z.number({ error: mensaje }).min(0, "No puede ser negativo").max(max, "Número demasiado grande"));

export type Estado = { ok?: boolean; mensaje?: string; errores?: Record<string, string>; valores?: Record<string, string> };

/** Convierte un error de Zod en mensajes por campo, conservando lo escrito. */
export function fallo(error: z.ZodError, datos?: FormData): Estado {
  const errores: Record<string, string> = {};
  for (const i of error.issues) errores[String(i.path[0] ?? "general")] ??= i.message;
  return { ok: false, errores, valores: datos && valoresDe(datos) };
}

export function valoresDe(datos: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, x] of datos) if (typeof x === "string" && !/^\$|clave|contrase/i.test(k)) v[k] = x;
  return v;
}
