import { useCallback, useRef } from 'react';
import type { Port } from '@/types/rack';
import { useRackStore } from '@/store/rack';
import { SIGNAL_COLORS } from '@/lib/colors';

interface Props {
  port: Port;
}

export function Jack({ port }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const { pendingConnectionPortId, startConnection, completeConnection, cancelConnection } = useRackStore();

  const color = SIGNAL_COLORS[port.signalType];
  const isPending = pendingConnectionPortId === port.id;
  const hasPendingConnection = !!pendingConnectionPortId;

  // Is this a valid target for the pending connection?
  const pendingPort = hasPendingConnection
    ? useRackStore.getState().getPort(pendingConnectionPortId!)
    : null;
  const isValidTarget = hasPendingConnection && pendingPort
    && pendingPort.direction !== port.direction
    && pendingPort.moduleId !== port.moduleId;

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();

    if (!hasPendingConnection) {
      startConnection(port.id);
    } else if (isPending) {
      cancelConnection();
    } else {
      completeConnection(port.id);
    }
  }, [port.id, hasPendingConnection, isPending, startConnection, completeConnection, cancelConnection]);

  return (
    <div className="flex items-center gap-2">
      <span className="text-[8px] font-mono text-signal-data/40 w-8 text-right truncate">
        {port.label}
      </span>
      <div
        ref={ref}
        onClick={handleClick}
        data-port-id={port.id}
        className={`w-5 h-5 rounded-full cursor-pointer transition-all relative ${
          isPending ? 'scale-125' : ''
        } ${isValidTarget ? 'scale-110' : ''}`}
        style={{
          background: port.connected
            ? `radial-gradient(circle, ${color} 40%, ${color}60 60%, #040A08 70%)`
            : `radial-gradient(circle, #0A1410 40%, #061210 60%, ${color}40 90%)`,
          boxShadow: isPending
            ? `0 0 12px ${color}, 0 0 4px ${color}`
            : isValidTarget
              ? `0 0 8px ${color}80`
              : `inset 0 1px 3px rgba(0,0,0,0.8), 0 0 0 1.5px ${color}60`,
        }}
        title={`${port.label} (${port.direction} / ${port.signalType})`}
      >
        {/* Inner ring */}
        <div
          className="absolute inset-[3px] rounded-full"
          style={{
            border: `1px solid ${color}40`,
          }}
        />
      </div>
    </div>
  );
}
