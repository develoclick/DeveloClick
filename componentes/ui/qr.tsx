import { trazoQr } from "@/modulos/links/qr";

export function Qr({ texto, nombre, className }: { texto: string; nombre: string; className?: string }) {
  const { d, lado } = trazoQr(texto);
  return <svg role="img" aria-label={nombre} viewBox={`0 0 ${lado} ${lado}`} shapeRendering="crispEdges" className={className}><path fill="#fff" d={`M0 0h${lado}v${lado}H0z`} /><path fill="#000" d={d} /></svg>;
}
