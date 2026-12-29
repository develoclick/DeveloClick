"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { conAviso } from "@/lib/avisos";
import { Panel } from "@/componentes/panel/panel";
import { Boton } from "@/componentes/ui/boton";
import { Aviso, Campo, Selector } from "@/componentes/ui/campo";
import type { ClienteHallado } from "@/modulos/cotizaciones/acciones";
import type { ClienteNuevo } from "@/modulos/cotizaciones/esquema";
import { ElegirCliente } from "@/modulos/cotizaciones/partes";
import { crearLink } from "./acciones";

const crear = conAviso(crearLink, "Link creado. Ya puedes enviarlo.");

export type DeudaDelLink = { id: string; cliente: string; concepto: string; moneda: string; saldo: string; saldoTexto: string };

export function FormularioLink({ clave, deuda, monedas, fiscal, hoy, vence }: { clave: string; deuda: DeudaDelLink | null; /** Solo las que tienen una cuenta donde recibir. */ monedas: string[]; fiscal: string; hoy: string; vence: string }) {
  const [estado, enviar, enviando] = useActionState(crear, {});
  const [cliente, setCliente] = useState<ClienteHallado | null>(null);
  const [nuevo, setNuevo] = useState<ClienteNuevo | null>(null);
  const [d, setD] = useState({ concepto: deuda?.concepto ?? "", importe: deuda?.saldo ?? "", moneda: deuda?.moneda ?? monedas[0], vence });
  const aviso = useRef<HTMLDivElement>(null);
  const e = estado.errores ?? {};
  useEffect(() => { if (estado.mensaje) aviso.current?.scrollIntoView({ block: "center" }); }, [estado]);
  const campo = (k: "concepto" | "importe" | "vence") => ({ name: k, value: d[k], error: e[k], onChange: (ev: { target: { value: string } }) => setD({ ...d, [k]: ev.target.value }) });
  return (
    <form noValidate className="space-y-6" onSubmit={(ev) => { ev.preventDefault(); if (!enviando) startTransition(() => enviar({ clave, ...d, deuda: deuda?.id, cliente: nuevo || deuda ? undefined : cliente?.id, nuevo: nuevo ?? undefined })); }}>
      <div ref={aviso}>{estado.mensaje && <Aviso>{estado.mensaje}</Aviso>}</div>
      <Panel titulo="Qué te van a pagar">
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <Campo {...campo("concepto")} etiqueta="Concepto" maxLength={160} autoComplete="off" placeholder="Pedido de pintura, adelanto de obra…" ayuda="Tu cliente lo lee en la página de pago." className="sm:col-span-2" />
          <Campo {...campo("importe")} etiqueta={deuda ? `Importe en ${deuda.moneda}` : "Importe"} inputMode="decimal" autoComplete="off" ayuda={deuda ? `Falta ${deuda.saldoTexto}. Puedes pedir una parte.` : undefined} />
          {!deuda && <Selector name="moneda" etiqueta="Moneda" value={d.moneda} onChange={(ev) => setD({ ...d, moneda: ev.target.value })}>{monedas.map((m) => <option key={m}>{m}</option>)}</Selector>}
          <Campo {...campo("vence")} etiqueta="El link vale hasta" type="date" min={hoy} />
        </div>
      </Panel>
      <Panel titulo="Quién te paga">
        <div className="p-5">
          {deuda ? <p><strong className="font-semibold">{deuda.cliente}</strong><span className="block text-sm text-gris">Al confirmar el pago, el abono se registra solo en su deuda.</span></p>
            : <ElegirCliente cliente={cliente} alElegir={setCliente} nuevo={nuevo} alCrear={setNuevo} errores={e} fiscal={fiscal} etiqueta="Buscar cliente (opcional)" />}
        </div>
      </Panel>
      <Boton ocupado={enviando}>{enviando ? "Creando…" : "Crear link"}</Boton>
    </form>
  );
}
