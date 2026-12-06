import type { ArchEdge, ArchNode } from "@/lib/types";

const COL = 276;
const ROW = 74;
const W = 192;
const H = 46;

/** Layered architecture diagram drawn from the structured nodes and edges in the project's JSON. */
export function ArchitectureDiagram({ nodes, edges, title }: { nodes: ArchNode[]; edges: ArchEdge[]; title: string }) {
  const layers = Math.max(...nodes.map((n) => n.layer)) + 1;
  const counts: Record<number, number> = {};
  const pos = new Map<string, { x: number; y: number }>();
  for (const n of nodes) {
    const row = counts[n.layer] ?? 0;
    counts[n.layer] = row + 1;
    pos.set(n.id, { x: 20 + n.layer * COL, y: 40 + row * ROW });
  }
  const rows = Math.max(...Object.values(counts));
  const width = 40 + layers * COL - (COL - W);
  const height = 60 + rows * ROW;
  return (
    <figure className="arch">
      <div className="arch__scroll">
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`${title}: architecture diagram`}>
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="currentColor" />
            </marker>
          </defs>
          {edges.map((e, i) => {
            const a = pos.get(e.from);
            const b = pos.get(e.to);
            if (!a || !b) return null;
            const forward = b.x > a.x;
            const same = b.x === a.x;
            const x1 = same ? a.x + W / 2 : forward ? a.x + W : a.x + W / 2;
            const y1 = same ? (b.y > a.y ? a.y + H : a.y) : forward ? a.y + H / 2 : a.y;
            const x2 = same ? b.x + W / 2 : forward ? b.x : b.x + W / 2;
            const y2 = same ? (b.y > a.y ? b.y : b.y + H) : forward ? b.y + H / 2 : b.y;
            const d = forward
              ? `M${x1},${y1} C${x1 + 50},${y1} ${x2 - 50},${y2} ${x2},${y2}`
              : same
                ? `M${x1},${y1} L${x2},${y2}`
                : `M${x1},${y1} C${x1},${y1 - 60} ${x2},${y2 - 60} ${x2},${y2}`;
            return (
              <g key={`${e.from}-${e.to}-${i}`} className="arch__edge">
                <path d={d} fill="none" markerEnd="url(#arrow)" />
                {e.label && (
                  <text x={(x1 + x2) / 2} y={Math.min(y1, y2) - 6} textAnchor="middle">
                    {e.label}
                  </text>
                )}
              </g>
            );
          })}
          {nodes.map((n) => {
            const p = pos.get(n.id) as { x: number; y: number };
            return (
              <g key={n.id} className={`arch__node arch__node--${n.kind ?? "service"}`} transform={`translate(${p.x},${p.y})`}>
                <rect width={W} height={H} rx="3" />
                <foreignObject width={W} height={H}>
                  <div className="arch__label">{n.label}</div>
                </foreignObject>
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}
