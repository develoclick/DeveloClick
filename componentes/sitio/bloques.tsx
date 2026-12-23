import { Check, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BotonEnlace } from "@/componentes/ui/boton";
import { DIAS_PRUEBA, ETIQUETA_ESTADO, PLANES, type App, type Estado } from "@/lib/catalogo";
import { clases } from "@/lib/clases";
import { accionPrincipal } from "@/lib/site";
import { IconoApp } from "./icono-app";

export function EtiquetaEstado({ estado }: { estado: Estado }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-gris">
      <span aria-hidden className={clases("size-2 rounded-full", estado === "en-desarrollo" ? "border border-gris" : "bg-verde")} />
      {ETIQUETA_ESTADO[estado]}
    </span>
  );
}

/** Captura del producto real, tomada por `npm run capturas` con datos ficticios. */
export function Captura({ archivo, alt, ancho, alto, prioridad, pie }: { archivo: string; alt: string; ancho: number; alto: number; prioridad?: boolean; pie?: string }) {
  return (
    <figure>
      <Image
        src={`/producto/${archivo}`} alt={alt} width={ancho} height={alto} preload={prioridad}
        sizes={ancho < 600 ? "300px" : "(min-width: 1200px) 1120px, 100vw"}
        className="h-auto w-full rounded-panel border border-borde-fuerte shadow-captura"
      />
      {pie && <figcaption className="mt-3 text-sm text-gris">{pie}</figcaption>}
    </figure>
  );
}

export function FilaApp({ app }: { app: App }) {
  return (
    <Link href={`/apps/${app.slug}`} className="group grid grid-cols-[2.5rem_1fr] gap-x-4 gap-y-2 border-t border-borde py-6 transition-colors hover:border-navy sm:grid-cols-[2.5rem_13rem_1fr_auto] sm:items-baseline">
      <span className="text-rojo sm:self-center"><IconoApp icono={app.icono} /></span>
      <h3 className="titulo-3 group-hover:text-rojo">{app.nombre}</h3>
      <p className="col-start-2 text-gris sm:col-start-auto">{app.resumen}</p>
      <span className="col-start-2 sm:col-start-auto"><EtiquetaEstado estado={app.estado} /></span>
    </Link>
  );
}

export function Preguntas({ items }: { items: { p: string; r: string }[] }) {
  return (
    <div className="border-b border-borde">
      {items.map((i) => (
        <details key={i.p} className="group border-t border-borde">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-medium [&::-webkit-details-marker]:hidden">
            {i.p}
            <Plus aria-hidden className="size-5 shrink-0 text-gris transition-transform group-open:rotate-45" />
          </summary>
          <p className="max-w-[62ch] pb-6 text-gris">{i.r}</p>
        </details>
      ))}
    </div>
  );
}

export function Planes({ nivel: H = "h3" }: { nivel?: "h2" | "h3" }) {
  return (
    <div>
      <div className="grid overflow-hidden rounded-panel border border-borde-fuerte bg-white lg:grid-cols-3">
        {PLANES.map((p, i) => (
          <div key={p.id} className={clases("flex flex-col p-6 sm:p-8", i > 0 && "border-t border-borde-fuerte lg:border-t-0 lg:border-l")}>
            <H className="titulo-3">{p.nombre}</H>
            <p className="mt-2 min-h-12 lg:min-h-18 text-[0.9375rem] text-gris">{p.para}</p>
            <p className="mt-6 flex items-baseline gap-2">
              <span className="text-4xl font-semibold tracking-[-0.03em] tabular-nums">US$ {p.usd}</span>
              <span className="text-gris">al mes</span>
            </p>
            <p className="mt-1 text-sm text-gris">o S/ {p.pen} al mes, por empresa</p>
            <ul className="mt-6 mb-8 space-y-2.5 text-[0.9375rem]">
              {p.incluye.map((x) => (
                <li key={x} className="flex gap-2.5"><Check aria-hidden className="mt-1 size-4 shrink-0 text-verde" />{x}</li>
              ))}
            </ul>
            <BotonEnlace href={accionPrincipal(`?plan=${p.id}`).href} variante={i === 1 ? "primario" : "secundario"} className="mt-auto">{accionPrincipal().texto}</BotonEnlace>
          </div>
        ))}
      </div>
      <p className="mt-4 max-w-[75ch] text-sm text-gris">
        Precios de lanzamiento. Se paga en soles y ese es el precio final, con impuestos incluidos. {DIAS_PRUEBA} días de prueba sin tarjeta. Incluye Inventario, Cotizaciones, Clientes y ventas, y Cuentas por cobrar. Las próximas se suman a Business y Pro cuando estén listas.
      </p>
    </div>
  );
}

export function CierreCta({ titulo, texto, app }: { titulo: string; texto: string; app?: string }) {
  const a = accionPrincipal(app ? `?app=${app}` : "");
  return (
    <section className="sobre-navy bg-navy text-white">
      <div className="contenedor grid gap-8 py-16 md:grid-cols-[1fr_auto] md:items-center md:py-20">
        <div>
          <h2 className="titulo-2">{titulo}</h2>
          <p className="mt-3 max-w-[55ch] text-lg text-white/75">{texto}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <BotonEnlace href={a.href}>{a.texto}</BotonEnlace>
          <BotonEnlace href="/demo" variante="contorno">Ver demostración</BotonEnlace>
        </div>
      </div>
    </section>
  );
}

export function Portada({ migas, titulo, entrada, children }: { migas: ReactNode; titulo: string; entrada: string; children?: ReactNode }) {
  return (
    <div className="contenedor pt-8 pb-12 md:pb-16">
      {migas}
      <h1 className="titulo-1 mt-8 max-w-[18ch]">{titulo}</h1>
      <p className="entrada mt-6 max-w-[58ch]">{entrada}</p>
      {children}
    </div>
  );
}
