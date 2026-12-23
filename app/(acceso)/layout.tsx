import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PanelMarca } from "@/componentes/acceso/panel-marca";
import { Logo } from "@/componentes/ui/Logo";

export const metadata: Metadata = { robots: { index: false } };

export default function AccesoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="sitio grid min-h-dvh lg:grid-cols-2">
      <div className="flex min-h-dvh flex-col bg-fondo">
        <header className="px-5 py-6 sm:px-8"><Link href="/" aria-label="DeveloClick, inicio" className="inline-block"><Logo /></Link></header>
        <main className="acceso m-auto w-full max-w-[26rem] px-5 py-8">{children}</main>
        <footer className="flex flex-wrap gap-x-5 gap-y-1 px-5 py-6 text-sm text-gris sm:px-8">
          <span>© 2026 DeveloClick</span>
          <Link href="/privacidad" className="underline-offset-4 hover:underline">Privacidad</Link>
          <Link href="/terminos" className="underline-offset-4 hover:underline">Términos</Link>
        </footer>
      </div>
      <PanelMarca />
    </div>
  );
}
