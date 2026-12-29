import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { exigirApp } from "@/lib/sesion";
import { crearProducto } from "@/modulos/inventario/acciones";
import { CamposProducto } from "@/modulos/inventario/campos-producto";
import { listarCategorias } from "@/modulos/inventario/datos";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function Nuevo() {
  const { supabase, empresa, puedeEscribir, veCostos } = await exigirApp("inventario");
  if (!puedeEscribir) redirect("/dashboard/inventario");
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Nuevo producto" volver={{ href: "/dashboard/inventario", texto: "Productos" }} descripcion="Solo el nombre y la unidad son obligatorios." />
      <Panel><Formulario accion={crearProducto} alIrse="Producto guardado." className="p-5 sm:p-7">
        <CamposProducto categorias={await listarCategorias(supabase, empresa.id)} moneda={empresa.currency} conCosto={veCostos} />
        <div className="flex flex-wrap gap-3 border-t border-borde pt-5"><Enviar>Guardar producto</Enviar><Enviar variante="secundario" name="otro" value="1">Guardar y agregar otro</Enviar></div>
      </Formulario></Panel>
    </div>
  );
}
