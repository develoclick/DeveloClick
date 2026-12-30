import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Formulario } from "@/componentes/panel/formulario";
import { Enviar } from "@/componentes/ui/enviar";
import { salir } from "@/lib/acceso";
import { fechaLarga } from "@/lib/formato";
import { exigirUsuario, type Rol } from "@/lib/sesion";
import { SITE_EMAIL } from "@/lib/site";
import { reabrirCuenta } from "@/modulos/organizacion/acciones";

export const metadata: Metadata = { title: "Cuenta cerrada" };

const PLAZO = 30 * 86_400_000;

export default async function CuentaCerrada() {
  const { supabase, usuario } = await exigirUsuario();
  const { data: propias, error } = await supabase.from("memberships").select("org_id, role").eq("user_id", usuario.id);
  if (error) throw new Error("No se pudieron leer las empresas");
  const { data, error: falla } = await supabase.from("organizations").select("id, name, closed_at").in("id", propias.map((m) => m.org_id)).order("name");
  if (falla) throw new Error("No se pudieron leer las empresas");
  const cerradas = (data as { id: string; name: string; closed_at: string | null }[]).filter((e) => e.closed_at);
  if (!cerradas.length) redirect("/dashboard");
  const rolEn = (id: string) => propias.find((m) => m.org_id === id)?.role as Rol, quedan = data.length - cerradas.length;
  return (
    <>
      <h1 className="titulo-2">{cerradas.length === 1 ? "Esta cuenta está cerrada" : "Estas cuentas están cerradas"}</h1>
      <ul className="mt-6 space-y-6">{cerradas.map((e) => {
        const limite = fechaLarga(new Date(Date.parse(e.closed_at!) + PLAZO).toISOString());
        return (
          <li key={e.id} className="rounded-panel border border-borde-fuerte bg-white p-5">
            <h2 className="titulo-3">{e.name}</h2>
            <p className="mt-1 text-gris">Se cerró el {fechaLarga(e.closed_at!)}.</p>
            {rolEn(e.id) === "owner" ? (
              <Formulario accion={reabrirCuenta} className="mt-4" alIrse={`${e.name} está abierta otra vez.`}>
                <input type="hidden" name="empresa" value={e.id} />
                <p>Tus datos siguen guardados. Desde el {limite} los borraremos y no se podrán recuperar.</p>
                <Enviar enviando="Reabriendo…" className="w-full">Reabrir la cuenta</Enviar>
                <p className="text-sm text-gris">Si pagabas con Mercado Pago, el cobro mensual quedó cancelado: al terminar lo que ya pagaste, tendrás que contratar de nuevo.</p>
              </Formulario>
            ) : <p className="mt-3">Solo la persona dueña puede reabrirla. Si necesitas algo de esta empresa, habla con ella.</p>}
          </li>
        );
      })}</ul>
      <p className="mt-6 text-sm text-gris">{quedan > 0 ? <Link href="/dashboard" className="underline underline-offset-4">Ir a mi otra empresa</Link> : <Link href="/empezar" className="underline underline-offset-4">Crear otra empresa</Link>}. ¿Necesitas una copia de tus datos? Escribe a <a href={`mailto:${SITE_EMAIL}`} className="underline underline-offset-4">{SITE_EMAIL}</a>.</p>
      <form action={salir} className="mt-4 text-sm text-gris">Entraste como {usuario.email}. <button className="underline underline-offset-4">Salir</button></form>
    </>
  );
}
