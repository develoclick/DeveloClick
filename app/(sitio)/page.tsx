import { PLATAFORMA_ACTIVA } from "@/lib/site";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Captura, CierreCta, FilaApp, Planes, Preguntas } from "@/componentes/sitio/bloques";
import { metadatos } from "@/componentes/sitio/seo";
import { BotonEnlace } from "@/componentes/ui/boton";
import { APPS, FACTURA_ELECTRONICA } from "@/lib/catalogo";

export const metadata = {
  ...metadatos({
    titulo: "DeveloClick: aplicaciones sencillas para tu negocio",
    descripcion: "Aplicaciones sencillas para pequeñas y medianas empresas. Empieza por controlar tu inventario sin Excel, desde US$ 12 al mes.",
    ruta: "/",
  }),
  title: { absolute: "DeveloClick: aplicaciones sencillas para tu negocio" },
};

const PROBLEMAS = [
  { hoy: "El Excel dice 14, en el estante hay 9.", con: "Cada movimiento queda registrado con fecha y responsable.", href: "/apps/inventario", app: "Inventario" },
  { hoy: "Te enteras de que falta un producto cuando lo piden.", con: "Una lista con todo lo que llegó a su mínimo.", href: "/apps/inventario", app: "Inventario" },
  { hoy: "No sabes qué cotizaciones siguen sin respuesta.", con: "Todas en una lista, con su vencimiento.", href: "/apps/cotizaciones", app: "Cotizaciones" },
  { hoy: "Vendes al crédito a quien todavía te debe.", con: "La deuda del cliente a la vista antes de vender.", href: "/apps/cuentas-por-cobrar", app: "Cuentas por cobrar con Ventas" },
];

const PASOS = [
  { t: "Pega tu lista de Excel", d: "Copias las celdas y las pegas. El sistema marca las filas con errores antes de guardar." },
  { t: "Invita a tu equipo", d: "Cada persona con su acceso: quien solo consulta no puede cambiar nada." },
  { t: "Registra lo que entra y sale", d: "Producto, cantidad y guardar. El saldo se calcula solo." },
];

const FAQ = [
  { p: "¿Tengo que contratar todas las aplicaciones?", r: "No. Puedes contratar solo la que necesitas y sumar otras después sin volver a cargar tus datos." },
  { p: "¿Emiten facturas electrónicas de SUNAT?", r: FACTURA_ELECTRONICA ? "Sí, en soles y desde Clientes y ventas. Necesitas tu propia cuenta de Nubefact, que se contrata y paga aparte. No cubre detracciones, percepciones, exportación ni guías de remisión." : "Todavía no. Nuestras aplicaciones conviven con el sistema con el que hoy emites tus comprobantes. Estamos preparando la emisión desde Clientes y ventas y la anunciaremos cuando esté probada." },
  { p: "¿Qué significa acceso anticipado?", r: PLATAFORMA_ACTIVA ? "Que la aplicación ya funciona y puedes usarla, pero es nueva y mejora seguido con lo que nos cuentan sus primeros negocios." : "Que la aplicación funciona, pero abrimos cuentas de a poco para acompañar a cada negocio en la puesta en marcha." },
  { p: "¿Quién ve mis datos?", r: "Solo las personas que tú invitas. La separación entre empresas se aplica en la base de datos, no solo en la pantalla." },
  { p: "¿Hay contrato de permanencia?", r: "No. El pago es mensual y puedes cancelar cuando quieras; conservas el acceso hasta terminar el mes pagado." },
];

export default function Inicio() {
  return (
    <>
      <section className="contenedor pt-14 pb-16 md:pt-20 md:pb-24">
        <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[1.25fr_1fr]">
          <h1 className="titulo-1">Tu negocio necesita menos complicaciones y mejores herramientas.</h1>
          <div>
            <p className="entrada">Aplicaciones sencillas para pequeñas y medianas empresas. Empieza por el inventario, las cotizaciones, las ventas o las cobranzas y suma otras cuando las necesites.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <BotonEnlace href="/apps">Explorar aplicaciones</BotonEnlace>
              <BotonEnlace href="/demo" variante="secundario">Ver demostración</BotonEnlace>
            </div>
          </div>
        </div>
        <div className="mt-12 md:mt-16">
          <div className="hidden sm:block">
            <Captura archivo="productos.png" ancho={2400} alto={1440} prioridad alt="Lista de productos en Inventario con existencias, mínimos, costo y precio. Dos productos aparecen marcados por reponer." pie="Inventario, con datos ficticios de una ferretería." />
          </div>
          <div className="mx-auto max-w-[300px] sm:hidden">
            <Captura archivo="movil.png" ancho={580} alto={1160} alt="Lista de productos de Inventario en un celular." pie="Inventario, con datos ficticios." />
          </div>
        </div>
      </section>

      <section className="border-t border-borde bg-fondo seccion">
        <div className="contenedor">
          <h2 className="titulo-2 max-w-[24ch]">Aplicaciones que resuelven una cosa y la resuelven bien.</h2>
          <div className="mt-10 border-b border-borde">{APPS.map((a) => <FilaApp key={a.slug} app={a} />)}</div>
          <p className="mt-6 text-gris">Cada una funciona sola. Juntas comparten productos y clientes, sin escribir nada dos veces.</p>
        </div>
      </section>

      <section className="contenedor seccion">
        <h2 className="titulo-2">Si algo de esto te suena, es por aquí.</h2>
        <div className="mt-10">
          <div aria-hidden className="hidden grid-cols-[1fr_1fr_14rem] gap-8 pb-3 text-sm text-gris md:grid"><span>Hoy</span><span>Con DeveloClick</span><span>Aplicación</span></div>
          {PROBLEMAS.map((p) => (
            <div key={p.hoy} className="grid gap-x-8 gap-y-2 border-t border-borde py-5 md:grid-cols-[1fr_1fr_14rem]">
              <p className="text-lg font-medium">{p.hoy}</p>
              <p className="text-lg text-gris">{p.con}</p>
              <Link href={p.href} className="self-center text-[0.9375rem] text-rojo underline underline-offset-4 hover:text-rojo-oscuro">{p.app}</Link>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-borde bg-fondo seccion">
        <div className="contenedor grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:items-center">
          <div>
            <h2 className="titulo-2">Empiezas con la lista que ya tienes.</h2>
            <ol className="mt-8 space-y-7">
              {PASOS.map((p, i) => (
                <li key={p.t} className="grid grid-cols-[2rem_1fr]">
                  <span aria-hidden className="font-semibold text-rojo tabular-nums">{i + 1}</span>
                  <div><h3 className="titulo-3">{p.t}</h3><p className="mt-1.5 text-gris">{p.d}</p></div>
                </li>
              ))}
            </ol>
          </div>
          <Captura archivo="importar.png" ancho={2000} alto={1300} alt="Vista previa de productos pegados desde Excel, con una fila marcada porque el precio no es un número." />
        </div>
      </section>

      <section className="contenedor seccion">
        <h2 className="titulo-2 max-w-[26ch]">Una aplicación o todas. Tú decides cuándo crecer.</h2>
        <div className="mt-8 grid gap-x-12 gap-y-6 text-lg md:grid-cols-2">
          <p className="border-t-2 border-navy pt-4 text-gris"><strong className="font-semibold text-navy">Una aplicación</strong> conviene si tienes un problema concreto y uno o dos usuarios.</p>
          <p className="border-t-2 border-navy pt-4 text-gris"><strong className="font-semibold text-navy">Business o Pro</strong> convienen si trabaja un equipo y quieres que productos, clientes y ventas compartan los mismos datos.</p>
        </div>
        <div className="mt-12"><Planes /></div>
        <Link href="/precios" className="mt-6 inline-flex items-center gap-1.5 text-rojo underline underline-offset-4 hover:text-rojo-oscuro">Ver el detalle de precios <ArrowRight aria-hidden className="size-4" /></Link>
      </section>

      <section className="border-t border-borde seccion">
        <div className="contenedor grid gap-10 lg:grid-cols-[1fr_1.8fr]">
          <h2 className="titulo-2">Preguntas frecuentes</h2>
          <Preguntas items={FAQ} />
        </div>
      </section>

      <CierreCta titulo="Trae tu Excel y probemos con tus productos." texto="Cuéntanos qué vendes y cómo llevas el stock hoy. Te mostramos la aplicación con un ejemplo parecido a tu negocio." app="inventario" />
    </>
  );
}
