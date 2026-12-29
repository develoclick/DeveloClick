"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { conAviso } from "@/lib/avisos";
import { Panel } from "@/componentes/panel/panel";
import { Boton } from "@/componentes/ui/boton";
import { Aviso, Campo, Selector } from "@/componentes/ui/campo";
import type { ClienteHallado } from "@/modulos/cotizaciones/acciones";
import type { ClienteNuevo } from "@/modulos/cotizaciones/esquema";
import { ElegirCliente } from "@/modulos/cotizaciones/partes";
import { crearDeuda } from "./acciones";

const crear = conAviso(crearDeuda, "Deuda guardada.");

export function FormularioDeuda({ clave, inicial, monedaEmpresa, fiscal, hoy, vence }: { clave: string; inicial: ClienteHallado | null; monedaEmpresa: string; fiscal: string; hoy: string; vence: string }) {
  const [estado, enviar, enviando] = useActionState(crear, {});
  const [cliente, setCliente] = useState(inicial);
  const [nuevo, setNuevo] = useState<ClienteNuevo | null>(null);
  const [d, setD] = useState({ concepto: "", importe: "", moneda: monedaEmpresa, emitida: hoy, vence });
  const aviso = useRef<HTMLDivElement>(null);
  const e = estado.errores ?? {};
  useEffect(() => { if (estado.mensaje) aviso.current?.scrollIntoView({ block: "center" }); }, [estado]);
  const campo = (k: "concepto" | "importe" | "emitida" | "vence") => ({ name: k, value: d[k], error: e[k], onChange: (ev: { target: { value: string } }) => setD({ ...d, [k]: ev.target.value }) });
  return (
    <form noValidate className="space-y-6" onSubmit={(ev) => { ev.preventDefault(); if (!enviando) startTransition(() => enviar({ clave, ...d, cliente: nuevo ? undefined : cliente?.id, nuevo: nuevo ?? undefined })); }}>
      <div ref={aviso}>{estado.mensaje && <Aviso>{estado.mensaje}</Aviso>}</div>
      <Panel titulo="Quién te debe"><div className="p-5"><ElegirCliente cliente={cliente} alElegir={setCliente} nuevo={nuevo} alCrear={setNuevo} errores={e} fiscal={fiscal} /></div></Panel>
      <Panel titulo="Cuánto y hasta cuándo">
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <Campo {...campo("concepto")} etiqueta="De qué es la deuda" maxLength={160} autoComplete="off" placeholder="Factura F001-123, saldo del cuaderno…" className="sm:col-span-2" />
          <Campo {...campo("importe")} etiqueta="Falta pagar" inputMode="decimal" autoComplete="off" ayuda="Solo el saldo de hoy, sin lo que ya te pagó." />
          <Selector name="moneda" etiqueta="Moneda" value={d.moneda} onChange={(ev) => setD({ ...d, moneda: ev.target.value })}>{[...new Set([monedaEmpresa, "USD"])].map((m) => <option key={m}>{m}</option>)}</Selector>
          <Campo {...campo("emitida")} etiqueta="Fecha de la deuda" type="date" max={hoy} />
          <Campo {...campo("vence")} etiqueta="Debe pagar hasta" type="date" ayuda="Puede ser una fecha pasada si ya venció." />
        </div>
      </Panel>
      <Boton ocupado={enviando}>{enviando ? "Guardando…" : "Guardar deuda"}</Boton>
    </form>
  );
}
