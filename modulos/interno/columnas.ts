import type { Columna } from "@/componentes/interno/columnas";
import { cantidad } from "@/lib/formato";
import type { PuntoDiario } from "./datos";

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-PE", { ...o, timeZone: "UTC" });
const CORTO = f({ day: "numeric", month: "short" }), LARGO = f({ weekday: "long", day: "numeric", month: "long" }), MES = f({ month: "short" }), MES_LARGO = f({ month: "long", year: "numeric" });

export const aColumnas = (dias: (PuntoDiario & { companies?: number })[]): Columna[] =>
  dias.map((x) => { const d = new Date(x.d); return { id: x.d, corto: CORTO.format(d), largo: LARGO.format(d), valor: x.ops, texto: cantidad(x.ops), extra: x.companies ? `${x.companies} ${x.companies === 1 ? "empresa" : "empresas"} con uso` : undefined }; });
export const aMeses = (meses: { m: string; amount: number; n: number }[], texto: (n: number) => string): Columna[] =>
  meses.map((x) => { const d = new Date(x.m); return { id: x.m, corto: MES.format(d), largo: MES_LARGO.format(d), valor: Number(x.amount), texto: texto(Number(x.amount)), extra: x.n ? `${x.n} ${x.n === 1 ? "pago" : "pagos"}` : undefined }; });
