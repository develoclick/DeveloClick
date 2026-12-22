import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/componentes/ui/Logo";

export const metadata: Metadata = { robots: { index: false } };

export default function AccesoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-fondo">
      <header className="contenedor py-6"><Link href="/" aria-label="DeveloClick, inicio"><Logo /></Link></header>
      <main className="mx-auto w-full max-w-md px-5 pt-6 pb-20 sm:pt-12">{children}</main>
    </div>
  );
}
