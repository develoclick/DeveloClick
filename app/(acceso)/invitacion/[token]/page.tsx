import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Formulario } from "@/componentes/panel/formulario";
import { Enviar } from "@/componentes/ui/enviar";
import { PLATAFORMA_ACTIVA } from "@/lib/site";
import { clienteServidor } from "@/lib/supabase/servidor";
import { aceptarInvitacion } from "@/modulos/organizacion/acciones";

export const metadata: Metadata = { title: "Invitación", referrer: "no-referrer" };

export default async function Invitacion({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!PLATAFORMA_ACTIVA || !/^[0-9a-f]{64}$/.test(token)) redirect("/login");
  const { data } = await (await clienteServidor()).auth.getUser();
  if (!data.user) redirect(`/login?siguiente=/invitacion/${token}`);
  return (
    <>
      <h1 className="titulo-2">Te invitaron a un equipo</h1>
      <p className="mt-2 mb-8 text-gris">Entraste como {data.user.email}. La invitación solo funciona con el correo al que se envió.</p>
      <Formulario accion={aceptarInvitacion}><input type="hidden" name="token" value={token} /><Enviar enviando="Uniéndote…" className="w-full">Unirme al equipo</Enviar></Formulario>
    </>
  );
}
