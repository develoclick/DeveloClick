import { CierreCta, Planes, Portada, Preguntas } from "@/componentes/sitio/bloques";
import { Migas, metadatos } from "@/componentes/sitio/seo";
import { BotonEnlace } from "@/componentes/ui/boton";
import { FACTURA_ELECTRONICA, NUBEFACT, PLANES, totalDe } from "@/lib/catalogo";
import { DATOS_DE_PAGO } from "@/modulos/pagos/manual";
import { PAGOS_ACTIVOS } from "@/modulos/pagos/mercadopago";

export const metadata = metadatos({
  titulo: "Precios del sistema de inventario y ventas",
  descripcion: "Precios en soles para pequeñas empresas del Perú. Desde S/ 45 al mes por empresa, no por usuario. 14 días de prueba, sin tarjeta y sin permanencia.",
  ruta: "/precios",
});

const n = (x: number) => x.toLocaleString("en-US");
const FILAS: [string, (p: (typeof PLANES)[number]) => string][] = [
  ["Aplicaciones", () => "Todas"],
  ["Usuarios", (p) => n(p.usuarios)],
  ["Productos activos, con Inventario", (p) => n(p.productos)],
  ["Movimientos y cotizaciones", () => "Sin límite"],
  ["Roles y permisos", () => "Sí"],
  ["Exportar a Excel y CSV", () => "Sí"],
  ["Carga inicial de productos", () => "Pegando desde Excel"],
  ["Al mes", (p) => `S/ ${n(p.pen)}`],
  ["Al año, pagando por adelantado", (p) => `S/ ${n(totalDe(p, 12))}`],
];

const MANUAL = "Por Yape o transferencia pagas uno o varios meses juntos, confirmamos el pago y no se renueva solo.";
const COMO_PAGO = PAGOS_ACTIVOS
  ? `En soles, después de la prueba o antes si quieres. Con Mercado Pago se cobra cada mes hasta que canceles, y cancelas desde tu cuenta.${DATOS_DE_PAGO.length ? ` ${MANUAL}` : ""}`
  : `En soles, después de la prueba. ${MANUAL} Todavía no hay cobro automático con tarjeta.`;

const FAQ = [
  { p: "¿Cobran por usuario?", r: "No. El precio es por empresa e incluye los usuarios de cada plan." },
  { p: "¿Cómo pago?", r: COMO_PAGO },
  { p: "¿Puedo pagar el año completo?", r: `Sí. Pagas 10 meses y usas 12, por ${DATOS_DE_PAGO.length ? "Yape o transferencia desde tu cuenta" : "transferencia: nos escribes y lo coordinamos"}. No se renueva solo: te avisamos por correo antes de que termine.` },
  { p: "¿Y si empiezo con Básico y luego necesito Negocio?", r: "Cambias cuando quieras, sin volver a cargar tus datos. Si pagaste por adelantado, lo que no usaste se convierte en días de Negocio. Si pagas cada mes con Mercado Pago, cancelas el plan actual y contratas el otro." },
  { p: "¿Los precios incluyen impuestos?", r: "Sí. El precio en soles es lo que pagas: no se suma nada después." },
  { p: "¿Qué pasa cuando termina la prueba?", r: "Si no contratas, el acceso a la aplicación se pausa. No se cobra nada y tus datos no se borran por eso." },
  { p: "¿Y si supero el límite de productos?", r: "No podrás crear productos nuevos hasta archivar algunos o cambiar de plan. Todo lo que ya tienes sigue funcionando." },
];

export default function Precios() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Precios", href: "/precios" }]} />} titulo="Un precio por empresa, no por persona." entrada="Todas las aplicaciones en los dos planes. Básico alcanza si atiendes tú; Negocio es para cuando ya tienes vendedores o un catálogo grande. Sin permanencia." />
      <section className="contenedor py-16 md:py-20">
        <h2 className="sr-only">Planes</h2>
        <Planes />
        <h2 className="titulo-2 mt-20">Qué cambia entre planes</h2>
        <div className="mt-8 overflow-x-auto" tabIndex={0} role="region" aria-label="Comparación de planes">
          <table className="w-full max-w-4xl text-left text-[0.9375rem]">
            <thead><tr className="border-b border-borde-fuerte"><td /><>{PLANES.map((p) => <th key={p.id} scope="col" className="py-3 pr-4 font-semibold">{p.nombre}</th>)}</></tr></thead>
            <tbody>
              {FILAS.map(([nombre, valor]) => (
                <tr key={nombre} className="border-b border-borde"><th scope="row" className="py-3.5 pr-4 font-normal text-gris">{nombre}</th>{PLANES.map((p) => <td key={p.id} className="py-3.5 pr-4">{valor(p)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {FACTURA_ELECTRONICA && (
        <section className="contenedor pb-20 md:pb-28" aria-labelledby="t-factura">
          <h2 id="t-factura" className="titulo-2">Cuánto pagas en total si emites boletas y facturas</h2>
          <p className="mt-4 max-w-[65ch] text-gris">Se emiten con tu propia cuenta de Nubefact, que se contrata aparte. Si no emites desde aquí, no la necesitas: puedes anotar el número del comprobante que hiciste en otro sistema.</p>
          <table className="mt-8 w-full max-w-4xl text-left text-[0.9375rem]">
            <thead><tr className="border-b border-borde-fuerte"><td />{PLANES.map((p) => <th key={p.id} scope="col" className="py-3 pr-4 font-semibold">{p.nombre}</th>)}</tr></thead>
            <tbody>
              {([["DeveloClick", (p) => `S/ ${n(p.pen)}`], ["Nubefact", () => `S/ ${n(NUBEFACT.mes)}`], ["Total al mes", (p) => `S/ ${n(p.pen + NUBEFACT.mes)}`], ["Total pagando ambos por año", (p) => `S/ ${n(totalDe(p, 12) + NUBEFACT.anio)}`]] as typeof FILAS).map(([nombre, valor]) => (
                <tr key={nombre} className={`border-b border-borde tabular-nums ${nombre.startsWith("Total") ? "font-semibold" : ""}`}><th scope="row" className="py-3.5 pr-4 font-normal text-gris">{nombre}</th>{PLANES.map((p) => <td key={p.id} className="py-3.5 pr-4 whitespace-nowrap">{valor(p)}</td>)}</tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 max-w-[75ch] text-sm text-gris">Precio de Nubefact publicado en <a href={NUBEFACT.url} rel="noopener" className="underline underline-offset-4">su web</a> el {NUBEFACT.fecha}, con IGV y hasta {NUBEFACT.documentos} documentos al mes. Lo fijan ellos y puede cambiar.</p>
        </section>
      )}
      <section className="border-y border-borde bg-fondo seccion">
        <div className="contenedor grid gap-10 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <h2 className="titulo-2">¿Necesitas algo más que la aplicación?</h2>
            <p className="entrada mt-4 max-w-[55ch]">También hacemos cargas de datos, integraciones con tu sistema actual y ajustes a medida. Se cotizan aparte, con alcance y precio cerrados antes de empezar.</p>
          </div>
          <div className="md:justify-self-end"><BotonEnlace href="/contacto?app=implementacion" variante="secundario">Pedir una cotización</BotonEnlace></div>
        </div>
      </section>
      <section className="contenedor seccion grid gap-10 lg:grid-cols-[1fr_1.8fr]"><h2 className="titulo-2">Preguntas sobre precios</h2><Preguntas items={FAQ} /></section>
      <CierreCta titulo="Pruébalo 14 días antes de decidir." texto="Sin tarjeta. Si no te sirve, no pagas nada." app="inventario" />
    </>
  );
}
