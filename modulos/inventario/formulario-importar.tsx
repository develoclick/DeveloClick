"use client";

import { useMemo, useState } from "react";
import { Formulario } from "@/componentes/panel/formulario";
import { Boton } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { cantidad } from "@/lib/formato";
import { importarProductos } from "./acciones";
import { leerProductos, MAX_FILAS } from "./importar";

const EJEMPLO = "Nombre\tSKU\tCategoría\tUnidad\tCosto\tPrecio\tStock\tMínimo\nMartillo 16 oz\tHER-001\tHerramientas\tunidad\t18.50\t29.90\t24\t6\nCable THW 14 AWG\tELE-014\tElectricidad\tmetro\t1.20\t2.10\t350.5\t100";
const th = "px-3 py-2 text-left font-medium whitespace-nowrap text-gris";

export function FormularioImportar({ pais }: { pais: string }) {
  const [texto, setTexto] = useState("");
  const { filas, conTitulos } = useMemo(() => leerProductos(texto, pais), [texto, pais]);
  const malas = filas.filter((f) => f.error);
  // Los errores van primero para que no se pierdan en una lista larga.
  const visibles = [...malas, ...filas.filter((f) => !f.error)].slice(0, 50);
  const conMayor = filas.some((f) => f.producto.wholesale_price);
  const listo = filas.length > 0 && malas.length === 0 && filas.length <= MAX_FILAS;
  return (
    <Formulario accion={importarProductos} className="p-5 sm:p-7">
      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="texto" className="text-sm font-medium">Pega aquí tus celdas</label>
          {!texto && <button type="button" onClick={() => setTexto(EJEMPLO)} className="min-h-9 text-sm text-rojo underline underline-offset-4">Usar un ejemplo</button>}
        </div>
        <textarea id="texto" name="texto" rows={filas.length ? 4 : 9} value={texto} onChange={(e) => setTexto(e.target.value)} spellCheck={false} aria-describedby="texto-nota" className={`${estiloControl} font-mono text-sm whitespace-pre`} />
        <p id="texto-nota" className="mt-1.5 text-sm text-gris">Incluye la fila de títulos si puedes. Sin títulos, el orden es: nombre, SKU, categoría, unidad, costo, precio, stock y mínimo. Con títulos también puedes traer «Precio por mayor» y «Por mayor desde».</p>
      </div>
      {filas.length > 0 && (
        <div aria-live="polite">
          <p className="font-medium">
            {cantidad(filas.length)} {filas.length === 1 ? "producto encontrado" : "productos encontrados"}.{" "}
            {malas.length > 0 ? <span className="text-rojo">{malas.length === 1 ? "1 fila por corregir" : `${malas.length} filas por corregir`}.</span> : <span className="text-verde">Todo listo para guardar.</span>}
            {!conTitulos && <span className="font-normal text-gris"> No reconocimos títulos: revisa que cada columna esté en su lugar.</span>}
          </p>
          {filas.length > MAX_FILAS && <p className="mt-1 text-rojo">Pega como máximo {cantidad(MAX_FILAS)} filas por vez.</p>}
          <div className="mt-3 max-h-[26rem] overflow-auto rounded-control border border-borde" tabIndex={0} role="region" aria-label="Vista previa">
            <table className="w-full text-sm tabular-nums">
              <thead className="sticky top-0 bg-fondo"><tr>{["Fila", "Nombre", "SKU", "Categoría", "Unidad"].map((t) => <th key={t} className={th}>{t}</th>)}{["Costo", "Precio", "Stock", "Mínimo", ...(conMayor ? ["Por mayor", "Desde"] : [])].map((t) => <th key={t} className={`${th} text-right`}>{t}</th>)}</tr></thead>
              <tbody>{visibles.map(({ linea, producto: p, error }) => (
                <tr key={linea} className={error ? "border-t border-borde bg-rojo-tenue" : "border-t border-borde"}>
                  <td className="px-3 py-2 text-gris">{linea}</td>
                  <td className="px-3 py-2">{p.name || "—"}{error && <span className="block font-medium text-rojo">{error}</span>}</td>
                  <td className="px-3 py-2">{p.sku}</td><td className="px-3 py-2">{p.category}</td><td className="px-3 py-2">{p.unit ?? "unidad"}</td>
                  {[p.cost, p.price, p.stock, p.min_stock, ...(conMayor ? [p.wholesale_price, p.wholesale_from] : [])].map((n, i) => <td key={i} className="px-3 py-2 text-right">{n === undefined ? "" : cantidad(n)}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
          {filas.length > visibles.length && <p className="mt-2 text-sm text-gris">Se muestran 50 de {cantidad(filas.length)} filas.</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {listo ? <Enviar enviando="Guardando productos…">Guardar {cantidad(filas.length)} {filas.length === 1 ? "producto" : "productos"}</Enviar> : <Boton type="button" disabled>Guardar productos</Boton>}
        {texto && <Boton type="button" variante="secundario" onClick={() => setTexto("")}>Borrar y empezar de nuevo</Boton>}
      </div>
    </Formulario>
  );
}
