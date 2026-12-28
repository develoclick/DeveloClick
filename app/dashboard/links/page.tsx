import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Paginas, Panel, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { dinero } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { listarLinks, POR_PAGINA, resumenLinks } from "@/modulos/links/datos";
import { TablaLinks } from "@/modulos/links/tabla";

export const metadata: Metadata = { title: "Links de pago" };

type Q = { q?: string; ver?: string; pagina?: string };
const VISTAS = [["", "Todos"], ["reported", "Por confirmar"], ["pending", "Por pagar"], ["paid", "Pagados"], ["expired", "Vencidos"], ["outdated", "Desactualizados"], ["canceled", "Anulados"]] as const;

export default async function Links({ searchParams }: { searchParams: Promise<Q> }) {
  const { supabase, empresa, puedeEscribir, puedeGestionar } = await exigirApp("links-de-pago");
  const f = await searchParams;
  const ver = VISTAS.find(([v]) => v === f.ver)?.[0] ?? "";
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(f.pagina ?? "1", 10) || 1));
  const [{ links, total }, r] = await Promise.all([listarLinks(supabase, empresa.id, { q: f.q, ver }, pagina), resumenLinks(supabase, empresa.id)]);
  const enlace = (cambios: Partial<Q>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, ver, ...cambios })) if (v) p.set(k, v);
    return `/dashboard/links${p.size ? `?${p}` : ""}`;
  };
  return (
    <>
      <Encabezado titulo="Links de pago" descripcion="Tu cliente abre el link, paga directo a tu cuenta y te avisa. Tú confirmas cuando ves el dinero.">
        {(r.accounts > 0 || r.total > 0) && <BotonEnlace href="/dashboard/links/cuentas" variante="secundario">Mis cuentas</BotonEnlace>}
        {puedeEscribir && r.accounts > 0 && <BotonEnlace href="/dashboard/links/nuevo">Nuevo link</BotonEnlace>}
      </Encabezado>
      {r.total === 0 ? (
        <Panel>
          {r.accounts === 0
            ? <Vacio titulo="Primero, dónde recibes" texto={puedeGestionar ? "Agrega tu Yape, Plin o cuenta bancaria. Es lo que verá quien abra tus links." : "Pídele al dueño o a un administrador que agregue las cuentas del negocio."}>{puedeGestionar && <BotonEnlace href="/dashboard/links/cuentas">Agregar una cuenta</BotonEnlace>}</Vacio>
            : <Vacio titulo="Todavía no creaste ningún link" texto="Escribe el concepto y el importe, y mándalo por WhatsApp.">{puedeEscribir && <BotonEnlace href="/dashboard/links/nuevo">Crear el primero</BotonEnlace>}</Vacio>}
        </Panel>
      ) : (
        <>
          {r.amounts.map((a) => (
            <dl key={a.currency} aria-label={`Links en ${a.currency}`} className="mb-6 grid overflow-hidden rounded-panel border border-borde bg-white sm:grid-cols-3">
              {[["Por confirmar", a.reported], ["Por pagar", a.pending], ["Pagado este mes", a.paid_month]].map(([t, n], i) => (
                <div key={t} className={clases("px-5 py-4", i > 0 && "border-t border-borde sm:border-t-0 sm:border-l")}><dt className="text-sm text-gris">{t}</dt><dd className={clases("mt-1 text-lg font-semibold tabular-nums", i === 0 && Number(n) > 0 && "text-rojo")}>{dinero(Number(n), a.currency)}</dd></div>
              ))}
            </dl>
          ))}
          <Panel>
            <div className="space-y-3 border-b border-borde p-4">
              <form role="search" className="flex gap-2.5">{ver && <input type="hidden" name="ver" value={ver} />}<input type="search" name="q" defaultValue={f.q} aria-label="Buscar link" placeholder="Concepto o cliente" className={clases(estiloControl, "sm:max-w-sm")} /><Boton variante="secundario">Buscar</Boton></form>
              <nav aria-label="Vistas" className="flex gap-1 overflow-x-auto">{VISTAS.map(([v, t]) => <Link key={v} href={enlace({ ver: v })} aria-current={ver === v ? "page" : undefined} className={clases("flex min-h-11 items-center rounded-control px-3 text-[0.9375rem] whitespace-nowrap", ver === v ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}{v === "reported" && r.reported > 0 && ` (${r.reported})`}</Link>)}</nav>
            </div>
            {links.length ? <TablaLinks links={links} /> : <Vacio titulo="Nada en esta vista" texto={f.q ? "Ningún link coincide con la búsqueda." : "Prueba con otra."} />}
            <Paginas pagina={pagina} hayMas={pagina * POR_PAGINA < total} enlace={(p) => enlace({ pagina: String(p) })} />
          </Panel>
        </>
      )}
    </>
  );
}
