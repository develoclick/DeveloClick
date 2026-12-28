import { Download } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CierreCta, Portada } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { estiloBoton } from "@/componentes/ui/boton";
import { getAllPosts } from "@/lib/blog";
import manual from "@/lib/manual.json";
import { PLANTILLAS } from "@/lib/plantillas";

export const metadata = metadatos({
  titulo: "Plantillas de Excel y calculadoras gratis",
  descripcion: "Descarga gratis formatos de kardex, inventario, cotización, cierre de caja y cobranzas en Excel. Calcula IGV, margen y reposición. Sin registro.",
  ruta: "/recursos",
});

const HERRAMIENTAS = [
  { href: "/recursos/calculadora-igv", t: "IGV", d: "Agrega el impuesto a un precio o sepáralo de un total." },
  { href: "/recursos/margen-de-ganancia", t: "Margen y precio de venta", d: "A cuánto vender para ganar el porcentaje que quieres." },
  { href: "/recursos/punto-de-reposicion", t: "Punto de reposición", d: "Con cuántas unidades en stock toca volver a comprar." },
];

export default function Recursos() {
  const guias = getAllPosts().filter((p) => p.featured);
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Recursos", href: "/recursos" }]} />} titulo="Plantillas de Excel y calculadoras." entrada="Gratis, sin registro y sin dejar tu correo." />
      <section className="contenedor py-16 md:py-20">
        <h2 className="titulo-2">Plantillas de Excel</h2>
        <div className="mt-6 border-b border-borde">{PLANTILLAS.map((h) => (
          <Link key={h.slug} href={`/recursos/${h.slug}`} className="group grid gap-x-10 gap-y-1 border-t border-borde py-6 hover:border-navy md:grid-cols-[20rem_1fr]"><h3 className="titulo-3 group-hover:text-rojo">{h.nombre}</h3><p className="text-gris">{h.resumen}</p></Link>
        ))}</div>
        <h2 className="titulo-2 mt-16">Calculadoras</h2>
        <div className="mt-6 border-b border-borde">{HERRAMIENTAS.map((h) => (
          <Link key={h.href} href={h.href} className="group grid gap-x-10 gap-y-1 border-t border-borde py-6 hover:border-navy md:grid-cols-[20rem_1fr]"><h3 className="titulo-3 group-hover:text-rojo">{h.t}</h3><p className="text-gris">{h.d}</p></Link>
        ))}</div>
        <div id="manual" className="mt-16 grid scroll-mt-28 items-center gap-8 rounded-panel border border-borde bg-fondo p-6 sm:grid-cols-[11rem_1fr] md:gap-12 md:p-10">
          <Image src="/imagenes/manual-portada.webp" alt="Portada del manual oficial de DeveloClick" width={440} height={622} sizes="11rem" className="w-36 rounded-control border border-borde sm:w-full" />
          <div>
            <h2 className="titulo-2">Manual del sistema</h2>
            <p className="mt-3 max-w-[60ch] text-gris">Cómo se hace cada cosa en DeveloClick, paso a paso y con capturas: productos, compras, clientes, cotizaciones, ventas, caja, cobranzas y links de pago. También explica los permisos, las reglas y los precios.</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <a href={manual.archivo} download className={estiloBoton("primario", "min-h-12 px-7")}><Download aria-hidden className="size-4" />Descargar el manual</a>
              <span className="text-gris">PDF, {manual.paginas} páginas, {manual.megas} MB. Versión {manual.version}.</span>
            </div>
          </div>
        </div>
        <h2 className="titulo-2 mt-16">Guías</h2>
        <div className="mt-6 border-b border-borde">{guias.map((g) => (
          <Link key={g.slug} href={`/blog/${g.slug}`} className="group grid gap-x-10 gap-y-1 border-t border-borde py-6 hover:border-navy md:grid-cols-[20rem_1fr]"><h3 className="titulo-3 group-hover:text-rojo">{g.title}</h3><p className="text-gris">{g.excerpt}</p></Link>
        ))}</div>
        <Link href="/blog" className="mt-6 inline-block text-rojo underline underline-offset-4">Ver todos los artículos</Link>
      </section>
      <CierreCta titulo="Deja que el sistema lo calcule." texto="Inventario te avisa cuando un producto llega a su mínimo y te muestra el margen de cada uno." app="inventario" />
    </>
  );
}
