export type Celda = string | number | null;

/** Excel ejecuta como fórmula lo que empieza por = + - @. Un apóstrofo lo evita. */
export const neutralizar = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

export function aCsv(titulos: string[], filas: Celda[][]) {
  const celda = (c: Celda) => {
    if (c === null) return "";
    if (typeof c === "number") return String(c);
    const s = neutralizar(c);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // El BOM hace que Excel reconozca las tildes.
  return "\ufeff" + [titulos, ...filas].map((f) => f.map(celda).join(",")).join("\r\n");
}
