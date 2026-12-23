import { AreaF, CampoF } from "@/componentes/panel/formulario";
import type { Cliente } from "./datos";

export function CamposCliente({ c, fiscal }: { c?: Cliente; fiscal: string }) {
  return (
    <>
      <CampoF name="nombre" etiqueta="Nombre o razón social" defaultValue={c?.name} />
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoF name="ruc" etiqueta={fiscal} opcional defaultValue={c?.tax_id ?? ""} />
        <CampoF name="contacto" etiqueta="Persona de contacto" opcional defaultValue={c?.contact ?? ""} />
        <CampoF name="telefono" type="tel" etiqueta="Teléfono" opcional defaultValue={c?.phone ?? ""} />
        <CampoF name="correo" type="email" etiqueta="Correo" opcional defaultValue={c?.email ?? ""} />
      </div>
      <CampoF name="direccion" etiqueta="Dirección" opcional defaultValue={c?.address ?? ""} />
      <AreaF name="notas" etiqueta="Notas internas" opcional maxLength={4000} defaultValue={c?.notes ?? ""} ayuda="Solo las ve tu equipo." />
    </>
  );
}
