import Link from "next/link";
import { CierreCta, Portada, Preguntas } from "@/componentes/sitio/bloques";
import { CalculadoraIgv } from "@/componentes/sitio/calculadoras";
import { Migas, metadatos } from "@/componentes/sitio/seo";

export const metadata = metadatos({ titulo: "Calculadora de IGV Perú: 18 % y 10.5 %", descripcion: "Agrega o quita el IGV de un monto con 18 %, 10.5 % u otra tasa. Muestra el valor de venta, el impuesto y el total, con la fórmula y ejemplos.", ruta: "/recursos/calculadora-igv" });

const PREGUNTAS = [
  { p: "¿Cómo saco el IGV de un precio que ya lo incluye?", r: "Divide el total entre 1.18 para obtener el valor de venta. La diferencia es el IGV. De S/ 118, el valor de venta es S/ 100 y el IGV, S/ 18." },
  { p: "¿Por qué no debo restar el 18 % al total?", r: "Porque el 18 % se calcula sobre el valor de venta, no sobre el total. El 18 % de 118 es 21.24, y el IGV correcto es 18." },
  { p: "¿A quién le corresponde el 10.5 %?", r: "En 2026, a restaurantes, hoteles y alojamientos turísticos que sean micro o pequeña empresa y cumplan los requisitos de la norma. Es 8 % de IGV más 2.5 % de IPM. Según SUNAT, en 2027 esa tasa especial sube a 15 %." },
  { p: "¿El 18 % es solo IGV?", r: "Incluye el Impuesto de Promoción Municipal (IPM). En 2026 son 15.5 % de IGV y 2.5 % de IPM. En 2027 cambia el reparto, a 15 % y 3 %, pero el total sigue en 18 %." },
];

export default function Igv() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Recursos", href: "/recursos" }, { nombre: "Calculadora de IGV", href: "/recursos/calculadora-igv" }]} />} titulo="Calculadora de IGV." entrada="Agrega el impuesto a un precio o sepáralo de un total que ya lo incluye." />
      <div className="contenedor py-16">
        <CalculadoraIgv />
        <div className="prosa mt-16 max-w-[68ch]">
          <h2>Las fórmulas</h2>
          <ul>
            <li>Agregar IGV: <code>total = valor de venta × 1.18</code></li>
            <li>Quitar IGV: <code>valor de venta = total ÷ 1.18</code></li>
            <li>Solo el impuesto: <code>IGV = total − valor de venta</code></li>
          </ul>
          <p>Con otra tasa cambia el número: para 10.5 % se usa 1.105.</p>
          <h2>Valor de venta y precio de venta</h2>
          <p>El <strong>valor de venta</strong> no incluye impuestos. El <strong>precio de venta</strong> es lo que paga el cliente, con IGV. Cuando compares proveedores, asegúrate de comparar el mismo.</p>
          <h2>No confundas IGV con ganancia</h2>
          <p>De una venta de S/ 118, los S/ 18 no son tuyos: son impuesto. Calcula tu margen sobre los S/ 100, con la <Link href="/recursos/margen-de-ganancia">calculadora de margen y precio de venta</Link>.</p>
          <p>Si estás armando un presupuesto, el <Link href="/recursos/formato-cotizacion-excel">formato de cotización en Excel</Link> ya trae el IGV calculado.</p>
          <h2>Tasas vigentes</h2>
          <div className="tabla" tabIndex={0} role="region" aria-label="Tasas de IGV por año">
            <table><thead><tr><th>Año</th><th>Tasa general</th><th>Restaurantes y hoteles MYPE</th></tr></thead><tbody><tr><td>2026</td><td>18 %</td><td>10.5 %</td></tr><tr><td>2027</td><td>18 %</td><td>15 %</td></tr></tbody></table>
          </div>
          <p>Fuente: SUNAT, <a href="https://orientacion.sunat.gob.pe/node/1737" rel="noopener">tasa general</a> y <a href="https://orientacion.sunat.gob.pe/node/1981" rel="noopener">tasa especial</a>, consultadas el 24 de diciembre de 2026. Esta página orienta; ante una duda sobre tu caso, consulta a tu contador.</p>
        </div>
        <div className="mt-16 max-w-[52rem]"><h2 className="titulo-2 mb-6">Preguntas frecuentes</h2><Preguntas items={PREGUNTAS} /></div>
      </div>
      <CierreCta titulo="Cotiza con el IGV ya calculado." texto="Cotizaciones suma el impuesto, aplica descuentos y genera el PDF con tu logo." app="cotizaciones" />
    </>
  );
}
