import { useCallback } from 'react';
import type { Port } from '@/types/rack';
import { useInfraStore } from '@/store/infrastructure';
import { SIGNAL_COLORS } from '@/lib/colors';

interface Props {
  port: Port;
}

export function InfraJack({ port }: Props) {
  const { pendingPortId, startWire, completeWire, cancelWire, getPort, wires, removeWire } = useInfraStore();

  const color = SIGNAL_COLORS[port.signalType];
  const isPending = pendingPortId === port.id;
  const hasPending = !!pendingPortId;

  const pendingPort = hasPending ? getPort(pendingPortId!) : null;
  const isValidTarget = hasPending && pendingPort
    && pendingPort.direction !== port.direction
    && pendingPort.moduleId !== port.moduleId;

  // Find the wire connected to this port (if any)
  const connectedWire = port.connected
    ? wires.find(w => w.fromPortId === port.id || w.toPortId === port.id)
    : null;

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

  const handleDisconnect = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (connectedWire) removeWire(connectedWire.id);
  }, [connectedWire, removeWire]);

  return (
    <div className="group flex items-center gap-1.5">
      <div
        onClick={handleClick}
        data-port-id={port.id}
        className={`w-4 h-4 rounded-full cursor-pointer transition-all shrink-0 ${
          isPending ? 'scale-125' : ''
        } ${isValidTarget ? 'scale-110' : ''}`}
        style={{
          background: port.connected
            ? `radial-gradient(circle, ${color} 35%, ${color}60 55%, #040A08 70%)`
            : `radial-gradient(circle, #0A1410 35%, #061210 55%, ${color}40 90%)`,
          boxShadow: isPending
            ? `0 0 10px ${color}, 0 0 3px ${color}`
            : isValidTarget
              ? `0 0 6px ${color}80`
              : `inset 0 1px 2px rgba(0,0,0,0.8), 0 0 0 1px ${color}50`,
        }}
        title={`${port.label} (${port.direction} / ${port.signalType})`}
      />
      <span className="text-[8px] font-mono text-signal-data/35 truncate">
        {port.label}
      </span>
      {connectedWire && (
        <button
          onClick={handleDisconnect}
          className="opacity-0 group-hover:opacity-100 text-[9px] font-mono text-signal-error/40 hover:text-signal-error/80 transition-opacity shrink-0 leading-none"
          title="Disconnect wire"
        >
          ×
        </button>
      )}
    </div>
  );
}
