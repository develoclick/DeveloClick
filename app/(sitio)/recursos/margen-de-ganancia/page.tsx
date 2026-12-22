import Link from "next/link";
import { CierreCta, Portada } from "@/componentes/sitio/bloques";
import { CalculadoraMargen } from "@/componentes/sitio/calculadoras";
import { Migas, metadatos } from "@/componentes/sitio/seo";

export const metadata = metadatos({ titulo: "Calculadora de margen y precio de venta", descripcion: "Calcula a cuánto vender un producto según su costo y el margen que quieres ganar. Con la fórmula y un ejemplo.", ruta: "/recursos/margen-de-ganancia" });

export default function Margen() {
  return (
    <>
      <Portada migas={<Migas ruta={[{ nombre: "Recursos", href: "/recursos" }, { nombre: "Margen de ganancia", href: "/recursos/margen-de-ganancia" }]} />} titulo="¿A cuánto debo venderlo?" entrada="Escribe lo que te cuesta y el margen que quieres. Los impuestos se agregan después." />
      <div className="contenedor pb-20">
        <CalculadoraMargen />
        <div className="prosa mt-16 max-w-[68ch]">
          <h2>La fórmula</h2>
          <p><code>precio = costo ÷ (1 − margen)</code>. Con un costo de 20 y un margen de 30 %: 20 ÷ 0.70 = 28.57.</p>
          <h2>El error más común</h2>
          <p>Sumarle 30 % al costo no da un margen de 30 %. Si a 20 le sumas 30 %, vendes a 26 y ganas 6: eso es un <strong>recargo</strong> de 30 %, pero un <strong>margen</strong> de solo 23 %.</p>
          <p>La diferencia importa cuando haces descuentos. Quien cree tener 30 % y descuenta 25 % vende casi al costo.</p>
          <h2>Qué incluir en el costo</h2>
          <ul><li>Precio de compra sin el impuesto que puedas recuperar.</li><li>Flete repartido entre las unidades.</li><li>Merma, si parte del producto se pierde.</li></ul>
          <p>Alquiler, sueldos y servicios no van en el costo unitario: los paga el margen. Lo explicamos en <Link href="/blog/como-calcular-rentabilidad-de-un-producto">cómo calcular la rentabilidad de un producto</Link>.</p>
        </div>
      </div>
      <CierreCta titulo="Mira el margen de todos tus productos." texto="Inventario lo calcula con el costo de tu última compra." app="inventario" />
    </>
  );
}
