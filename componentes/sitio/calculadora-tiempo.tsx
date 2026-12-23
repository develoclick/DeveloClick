"use client";

import { useState } from "react";
import { Campo } from "@/componentes/ui/campo";

const f = (n: number, d = 0) => n.toLocaleString("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d });
/** Lectura mínima a propósito: el lector general arrastra la librería de validación a la portada. */
const leer = (t: string) => { const n = Number(t.trim().replace(",", ".")); return t.trim() && n >= 0 && n < 1e6 ? n : null; };

/** Solo multiplica lo que escribe la persona: no promete un ahorro. */
export function CalculadoraTiempo({ plan }: { plan: number }) {
  const [horas, setHoras] = useState("5");
  const [hora, setHora] = useState("10");
  const h = leer(horas), s = leer(hora);
  return (
    <div className="grid overflow-hidden rounded-panel border border-borde-fuerte md:grid-cols-2">
      <div className="space-y-5 p-6 sm:p-8">
        <Campo name="horas" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} etiqueta="Horas a la semana cuadrando stock, ventas y deudas" ayuda="Suma las de todo tu equipo." />
        <Campo name="hora" inputMode="decimal" value={hora} onChange={(e) => setHora(e.target.value)} etiqueta="Lo que te cuesta una hora de trabajo (S/)" ayuda="Sueldo del mes entre las horas trabajadas." />
      </div>
      <div aria-live="polite" className="border-t border-borde-fuerte bg-fondo p-6 sm:p-8 md:border-t-0 md:border-l">
        {h === null || s === null ? <p className="text-gris">Completa los campos con números válidos para ver el resultado.</p> : <>
          <p className="text-gris">Hoy ese tiempo te cuesta al mes</p>
          <p className="mt-1 text-5xl font-semibold tracking-[-0.04em] tabular-nums">S/ {f((h * s * 52) / 12)}</p>
          <p className="mt-6 border-t border-borde-fuerte pt-5 text-lg">{s > 0 ? <>El plan de S/ {plan} se cubre si te ahorra <strong className="font-semibold">{f(plan / s, 1)} horas al mes</strong>.</> : "Escribe cuánto te cuesta la hora para comparar con el plan."}</p>
          <p className="mt-3 text-sm text-gris">Son tus números, no una promesa: en los 14 días de prueba ves cuánto ahorras de verdad.</p>
        </>}
      </div>
    </div>
  );
}
