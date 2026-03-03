import { useEffect, useState, useCallback, type RefObject } from 'react';
import { useInfraStore } from '@/store/infrastructure';
import { useAgentStore } from '@/store/agent';
import { Cable } from './Cable';

interface Props {
  containerRef: RefObject<HTMLDivElement | null>;
  isFlipping?: boolean;
}

export function InfraCableCanvas({ containerRef, isFlipping }: Props) {
  const wires = useInfraStore(s => s.wires);
  const machines = useInfraStore(s => s.machines);
  const models = useInfraStore(s => s.models);
  const wireStates = useAgentStore(s => s.wireStates);
  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(new Map());

  const recalc = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scrollLeft = containerRef.current.scrollLeft;
    const scrollTop = containerRef.current.scrollTop;
    const map = new Map<string, { x: number; y: number }>();

    // Only query ports inside back-face elements to avoid mirrored front-face positions
    containerRef.current.querySelectorAll('[data-face="back"] [data-port-id]').forEach(el => {
      const id = el.getAttribute('data-port-id');
      if (!id) return;
      const r = el.getBoundingClientRect();
      map.set(id, {
        x: r.left + r.width / 2 - rect.left + scrollLeft,
        y: r.top + r.height / 2 - rect.top + scrollTop,
      });
    });

    setPositions(map);
  }, [containerRef]);

  useEffect(() => {
    recalc();
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(recalc);
    obs.observe(el);
    el.addEventListener('scroll', recalc);
    // Layout settling
    const t1 = setTimeout(recalc, 100);
    // Post-flip animation settling
    const t2 = setTimeout(recalc, 1100);
    return () => {
      obs.disconnect();
      el.removeEventListener('scroll', recalc);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [containerRef, recalc, machines, models, wires]);

  return (
    <svg
      className={`absolute inset-0 pointer-events-none z-10 cable-canvas-enter ${!isFlipping ? 'visible' : ''}`}
      style={{ width: '100%', height: '100%' }}
    >
      {wires.map(wire => {
        const from = positions.get(wire.fromPortId);
        const to = positions.get(wire.toPortId);
        if (!from || !to) return null;
        return (
          <Cable
            key={wire.id}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            signalType={wire.signalType}
            state={wireStates[wire.id] || 'idle'}
          />
        );
      })}
    </svg>
  );
}
