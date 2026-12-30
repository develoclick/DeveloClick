import { ArrowRight, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BotonGoogle } from "@/componentes/acceso/boton-google";
import { CampoClave } from "@/componentes/acceso/campo-clave";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Enviar } from "@/componentes/ui/enviar";
import { registrarse } from "@/lib/acceso";
import { DIAS_PRUEBA } from "@/lib/catalogo";
import { rutaSegura } from "@/lib/rutas";
import { PLATAFORMA_ACTIVA } from "@/lib/site";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function Registro({ searchParams }: { searchParams: Promise<{ siguiente?: string }> }) {
  if (!PLATAFORMA_ACTIVA) redirect("/login");
  const siguiente = rutaSegura((await searchParams).siguiente, "/empezar");
  return (
    <>
      <h1 className="titulo-2">Crea tu cuenta</h1>
      <p className="mt-2 text-gris">{DIAS_PRUEBA} días de prueba, sin tarjeta.</p>
      <div className="mt-8">
        <Formulario accion={registrarse} ocultarAlTerminar esRegistro>
          <input type="hidden" name="siguiente" value={siguiente} />
          <CampoF name="correo" type="email" etiqueta="Correo de trabajo" icono={<Mail aria-hidden className="size-[1.125rem]" strokeWidth={1.7} />} placeholder="nombre@empresa.com" autoComplete="email" />
          <CampoClave etiqueta="Contraseña" ayuda="Al menos 10 caracteres." autoComplete="new-password" />
          <Enviar enviando="Creando…" className="group w-full">Crear cuenta<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></Enviar>
          <p className="text-sm text-gris">Al crearla aceptas los <Link href="/terminos" className="underline">términos</Link> y la <Link href="/privacidad" className="underline">política de privacidad</Link>.</p>
        </Formulario>
        <BotonGoogle siguiente={siguiente} />
      </div>
      <p className="mt-8 border-t border-borde-fuerte pt-6 text-center text-[0.9375rem]">¿Ya tienes cuenta? <Link href="/login" className="font-medium text-rojo underline underline-offset-4">Inicia sesión</Link></p>
    </>
  );
}
