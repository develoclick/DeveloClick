import { Legal } from "@/componentes/sitio/legal";
import { metadatos } from "@/componentes/sitio/seo";
import { GA_ID } from "@/lib/analitica";
import { SITE_EMAIL } from "@/lib/site";

export const metadata = metadatos({ titulo: "Política de privacidad", descripcion: "Qué datos recoge DeveloClick, para qué los usa y cómo pedir que se eliminen.", ruta: "/privacidad" });

export default function Privacidad() {
  return (
    <Legal titulo="Política de privacidad" ruta="/privacidad" fecha="30 de diciembre de 2026" entrada="Este documento explica qué datos recogemos y qué hacemos con ellos." secciones={[
      { t: "Datos que nos das", d: ["En los formularios: nombre, correo, teléfono, empresa, sector y el mensaje que escribas.", "Al usar la aplicación: tu correo, los datos de tu empresa y la información que registres, como productos y movimientos.", "Si entras con Google, recibimos de Google tu correo, tu nombre y tu foto de perfil. Solo los usamos para identificar tu cuenta; no accedemos a tu Gmail, tus contactos ni tus archivos.", "Si pagas un link de pago que te mandó un negocio, guardamos el nombre y el número de operación que escribes. Los recibe ese negocio para comprobar tu pago."] },
      { t: "Datos que se recogen al navegar", d: ["Medimos visitas con Vercel Analytics, que no usa cookies ni te identifica.", ...(GA_ID ? ["Si lo aceptas, también usamos Google Analytics en la web pública. Guarda cookies en tu navegador y Google recibe las páginas que visitas y datos técnicos de tu equipo. No lo usamos dentro de la aplicación ni para publicidad. Puedes cambiar tu respuesta con el enlace «Cookies» del pie de página."] : []), "Guardamos en tu navegador, solo durante la sesión, desde qué página o campaña llegaste. Se envía junto con el formulario si decides completarlo.", "La aplicación usa cookies necesarias para mantener tu sesión iniciada. No usamos cookies publicitarias."] },
      { t: "Para qué los usamos", d: ["Para responder tu solicitud, prestarte el servicio y darte soporte. No vendemos tus datos.", "Para dar soporte y mejorar el servicio, nuestro equipo ve los datos de la empresa, los correos de su equipo, su plan y sus pagos, y qué tipo de operación hizo cada persona y cuándo. Ese panel no muestra tus productos, tus clientes ni tus importes."] },
      { t: "Quién los trata", d: [`Usamos proveedores para alojar la web, la base de datos y el correo: Vercel, Supabase, Resend y Amazon Web Services.${GA_ID ? " Google mide las visitas de quienes lo aceptan." : ""} Pueden procesar datos fuera de tu país.`, "Si pagas en línea, Mercado Pago procesa el cobro. Le enviamos el correo que escribes y el plan elegido; no vemos ni guardamos los datos de tu tarjeta.", "Si activas la facturación electrónica, enviamos a Nubefact los datos de la venta y del cliente que figuran en el comprobante."] },
      { t: "Tus derechos", d: [`Puedes pedir acceso, corrección o eliminación de tus datos escribiendo a ${SITE_EMAIL}.`, "La persona dueña de una empresa también puede cerrar su cuenta desde el panel, en Empresa. Durante 30 días puede reabrirla; después borramos los datos de forma definitiva. Solo conservamos el nombre y el RUC de la empresa, las fechas de la cuenta y los pagos que nos hizo."] },
    ]} />
  );
}
