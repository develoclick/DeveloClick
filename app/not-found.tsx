import type { Metadata } from "next";
import Link from "next/link";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Logo } from "@/componentes/ui/Logo";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NoEncontrada() {
  return (
    <main className="contenedor flex min-h-dvh flex-col items-start justify-center py-16">
      <Link href="/" aria-label="DeveloClick, inicio"><Logo /></Link>
      <h1 className="titulo-1 mt-12">Esta página no existe.</h1>
      <p className="entrada mt-5 max-w-[48ch]">El enlace puede estar mal escrito o la página se movió.</p>
      <div className="mt-8 flex flex-wrap gap-3"><BotonEnlace href="/">Ir al inicio</BotonEnlace><BotonEnlace href="/apps" variante="secundario">Ver aplicaciones</BotonEnlace></div>
    </main>
  );
}
