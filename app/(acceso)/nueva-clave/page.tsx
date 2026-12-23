import type { Metadata } from "next";
import { CampoClave } from "@/componentes/acceso/campo-clave";
import { Formulario } from "@/componentes/panel/formulario";
import { Enviar } from "@/componentes/ui/enviar";
import { cambiarClave } from "@/lib/acceso";
import { exigirUsuario } from "@/lib/sesion";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default async function NuevaClave() {
  await exigirUsuario();
  return (
    <>
      <h1 className="titulo-2 mb-8">Crea una contraseña nueva</h1>
      <Formulario accion={cambiarClave}>
        <CampoClave etiqueta="Contraseña nueva" ayuda="Al menos 10 caracteres." autoComplete="new-password" />
        <Enviar className="w-full">Guardar contraseña</Enviar>
      </Formulario>
    </>
  );
}
