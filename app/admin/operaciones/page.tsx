import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Paginas, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace, estiloBoton } from "@/componentes/ui/boton";
import { Campo, Selector } from "@/componentes/ui/campo";
import { fechaHora } from "@/lib/formato";
import { exigirInterno } from "@/lib/sesion";
import { AREAS, aRpc, describir, leerFiltro, type EventoInterno } from "@/modulos/interno/datos";

export const metadata: Metadata = { title: "Operaciones" };
const POR_PAGINA = 50;

export default async function Operaciones({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await exigirInterno();
  const p = await searchParams, f = leerFiltro(p), pagina = Math.min(1000, Math.max(1, Math.trunc(Number(p.pagina)) || 1));
  const [ev, em] = await Promise.all([
    supabase.rpc("admin_events", { ...aRpc(f), p_page: pagina, p_size: POR_PAGINA }),
    supabase.from("organizations").select("id, name").order("name").limit(1000),
  ]);
  if (ev.error || em.error) throw new Error("No se pudieron leer las operaciones");
  const filas = ev.data as EventoInterno[], visibles = filas.slice(0, POR_PAGINA);
  const puestos = Object.fromEntries(Object.entries(f).filter(([, v]) => v)), conFiltro = Object.keys(puestos).length > 0;
  const con = (extra: Record<string, string>) => new URLSearchParams({ ...puestos, ...extra }).toString();
  return (
    <>
      <Encabezado titulo="Operaciones" descripcion="Qué hizo cada empresa, quién y cuándo. No muestra productos, clientes ni importes: son datos privados de cada empresa.">
        <a href={`/admin/operaciones/exportar?${con({ formato: "xlsx" })}`} className={estiloBoton("secundario")}>Excel</a>
        <a href={`/admin/operaciones/exportar?${con({ formato: "csv" })}`} className={estiloBoton("secundario")}>CSV</a>
      </Encabezado>
      <form className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1.2fr_1.2fr_9.5rem_9.5rem_auto] lg:items-end">
        <Selector name="empresa" etiqueta="Empresa" defaultValue={f.empresa}><option value="">Todas</option>{(em.data as { id: string; name: string }[]).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Selector>
        <Selector name="area" etiqueta="Módulo" defaultValue={f.area}><option value="">Todos</option>{Object.entries(AREAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Selector>
        <Campo name="persona" type="search" etiqueta="Correo de la persona" defaultValue={f.persona} />
        <Campo name="desde" type="date" etiqueta="Desde" defaultValue={f.desde} />
        <Campo name="hasta" type="date" etiqueta="Hasta" defaultValue={f.hasta} />
        <Boton>Filtrar</Boton>
      </form>
      {conFiltro && <p className="mb-4 text-sm"><Link href="/admin/operaciones" className="underline underline-offset-4">Quitar filtros</Link></p>}
      <Panel>
        {visibles.length === 0 ? <Vacio titulo="Sin operaciones" texto={conFiltro || pagina > 1 ? "Nada coincide con estos filtros." : "Aparecerán cuando las empresas empiecen a trabajar."}>{(conFiltro || pagina > 1) && <BotonEnlace variante="secundario" href="/admin/operaciones">Ver todas</BotonEnlace>}</Vacio> : (
          <div className="overflow-x-auto" role="region" aria-label="Registro de operaciones" tabIndex={0}>
            <table className="w-full min-w-[46rem] text-[0.9375rem]">
              <thead className="border-b border-borde"><tr><th scope="col" className={th}>Fecha</th><th scope="col" className={th}>Empresa</th><th scope="col" className={th}>Módulo</th><th scope="col" className={th}>Operación</th><th scope="col" className={th}>Quién</th></tr></thead>
              <tbody>{visibles.map((x) => (
                <tr key={x.key} className="border-b border-borde last:border-0 hover:bg-fondo">
                  <td className={`${td} whitespace-nowrap text-gris tabular-nums`}>{fechaHora(x.at)}</td>
                  <td className={td}><Link href={`/admin/clientes/${x.org_id}`} className="font-medium hover:text-rojo">{x.company}</Link></td>
                  <td className={`${td} whitespace-nowrap`}>{AREAS[x.area]}</td><td className={td}>{describir(x.action, x.entity)}</td>
                  <td className={`${td} break-all text-gris`}>{x.email ?? "Automático"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <Paginas pagina={pagina} hayMas={filas.length > POR_PAGINA} enlace={(n) => `/admin/operaciones?${con({ pagina: String(n) })}`} />
      </Panel>
      <p className="mt-3 text-sm text-gris">La descarga incluye hasta las 5,000 operaciones más recientes de esta vista.</p>
    </>
  );
}
