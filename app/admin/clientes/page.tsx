import type { Metadata } from "next";
import Link from "next/link";
import { Filtros, InsigniaEtapa } from "@/componentes/interno/piezas";
import { Encabezado, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { Boton } from "@/componentes/ui/boton";
import { Campo, Selector } from "@/componentes/ui/campo";
import { nombreDePlan } from "@/lib/catalogo";
import { cantidad, dinero, fechaCorta } from "@/lib/formato";
import { exigirInterno } from "@/lib/sesion";
import { AREAS, enSegmento, haceCuanto, ORDENES, ordenar, SEGMENTOS, type EmpresaInterna, type Orden, type Segmento } from "@/modulos/interno/datos";

export const metadata: Metadata = { title: "Empresas" };

export default async function Empresas({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await exigirInterno();
  const p = await searchParams, texto = (k: string) => (typeof p[k] === "string" ? p[k].trim() : "");
  const { data, error } = await supabase.rpc("admin_companies");
  if (error) throw new Error("No se pudieron leer las empresas");
  const todas = data as EmpresaInterna[];
  const ver = (Object.hasOwn(SEGMENTOS, texto("ver")) ? texto("ver") : "todas") as Segmento, orden = (Object.hasOwn(ORDENES, texto("orden")) ? texto("orden") : "recientes") as Orden, q = texto("q").slice(0, 100);
  const busca = q.toLocaleLowerCase("es");
  const lista = ordenar(todas.filter((e) => enSegmento(e, ver) && (!busca || `${e.name} ${e.owner ?? ""}`.toLocaleLowerCase("es").includes(busca))), orden);
  const enlace = (s: string) => `/admin/clientes?${new URLSearchParams({ ...(s !== "todas" && { ver: s }), ...(orden !== "recientes" && { orden }), ...(q && { q }) })}`;
  const trabajadores = todas.reduce((t, e) => t + e.members, 0);
  return (
    <>
      <Encabezado titulo="Empresas" descripcion={`${cantidad(todas.length)} empresas con ${cantidad(trabajadores)} accesos de trabajadores. El uso cuenta los últimos 30 días.`} />
      <Filtros etiqueta="Segmentos" opciones={Object.entries(SEGMENTOS).map(([k, t]) => ({ href: enlace(k), texto: t, n: todas.filter((e) => enSegmento(e, k as Segmento)).length, activo: ver === k }))} />
      <form className="mb-5 grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        {ver !== "todas" && <input type="hidden" name="ver" value={ver} />}
        <Campo name="q" type="search" etiqueta="Buscar por empresa o correo" defaultValue={q} />
        <Selector name="orden" etiqueta="Ordenar" defaultValue={orden}>{Object.entries(ORDENES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Selector>
        <Boton variante="secundario">Aplicar</Boton>
      </form>
      <Panel>
        {lista.length === 0 ? <Vacio titulo="Ninguna empresa en esta vista" texto={todas.length ? "Prueba otro segmento o borra la búsqueda." : "Aparecerán cuando alguien cree su cuenta."} /> : (
          <div className="overflow-x-auto" role="region" aria-label="Empresas" tabIndex={0}>
            <table className="w-full min-w-[60rem] text-[0.9375rem]">
              <thead className="border-b border-borde"><tr>
                <th scope="col" className={th}>Empresa</th><th scope="col" className={th}>Plan</th><th scope="col" className={th}>Trabajadores</th><th scope="col" className={`${th} text-right`}>Productos</th>
                <th scope="col" className={`${th} text-right`}>Operaciones</th><th scope="col" className={th}>Usa</th><th scope="col" className={th}>Último uso</th><th scope="col" className={`${th} text-right`}>Pagó</th>
              </tr></thead>
              <tbody>{lista.map((e) => (
                <tr key={e.id} className="border-b border-borde last:border-0 hover:bg-fondo">
                  <th scope="row" className={`${td} max-w-72 text-left font-normal`}><Link href={`/admin/clientes/${e.id}`} className="font-medium underline-offset-4 hover:text-rojo hover:underline">{e.name}</Link>{e.own && <span className="ml-2 rounded bg-navy/8 px-1.5 py-0.5 text-xs">De tu equipo</span>}<span className="block text-sm [overflow-wrap:anywhere] text-gris">{e.owner ?? "Sin propietario"}</span></th>
                  <td className={td}><InsigniaEtapa etapa={e.stage} /><span className="mt-1 block text-sm text-gris">{e.plan ? nombreDePlan(e.plan) : "—"}{e.ends && `, ${fechaCorta(e.ends)}`}</span></td>
                  <td className={`${td} tabular-nums`}>{cantidad(e.members)}{e.max_users !== null && e.stage !== "cerrada" && <span className="text-gris"> de {cantidad(e.max_users)}</span>}<span className="block text-sm text-gris">{cantidad(e.users)} con uso</span></td>
                  <td className={`${td} text-right tabular-nums`}>{cantidad(e.products)}</td>
                  <td className={`${td} text-right font-medium tabular-nums`}>{cantidad(e.ops)}</td>
                  <td className={`${td} max-w-52 text-sm`}>{e.areas.length ? e.areas.map((a) => AREAS[a]).join(", ") : <span className="text-gris">Nada este mes</span>}</td>
                  <td className={`${td} whitespace-nowrap`}>{haceCuanto(e.last_use)}</td>
                  <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{e.paid ? dinero(e.paid, "PEN") : <span className="text-gris">—</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
