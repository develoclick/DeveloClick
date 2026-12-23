import { Legal } from "@/componentes/sitio/legal";
import { metadatos } from "@/componentes/sitio/seo";
import { SITE_EMAIL } from "@/lib/site";

export const metadata = metadatos({ titulo: "Términos del servicio", descripcion: "Condiciones de uso de la web y las aplicaciones de DeveloClick.", ruta: "/terminos" });

export default function Terminos() {
  return (
    <Legal titulo="Términos del servicio" ruta="/terminos" fecha="21 de diciembre de 2026" entrada="Al usar esta web o nuestras aplicaciones aceptas estas condiciones." secciones={[
      { t: "El servicio", d: ["DeveloClick ofrece aplicaciones web por suscripción y servicios de implementación. Cada página de producto describe lo que incluye y lo que no.", "Las aplicaciones en acceso anticipado pueden cambiar con más frecuencia."] },
      { t: "Precios y cancelación", d: ["La suscripción es mensual y por empresa. Puedes cancelar cuando quieras y conservas el acceso hasta el final del periodo pagado.", "Los pagos por Yape o transferencia no se renuevan solos: el plan se activa cuando confirmamos el pago y termina en la fecha que muestra tu cuenta.", "Las implementaciones y personalizaciones se rigen por una propuesta aparte."] },
      { t: "Tus datos", d: ["La información que registras es tuya y puedes exportarla mientras tu plan esté activo. Eres responsable de que sea correcta y de a quién das acceso."] },
      { t: "Lo que no hacemos", d: ["Las aplicaciones no emiten comprobantes de pago electrónicos ni reemplazan la asesoría contable o tributaria."] },
      { t: "Responsabilidad", d: ["Trabajamos para que el servicio esté disponible y sea correcto, pero no garantizamos que funcione sin interrupciones. No respondemos por pérdidas indirectas derivadas de su uso."] },
      { t: "Contacto", d: [`Escríbenos a ${SITE_EMAIL}.`] },
    ]} />
  );
}
