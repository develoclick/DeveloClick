import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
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
        <Formulario accion={registrarse} ocultarAlTerminar>
          <input type="hidden" name="siguiente" value={siguiente} />
          <CampoF name="correo" type="email" etiqueta="Correo de trabajo" autoComplete="email" />
          <CampoF name="clave" type="password" etiqueta="Contraseña" ayuda="Al menos 10 caracteres." autoComplete="new-password" />
          <Enviar enviando="Creando…" className="w-full">Crear cuenta</Enviar>
          <p className="text-sm text-gris">Al crearla aceptas los <Link href="/terminos" className="underline">términos</Link> y la <Link href="/privacidad" className="underline">política de privacidad</Link>.</p>
        </Formulario>
      </div>
      <p className="mt-6 text-[0.9375rem]">¿Ya tienes cuenta? <Link href="/login" className="text-rojo underline underline-offset-4">Entra</Link></p>
    </>
  );
}
