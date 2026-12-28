import { AreaF, CampoF, SelectorF } from "@/componentes/panel/formulario";
import type { Cliente } from "./datos";

export function CamposCliente({ c, fiscal, conMayor }: { c?: Cliente; fiscal: string; /** Puede darle precio por mayor. */ conMayor?: boolean }) {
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
      {conMayor && <SelectorF name="precios" etiqueta="Qué precio le cobras" defaultValue={c?.wholesale ? "mayor" : "normal"} ayuda="El precio por mayor se define en cada producto. Sirve para maestros, técnicos y revendedores.">
        <option value="normal">El normal</option><option value="mayor">El de por mayor, desde la primera unidad</option>
      </SelectorF>}
      <AreaF name="notas" etiqueta="Notas internas" opcional maxLength={4000} defaultValue={c?.notes ?? ""} ayuda="Solo las ve tu equipo." />
    </>
  );
}
