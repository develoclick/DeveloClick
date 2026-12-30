import { rucValido, TIPOS, type EstadoDocumento, type TipoComprobante } from "@/modulos/facturacion/comprobante";

/** Lo que devuelve accountant_report. */
type Importes = { currency: string; tax_rate: number; subtotal: number; tax: number; total: number };
type Cliente = { customer_name: string | null; customer_tax_id: string | null };
export type Datos = {
  documents: (Importes & Cliente & { type: TipoComprobante; series: string; number: number; status: EstadoDocumento; issued_on: string; pdf_url: string | null; ref: string | null; code: string; sale_id: string; /** Ya hay otro vigente en su lugar. */ replaced: boolean })[];
  external: (Importes & Cliente & { document: string; code: string; sale_id: string; sold_on: string })[];
  undocumented: { code: string; sale_id: string; sold_on: string; currency: string; total: number; customer_name: string | null }[];
  returns: { code: string; sale_id: string; returned_on: string; currency: string; total: number }[];
  purchases: (Importes & { code: string; purchase_id: string; bought_on: string; document: string | null; supplier_name: string | null; supplier_tax_id: string | null })[];
};

export type FilaVentas = { fecha: string; comprobante: string; serie: string; numero: number | null; tipoDocumento: string; documento: string; cliente: string; moneda: string; tasa: number; gravado: number; sinIgv: number; igv: number; total: number; estado: string; modifica: string; venta: string; pdf: string | null; nota: string };
export type FilaCompras = { fecha: string; proveedor: string; ruc: string; comprobante: string; moneda: string; tasa: number; base: number; igv: number; total: number; compra: string };
export type Revisar = { tema: string; fecha: string; que: string; importe: number; moneda: string; hacer: string; href: string };
export type Total = { concepto: string; moneda: string; cantidad: number; gravado: number; sinIgv: number; igv: number; total: number };

const ESTADO: Partial<Record<EstadoDocumento, string>> = { accepted: "Aceptado por SUNAT", sent: "Enviado, falta SUNAT", voiding: "Baja en trámite", voided: "Dado de baja", rejected: "Rechazado por SUNAT", pending: "Sin confirmar" };
/** Suman al total: ya están en manos de SUNAT y nadie los anuló. */
const CUENTAN: EstadoDocumento[] = ["accepted", "sent", "voiding"];
const cent = (n: number) => Math.round(n * 100) / 100;

const identidad = (c: Cliente) => {
  const id = c.customer_tax_id?.replace(/\s/g, "") ?? "";
  return { tipoDocumento: rucValido(id) ? "RUC" : /^\d{8}$/.test(id) ? "DNI" : id ? "Otro" : "", documento: id, cliente: c.customer_name ?? "CLIENTE VARIOS" };
};
const partes = (x: Importes, signo = 1) => ({ gravado: x.tax_rate > 0 ? signo * x.subtotal : 0, sinIgv: x.tax_rate > 0 ? 0 : signo * x.subtotal, igv: signo * x.tax, total: signo * x.total });

/** Ordena el mes para el contador. No decide nada tributario: dice qué hay y qué conviene revisar. */
export function armarReporte(d: Datos) {
  const ventas: FilaVentas[] = [], revisar: Revisar[] = [], totales = new Map<string, Total>();
  const sumar = (orden: string, concepto: string, f: { moneda: string; gravado: number; sinIgv: number; igv: number; total: number }) => {
    const k = `${orden}|${concepto}|${f.moneda}`, t = totales.get(k) ?? { concepto, moneda: f.moneda, cantidad: 0, gravado: 0, sinIgv: 0, igv: 0, total: 0 };
    t.cantidad++;
    for (const c of ["gravado", "sinIgv", "igv", "total"] as const) t[c] = cent(t[c] + f[c]);
    totales.set(k, t);
  };

  for (const x of d.documents) {
    const nombre = `${TIPOS[x.type]} ${x.series}-${x.number}`, href = `/dashboard/ventas/${x.sale_id}`;
    const pendiente = (tema: string, hacer: string) => revisar.push({ tema, fecha: x.issued_on, que: `${nombre} (${x.code})`, importe: x.total, moneda: x.currency, hacer, href });
    if (x.status === "error") { if (!x.replaced) pendiente("No se emitió", "Corrige el dato que indica la venta y reinténtalo."); continue; }
    if (x.status === "rejected" && !x.replaced) pendiente("Rechazado por SUNAT", "No vale. Lee el motivo en la venta y emite otro.");
    if (x.status === "pending") pendiente("Sin confirmar", "No está sumado. Abre la venta y pulsa «Reintentar».");
    if (x.status === "sent") pendiente("Falta la respuesta de SUNAT", "Está sumado. Lo consultamos cada mañana.");
    if (x.status === "voiding") pendiente("Baja en trámite", "Está sumado hasta que SUNAT acepte la baja.");
    const cuenta = CUENTAN.includes(x.status);
    const f: FilaVentas = {
      fecha: x.issued_on, comprobante: TIPOS[x.type], serie: x.series, numero: x.number, ...identidad(x), moneda: x.currency, tasa: x.tax_rate,
      ...(cuenta ? partes(x, x.type === 3 ? -1 : 1) : { gravado: 0, sinIgv: 0, igv: 0, total: 0 }),
      estado: ESTADO[x.status] ?? x.status, modifica: x.ref ?? "", venta: x.code, pdf: x.pdf_url, nota: cuenta ? "" : `No suma. Importe original: ${x.total.toFixed(2)}`,
    };
    ventas.push(f);
    if (cuenta) sumar(String(x.type), { 1: "Facturas", 2: "Boletas", 3: "Notas de crédito" }[x.type], f);
  }
  for (const x of d.external) {
    const f: FilaVentas = { fecha: x.sold_on, comprobante: "De otro sistema", serie: x.document, numero: null, ...identidad(x), moneda: x.currency, tasa: x.tax_rate, ...partes(x), estado: "Sin comprobar aquí", modifica: "", venta: x.code, pdf: null, nota: "La fecha es la de la venta. Confirma la del comprobante." };
    ventas.push(f);
    sumar("4", "De otro sistema", f);
  }
  for (const x of d.undocumented) revisar.push({ tema: "Venta sin comprobante", fecha: x.sold_on, que: `${x.code}${x.customer_name ? `, ${x.customer_name}` : ""}`, importe: x.total, moneda: x.currency, hacer: "No está sumada. Emite su boleta o factura, o anota la de otro sistema.", href: `/dashboard/ventas/${x.sale_id}` });
  for (const x of d.returns) revisar.push({ tema: "Devolución sin nota de crédito", fecha: x.returned_on, que: x.code, importe: x.total, moneda: x.currency, hacer: "No está restada. Comprueba si la nota de crédito se hizo en Nubefact.", href: `/dashboard/ventas/${x.sale_id}` });

  const compras = d.purchases.map((x): FilaCompras => {
    const falta = [!x.document && "el número de factura", !x.supplier_tax_id && "el RUC del proveedor"].filter(Boolean).join(" y ");
    if (x.tax > 0 && falta) revisar.push({ tema: "Compra incompleta", fecha: x.bought_on, que: `${x.code}${x.supplier_name ? `, ${x.supplier_name}` : ""}`, importe: x.total, moneda: x.currency, hacer: `Falta ${falta}.`, href: `/dashboard/compras/${x.purchase_id}` });
    sumar("5", "Compras", { moneda: x.currency, ...partes(x) });
    return { fecha: x.bought_on, proveedor: x.supplier_name ?? "", ruc: x.supplier_tax_id ?? "", comprobante: x.document ?? "", moneda: x.currency, tasa: x.tax_rate, base: x.subtotal, igv: x.tax, total: x.total, compra: x.code };
  });
  const ordenados = [...totales].sort(([a], [b]) => a.localeCompare(b)).map(([, t]) => t);
  return { ventas, compras, revisar, ventasTotales: ordenados.filter((t) => t.concepto !== "Compras"), comprasTotales: ordenados.filter((t) => t.concepto === "Compras") };
}
export type Reporte = ReturnType<typeof armarReporte>;

/** Suma de lo vendido por moneda, ya con las notas de crédito restadas. */
export function neto(totales: Total[]) {
  const m = new Map<string, Total>();
  for (const t of totales) {
    const x = m.get(t.moneda) ?? { ...t, concepto: "Total", cantidad: 0, gravado: 0, sinIgv: 0, igv: 0, total: 0 };
    x.cantidad += t.cantidad;
    for (const c of ["gravado", "sinIgv", "igv", "total"] as const) x[c] = cent(x[c] + t[c]);
    m.set(t.moneda, x);
  }
  return [...m.values()];
}

/** Los últimos 12 meses, del actual al más antiguo, en AAAA-MM. */
export function meses(hoy: string) {
  const [a, m] = hoy.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(a, m - 1 - i, 1)).toISOString().slice(0, 7));
}
/** Sin elegir, el último mes terminado: es el que pide el contador. */
export const mesElegido = (pedido: string | undefined | null, hoy: string) => { const x = meses(hoy); return x.find((m) => m === pedido) ?? x[1]; };
export const rango = (mes: string) => { const [a, m] = mes.split("-").map(Number); return { desde: `${mes}-01`, hasta: new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10) }; };
export const nombreMes = (mes: string) => new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${mes}-01`));
