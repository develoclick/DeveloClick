/** Red de puntos de las esquinas: [x, y] y las uniones entre ellos. */
const PUNTOS = [[40, 70], [115, 30], [200, 85], [160, 175], [265, 150], [330, 40], [370, 200], [290, 255], [215, 300], [390, 320]];
const UNIONES = [[0, 1], [0, 2], [1, 2], [1, 5], [2, 3], [2, 4], [2, 5], [3, 4], [4, 5], [4, 6], [5, 6], [4, 7], [6, 7], [3, 8], [7, 8], [7, 9], [6, 9]];

export function Red({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 420 360" fill="none" className={`pointer-events-none absolute w-[26rem] ${className}`}>
      {UNIONES.map(([a, b]) => <line key={`${a}-${b}`} x1={PUNTOS[a][0]} y1={PUNTOS[a][1]} x2={PUNTOS[b][0]} y2={PUNTOS[b][1]} className="stroke-white/12" />)}
      {PUNTOS.map(([x, y], i) => <circle key={x} cx={x} cy={y} r="4.5" className={i % 4 === 1 ? "fill-rojo" : "fill-white/25"} />)}
    </svg>
  );
}
