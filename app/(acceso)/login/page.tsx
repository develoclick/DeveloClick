import { ArrowRight, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BotonGoogle } from "@/componentes/acceso/boton-google";
import { CampoClave } from "@/componentes/acceso/campo-clave";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { entrar } from "@/lib/acceso";
import { rutaSegura } from "@/lib/rutas";
import { PLATAFORMA_ACTIVA } from "@/lib/site";

export const metadata: Metadata = { title: "Entrar" };

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  if (!PLATAFORMA_ACTIVA) {
    return (
      <>
        <h1 className="titulo-2">Estamos en acceso anticipado.</h1>
        <p className="mt-3 text-gris">Todavía no abrimos el ingreso general. Solicita acceso y te avisamos cuando tu cuenta esté lista.</p>
        <BotonEnlace href="/contacto?app=inventario" className="mt-6">Solicitar acceso</BotonEnlace>
      </>
    );
  }
  const siguiente = rutaSegura(q.siguiente);
  return (
    <>
      <h1 className="titulo-2">Te damos la bienvenida</h1>
      <p className="mt-2 text-gris">Entra con tu correo y tu contraseña.</p>
      <div className="mt-8">
        {q.aviso === "enlace" && <div className="mb-5"><Aviso>El enlace venció o ya se usó. Entra con tu contraseña o pide uno nuevo.</Aviso></div>}
        {q.aviso === "google" && <div className="mb-5"><Aviso>No se completó el acceso con Google. Inténtalo otra vez o entra con tu contraseña.</Aviso></div>}
        <Formulario accion={entrar}>
          <input type="hidden" name="siguiente" value={siguiente} />
          <CampoF name="correo" type="email" etiqueta="Correo electrónico" icono={<Mail aria-hidden className="size-[1.125rem]" strokeWidth={1.7} />} placeholder="nombre@empresa.com" autoComplete="email" />
          <CampoClave etiqueta="Contraseña" autoComplete="current-password" />
          <p className="text-right text-[0.9375rem]"><Link href="/recuperar-password" className="text-rojo underline-offset-4 hover:underline">¿Olvidaste tu contraseña?</Link></p>
          <Enviar enviando="Entrando…" className="group w-full">Iniciar sesión<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></Enviar>
        </Formulario>
        <BotonGoogle siguiente={siguiente} />
      </div>
      <p className="mt-8 border-t border-borde-fuerte pt-6 text-center text-[0.9375rem]">
        ¿No tienes una cuenta? <Link href={`/registro?siguiente=${encodeURIComponent(siguiente)}`} className="font-medium text-rojo underline underline-offset-4">Crear una cuenta</Link>
      </p>
    </>
  );
}
