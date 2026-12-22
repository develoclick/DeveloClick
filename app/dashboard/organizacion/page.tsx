import type { Metadata } from "next";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { fechaHora } from "@/lib/formato";
import { exigirEmpresa } from "@/lib/sesion";
import { editarEmpresa } from "@/modulos/organizacion/acciones";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Empresa" };

export default async function Organizacion() {
  const { supabase, empresa, puedeGestionar } = await exigirEmpresa();
  const pais = PAISES.find((p) => p.codigo === empresa.country);
  const { data } = puedeGestionar
    ? await supabase.from("audit_log").select("id, action, entity, data, created_at").eq("org_id", empresa.id).order("id", { ascending: false }).limit(15)
    : { data: [] };
  const registro = (data ?? []) as { id: number; action: string; entity: string; data: Record<string, unknown>; created_at: string }[];
  return (
    <>
      <Encabezado titulo="Empresa" descripcion={`${pais?.nombre ?? empresa.country}, moneda ${empresa.currency}.`} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel titulo="Datos">
          {puedeGestionar ? (
            <Formulario accion={editarEmpresa} className="p-5">
              <CampoF name="nombre" etiqueta="Nombre" defaultValue={empresa.name} />
              <CampoF name="ruc" etiqueta={pais?.fiscal ?? "Identificación fiscal"} opcional defaultValue={empresa.tax_id ?? ""} />
              <CampoF name="telefono" type="tel" etiqueta="Teléfono" opcional defaultValue={empresa.phone ?? ""} />
              <CampoF name="direccion" etiqueta="Dirección" opcional defaultValue={empresa.address ?? ""} />
              <Enviar>Guardar cambios</Enviar>
            </Formulario>
          ) : <p className="p-5 text-gris">{empresa.name}. Solo un administrador puede cambiar estos datos.</p>}
        </Panel>
        {puedeGestionar && (
          <Panel titulo="Actividad reciente">
            <ul>{registro.map((r) => (
              <li key={r.id} className="border-b border-borde px-5 py-3 last:border-0">
                <span className="capitalize">{r.action.replaceAll("_", " ")}</span> {r.entity.replaceAll("_", " ")}{typeof r.data.nombre === "string" && `: ${r.data.nombre}`}
                <span className="block text-sm text-gris">{fechaHora(r.created_at)}</span>
              </li>
            ))}</ul>
          </Panel>
        )}
      </div>
    </>
  );
}
