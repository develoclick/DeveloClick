import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { exigirApp } from "@/lib/sesion";
import { FormularioImportar } from "@/modulos/inventario/formulario-importar";

export const metadata: Metadata = { title: "Pegar desde Excel" };

export default async function Importar() {
  const { empresa, puedeEscribir } = await exigirApp("inventario");
  if (!puedeEscribir) redirect("/dashboard/inventario");
  return (
    <>
      <Encabezado titulo="Pegar desde Excel" volver={{ href: "/dashboard/inventario", texto: "Productos" }} descripcion="Selecciona las celdas en tu hoja, cópialas y pégalas aquí. Nada se guarda hasta que confirmes." />
      <Panel><FormularioImportar pais={empresa.country} /></Panel>
    </>
  );
}
