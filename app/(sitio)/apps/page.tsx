import { CierreCta, Portada, TarjetaApp } from "@/componentes/sitio/bloques";
import { ListaApps } from "@/componentes/sitio/lista-apps";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { APPS } from "@/lib/catalogo";

export const metadata = metadatos({
  titulo: "Aplicaciones para pequeñas empresas",
  descripcion: "Catálogo de aplicaciones de DeveloClick: inventario, cotizaciones, ventas, cuentas por cobrar y links de pago. Todas en un solo plan.",
  ruta: "/apps",
});

export default function Catalogo() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Aplicaciones", href: "/apps" }]} />} titulo="Elige el problema que quieres resolver primero." entrada="Todas vienen en tu plan y comparten productos y clientes. Empieza por una y usa las demás cuando te hagan falta." />
      <section className="contenedor py-16 md:py-20">
        <h2 className="sr-only">Catálogo</h2>
        <ListaApps categorias={[...new Set(APPS.flatMap((a) => a.categorias))]} filas={APPS.map((a) => ({ slug: a.slug, categorias: a.categorias, fila: <TarjetaApp app={a} /> }))} />
      </section>
      <CierreCta titulo="¿No está lo que buscas?" texto="Cuéntanos qué te hace perder tiempo cada semana. Las próximas aplicaciones salen de esas conversaciones." app="otra" />
    </>
  );
}
