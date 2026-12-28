import { ArrowRight, Check, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BotonEnlace } from "@/componentes/ui/boton";
import { DIAS_PRUEBA, ETIQUETA_ESTADO, PLANES, totalDe, type App, type Estado } from "@/lib/catalogo";
import { clases } from "@/lib/clases";
import { accionPrincipal, SITE_EMAIL } from "@/lib/site";
import { Anillos } from "./anillos";
import { IconoApp } from "./icono-app";
import { JsonLd } from "./seo";

export function EtiquetaEstado({ estado }: { estado: Estado }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-gris">
      <span aria-hidden className={clases("size-2 rounded-full", estado === "en-desarrollo" ? "border border-gris" : "bg-verde")} />
      {ETIQUETA_ESTADO[estado]}
    </span>
  );
}

/** Captura del producto real, tomada por `npm run capturas` con datos ficticios. */
export function Captura({ archivo, alt, ancho, alto, prioridad, pie, sizes }: { sizes?: string; archivo: string; alt: string; ancho: number; alto: number; prioridad?: boolean; pie?: string }) {
  return (
    <figure>
      <Image
        src={`/producto/${archivo}`} alt={alt} width={ancho} height={alto} preload={prioridad}
        sizes={sizes ?? (ancho < 600 ? "300px" : "(min-width: 1200px) 1120px, 100vw")}
        className="h-auto w-full rounded-panel border border-borde-fuerte shadow-captura"
      />
      {pie && <figcaption className="mt-3 text-sm text-gris">{pie}</figcaption>}
    </figure>
  );
}

export function TarjetaApp({ app, nivel: H = "h3" }: { app: App; nivel?: "h2" | "h3" }) {
  return (
    <Link href={`/apps/${app.slug}`} className="group flex h-full flex-col overflow-hidden rounded-panel border border-borde-fuerte bg-white transition-[border-color,box-shadow] hover:border-navy hover:shadow-captura">
      <div className="flex-1 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <span className="text-rojo"><IconoApp icono={app.icono} /></span>
          <EtiquetaEstado estado={app.estado} />
        </div>
        <H className="mt-4 flex items-center gap-2 text-2xl font-semibold tracking-[-0.025em]">{app.nombre}<ArrowRight aria-hidden className="size-5 text-rojo transition-transform group-hover:translate-x-1" /></H>
        <p className="mt-2 text-gris">{app.resumen}</p>
      </div>
      {app.capturas && (
        <div className="ml-6 h-44 overflow-hidden rounded-tl-panel border-t border-l border-borde-fuerte sm:ml-7 sm:h-52">
          <Image src={`/producto/${app.capturas.principal.archivo}`} alt="" width={app.capturas.principal.ancho} height={app.capturas.principal.alto} sizes="(min-width: 48rem) 560px, 100vw" className="h-auto w-full max-w-none origin-top-left transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
        </div>
      )}
    </Link>
  );
}

export function Preguntas({ items }: { items: { p: string; r: string }[] }) {
  return (
    <div className="border-b border-borde-fuerte">
      <JsonLd datos={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((i) => ({ "@type": "Question", name: i.p, acceptedAnswer: { "@type": "Answer", text: i.r } })) }} />
      {items.map((i) => (
        <details key={i.p} className="group border-t border-borde-fuerte">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium hover:text-rojo [&::-webkit-details-marker]:hidden">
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
      <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2 md:gap-0">
        {PLANES.map((p, i) => {
          const central = i === 1;
          return (
            <div key={p.id} className={clases("flex flex-col rounded-panel p-6 sm:p-8", central ? "oscuro relative shadow-captura md:z-10 md:py-13" : "border border-borde-fuerte bg-white md:my-5 md:rounded-r-none md:border-r-0")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <H className="titulo-3">{p.nombre}</H>
                {central && <p className="rounded-full border border-white/40 px-3 py-1 text-sm font-medium text-white">Recomendado con equipo</p>}
              </div>
              <p className="mt-2 min-h-12 text-[0.9375rem] text-gris">{p.para}</p>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="text-5xl font-semibold tracking-[-0.04em] tabular-nums">S/ {p.pen}</span>
                <span className="text-gris">al mes</span>
              </p>
              <p className="mt-2 text-sm text-gris">Por empresa. O S/ {totalDe(p, 12).toLocaleString("en-US")} al año: pagas 10 meses y usas 12.</p>
              <ul className="mt-6 mb-8 space-y-2.5 text-[0.9375rem]">
                {p.incluye.map((x) => (
                  <li key={x} className="flex gap-2.5"><Check aria-hidden className={clases("mt-1 size-4 shrink-0", central ? "text-white" : "text-verde")} />{x}</li>
                ))}
              </ul>
              <BotonEnlace href={accionPrincipal(`?plan=${p.id}`).href} variante={central ? "primario" : "secundario"} className="mt-auto">{accionPrincipal().texto}</BotonEnlace>
            </div>
          );
        })}
      </div>
      <p className="mx-auto mt-6 max-w-4xl text-sm text-gris">
        Precios de lanzamiento. Se paga en soles y ese es el precio final, con impuestos incluidos. {DIAS_PRUEBA} días de prueba sin tarjeta. Los dos planes incluyen Inventario, Cotizaciones, Clientes y ventas, Cuentas por cobrar y Links de pago. ¿Más de {PLANES[1].usuarios} usuarios? <Link href="/contacto?app=implementacion" className="underline underline-offset-4">Pídenos una cotización</Link>.
      </p>
    </div>
  );
}

export function CierreCta({ titulo, texto, app }: { titulo: string; texto: string; app?: string }) {
  const a = accionPrincipal(app ? `?app=${app}` : "");
  return (
    <section className="oscuro relative overflow-clip border-b border-white/15">
      <Anillos className="-top-80 -right-80 size-[36rem] md:-top-24 md:-right-20" />
      <div className="contenedor relative py-20 md:py-28">
        <h2 className="titulo-1 max-w-[18ch]">{titulo}</h2>
        <p className="entrada mt-5 max-w-[52ch]">{texto}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <BotonEnlace href={a.href} className="min-h-12 px-7">{a.texto}</BotonEnlace>
          <BotonEnlace href="/contacto" variante="contorno" className="min-h-12 px-7">Hablar con nosotros</BotonEnlace>
        </div>
        <p className="mt-6 text-sm text-gris">¿Prefieres escribir? <a href={`mailto:${SITE_EMAIL}`} className="text-white underline underline-offset-4">{SITE_EMAIL}</a></p>
      </div>
    </section>
  );
}

/** Cabecera azul de las páginas interiores. */
export function Portada({ migas, titulo, entrada, children }: { migas: ReactNode; titulo: string; entrada: string; children?: ReactNode }) {
  return (
    <section className="oscuro relative overflow-clip">
      <Anillos className="-top-88 -right-88 size-[38rem] md:-top-32 md:-right-32" />
      <div className="contenedor relative pt-8 pb-16 md:pb-20">
        {migas}
        <h1 className="titulo-1 mt-10 max-w-[18ch]">{titulo}</h1>
        <p className="entrada mt-6 max-w-[58ch]">{entrada}</p>
        {children}
      </div>
    </section>
  );
}
