import type { Metadata } from "next";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Enviar } from "@/componentes/ui/enviar";
import { salir } from "@/lib/acceso";
import { exigirUsuario } from "@/lib/sesion";
import { crearEmpresa } from "@/modulos/organizacion/acciones";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Tu empresa" };

export default async function Empezar() {
  const { usuario } = await exigirUsuario();
  return (
    <>
      <h1 className="titulo-2">¿Cómo se llama tu empresa?</h1>
      <p className="mt-2 mb-8 text-gris">Es lo único que necesitamos para empezar. El resto lo completas después.</p>
      <Formulario accion={crearEmpresa}>
        <CampoF name="nombre" etiqueta="Nombre de la empresa" autoComplete="organization" />
        <SelectorF name="pais" etiqueta="País" defaultValue="PE" ayuda="Define la moneda con la que verás costos y precios.">
          {PAISES.map((p) => <option key={p.codigo} value={p.codigo}>{p.nombre} ({p.moneda})</option>)}
        </SelectorF>
        <Enviar enviando="Creando…" className="w-full">Continuar</Enviar>
      </Formulario>
      <form action={salir} className="mt-8 text-sm text-gris">Entraste como {usuario.email}. <button className="underline underline-offset-4">Salir</button></form>
    </>
  );
}
