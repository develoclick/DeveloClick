/**
 * Búsqueda como escribe la gente: palabras en cualquier orden, sin tildes y en
 * singular o plural. Se traduce a filtros `imatch` de PostgREST, uno por
 * palabra; al aplicarlos todos, el resultado debe contener cada una.
 */
const LETRAS: Record<string, string> = { a: "[aáÁ]", e: "[eéÉ]", i: "[iíÍ]", o: "[oóÓ]", u: "[uúÚüÜ]", n: "[nñÑ]" };
const EN_APROXIMADA: Record<string, string> = { a: "[aá]", e: "[eé]", i: "[ií]", o: "[oó]", u: "[uúü]", n: "[nñ]" };
const MAX_PALABRAS = 8;

/** Quita lo que tiene significado en los filtros de PostgREST o en una expresión regular. */
export const limpiarBusqueda = (q: string) => q.replace(/[%_\\"(),*:[\]{}^$|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const soloLetras = (s: string) => /^[a-z]+$/.test(s);

/** «clavos» y «clavo», «conectores» y «conector»: se busca la parte común. */
function raiz(p: string) {
  if (!soloLetras(p) || p.length < 4) return p;
  if (p.length > 4 && /[^aeiou]es$/.test(p)) return p.slice(0, -2);
  return p.endsWith("s") ? p.slice(0, -1) : p;
}

/** Palabras normalizadas. «16mm» son dos, para encontrar también «16 mm». */
export const palabrasDe = (q: string) =>
  [...new Set(sinTildes(limpiarBusqueda(q)).replace(/(\d)(?=[a-z]{2,}(\s|$))/g, "$1 ").split(" ").filter((p) => /[a-z0-9]/.test(p)).map(raiz))].slice(0, MAX_PALABRAS);

const patron = (p: string, letras = LETRAS) => [...p].map((x) => letras[x] ?? (/[.+?]/.test(x) ? `[${x}]` : x)).join("");

/** Tolera una letra de más, de menos o cambiada. Solo en palabras largas: en las cortas acertaría cualquier cosa. */
function patronAproximado(p: string) {
  if (!soloLetras(p) || p.length < 5 || p.length > 14) return patron(p);
  return [...p].map((_, i) => `${patron(p.slice(0, i), EN_APROXIMADA)}${i ? ".{0,2}" : ""}${patron(p.slice(i + 1), EN_APROXIMADA)}`).join("|");
}

/** Un filtro `or` por palabra. `exactas`: columnas que solo valen con el texto completo, como el código de barras. */
export function filtrosDeBusqueda(q: string, columnas: string[], o: { exactas?: string[]; aproximada?: boolean } = {}) {
  const entero = (o.exactas ?? []).map((c) => `${c}.eq."${limpiarBusqueda(q)}"`);
  return palabrasDe(q).map((p) => [...columnas.map((c) => `${c}.imatch."${o.aproximada ? patronAproximado(p) : patron(p)}"`), ...entero].join(","));
}

/** Verdadero si vale la pena una segunda búsqueda tolerante cuando la exacta no encontró nada. */
export const admiteAproximada = (q: string) => palabrasDe(q).some((p) => soloLetras(p) && p.length >= 5);

/** Menor es mejor: el código exacto, luego lo que empieza igual, luego palabras completas. */
export function relevancia(q: string, x: { nombre: string; codigos: (string | null)[] }) {
  const entero = sinTildes(q).trim(), nombre = sinTildes(x.nombre), palabras = palabrasDe(q);
  if (x.codigos.some((c) => c && sinTildes(c) === entero)) return 0;
  if (palabras[0] && nombre.startsWith(palabras[0])) return 1;
  const partes = nombre.split(/[\s"(),]+/);
  return palabras.every((p) => partes.some((n) => n.startsWith(p))) ? 2 : 3;
}
