"use client";

import { useState } from "react";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Enviar } from "@/componentes/ui/enviar";
import { clases } from "@/lib/clases";
import { registrarMovimiento } from "./acciones";

const TIPOS = [
  { v: "in", t: "Entrada", etiqueta: "¿Cuánto entró?", boton: "Registrar entrada" },
  { v: "out", t: "Salida", etiqueta: "¿Cuánto salió?", boton: "Registrar salida" },
  { v: "adjust", t: "Conteo", etiqueta: "¿Cuánto hay en el estante?", boton: "Guardar conteo" },
] as const;

export function FormularioMovimiento({ producto, unidad, moneda, conCosto }: { producto: string; unidad: string; moneda: string; conCosto: boolean }) {
  const [tipo, setTipo] = useState<(typeof TIPOS)[number]>(TIPOS[0]);
  return (
    <Formulario accion={registrarMovimiento} className="p-5">
      <input type="hidden" name="producto" value={producto} />
      {/* React reinicia el formulario tras cada envío: con radios, el tipo enviado
          volvía a «Entrada» aunque en pantalla siguiera «Salida». El campo oculto
          sale siempre del estado. */}
      <input type="hidden" name="tipo" value={tipo.v} />
      <div role="group" aria-label="Movimiento">
        <p aria-hidden className="mb-1.5 text-sm font-medium">Movimiento</p>
        <div className="grid grid-cols-3 rounded-control border border-borde-fuerte p-1">
          {TIPOS.map((x) => (
            <button key={x.v} type="button" aria-pressed={tipo.v === x.v} onClick={() => setTipo(x)}
              className={clases("min-h-10 cursor-pointer rounded text-[0.9375rem]", tipo.v === x.v ? "bg-navy font-medium text-white" : "text-gris hover:text-navy")}>
              {x.t}
            </button>
          ))}
        </div>
      </div>
      <CampoF name="cantidad" etiqueta={`${tipo.etiqueta} (${unidad})`} inputMode="decimal" autoComplete="off" />
      {tipo.v === "in" && conCosto && <CampoF name="costo" etiqueta={`Costo por ${unidad} (${moneda})`} opcional inputMode="decimal" autoComplete="off" ayuda="Si lo escribes, será el costo vigente del producto." />}
      <CampoF name="nota" etiqueta="Nota" opcional autoComplete="off" maxLength={300} placeholder={tipo.v === "out" ? "Venta, merma, uso interno…" : tipo.v === "in" ? "Proveedor o número de guía" : "Por qué hubo diferencia"} />
      <Enviar enviando="Registrando…" className="w-full">{tipo.boton}</Enviar>
    </Formulario>
  );
}
