import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Paginas, Panel, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { cantidad, dinero } from "@/lib/formato";
import { exigirCompras, listarCompras, POR_PAGINA, resumenCompras } from "@/modulos/compras/datos";
import { TablaCompras } from "@/modulos/compras/tabla";
import { esFecha } from "@/modulos/ventas/datos";

export const metadata: Metadata = { title: "Compras" };

type Q = { q?: string; ver?: string; desde?: string; hasta?: string; pagina?: string };
const VISTAS = [["", "Todas"], ["pagar", "Por pagar"], ["anuladas", "Anuladas"]] as const;

export default async function Compras({ searchParams }: { searchParams: Promise<Q> }) {
  const { supabase, empresa, puedeEscribir } = await exigirCompras();
  const f = await searchParams;
  const ver = VISTAS.find(([v]) => v === f.ver)?.[0] ?? "";
  const desde = esFecha(f.desde), hasta = esFecha(f.hasta);
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(f.pagina ?? "1", 10) || 1));
  const [{ compras, total }, r] = await Promise.all([listarCompras(supabase, empresa.id, { q: f.q, ver, desde, hasta }, pagina), resumenCompras(supabase, empresa.id)]);
  const enlace = (cambios: Partial<Q>, base = "/dashboard/compras") => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, ver, desde, hasta, ...cambios })) if (v) p.set(k, v);
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  const exportar = (formato: string) => { const u = enlace({}, "/dashboard/compras/exportar"); return `${u}${u.includes("?") ? "&" : "?"}formato=${formato}`; };
  return (
    <>
      <Encabezado titulo="Compras" descripcion="Lo que entra al almacén, cuánto te costó y qué le debes a cada proveedor.">
        <BotonEnlace href="/dashboard/compras/proveedores" variante="secundario">Proveedores</BotonEnlace>
        {puedeEscribir && <BotonEnlace href="/dashboard/compras/nueva">Nueva compra</BotonEnlace>}
      </Encabezado>
      {r.purchases === 0 ? (
        <Panel><Vacio titulo="Todavía no hay compras" texto="Al registrar una, sube el stock y se actualiza el costo de cada producto.">{puedeEscribir && <BotonEnlace href="/dashboard/compras/nueva">Registrar compra</BotonEnlace>}</Vacio></Panel>
      ) : (
        <>
          {r.pending > 0 && <dl className="mb-6 grid rounded-panel border border-borde bg-white sm:max-w-xl sm:grid-cols-2">
            <div className="px-5 py-3.5"><dt className="text-sm text-gris">Debes a proveedores</dt><dd className="mt-0.5 text-xl font-semibold tabular-nums">{dinero(r.pending, empresa.currency)}</dd></div>
            <div className="border-t border-borde px-5 py-3.5 sm:border-t-0 sm:border-l"><dt className="text-sm text-gris">Ya venció</dt><dd className={clases("mt-0.5 text-xl font-semibold tabular-nums", r.overdue > 0 && "text-rojo")}>{dinero(r.overdue, empresa.currency)}</dd></div>
          </dl>}
          <Panel>
            <div className="space-y-3 border-b border-borde p-4">
              <form role="search" className="flex flex-wrap items-end gap-2.5">
                {ver && <input type="hidden" name="ver" value={ver} />}
                <input type="search" name="q" defaultValue={f.q} aria-label="Buscar compra" placeholder="Compra, proveedor o factura" className={clases(estiloControl, "sm:max-w-64")} />
                <label className="text-sm text-gris">Desde<input type="date" name="desde" defaultValue={desde} className={clases(estiloControl, "mt-1")} /></label>
                <label className="text-sm text-gris">Hasta<input type="date" name="hasta" defaultValue={hasta} className={clases(estiloControl, "mt-1")} /></label>
                <Boton variante="secundario">Buscar</Boton>
              </form>
              <nav aria-label="Vistas" className="flex gap-1 overflow-x-auto">{VISTAS.map(([v, t]) => <Link key={v} href={enlace({ ver: v })} aria-current={ver === v ? "page" : undefined} className={clases("flex min-h-11 items-center rounded-control px-3 text-[0.9375rem] whitespace-nowrap", ver === v ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}</Link>)}</nav>
            </div>
            {compras.length ? <TablaCompras compras={compras} /> : <Vacio titulo="Sin resultados" texto={ver === "pagar" && !f.q ? "No le debes nada a tus proveedores." : "Ninguna compra coincide con esta búsqueda."}><BotonEnlace href="/dashboard/compras" variante="secundario">Ver todas</BotonEnlace></Vacio>}
            <Paginas pagina={pagina} hayMas={pagina * POR_PAGINA < total} enlace={(p) => enlace({ pagina: String(p) })} />
          </Panel>
          {total > 0 && <p className="mt-4 text-sm text-gris">{cantidad(total)} {total === 1 ? "compra" : "compras"}. Descargar en <a href={exportar("xlsx")} className="text-rojo underline underline-offset-4">Excel</a> o <a href={exportar("csv")} className="text-rojo underline underline-offset-4">CSV</a>.</p>}
        </>
      )}
    </>
  );
}
