"use client";

import { useState } from "react";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Boton } from "@/componentes/ui/boton";
import { Enviar } from "@/componentes/ui/enviar";
import { estiloControl } from "@/componentes/ui/campo";
import type { Estado } from "@/lib/validacion/comun";
import { invitar } from "./acciones";

export function FormularioInvitar({ puedeCrearAdmin }: { puedeCrearAdmin: boolean }) {
  const [enlace, setEnlace] = useState("");
  const [copiado, setCopiado] = useState(false);
  const accion = async (e: Estado, d: FormData) => {
    const r = await invitar(e, d);
    setEnlace(r.enlace ?? "");
    setCopiado(false);
    return r;
  };
  return (
    <Formulario accion={accion} dejarAviso className="p-5">
      {enlace && (
        <div className="flex gap-2">
          <input readOnly value={enlace} aria-label="Enlace de invitación" onFocus={(e) => e.target.select()} className={`${estiloControl} text-sm`} />
          <Boton type="button" variante="secundario" onClick={() => navigator.clipboard.writeText(enlace).then(() => setCopiado(true), () => {})}>{copiado ? "Copiado" : "Copiar"}</Boton>
        </div>
      )}
      <CampoF name="correo" type="email" etiqueta="Correo de la persona" autoComplete="off" />
      <SelectorF name="rol" etiqueta="Qué podrá hacer" defaultValue="employee">
        <option value="viewer">Solo lectura: consulta stock y precios</option>
        <option value="employee">Empleado: también registra y edita productos</option>
        {puedeCrearAdmin && <option value="admin">Administrador: también gestiona equipo y empresa</option>}
      </SelectorF>
      <Enviar enviando="Creando…" className="w-full">Invitar</Enviar>
    </Formulario>
  );
}
