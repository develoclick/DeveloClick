"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { conAviso } from "@/lib/avisos";
import { Panel } from "@/componentes/panel/panel";
import { Boton } from "@/componentes/ui/boton";
import { Area, Aviso, Campo, Selector } from "@/componentes/ui/campo";
import { guardarCotizacion, type ClienteHallado } from "./acciones";
import type { ClienteNuevo, EntradaCotizacion } from "./esquema";
import { EditorLineas, ElegirCliente, useLineas, type LineaInicial } from "./partes";

const guardarConAviso = conAviso(guardarCotizacion, "Cotización guardada.");

export type Inicial = Omit<EntradaCotizacion, "lineas" | "cliente" | "nuevo"> & { cliente: ClienteHallado | null; lineas: LineaInicial[] };

export function FormularioCotizacion({ inicial, pais, monedaEmpresa, fiscal, conInventario, hoy, tope }: {
  inicial: Inicial; pais: string; monedaEmpresa: string; fiscal: string; conInventario: boolean; hoy: string; tope: number | null;
}) {
  const [estado, enviar, enviando] = useActionState(guardarConAviso, {});
  const [d, setD] = useState(inicial);
  const [cliente, setCliente] = useState(inicial.cliente);
  const [nuevo, setNuevo] = useState<ClienteNuevo | null>(null);
  const l = useLineas(inicial.lineas, { pais, moneda: d.moneda, monedaEmpresa, tasa: d.tasa, incluido: d.incluido, conInventario, tope, mayorista: !nuevo && Boolean(cliente?.mayorista) });
  const aviso = useRef<HTMLDivElement>(null);
  const e = estado.errores ?? {};
  useEffect(() => { if (estado.mensaje) aviso.current?.scrollIntoView({ block: "center" }); }, [estado]);

  const poner = <K extends keyof Inicial>(k: K, v: Inicial[K]) => setD((x) => ({ ...x, [k]: v }));
  const campo = (k: "asunto" | "impuesto" | "tasa" | "vence" | "condiciones") => ({ name: k, value: d[k], error: e[k], onChange: (ev: { target: { value: string } }) => poner(k, ev.target.value) });
  const guardar = () => startTransition(() => enviar({ ...d, cliente: nuevo ? undefined : cliente?.id, nuevo: nuevo ?? undefined, lineas: l.entrada() }));

  // onSubmit en vez de action: React vacía el formulario tras cada action y se perdería lo escrito al fallar.
  return (
    <form noValidate onSubmit={(ev) => { ev.preventDefault(); if (!enviando) guardar(); }} className="space-y-6">
      <div ref={aviso}>{estado.mensaje && <Aviso>{estado.mensaje}</Aviso>}</div>

      <Panel titulo="Cliente"><div className="p-5"><ElegirCliente cliente={cliente} alElegir={setCliente} nuevo={nuevo} alCrear={setNuevo} errores={e} fiscal={fiscal} /></div></Panel>

      <Panel titulo="Qué cotizas"><EditorLineas l={l} errores={e} impuesto={d.impuesto} avisoStock="Puedes cotizarlo igual." avisoTope="Guárdala como borrador y pide a un administrador que la emita." /></Panel>

      <Panel titulo="Condiciones">
        <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Selector name="moneda" etiqueta="Moneda" value={d.moneda} onChange={(ev) => poner("moneda", ev.target.value)} ayuda={l.filas.length ? "Al cambiarla, los precios no se convierten." : undefined}>
            {[...new Set([monedaEmpresa, "USD"])].map((m) => <option key={m}>{m}</option>)}
          </Selector>
          <Selector name="incluido" etiqueta="Tus precios" value={d.incluido ? "si" : "no"} onChange={(ev) => poner("incluido", ev.target.value === "si")}><option value="si">Ya incluyen {d.impuesto || "impuesto"}</option><option value="no">Son más {d.impuesto || "impuesto"}</option></Selector>
          <Campo {...campo("impuesto")} etiqueta="Impuesto" maxLength={20} autoComplete="off" />
          <Campo {...campo("tasa")} etiqueta="Porcentaje" inputMode="decimal" autoComplete="off" ayuda="Escribe 0 si no aplica." />
          <Campo {...campo("vence")} etiqueta="Válida hasta" type="date" min={hoy} />
          <Campo {...campo("asunto")} etiqueta="Asunto" opcional maxLength={160} autoComplete="off" placeholder="Materiales para el segundo piso" className="sm:col-span-1 lg:col-span-3" />
          <Area {...campo("condiciones")} etiqueta="Condiciones para el cliente" opcional maxLength={2000} placeholder="Forma de pago, plazo de entrega, garantía…" className="sm:col-span-2 lg:col-span-4" />
        </div>
      </Panel>

      <div className="flex flex-wrap items-center gap-4"><Boton ocupado={enviando}>{enviando ? "Guardando…" : "Guardar borrador"}</Boton><p className="text-sm text-gris">Podrás revisarlo antes de emitirlo.</p></div>
    </form>
  );
}
