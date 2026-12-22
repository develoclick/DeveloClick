/** Formatos de lectura. La zona horaria es explícita: el servidor corre en UTC. */
const ZONA = "America/Lima";

export const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeZone: iso.length === 10 ? "UTC" : ZONA }).format(new Date(iso));

export const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: iso.length === 10 ? "UTC" : ZONA }).format(new Date(iso));

export const fechaHora = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: ZONA }).format(new Date(iso));

export const dinero = (n: number, moneda: string) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: moneda }).format(n);

/** Precio unitario: muestra hasta cuatro decimales si los tiene. */
export const precioUnitario = (n: number, moneda: string) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: moneda, maximumFractionDigits: 4 }).format(n);

export const cantidad = (n: number) => new Intl.NumberFormat("es-PE", { maximumFractionDigits: 3 }).format(n);
