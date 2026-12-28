import type { Metadata } from "next";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { fechaLarga } from "@/lib/formato";
import { exigirEmpresa, ROLES, type Rol } from "@/lib/sesion";
import { anularInvitacion, cambiarMiembro, guardarPermisos } from "@/modulos/organizacion/acciones";
import { FormularioInvitar } from "@/modulos/organizacion/invitar";

export const metadata: Metadata = { title: "Equipo" };

export default async function Usuarios() {
  const { supabase, empresa, rol, usuario, puedeGestionar, maxUsuarios } = await exigirEmpresa();
  const [m, i] = await Promise.all([
    supabase.from("memberships").select("user_id, email, role").eq("org_id", empresa.id).order("created_at"),
    puedeGestionar ? supabase.from("invitations").select("id, email, role, expires_at").eq("org_id", empresa.id).is("accepted_at", null).order("created_at") : null,
  ]);
  if (m.error || i?.error) throw new Error("No se pudo leer el equipo");
  const miembros = m.data as { user_id: string; email: string; role: Rol }[];
  const pendientes = (i?.data ?? []) as { id: string; email: string; role: Rol; expires_at: string }[];
  const editable = (r: Rol) => rol === "owner" || (rol === "admin" && (r === "employee" || r === "viewer"));
  return (
    <>
      <Encabezado titulo="Equipo" descripcion={`${miembros.length} de ${maxUsuarios} ${maxUsuarios === 1 ? "usuario" : "usuarios"} de tu plan.`} />
      <div className={puedeGestionar ? "grid items-start gap-6 xl:grid-cols-[1fr_22rem]" : ""}>
        <div className="space-y-6">
          <Panel titulo="Personas con acceso">
            <ul>{miembros.map((x) => (
              <li key={x.user_id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-borde px-5 py-4 last:border-0">
                <span className="break-all">{x.email}{x.user_id === usuario.id && <span className="text-gris"> (tú)</span>}</span>
                {editable(x.role) && x.user_id !== usuario.id ? (
                  <Formulario accion={cambiarMiembro} className="!space-y-2">
                    <input type="hidden" name="persona" value={x.user_id} />
                    <div className="flex items-end gap-2">
                      <SelectorF id={`rol-${x.user_id}`} name="rol" etiqueta="Rol" defaultValue={x.role}>
                        {rol === "owner" && <><option value="owner">Propietario</option><option value="admin">Administrador</option></>}
                        <option value="employee">Empleado</option><option value="viewer">Solo lectura</option><option value="retirar">Retirar acceso</option>
                      </SelectorF>
                      <Enviar variante="secundario">Aplicar</Enviar>
                    </div>
                  </Formulario>
                ) : <span className="text-gris">{ROLES[x.role]}</span>}
              </li>
            ))}</ul>
          </Panel>
          {pendientes.length > 0 && (
            <Panel titulo="Invitaciones pendientes">
              <ul>{pendientes.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-borde px-5 py-3.5 last:border-0">
                  <span className="break-all">{x.email}<span className="block text-sm text-gris">{ROLES[x.role]} · vence el {fechaLarga(x.expires_at)}</span></span>
                  <form action={anularInvitacion}><input type="hidden" name="id" value={x.id} /><Enviar variante="peligro" enviando="Anulando…">Anular</Enviar></form>
                </li>
              ))}</ul>
            </Panel>
          )}
        </div>
        {puedeGestionar && (
          <div className="space-y-6">
            <Panel titulo="Invitar a alguien"><FormularioInvitar puedeCrearAdmin={rol === "owner"} /></Panel>
            <Panel titulo="Qué puede ver y rebajar tu personal">
              <Formulario accion={guardarPermisos} className="p-5">
                <SelectorF name="costos" etiqueta="Costos y ganancia" defaultValue={empresa.employee_sees_costs ? "si" : "no"} ayuda="Rige para los roles Empleado y Solo lectura.">
                  <option value="no">Solo el dueño y los administradores</option><option value="si">Todo el equipo</option>
                </SelectorF>
                <CampoF name="tope" etiqueta="Rebaja máxima del empleado, en %" inputMode="decimal" autoComplete="off" defaultValue={empresa.employee_max_discount ?? ""} ayuda="Cuenta el descuento y también el precio bajado a mano. Escribe 0 para no permitir rebajas o déjalo vacío para no poner tope. Con tope, tampoco cambia los precios de venta de tus productos." />
                <Enviar variante="secundario">Guardar permisos</Enviar>
              </Formulario>
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}
