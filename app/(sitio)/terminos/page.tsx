import { Legal } from "@/componentes/sitio/legal";
import { metadatos } from "@/componentes/sitio/seo";
import { FACTURA_ELECTRONICA } from "@/lib/catalogo";
import { SITE_EMAIL } from "@/lib/site";

export const metadata = metadatos({ titulo: "Términos del servicio", descripcion: "Condiciones de uso de la web y las aplicaciones de DeveloClick.", ruta: "/terminos" });

export default function Terminos() {
  return (
    <Legal titulo="Términos del servicio" ruta="/terminos" fecha="30 de diciembre de 2026" entrada="Al usar esta web o nuestras aplicaciones aceptas estas condiciones." secciones={[
      { t: "El servicio", d: ["DeveloClick ofrece aplicaciones web por suscripción y servicios de implementación. Cada página de producto describe lo que incluye y lo que no.", "Las aplicaciones en acceso anticipado pueden cambiar con más frecuencia."] },
      { t: "Precios y cancelación", d: ["La suscripción es por empresa y se paga cada mes o por año adelantado. Puedes cancelar cuando quieras y conservas el acceso hasta el final del periodo pagado.", "Los precios en soles son finales e incluyen los impuestos que correspondan.", "Si pagas con Mercado Pago, se cobra el mismo importe cada mes hasta que canceles desde la pantalla Plan.", "El pago anual cuesta 10 mensualidades y da 12 meses de uso. No se renueva solo. Si subes a un plan mayor, el tiempo pagado que no usaste se convierte en días del nuevo plan, según la diferencia de precio.", "Los pagos por Yape o transferencia no se renuevan solos: el plan se activa cuando confirmamos el pago y termina en la fecha que muestra tu cuenta.", "Las implementaciones y personalizaciones se rigen por una propuesta aparte."] },
      { t: "Tus datos", d: ["La información que registras es tuya y puedes exportarla mientras tu plan esté activo. Eres responsable de que sea correcta y de a quién das acceso.", "Puedes cerrar tu cuenta cuando quieras desde el panel. Se cancela el cobro automático y tienes 30 días para reabrirla antes de que borremos los datos. Descarga antes lo que necesites conservar, sobre todo tus comprobantes."] },
      { t: "Lo que no hacemos", d: [FACTURA_ELECTRONICA ? "Los comprobantes electrónicos se emiten a nombre de tu empresa, desde tu propia cuenta de Nubefact. DeveloClick solo transmite los datos: eres responsable de que sean correctos y de revisar que SUNAT acepte cada comprobante." : "Las aplicaciones no emiten comprobantes de pago electrónicos.", "Las aplicaciones no reemplazan la asesoría contable o tributaria."] },
      { t: "Links de pago", d: ["Los pagos de un link van directo a las cuentas que puso el negocio que lo creó. DeveloClick no recibe, guarda ni devuelve ese dinero y no interviene en la compra.", "Solo puedes usarlos para cobrar por ventas o deudas reales de tu negocio, a cuentas que tengas derecho a usar. Podemos suspender la cuenta de quien los use para engañar."] },
      { t: "Responsabilidad", d: ["Trabajamos para que el servicio esté disponible y sea correcto, pero no garantizamos que funcione sin interrupciones. No respondemos por pérdidas indirectas derivadas de su uso."] },
      { t: "Contacto", d: [`Escríbenos a ${SITE_EMAIL}.`] },
    ]} />
  );
}
