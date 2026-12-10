import type { GroupAnalysis } from '../types';

export function GroupGraphSvg({ analysis }: { analysis: GroupAnalysis }) {
  const nodes = analysis.nodes;
  const width = 460;
  const height = 270;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.34;

  const positions = new Map<string, { x: number; y: number }>();
  nodes.forEach((n, idx) => {
    const angle = (2 * Math.PI * idx) / Math.max(nodes.length, 1) - Math.PI / 2;
    positions.set(n.userId, {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle)
    });
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        maxWidth: 480,
        background: 'var(--bg-subtle)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)'
      }}
      role="img"
      aria-label="Roommate group compatibility graph"
    >
      {analysis.edges.map((edge) => {
        const p1 = positions.get(edge.fromUserId);
        const p2 = positions.get(edge.toUserId);
        if (!p1 || !p2) return null;
        const isWeak = edge.compatibility < 65 || edge.dealbreakers.length > 0;
        const stroke = isWeak ? '#844c48' : edge.compatibility >= 85 ? '#495f55' : '#82693e';
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;

        return (
          <g key={`${edge.fromUserId}-${edge.toUserId}`}>
            <line
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={stroke}
              strokeWidth={isWeak ? 2.5 : 1.75}
              strokeDasharray={isWeak ? '5 4' : undefined}
            />
            <rect
              x={mx - 19}
              y={my - 10}
              width={38}
              height={20}
              rx={4}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth={1}
            />
            <text
              x={mx}
              y={my + 4}
              textAnchor="middle"
              fontSize="11"
              fontFamily="var(--font-mono)"
              fill={stroke}
            >
              {edge.compatibility}%
            </text>
          </g>
        );
      })}

      {nodes.map((node) => {
        const pos = positions.get(node.userId)!;
        const firstName = node.fullName.split(' ')[0];
        return (
          <g key={node.userId}>
            <circle
              cx={pos.x}
              cy={pos.y}
              r={26}
              fill="#ffffff"
              stroke="#495f55"
              strokeWidth={1.75}
            />
            <text
              x={pos.x}
              y={pos.y + 4}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="600"
              fill="#1f2320"
            >
              {firstName}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
