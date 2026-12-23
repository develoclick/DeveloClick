import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/componentes/ui/Logo";
import { exigirInterno } from "@/lib/sesion";

export const metadata: Metadata = { title: { default: "Interno", template: "%s | Interno" }, robots: { index: false, follow: false } };

export default async function InternoLayout({ children }: { children: ReactNode }) {
  await exigirInterno();
  return (
    <div className="min-h-dvh bg-fondo">
      <header className="border-b border-borde bg-white"><div className="contenedor flex h-16 items-center gap-8"><Logo /><nav aria-label="Interno" className="flex gap-6"><Link href="/admin" className="py-2 hover:text-rojo">Resumen</Link><Link href="/admin/leads" className="py-2 hover:text-rojo">Leads</Link><Link href="/admin/clientes" className="py-2 hover:text-rojo">Clientes</Link></nav></div></header>
      <main className="contenedor py-9">{children}</main>
    </div>
  );
}
