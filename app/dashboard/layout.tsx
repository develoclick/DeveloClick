import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AvisoPlan } from "@/componentes/panel/aviso-plan";
import { Navegacion, type Enlace } from "@/componentes/panel/navegacion";
import { Logo } from "@/componentes/ui/Logo";
import { salir } from "@/lib/acceso";
import { CON_CLIENTES, exigirEmpresa } from "@/lib/sesion";
import { FACTURACION_ACTIVA } from "@/modulos/facturacion/datos";
import { cambiarEmpresa } from "@/modulos/organizacion/acciones";

export const metadata: Metadata = { title: { default: "Panel", template: "%s | DeveloClick Business" }, robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const contexto = await exigirEmpresa();
  const { empresa, empresas, usuario, apps, veCostos } = contexto;
  const enlaces: Enlace[] = [
    { href: "/dashboard", texto: "Inicio", icono: "inicio" },
    ...(apps.includes("inventario") ? [
      { href: "/dashboard/inventario", texto: "Productos", icono: "productos" } as const,
      { href: "/dashboard/inventario/movimientos", texto: "Movimientos", icono: "movimientos" } as const,
      ...(veCostos ? [{ href: "/dashboard/compras", texto: "Compras", icono: "compras" } as const] : []),
    ] : []),
    ...(apps.includes("cotizaciones") ? [{ href: "/dashboard/cotizaciones", texto: "Cotizaciones", icono: "cotizaciones" } as const] : []),
    ...(apps.includes("ventas") ? [{ href: "/dashboard/ventas", texto: "Ventas", icono: "ventas" } as const, { href: "/dashboard/caja", texto: "Caja", icono: "caja" } as const] : []),
    ...(apps.includes("ventas") && empresa.country === "PE" && FACTURACION_ACTIVA ? [{ href: "/dashboard/ventas/comprobantes", texto: "Comprobantes", icono: "comprobantes" } as const] : []),
    ...(apps.includes("cuentas-por-cobrar") ? [{ href: "/dashboard/cobranzas", texto: "Por cobrar", icono: "cobranzas" } as const] : []),
    ...(apps.includes("links-de-pago") ? [{ href: "/dashboard/links", texto: "Links de pago", icono: "links" } as const] : []),
    ...(CON_CLIENTES.some((a) => apps.includes(a)) ? [{ href: "/dashboard/clientes", texto: "Clientes", icono: "clientes" } as const] : []),
    { href: "/dashboard/usuarios", texto: "Equipo", icono: "equipo" },
    { href: "/dashboard/organizacion", texto: "Empresa", icono: "empresa" },
    { href: "/dashboard/suscripcion", texto: "Plan", icono: "plan" },
    { href: "/dashboard/manual", texto: "Manual", icono: "manual" },
  ];
  return (
    <div className="min-h-dvh bg-fondo lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sobre-navy bg-navy text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex items-center justify-between gap-3 px-5 pt-4 lg:block lg:pt-6">
          <Link href="/dashboard" aria-label="Ir al inicio del panel"><Logo claro /></Link>
          <div className="min-w-0 lg:mt-7">
            {empresas.length > 1 ? (
              <details className="relative">
                <summary className="cursor-pointer truncate py-2 text-sm font-medium">{empresa.name}</summary>
                <form action={cambiarEmpresa} className="absolute right-0 z-20 w-56 rounded-control border border-borde bg-white p-1.5 text-navy shadow-captura lg:right-auto lg:left-0">
                  {empresas.filter((e) => e.id !== empresa.id).map((e) => <button key={e.id} name="empresa" value={e.id} className="block min-h-11 w-full truncate rounded px-3 text-left text-sm hover:bg-fondo">{e.name}</button>)}
                </form>
              </details>
            ) : <p className="truncate text-sm font-medium">{empresa.name}</p>}
          </div>
        </div>
        <Navegacion enlaces={enlaces} />
        <form action={salir} className="hidden shrink-0 border-t border-white/12 px-5 py-4 text-sm lg:mt-auto lg:block">
          <p className="truncate text-white/65">{usuario.email}</p>
          <button className="mt-1 min-h-8 underline underline-offset-4 hover:text-white/80">Salir</button>
        </form>
      </aside>
      <main className="min-w-0 px-4 py-7 sm:px-8 lg:py-9"><div className="mx-auto max-w-6xl"><AvisoPlan c={contexto} />{children}</div>
        <form action={salir} className="mt-12 text-sm text-gris lg:hidden">{usuario.email} · <button className="min-h-11 underline underline-offset-4">Salir</button></form>
      </main>
    </div>
  );
}
