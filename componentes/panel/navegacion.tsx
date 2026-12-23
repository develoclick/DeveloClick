"use client";

import { ArrowLeftRight, Boxes, Building2, Contact, CreditCard, FileCheck, FileText, HandCoins, LayoutDashboard, ShoppingCart, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { clases } from "@/lib/clases";

const ICONOS = { inicio: LayoutDashboard, productos: Boxes, movimientos: ArrowLeftRight, cotizaciones: FileText, ventas: ShoppingCart, comprobantes: FileCheck, cobranzas: HandCoins, clientes: Contact, equipo: Users, empresa: Building2, plan: CreditCard };
export type Enlace = { href: string; texto: string; icono: keyof typeof ICONOS };

export function Navegacion({ enlaces }: { enlaces: Enlace[] }) {
  const ruta = usePathname();
  // Gana el enlace más específico: /movimientos no activa también /inventario.
  const activo = enlaces.filter((e) => ruta === e.href || ruta.startsWith(`${e.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const nav = useRef<HTMLElement>(null);
  // En el celular el menú se desliza: la sección actual queda a la vista.
  useEffect(() => {
    const a = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (a) nav.current!.scrollLeft = a.offsetLeft - (nav.current!.clientWidth - a.offsetWidth) / 2;
  }, [activo]);
  return (
    <nav ref={nav} aria-label="Aplicación" className="flex gap-1 overflow-x-auto px-3 py-2 lg:min-h-0 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:px-3 lg:py-4">
      {enlaces.map((e) => {
        const I = ICONOS[e.icono];
        return (
          <Link key={e.href} href={e.href} aria-current={activo === e.href ? "page" : undefined}
            className={clases("flex min-h-11 shrink-0 items-center gap-2.5 rounded-control px-3 text-[0.9375rem] whitespace-nowrap", activo === e.href ? "bg-white/12 font-medium text-white" : "text-white/70 hover:bg-white/6 hover:text-white")}>
            <I aria-hidden className="size-[1.125rem]" strokeWidth={1.7} />{e.texto}
          </Link>
        );
      })}
    </nav>
  );
}
