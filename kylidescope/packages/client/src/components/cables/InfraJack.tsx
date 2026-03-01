import { useCallback } from 'react';
import type { Port } from '@/types/rack';
import { useInfraStore } from '@/store/infrastructure';
import { SIGNAL_COLORS } from '@/lib/colors';

interface Props {
  port: Port;
}

export function InfraJack({ port }: Props) {
  const { pendingPortId, startWire, completeWire, cancelWire, getPort } = useInfraStore();

  const color = SIGNAL_COLORS[port.signalType];
  const isPending = pendingPortId === port.id;
  const hasPending = !!pendingPortId;

  const pendingPort = hasPending ? getPort(pendingPortId!) : null;
  const isValidTarget = hasPending && pendingPort
    && pendingPort.direction !== port.direction
    && pendingPort.moduleId !== port.moduleId;

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasPending) {
      startWire(port.id);
    } else if (isPending) {
      cancelWire();
    } else {
      completeWire(port.id);
    }
  }, [port.id, hasPending, isPending, startWire, completeWire, cancelWire]);

  return (
    <div className="flex items-center gap-1.5">
      <div
        onClick={handleClick}
        data-port-id={port.id}
        className={`w-4 h-4 rounded-full cursor-pointer transition-all shrink-0 ${
          isPending ? 'scale-125' : ''
        } ${isValidTarget ? 'scale-110' : ''}`}
        style={{
          background: port.connected
            ? `radial-gradient(circle, ${color} 35%, ${color}60 55%, #111 70%)`
            : `radial-gradient(circle, #1a1a1a 35%, #111 55%, ${color}40 90%)`,
          boxShadow: isPending
            ? `0 0 10px ${color}, 0 0 3px ${color}`
            : isValidTarget
              ? `0 0 6px ${color}80`
              : `inset 0 1px 2px rgba(0,0,0,0.8), 0 0 0 1px ${color}50`,
        }}
        title={`${port.label} (${port.direction} / ${port.signalType})`}
      />
      <span className="text-[8px] font-mono text-white/40 truncate">
        {port.label}
      </span>
    </div>
  );
}
