import Link from "next/link";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Logo } from "@/componentes/ui/Logo";
import { accionPrincipal, PLATAFORMA_ACTIVA } from "@/lib/site";
import { MenuMovil } from "./menu-movil";

const ENLACES = [
  { href: "/apps", texto: "Aplicaciones" },
  { href: "/soluciones", texto: "Para tu negocio" },
  { href: "/precios", texto: "Precios" },
  { href: "/software-a-medida", texto: "Software a medida" },
  { href: "/recursos", texto: "Recursos" },
  { href: "/contacto", texto: "Contacto" },
];
const ACCESO = PLATAFORMA_ACTIVA ? [{ href: "/login", texto: "Entrar" }] : [];

export function Cabecera() {
  return (
    <header className="sticky top-0 z-40 border-b border-borde bg-white">
      <div className="contenedor flex h-16 items-center justify-between gap-2 sm:gap-6">
        <Link href="/" aria-label="DeveloClick, inicio"><Logo /></Link>
        <nav aria-label="Principal" className="hidden items-center gap-7 min-[1140px]:flex">
          {ENLACES.map((e) => (
            <Link key={e.href} href={e.href} className="py-2 text-[0.9375rem] font-medium text-navy decoration-rojo decoration-2 underline-offset-8 hover:underline">{e.texto}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-1.5 sm:gap-5">
          {ACCESO.map((e) => (
            <Link key={e.href} href={e.href} className="hidden py-2 text-[0.9375rem] hover:text-rojo min-[1140px]:block">{e.texto}</Link>
          ))}
          <BotonEnlace href={accionPrincipal().href} className="!min-h-10 !px-3.5 !py-2 whitespace-nowrap max-[359px]:hidden">{accionPrincipal().texto}</BotonEnlace>
          <MenuMovil enlaces={[...ENLACES, { href: "/demo", texto: "Demostración" }, { href: "/nosotros", texto: "Nosotros" }, ...ACCESO]} />
        </div>
      </div>
    </header>
  );
}
