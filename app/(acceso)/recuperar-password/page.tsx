import { Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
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
        <CampoF name="correo" type="email" etiqueta="Correo electrónico" icono={<Mail aria-hidden className="size-[1.125rem]" strokeWidth={1.7} />} placeholder="nombre@empresa.com" autoComplete="email" />
        <Enviar enviando="Enviando…" className="w-full">Enviar enlace</Enviar>
      </Formulario>
      <p className="mt-8 border-t border-borde-fuerte pt-6 text-center text-[0.9375rem]"><Link href="/login" className="font-medium text-rojo underline underline-offset-4">Volver a iniciar sesión</Link></p>
    </>
  );
}
