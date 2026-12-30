import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Navegacion, type Enlace } from "@/componentes/panel/navegacion";
import { Logo } from "@/componentes/ui/Logo";
import { salir } from "@/lib/acceso";
import { exigirInterno } from "@/lib/sesion";

export const metadata: Metadata = { title: { default: "Administración", template: "%s | Administración" }, robots: { index: false, follow: false } };

const ENLACES: Enlace[] = [
  { href: "/admin", texto: "Resumen", icono: "inicio" },
  { href: "/admin/clientes", texto: "Empresas", icono: "empresas" },
  { href: "/admin/operaciones", texto: "Operaciones", icono: "operaciones" },
  { href: "/admin/ingresos", texto: "Ingresos", icono: "ingresos" },
  { href: "/admin/leads", texto: "Leads", icono: "leads" },
];

export default async function InternoLayout({ children }: { children: ReactNode }) {
  const { usuario } = await exigirInterno();
  return (
    <div className="min-h-dvh bg-fondo lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sobre-navy bg-navy text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex items-center justify-between gap-3 px-5 pt-4 lg:block lg:pt-6">
          <Link href="/admin" aria-label="Ir al resumen"><Logo claro /></Link>
          <p className="text-sm font-medium lg:mt-7">Administración</p>
        </div>
        <Navegacion enlaces={ENLACES} />
        <div className="hidden shrink-0 border-t border-white/12 px-5 py-4 text-sm lg:mt-auto lg:block">
          <p className="truncate text-white/65">{usuario.email}</p>
          <div className="mt-1 flex items-center gap-4"><Link href="/dashboard" className="py-1 underline underline-offset-4 hover:text-white/80">Mi empresa</Link><form action={salir}><button className="py-1 underline underline-offset-4 hover:text-white/80">Salir</button></form></div>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-7 sm:px-8 lg:py-9"><div className="mx-auto max-w-6xl">{children}</div>
        <form action={salir} className="mt-12 text-sm text-gris lg:hidden">{usuario.email} · <button className="min-h-11 underline underline-offset-4">Salir</button></form>
      </main>
    </div>
  );
}
