import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { guardarProveedor } from "@/modulos/compras/acciones";
import { CamposProveedor } from "@/modulos/compras/campos-proveedor";
import { exigirCompras } from "@/modulos/compras/datos";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Nuevo proveedor" };

export default async function NuevoProveedor() {
  const { empresa, puedeEscribir } = await exigirCompras();
  if (!puedeEscribir) redirect("/dashboard/compras/proveedores");
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Nuevo proveedor" volver={{ href: "/dashboard/compras/proveedores", texto: "Proveedores" }} />
      <Panel><Formulario accion={guardarProveedor} alIrse="Proveedor guardado." className="p-5 sm:p-7"><CamposProveedor fiscal={PAISES.find((p) => p.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"} /><Enviar>Guardar proveedor</Enviar></Formulario></Panel>
    </div>
  );
}
