import { useMemo, useState } from 'react';
import { dayLabel } from '../lib/format';

interface Point {
  day: string;
  total: number;
  failed: number;
}

/** Area chart with hoverable points. Values come straight from /admin/stats. */
export function VolumeChart({ points, height = 168 }: { points: Point[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 640;
  const padding = { top: 12, right: 8, bottom: 22, left: 8 };
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const max = Math.max(1, ...points.map((point) => point.total));

  const { line, area } = useMemo(() => {
    if (points.length === 0) return { line: '', area: '' };
    const step = points.length > 1 ? innerW / (points.length - 1) : innerW;
    const coords = points.map((point, index) => {
      const x = padding.left + index * step;
      const y = padding.top + innerH - (point.total / max) * innerH;
      return [x, y] as const;
    });
    const linePath = coords.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${(padding.left + (points.length - 1) * step).toFixed(1)},${padding.top + innerH} L${padding.left},${padding.top + innerH} Z`;
    return { line: linePath, area: areaPath };
  }, [points, innerH, innerW, max, padding.left, padding.top]);

  const active = hover !== null ? points[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label={`Interaction volume over ${points.length} days, peak ${max}`}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="mh-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((ratio) => (
          <line
            key={ratio}
            x1={padding.left}
            x2={width - padding.right}
            y1={padding.top + innerH * ratio}
            y2={padding.top + innerH * ratio}
            stroke="#e6e5df"
            strokeDasharray={ratio === 1 ? '0' : '3 4'}
            strokeWidth="1"
          />
        ))}

        <path d={area} fill="url(#mh-area)" />
        <path d={line} fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

        {points.map((point, index) => {
          const step = points.length > 1 ? innerW / (points.length - 1) : innerW;
          const x = padding.left + index * step;
          const y = padding.top + innerH - (point.total / max) * innerH;
          return (
            <g key={point.day}>
              <rect
                x={x - step / 2}
                y={padding.top}
                width={Math.max(step, 6)}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHover(index)}
              />
              {hover === index ? <circle cx={x} cy={y} r="4" fill="#fff" stroke="#4f46e5" strokeWidth="2" /> : null}
            </g>
          );
        })}

        {points.map((point, index) => {
          if (index % Math.ceil(points.length / 6) !== 0 && index !== points.length - 1) return null;
          const step = points.length > 1 ? innerW / (points.length - 1) : innerW;
          const x = padding.left + index * step;
          return (
            <text key={`${point.day}-label`} x={x} y={height - 6} textAnchor="middle" className="fill-[#9494a1]" fontSize="10">
              {dayLabel(point.day)}
            </text>
          );
        })}
      </svg>

      {active ? (
        <div className="pointer-events-none absolute right-3 top-2 rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-[11.5px] shadow-sm">
          <span className="font-medium text-ink">{active.total}</span> interactions
          {active.failed > 0 ? <span className="text-danger"> · {active.failed} failed</span> : null}
          <div className="text-[10.5px] text-subtle">{dayLabel(active.day)}</div>
        </div>
      ) : null}
    </div>
  );
}

/** Success/failure donut with the real ratio in the middle. */
export function SuccessDonut({ success, failed }: { success: number; failed: number }) {
  const total = success + failed;
  const rate = total === 0 ? 0 : success / total;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dash = circumference * rate;

  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 120 120" className="h-[120px] w-[120px]" role="img" aria-label={`Success rate ${Math.round(rate * 100)} percent`}>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#eeede8" strokeWidth="11" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="#15803d"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform="rotate(-90 60 60)"
          style={{ transition: 'stroke-dasharray 400ms cubic-bezier(0.2,0.8,0.2,1)' }}
        />
        <text x="60" y="58" textAnchor="middle" className="fill-[#14141a]" fontSize="21" fontWeight="600">
          {Math.round(rate * 100)}%
        </text>
        <text x="60" y="74" textAnchor="middle" className="fill-[#9494a1]" fontSize="9.5">
          success
        </text>
      </svg>
      <dl className="space-y-2 text-[12.5px]">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-ok" aria-hidden />
          <dt className="text-muted">Successful</dt>
          <dd className="font-medium text-ink">{success}</dd>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-danger" aria-hidden />
          <dt className="text-muted">Failed</dt>
          <dd className="font-medium text-ink">{failed}</dd>
        </div>
        <div className="flex items-center gap-2 border-t border-line pt-2">
          <dt className="text-muted">Total</dt>
          <dd className="font-medium text-ink">{total}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Horizontal composition bars for role split. */
export function RoleSplit({
  students,
  teachers,
  admins,
}: {
  students: number;
  teachers: number;
  admins: number;
}) {
  const total = Math.max(1, students + teachers + admins);
  const rows = [
    { label: 'Students', value: students, color: 'bg-[#4f46e5]' },
    { label: 'Teachers', value: teachers, color: 'bg-[#0f766e]' },
    { label: 'Admins', value: admins, color: 'bg-[#b45309]' },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="text-muted">{row.label}</span>
            <span className="font-medium text-ink">{row.value}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div
              className={`h-full rounded-full ${row.color} transition-[width] duration-500`}
              style={{ width: `${(row.value / total) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
