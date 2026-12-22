import type { Metadata } from "next";
import { Encabezado, Paginas, Panel, TablaMovimientos, Vacio } from "@/componentes/panel/piezas";
import { exigirApp } from "@/lib/sesion";
import { listarMovimientos } from "@/modulos/inventario/datos";

export const metadata: Metadata = { title: "Movimientos" };

const exportar = (formato: string) => `/dashboard/inventario/exportar?que=movimientos&formato=${formato}`;

export default async function Movimientos({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const { supabase, empresa } = await exigirApp("inventario");
  const pagina = Math.max(1, Number.parseInt((await searchParams).pagina ?? "1", 10) || 1);
  const { movimientos, hayMas } = await listarMovimientos(supabase, empresa.id, pagina);
  return (
    <>
      <Encabezado titulo="Movimientos" descripcion="Todo lo que entró, salió o se ajustó. Los movimientos no se editan: un error se corrige con otro." />
      <Panel>
        {movimientos.length ? <TablaMovimientos movimientos={movimientos} conProducto /> : <Vacio titulo="Sin movimientos" texto="Aparecerán aquí cuando registres entradas, salidas o conteos en un producto." />}
        <Paginas pagina={pagina} hayMas={hayMas} enlace={(p) => `/dashboard/inventario/movimientos?pagina=${p}`} />
      </Panel>
      {movimientos.length > 0 && <p className="mt-4 text-sm text-gris">Descargar movimientos en <a download href={exportar("xlsx")} className="text-rojo underline underline-offset-4">Excel</a> o <a download href={exportar("csv")} className="text-rojo underline underline-offset-4">CSV</a> (los 20,000 más recientes).</p>}
    </>
  );
}
