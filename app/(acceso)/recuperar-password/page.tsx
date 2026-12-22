import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Enviar } from "@/componentes/ui/enviar";
import { pedirClave } from "@/lib/acceso";
import { PLATAFORMA_ACTIVA } from "@/lib/site";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function Recuperar() {
  if (!PLATAFORMA_ACTIVA) redirect("/login");
  return (
    <>
      <h1 className="titulo-2">Recupera tu contraseña</h1>
      <p className="mt-2 mb-8 text-gris">Te enviaremos un enlace para crear una nueva.</p>
      <Formulario accion={pedirClave} ocultarAlTerminar>
        <CampoF name="correo" type="email" etiqueta="Correo" autoComplete="email" />
        <Enviar enviando="Enviando…" className="w-full">Enviar enlace</Enviar>
      </Formulario>
    </>
  );
}
