import { AreaF, CampoF } from "@/componentes/panel/formulario";
import type { Proveedor } from "./datos";

export function CamposProveedor({ p, fiscal }: { p?: Proveedor; fiscal: string }) {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoF name="nombre" etiqueta="Nombre o razón social" maxLength={160} autoComplete="off" defaultValue={p?.name} />
        <CampoF name="ruc" etiqueta={fiscal} opcional maxLength={20} autoComplete="off" defaultValue={p?.tax_id ?? ""} />
        <CampoF name="contacto" etiqueta="Vendedor o contacto" opcional maxLength={120} autoComplete="off" defaultValue={p?.contact ?? ""} />
        <CampoF name="telefono" type="tel" etiqueta="Teléfono" opcional maxLength={30} autoComplete="off" defaultValue={p?.phone ?? ""} />
        <CampoF name="correo" type="email" etiqueta="Correo" opcional maxLength={254} autoComplete="off" defaultValue={p?.email ?? ""} />
      </div>
      <AreaF name="notas" etiqueta="Notas internas" opcional rows={3} maxLength={4000} defaultValue={p?.notes ?? ""} placeholder="Cuenta bancaria, días de reparto, condiciones" />
    </>
  );
}
