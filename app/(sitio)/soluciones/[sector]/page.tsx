import { accionPrincipal } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Captura, CierreCta, Portada, Preguntas, TarjetaApp } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { BotonEnlace } from "@/componentes/ui/boton";
import { APPS, SECTORES, sectorPorSlug } from "@/lib/catalogo";

type Props = { params: Promise<{ sector: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => SECTORES.map((s) => ({ sector: s.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = sectorPorSlug((await params).sector);
  return s ? metadatos({ titulo: s.tituloSeo, descripcion: s.descripcionSeo, ruta: `/soluciones/${s.slug}` }) : {};
}

export default async function PaginaSector({ params }: Props) {
  const s = sectorPorSlug((await params).sector);
  if (!s) notFound();
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Para tu negocio", href: "/soluciones" }, { nombre: s.nombre, href: `/soluciones/${s.slug}` }]} />} titulo={s.titular} entrada={s.entrada}>
        <div className="mt-8 flex flex-wrap gap-3">
          <BotonEnlace href={accionPrincipal(`?app=inventario&sector=${s.slug}`).href}>{accionPrincipal().texto}</BotonEnlace>
          <BotonEnlace href="/apps/inventario" variante="secundario">Ver Inventario</BotonEnlace>
        </div>
      </Portada>
      <section className="border-b border-borde bg-fondo seccion">
        <div className="contenedor">
          <h2 className="titulo-2">Situaciones de todos los días</h2>
          <div className="mt-10 space-y-10">
            {s.situaciones.map((x) => (
              <div key={x.titulo} className="grid gap-x-10 gap-y-4 border-t border-borde-fuerte pt-6 md:grid-cols-[15rem_1fr_1fr]">
                <h3 className="titulo-3">{x.titulo}</h3>
                <p><span className="mb-1 block text-sm text-gris">Hoy</span>{x.hoy}</p>
                <p><span className="mb-1 block text-sm text-verde">Con DeveloClick</span>{x.con}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="contenedor seccion grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:items-center">
        <div>
          <h2 className="titulo-2">Cómo empezar sin parar el negocio</h2>
          <ol className="mt-7 space-y-4 text-lg">{s.empezar.map((x, i) => <li key={x} className="grid grid-cols-[2rem_1fr]"><span aria-hidden className="font-semibold text-rojo">{i + 1}</span>{x}</li>)}</ol>
          <p className="mt-8 border-l-2 border-rojo pl-5 text-gris">{s.limites}</p>
          <p className="mt-6"><Link href="/blog/excel-o-sistema-de-inventario" className="text-rojo underline underline-offset-4">Excel o sistema: cuándo conviene cambiar</Link></p>
          <p className="mt-3"><Link href="/recursos/plantilla-inventario-excel" className="text-rojo underline underline-offset-4">Plantilla de inventario en Excel, gratis</Link></p>
          {s.slug === "ferreterias" && <p className="mt-3"><Link href="/recursos/lista-de-productos-de-ferreteria-excel" className="text-rojo underline underline-offset-4">Lista de 187 productos de ferretería en Excel, gratis</Link></p>}
        </div>
        <Captura archivo="importar.png" ancho={2000} alto={1300} alt="Vista previa de una lista de productos pegada desde Excel." />
      </section>
      <section className="border-y border-borde bg-fondo seccion">
        <div className="contenedor">
          <h2 className="titulo-2">Empieza por una y suma las demás</h2>
          <p className="mt-4 max-w-[58ch] text-gris">Todas vienen en el mismo plan y comparten productos, clientes y stock.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">{APPS.map((a) => <TarjetaApp key={a.slug} app={a} />)}</div>
        </div>
      </section>
      <section className="contenedor seccion"><h2 className="titulo-2 mb-8">Preguntas frecuentes</h2><div className="max-w-[52rem]"><Preguntas items={s.preguntas} /></div></section>
      <CierreCta titulo="Probemos con una familia de productos." texto="Pega tu lista, trabaja una semana y decide con tus propios números." app="inventario" />
    </>
  );
}
