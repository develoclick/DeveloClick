import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Paginas, Panel, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { cantidad } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { listarCotizaciones, POR_PAGINA } from "@/modulos/cotizaciones/datos";
import { TablaCotizaciones } from "@/modulos/cotizaciones/tabla";

export const metadata: Metadata = { title: "Cotizaciones" };

type Q = { q?: string; ver?: string; pagina?: string };
const VISTAS = [["", "Todas"], ["sent", "Sin respuesta"], ["seguimiento", "Toca hoy"], ["draft", "Borradores"], ["expired", "Vencidas"], ["accepted", "Aceptadas"], ["rejected", "Rechazadas"]] as const;

export default async function Cotizaciones({ searchParams }: { searchParams: Promise<Q> }) {
  const { supabase, empresa, puedeEscribir, puedeGestionar } = await exigirApp("cotizaciones");
  const f = await searchParams;
  const ver = VISTAS.find(([v]) => v === f.ver)?.[0] ?? "";
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(f.pagina ?? "1", 10) || 1));
  const { cotizaciones, total } = await listarCotizaciones(supabase, empresa.id, { q: f.q, ver }, pagina);
  const enlace = (cambios: Partial<Q>, base = "/dashboard/cotizaciones") => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, ver, ...cambios })) if (v) p.set(k, v);
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  const exportar = (formato: string) => { const u = enlace({}, "/dashboard/cotizaciones/exportar"); return `${u}${u.includes("?") ? "&" : "?"}formato=${formato}`; };
  return (
    <>
      <Encabezado titulo="Cotizaciones">
        {puedeGestionar && <BotonEnlace href="/dashboard/cotizaciones/ajustes" variante="secundario">Ajustes</BotonEnlace>}
        {puedeEscribir && <BotonEnlace href="/dashboard/cotizaciones/nueva">Nueva cotización</BotonEnlace>}
      </Encabezado>
      <Panel>
        <div className="space-y-3 border-b border-borde p-4">
          <form role="search" className="flex gap-2.5">
            {ver && <input type="hidden" name="ver" value={ver} />}
            <input type="search" name="q" defaultValue={f.q} aria-label="Buscar por cliente, número o asunto" placeholder="Cliente, número o asunto" className={clases(estiloControl, "sm:max-w-sm")} />
            <Boton variante="secundario">Buscar</Boton>
          </form>
          <nav aria-label="Vistas" className="flex gap-1 overflow-x-auto">
            {VISTAS.map(([v, t]) => <Link key={v} href={enlace({ ver: v })} aria-current={ver === v ? "page" : undefined} className={clases("flex min-h-11 shrink-0 items-center rounded-control px-3 text-[0.9375rem]", ver === v ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}</Link>)}
          </nav>
        </div>
        {cotizaciones.length ? <TablaCotizaciones cotizaciones={cotizaciones} /> : f.q || ver
          ? <Vacio titulo="Nada por aquí" texto={ver === "seguimiento" && !f.q ? "No hay acciones pendientes para hoy." : "Ninguna cotización coincide con esta vista."}><BotonEnlace href="/dashboard/cotizaciones" variante="secundario">Ver todas</BotonEnlace></Vacio>
          : <Vacio titulo="Todavía no hay cotizaciones" texto="Elige un cliente, agrega lo que cotizas y descarga el PDF.">{puedeEscribir && <BotonEnlace href="/dashboard/cotizaciones/nueva">Hacer la primera</BotonEnlace>}</Vacio>}
        <Paginas pagina={pagina} hayMas={pagina * POR_PAGINA < total} enlace={(p) => enlace({ pagina: String(p) })} />
      </Panel>
      {total > 0 && <p className="mt-4 text-sm text-gris">{cantidad(total)} {total === 1 ? "cotización" : "cotizaciones"}. Descargar esta lista en <a href={exportar("xlsx")} className="text-rojo underline underline-offset-4">Excel</a> o <a href={exportar("csv")} className="text-rojo underline underline-offset-4">CSV</a>.</p>}
    </>
  );
}
