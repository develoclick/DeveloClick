import Link from "next/link";
import { CierreCta, Portada } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { SECTORES } from "@/lib/catalogo";

export const metadata = metadatos({
  titulo: "Sistema de inventario y ventas por rubro",
  descripcion: "Qué resuelve DeveloClick, y qué no, en ferreterías, distribuidoras, librerías, tiendas de repuestos y negocios de limpieza y embalaje del Perú.",
  ruta: "/soluciones",
});

export default function Soluciones() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Para tu negocio", href: "/soluciones" }]} />} titulo="Para negocios que compran, guardan y venden productos." entrada="Mira qué resuelve en cada rubro y qué todavía no hace. Si tu negocio se parece, probablemente también te sirva." />
      <section className="contenedor py-12 md:py-16">
        <div className="border-b border-borde">
          {SECTORES.map((s) => (
            <Link key={s.slug} href={`/soluciones/${s.slug}`} className="group grid gap-x-10 gap-y-2 border-t border-borde py-8 hover:border-navy md:grid-cols-[18rem_1fr]">
              <h2 className="titulo-2 group-hover:text-rojo">{s.nombre}</h2>
              <p className="text-lg text-gris">{s.entrada}</p>
            </Link>
          ))}
        </div>
      </section>
      <p className="contenedor pb-16 text-lg">¿Tu proceso no se parece a ninguno? Mira <Link href="/software-a-medida" className="text-rojo underline underline-offset-4">software a medida</Link>.</p>
      <CierreCta titulo="¿Tu negocio es distinto?" texto="Cuéntanos cómo trabajas. Si no te servimos, te lo diremos." />
    </>
  );
}
