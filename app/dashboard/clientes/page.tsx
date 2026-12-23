import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Paginas, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { CON_CLIENTES, exigirApp } from "@/lib/sesion";
import { listarClientes, POR_PAGINA } from "@/modulos/cotizaciones/datos";

export const metadata: Metadata = { title: "Clientes" };

type Q = { q?: string; ver?: string; pagina?: string };

export default async function Clientes({ searchParams }: { searchParams: Promise<Q> }) {
  const { supabase, empresa, puedeEscribir } = await exigirApp(...CON_CLIENTES);
  const f = await searchParams;
  const ver = f.ver === "archivados" ? "archivados" : "";
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(f.pagina ?? "1", 10) || 1));
  const { clientes, total } = await listarClientes(supabase, empresa.id, { q: f.q, ver }, pagina);
  const enlace = (cambios: Partial<Q>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, ver, ...cambios })) if (v) p.set(k, v);
    return `/dashboard/clientes${p.size ? `?${p}` : ""}`;
  };
  return (
    <>
      <Encabezado titulo="Clientes">{puedeEscribir && <BotonEnlace href="/dashboard/clientes/nuevo">Nuevo cliente</BotonEnlace>}</Encabezado>
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-borde p-4">
          <form role="search" className="flex w-full gap-2.5 sm:w-auto sm:flex-1">
            {ver && <input type="hidden" name="ver" value={ver} />}
            <input type="search" name="q" defaultValue={f.q} aria-label="Buscar cliente" placeholder="Nombre, identificación o contacto" className={clases(estiloControl, "sm:max-w-sm")} />
            <Boton variante="secundario">Buscar</Boton>
          </form>
          <nav aria-label="Vistas" className="flex gap-1">
            {[["", "Activos"], ["archivados", "Archivados"]].map(([v, t]) => <Link key={v} href={enlace({ ver: v })} aria-current={ver === v ? "page" : undefined} className={clases("flex min-h-11 items-center rounded-control px-3 text-[0.9375rem]", ver === v ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}</Link>)}
          </nav>
        </div>
        {clientes.length === 0 ? (f.q || ver
          ? <Vacio titulo="Sin resultados" texto="Ningún cliente coincide con esta vista."><BotonEnlace href="/dashboard/clientes" variante="secundario">Ver todos</BotonEnlace></Vacio>
          : <Vacio titulo="Todavía no hay clientes" texto="También puedes crearlos mientras cotizas o vendes.">{puedeEscribir && <BotonEnlace href="/dashboard/clientes/nuevo">Crear el primero</BotonEnlace>}</Vacio>
        ) : (
          <div className="overflow-x-auto"><table className="w-full text-[0.9375rem]">
            <thead className="border-b border-borde"><tr><th scope="col" className={th}>Cliente</th><th scope="col" className={`${th} hidden sm:table-cell`}>Contacto</th><th scope="col" className={th}>Teléfono</th></tr></thead>
            <tbody>{clientes.map((c) => (
              <tr key={c.id} className="border-b border-borde last:border-0 hover:bg-fondo">
                <td className={td}><Link href={`/dashboard/clientes/${c.id}`} className="font-medium hover:text-rojo">{c.name}</Link>{c.tax_id && <span className="block text-sm text-gris">{c.tax_id}</span>}</td>
                <td className={`${td} hidden sm:table-cell`}>{c.contact}{c.email && <span className="block text-sm text-gris">{c.email}</span>}</td>
                <td className={`${td} whitespace-nowrap`}>{c.phone}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <Paginas pagina={pagina} hayMas={pagina * POR_PAGINA < total} enlace={(p) => enlace({ pagina: String(p) })} />
      </Panel>
    </>
  );
}
