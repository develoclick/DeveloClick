import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Paginas, Panel, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { cantidad, dinero } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { listarDeudas, POR_PAGINA, resumenDeudas } from "@/modulos/cobranzas/datos";
import { TablaDeudas } from "@/modulos/cobranzas/tabla";

export const metadata: Metadata = { title: "Cuentas por cobrar" };

type Q = { q?: string; ver?: string; pagina?: string };
const VISTAS = [["", "Por cobrar"], ["vencidas", "Vencidas"], ["semana", "Vencen en 7 días"], ["llamar", "Llamar hoy"], ["pagadas", "Pagadas"], ["canceladas", "Canceladas"]] as const;

export default async function Cobranzas({ searchParams }: { searchParams: Promise<Q> }) {
  const { supabase, empresa, puedeEscribir } = await exigirApp("cuentas-por-cobrar");
  const f = await searchParams;
  const ver = VISTAS.find(([v]) => v === f.ver)?.[0] ?? "";
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(f.pagina ?? "1", 10) || 1));
  const [{ deudas, total }, r] = await Promise.all([listarDeudas(supabase, empresa.id, { q: f.q, ver }, pagina), resumenDeudas(supabase, empresa.id)]);
  const enlace = (cambios: Partial<Q>, base = "/dashboard/cobranzas") => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, ver, ...cambios })) if (v) p.set(k, v);
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  const exportar = (formato: string) => { const u = enlace({}, "/dashboard/cobranzas/exportar"); return `${u}${u.includes("?") ? "&" : "?"}formato=${formato}`; };
  return (
    <>
      <Encabezado titulo="Cuentas por cobrar">{puedeEscribir && <BotonEnlace href="/dashboard/cobranzas/nueva">Anotar una deuda</BotonEnlace>}</Encabezado>
      {r.total === 0 ? (
        <Panel><Vacio titulo="Nadie te debe, o todavía no lo anotaste" texto="Trae las deudas de tu cuaderno, una por cliente. Las ventas al crédito llegan solas.">{puedeEscribir && <BotonEnlace href="/dashboard/cobranzas/nueva">Anotar la primera</BotonEnlace>}</Vacio></Panel>
      ) : (
        <>
          {r.amounts.map((a) => (
            <dl key={a.currency} aria-label={`Por cobrar en ${a.currency}`} className="mb-6 grid grid-cols-2 overflow-hidden rounded-panel border border-borde bg-white lg:grid-cols-6">
              {[["Por cobrar", a.pending], ["Vence en 7 días", a.week], ["Vencido", a.overdue], ["1 a 30 días", a.d30], ["31 a 60 días", a.d60], ["Más de 60", a.d61]].map(([t, n], i) => (
                <div key={t} className={clases("px-5 py-4", i > 1 && "border-t border-borde lg:border-t-0", i % 2 === 1 && "border-l border-borde", i > 1 && i % 2 === 0 && "lg:border-l")}><dt className="text-sm text-gris">{t}</dt><dd className={clases("mt-1 font-semibold tabular-nums", i < 3 && "text-lg", i > 1 && Number(n) > 0 && "text-rojo")}>{dinero(Number(n), a.currency)}</dd></div>
              ))}
            </dl>
          ))}
          <Panel>
            <div className="space-y-3 border-b border-borde p-4">
              <form role="search" className="flex gap-2.5">{ver && <input type="hidden" name="ver" value={ver} />}<input type="search" name="q" defaultValue={f.q} aria-label="Buscar deuda" placeholder="Cliente o concepto" className={clases(estiloControl, "sm:max-w-sm")} /><Boton variante="secundario">Buscar</Boton></form>
              <nav aria-label="Vistas" className="flex gap-1 overflow-x-auto">{VISTAS.map(([v, t]) => <Link key={v} href={enlace({ ver: v })} aria-current={ver === v ? "page" : undefined} className={clases("flex min-h-11 items-center rounded-control px-3 text-[0.9375rem] whitespace-nowrap", ver === v ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}</Link>)}</nav>
            </div>
            {deudas.length ? <TablaDeudas deudas={deudas} /> : <Vacio titulo="Nada en esta vista" texto={f.q ? "Ninguna deuda coincide con la búsqueda." : "Buena señal."} />}
            <Paginas pagina={pagina} hayMas={pagina * POR_PAGINA < total} enlace={(p) => enlace({ pagina: String(p) })} />
          </Panel>
          {total > 0 && <p className="mt-4 text-sm text-gris">{cantidad(total)} {total === 1 ? "deuda" : "deudas"}, primero la que vence antes. Descargar en <a href={exportar("xlsx")} className="text-rojo underline underline-offset-4">Excel</a> o <a href={exportar("csv")} className="text-rojo underline underline-offset-4">CSV</a>.</p>}
        </>
      )}
    </>
  );
}
