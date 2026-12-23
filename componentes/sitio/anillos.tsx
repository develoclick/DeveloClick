import { clases } from "@/lib/clases";

/** Los anillos del logotipo: único recurso decorativo de la web. Giran un poco con el desplazamiento. */
const ANILLOS = [
  [80, "250 60 90 100"], [116, "420 70 140 100"], [152, "300 90 520 60"], [188, "640 120 260 160"],
  [224, "380 80 700 240"], [260, "900 140 420 170"], [296, "520 120 980 240"],
] as const;

export function Anillos({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 600 600" fill="none" strokeWidth="9" strokeLinecap="round" className={clases("anillos pointer-events-none absolute", className)}>
      {ANILLOS.map(([r, trazos], i) => (
        <circle key={r} cx="300" cy="300" r={r} strokeDasharray={trazos} transform={`rotate(${i * 47} 300 300)`} className={i % 3 === 1 ? "stroke-rojo/45" : "stroke-white/7"} />
      ))}
    </svg>
  );
}
