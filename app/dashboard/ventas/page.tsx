import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Paginas, Panel, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { cantidad } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { documentosDeVentas } from "@/modulos/facturacion/datos";
import { esFecha, listarVentas, POR_PAGINA } from "@/modulos/ventas/datos";
import { TablaVentas } from "@/modulos/ventas/tabla";

export const metadata: Metadata = { title: "Ventas" };

type Q = { q?: string; ver?: string; desde?: string; hasta?: string; pagina?: string };
const VISTAS = [["", "Todas"], ["por-confirmar", "Por confirmar"], ["esperando", "Esperando pago"], ["credito", "Al crédito"], ["sin-comprobante", "Sin comprobante"], ["anuladas", "Anuladas"]] as const;

export default async function Ventas({ searchParams }: { searchParams: Promise<Q> }) {
  const { supabase, empresa, puedeEscribir } = await exigirApp("ventas");
  const f = await searchParams;
  const ver = VISTAS.find(([v]) => v === f.ver)?.[0] ?? "";
  const desde = esFecha(f.desde), hasta = esFecha(f.hasta);
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(f.pagina ?? "1", 10) || 1));
  const { ventas, total } = await listarVentas(supabase, empresa.id, { q: f.q, ver, desde, hasta }, pagina);
  const hallados = await documentosDeVentas(supabase, empresa.id, ventas.map((v) => v.id));
  // Fuera de Perú solo aparece si se anotó alguno.
  const documentos = empresa.country === "PE" || hallados.size || ventas.some((v) => v.external_document) ? hallados : undefined;
  const filtrada = Boolean(f.q || ver || desde || hasta);
  const enlace = (cambios: Partial<Q>, base = "/dashboard/ventas") => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, ver, desde, hasta, ...cambios })) if (v) p.set(k, v);
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  const exportar = (formato: string) => { const u = enlace({}, "/dashboard/ventas/exportar"); return `${u}${u.includes("?") ? "&" : "?"}formato=${formato}`; };
  return (
    <>
      <Encabezado titulo="Ventas">
        <BotonEnlace href="/dashboard/ventas/reportes" variante="secundario">Reportes</BotonEnlace>
        {puedeEscribir && <BotonEnlace href="/dashboard/ventas/nueva">Nueva venta</BotonEnlace>}
      </Encabezado>
      {!filtrada && total === 0 ? (
        <Panel><Vacio titulo="Todavía no hay ventas" texto="Registra la primera: qué vendiste y cómo te pagaron. El cliente es opcional.">{puedeEscribir && <BotonEnlace href="/dashboard/ventas/nueva">Registrar venta</BotonEnlace>}</Vacio></Panel>
      ) : (
        <Panel>
          <div className="space-y-3 border-b border-borde p-4">
            <form role="search" className="flex flex-wrap items-end gap-2.5">
              {ver && <input type="hidden" name="ver" value={ver} />}
              <input type="search" name="q" defaultValue={f.q} aria-label="Buscar venta" placeholder="Venta, cliente o boleta" className={clases(estiloControl, "sm:max-w-64")} />
              <label className="text-sm text-gris">Desde<input type="date" name="desde" defaultValue={desde} className={clases(estiloControl, "mt-1")} /></label>
              <label className="text-sm text-gris">Hasta<input type="date" name="hasta" defaultValue={hasta} className={clases(estiloControl, "mt-1")} /></label>
              <Boton variante="secundario">Buscar</Boton>
            </form>
            <nav aria-label="Vistas" className="flex gap-1 overflow-x-auto">{VISTAS.filter(([v]) => v !== "sin-comprobante" || v === ver || empresa.country === "PE").map(([v, t]) => <Link key={v} href={enlace({ ver: v })} aria-current={ver === v ? "page" : undefined} className={clases("flex min-h-11 items-center rounded-control px-3 text-[0.9375rem] whitespace-nowrap", ver === v ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}</Link>)}</nav>
          </div>
          {ventas.length ? <TablaVentas ventas={ventas} documentos={documentos} /> : <Vacio titulo="Sin resultados" texto="Ninguna venta coincide con esta búsqueda."><BotonEnlace href="/dashboard/ventas" variante="secundario">Ver todas</BotonEnlace></Vacio>}
          <Paginas pagina={pagina} hayMas={pagina * POR_PAGINA < total} enlace={(p) => enlace({ pagina: String(p) })} />
        </Panel>
      )}
      {total > 0 && <p className="mt-4 text-sm text-gris">{cantidad(total)} {total === 1 ? "venta" : "ventas"}. Descargar en <a href={exportar("xlsx")} className="text-rojo underline underline-offset-4">Excel</a> o <a href={exportar("csv")} className="text-rojo underline underline-offset-4">CSV</a>.</p>}
    </>
  );
}
