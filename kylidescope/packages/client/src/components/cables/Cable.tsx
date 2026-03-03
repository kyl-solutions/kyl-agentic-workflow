import { SIGNAL_COLORS } from '@/lib/colors';
import { cablePath } from '@/lib/catenary';
import type { SignalType } from '@/types/rack';
import type { WireState } from '@/types/machine';

interface Props {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  signalType: SignalType;
  isHovered?: boolean;
  state?: WireState;
}

export function Cable({ x1, y1, x2, y2, signalType, isHovered, state = 'idle' }: Props) {
  const color = SIGNAL_COLORS[signalType];
  const d = cablePath(x1, y1, x2, y2);

  const isAnimated = state !== 'idle';
  const glowing = isHovered || isAnimated;

  // Defaults (idle)
  let mainWidth = 3;
  let mainOpacity = 0.7;
  let mainFilter: string | undefined;
  let mainTransition: string | undefined;
  let hlStroke = `${color}40`;
  let hlWidth = 1;
  let hlDasharray: string | undefined;
  let hlStyle: React.CSSProperties = {};

  switch (state) {
    case 'active':
      mainWidth = 3.5;
      mainOpacity = 0.85;
      mainFilter = `drop-shadow(0 0 6px ${color}80)`;
      hlStroke = color;
      hlWidth = 1.5;
      hlStyle = { animation: 'cyber-pulse 2s ease-in-out infinite' };
      break;

    case 'streaming':
      mainWidth = 4;
      mainOpacity = 1.0;
      mainFilter = `drop-shadow(0 0 10px ${color})`;
      hlStroke = color;
      hlWidth = 2;
      hlDasharray = '6 8';
      hlStyle = { animation: 'dash-flow 0.4s linear infinite' };
      break;

    case 'complete':
      mainWidth = 4;
      mainOpacity = 1.0;
      mainFilter = `drop-shadow(0 0 14px ${color})`;
      mainTransition = 'opacity 0.8s ease-out, filter 0.8s ease-out';
      hlStroke = color;
      hlWidth = 2;
      break;
  }

  // Hover override for idle cables
  if (isHovered && state === 'idle') {
    mainWidth = 4;
    mainOpacity = 1;
    mainFilter = `drop-shadow(0 0 8px ${color})`;
  }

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
        strokeWidth={mainWidth}
        strokeLinecap="round"
        style={{
          filter: mainFilter,
          opacity: mainOpacity,
          transition: mainTransition,
        }}
      />
      {/* Highlight / animated layer */}
      <path
        d={d}
        fill="none"
        stroke={hlStroke}
        strokeWidth={hlWidth}
        strokeLinecap="round"
        strokeDasharray={hlDasharray}
        style={hlStyle}
      />
    </g>
  );
}
