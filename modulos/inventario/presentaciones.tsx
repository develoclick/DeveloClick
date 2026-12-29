"use client";

import { Trash2 } from "lucide-react";
import { startTransition, useActionState, useRef, useState } from "react";
import { conAviso } from "@/lib/avisos";
import { Boton } from "@/componentes/ui/boton";
import { Aviso, Campo } from "@/componentes/ui/campo";
import { guardarPresentaciones } from "./acciones";

const guardarConAviso = conAviso(guardarPresentaciones);

type Fila = { clave: number; nombre: string; factor: string; precio: string };

/** Cajas, bolsas o rollos en que también se vende el producto, y su precio por mayor. */
export function FormularioPresentaciones({ producto, unidad, moneda, mayor, desde, presentaciones }: {
  producto: string; unidad: string; moneda: string; mayor: number | null; desde: number | null; presentaciones: { name: string; factor: number; price: number }[];
}) {
  const [estado, enviar, enviando] = useActionState(guardarConAviso, {});
  const [d, setD] = useState({ mayor: mayor === null ? "" : String(mayor), desde: desde === null ? "" : String(desde) });
  const [filas, setFilas] = useState<Fila[]>(() => presentaciones.map((p, i) => ({ clave: i, nombre: p.name, factor: String(p.factor), precio: String(p.price) })));
  const clave = useRef(filas.length);
  const e = estado.errores ?? {};
  const editar = (n: number, cambios: Partial<Fila>) => setFilas((fs) => fs.map((f) => (f.clave === n ? { ...f, ...cambios } : f)));
  const guardar = () => startTransition(() => enviar({ producto, ...d, presentaciones: filas.map(({ nombre, factor, precio }) => ({ nombre, factor, precio })) }));
  return (
    <form noValidate onSubmit={(ev) => { ev.preventDefault(); if (!enviando) guardar(); }} className="space-y-6 px-5 pb-6">
      {estado.mensaje && !estado.ok && <Aviso>{estado.mensaje}</Aviso>}
      <fieldset>
        <legend className="font-medium">También lo vendes por caja, bolsa o rollo</legend>
        <p className="mt-1 mb-4 max-w-[65ch] text-sm text-gris">El stock se lleva siempre en {unidad}. Si vendes una caja, se descuenta lo que contiene. La unidad del producto debe ser la más chica que vendes.</p>
        <ul className="space-y-4">
          {filas.map((f, i) => (
            <li key={f.clave} className="grid items-start gap-3 border-b border-borde pb-4 sm:grid-cols-[1fr_10rem_10rem_2.75rem] sm:border-0 sm:pb-0">
              <Campo name={`p${f.clave}-nombre`} etiqueta={`Presentación ${i + 1}`} placeholder="caja" maxLength={20} autoComplete="off" value={f.nombre} error={e[`presentaciones.${i}.nombre`]} onChange={(ev) => editar(f.clave, { nombre: ev.target.value })} />
              <Campo name={`p${f.clave}-factor`} etiqueta={`Contenido (${unidad})`} inputMode="decimal" autoComplete="off" value={f.factor} error={e[`presentaciones.${i}.factor`]} onChange={(ev) => editar(f.clave, { factor: ev.target.value })} />
              <Campo name={`p${f.clave}-precio`} etiqueta={`Precio (${moneda})`} inputMode="decimal" autoComplete="off" value={f.precio} error={e[`presentaciones.${i}.precio`]} onChange={(ev) => editar(f.clave, { precio: ev.target.value })} />
              <button type="button" onClick={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))} aria-label={`Quitar la presentación ${i + 1}`} className="grid size-11 cursor-pointer place-items-center rounded-control text-gris hover:bg-fondo hover:text-rojo sm:mt-[1.6875rem]"><Trash2 aria-hidden className="size-4" /></button>
            </li>
          ))}
        </ul>
        {filas.length < 10 && <Boton type="button" variante="secundario" className={filas.length ? "mt-4" : ""} onClick={() => setFilas((fs) => [...fs, { clave: clave.current++, nombre: "", factor: "", precio: "" }])}>Agregar presentación</Boton>}
      </fieldset>
      <fieldset className="border-t border-borde pt-5">
        <legend className="sr-only">Precio por mayor</legend>
        <p className="font-medium">Precio por mayor</p>
        <div className="mt-4 grid max-w-2xl gap-5 sm:grid-cols-2">
          <Campo name="mayor" etiqueta={`Precio por ${unidad} (${moneda})`} opcional inputMode="decimal" autoComplete="off" value={d.mayor} error={e.mayor} onChange={(ev) => setD({ ...d, mayor: ev.target.value })} />
          <Campo name="desde" etiqueta={`Desde qué cantidad (${unidad})`} opcional inputMode="decimal" autoComplete="off" value={d.desde} error={e.desde} onChange={(ev) => setD({ ...d, desde: ev.target.value })} ayuda="Vacío: solo para los clientes a los que les cobras por mayor." />
        </div>
      </fieldset>
      <Boton ocupado={enviando}>{enviando ? "Guardando…" : "Guardar presentaciones y precio"}</Boton>
    </form>
  );
}
