import { SIGNAL_COLORS } from '@/lib/colors';
import { cablePath } from '@/lib/catenary';
import type { SignalType } from '@/types/rack';

interface Props {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  signalType: SignalType;
  isHovered?: boolean;
  isActive?: boolean;
}

export function Cable({ x1, y1, x2, y2, signalType, isHovered, isActive }: Props) {
  const color = SIGNAL_COLORS[signalType];
  const d = cablePath(x1, y1, x2, y2);
  const glowing = isHovered || isActive;

  return (
    <g>
      {/* Shadow */}
      <path
        d={d}
        fill="none"
        stroke="rgba(0,0,0,0.3)"
        strokeWidth={glowing ? 6 : 4}
        strokeLinecap="round"
      />
      {/* Main cable */}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={glowing ? 4 : 3}
        strokeLinecap="round"
        style={{
          filter: glowing ? `drop-shadow(0 0 8px ${color})` : undefined,
          opacity: glowing ? 1 : 0.7,
        }}
      />
      {/* Highlight / animated dash when active */}
      <path
        d={d}
        fill="none"
        stroke={isActive ? color : `${color}40`}
        strokeWidth={isActive ? 2 : 1}
        strokeLinecap="round"
        strokeDasharray={isActive ? '6 8' : '0'}
        style={isActive ? { animation: 'dash-flow 0.6s linear infinite' } : undefined}
      />
    </g>
  );
}
