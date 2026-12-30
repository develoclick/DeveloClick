"use client";

import { Activity, ArrowLeftRight, Banknote, BookOpen, Boxes, Building2, Contact, CreditCard, FileCheck, FileText, HandCoins, Inbox, LayoutDashboard, Link2, Menu, ShoppingCart, Truck, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clases } from "@/lib/clases";

const ICONOS = { inicio: LayoutDashboard, productos: Boxes, movimientos: ArrowLeftRight, compras: Truck, cotizaciones: FileText, ventas: ShoppingCart, caja: Wallet, comprobantes: FileCheck, cobranzas: HandCoins, links: Link2, clientes: Contact, equipo: Users, empresa: Building2, plan: CreditCard, manual: BookOpen, empresas: Building2, operaciones: Activity, ingresos: Banknote, leads: Inbox };
/** Lo de todos los días va a la vista en el celular; el resto, en «Más». */
const DIARIO: (keyof typeof ICONOS)[] = ["inicio", "ventas", "productos", "cobranzas", "cotizaciones", "clientes", "empresas", "operaciones", "ingresos"];
export type Enlace = { href: string; texto: string; icono: keyof typeof ICONOS };

export function Navegacion({ enlaces }: { enlaces: Enlace[] }) {
  const ruta = usePathname();
  // Gana el enlace más específico: /movimientos no activa también /inventario.
  const activo = enlaces.filter((e) => ruta === e.href || ruta.startsWith(`${e.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const [abierto, setAbierto] = useState(false);
  // La opción actual siempre se ve entera, aunque el menú no quepa en la pantalla.
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    const n = menu.current, a = n?.querySelector<HTMLElement>("[aria-current]");
    if (!n || !a) return;
    const caja = n.getBoundingClientRect(), fila = a.getBoundingClientRect(), aire = 12;
    if (fila.top < caja.top) n.scrollTop -= caja.top - fila.top + aire;
    else if (fila.bottom > caja.bottom) n.scrollTop += fila.bottom - caja.bottom + aire;
  }, [activo]);
  const diarios = DIARIO.flatMap((i) => enlaces.find((e) => e.icono === i) ?? []).slice(0, 4);
  const resto = enlaces.filter((e) => !diarios.includes(e));
  const enResto = resto.some((e) => e.href === activo);
  const tono = (si: boolean) => (si ? "bg-white/12 font-medium text-white" : "text-white/70 hover:bg-white/6 hover:text-white");
  const fila = (e: Enlace) => {
    const I = ICONOS[e.icono];
    return (
      <Link key={e.href} href={e.href} onClick={() => setAbierto(false)} aria-current={activo === e.href ? "page" : undefined}
        className={clases("flex min-h-11 shrink-0 items-center gap-2.5 rounded-control lg:min-h-10 px-3 text-[0.9375rem] whitespace-nowrap", tono(activo === e.href))}>
        <I aria-hidden className="size-[1.125rem]" strokeWidth={1.7} />{e.texto}
      </Link>
    );
  };
  const pestana = "flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-control px-0.5 text-xs";
  return (
    <>
      <nav aria-label="Aplicación" className="px-2 py-2 lg:hidden" onKeyDown={(ev) => { if (ev.key === "Escape") setAbierto(false); }}>
        <div className="flex gap-1">
          {diarios.map((e) => {
            const I = ICONOS[e.icono];
            return <Link key={e.href} href={e.href} onClick={() => setAbierto(false)} aria-current={activo === e.href ? "page" : undefined} className={clases(pestana, tono(activo === e.href))}><I aria-hidden className="size-5" strokeWidth={1.7} />{e.texto}</Link>;
          })}
          <button type="button" aria-expanded={abierto} aria-controls="menu-resto" onClick={() => setAbierto(!abierto)} className={clases(pestana, tono(abierto || enResto))}><Menu aria-hidden className="size-5" strokeWidth={1.7} />Más</button>
        </div>
        <div id="menu-resto" hidden={!abierto} className="mt-2 border-t border-white/12 pt-2"><div className="grid grid-cols-2 gap-1">{resto.map(fila)}</div></div>
      </nav>
      <nav ref={menu} aria-label="Aplicación" className="barra-fina hidden min-h-0 flex-col gap-0.5 overflow-y-auto overscroll-contain px-3 py-3 lg:flex">{enlaces.map(fila)}</nav>
    </>
  );
}
