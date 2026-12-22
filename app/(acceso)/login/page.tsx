import type { Metadata } from "next";
import Link from "next/link";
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
      <h1 className="titulo-2">Entra a tu cuenta</h1>
      <div className="mt-8">
        {q.aviso === "enlace" && <div className="mb-5"><Aviso>El enlace venció o ya se usó. Entra con tu contraseña o pide uno nuevo.</Aviso></div>}
        <Formulario accion={entrar}>
          <input type="hidden" name="siguiente" value={siguiente} />
          <CampoF name="correo" type="email" etiqueta="Correo" autoComplete="email" />
          <CampoF name="clave" type="password" etiqueta="Contraseña" autoComplete="current-password" />
          <Enviar enviando="Entrando…" className="w-full">Entrar</Enviar>
        </Formulario>
      </div>
      <p className="mt-6 flex flex-wrap justify-between gap-3 text-[0.9375rem]">
        <Link href="/recuperar-password" className="text-rojo underline underline-offset-4">Olvidé mi contraseña</Link>
        <Link href={`/registro?siguiente=${encodeURIComponent(siguiente)}`} className="text-rojo underline underline-offset-4">Crear una cuenta</Link>
      </p>
    </>
  );
}
