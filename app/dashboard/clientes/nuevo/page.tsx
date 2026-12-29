import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { CON_CLIENTES, exigirApp } from "@/lib/sesion";
import { guardarCliente } from "@/modulos/cotizaciones/acciones";
import { CamposCliente } from "@/modulos/cotizaciones/campos-cliente";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Nuevo cliente" };

export default async function NuevoCliente() {
  const { empresa, apps, tope, puedeEscribir } = await exigirApp(...CON_CLIENTES);
  if (!puedeEscribir) redirect("/dashboard/clientes");
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Nuevo cliente" volver={{ href: "/dashboard/clientes", texto: "Clientes" }} />
      <Panel><Formulario accion={guardarCliente} alIrse="Cliente guardado." className="p-5 sm:p-7"><CamposCliente fiscal={PAISES.find((p) => p.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"} conMayor={apps.includes("inventario") && tope === null} /><Enviar>Guardar cliente</Enviar></Formulario></Panel>
    </div>
  );
}
