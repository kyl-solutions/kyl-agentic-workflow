import { useEffect, useState, useCallback, type RefObject } from 'react';
import { useInfraStore } from '@/store/infrastructure';
import { useAgentStore } from '@/store/agent';
import { Cable } from './Cable';

interface Props {
  containerRef: RefObject<HTMLDivElement | null>;
}

export function InfraCableCanvas({ containerRef }: Props) {
  const wires = useInfraStore(s => s.wires);
  const machines = useInfraStore(s => s.machines);
  const models = useInfraStore(s => s.models);
  const activeWireId = useAgentStore(s => s.activeWireId);
  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(new Map());

  const recalc = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scrollLeft = containerRef.current.scrollLeft;
    const scrollTop = containerRef.current.scrollTop;
    const map = new Map<string, { x: number; y: number }>();

    containerRef.current.querySelectorAll('[data-port-id]').forEach(el => {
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
    // Also recalc after a short delay for layout settling
    const t = setTimeout(recalc, 100);
    return () => { obs.disconnect(); el.removeEventListener('scroll', recalc); clearTimeout(t); };
  }, [containerRef, recalc, machines, models, wires]);

  return (
    <svg className="absolute inset-0 pointer-events-none z-10" style={{ width: '100%', height: '100%' }}>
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
            isActive={wire.id === activeWireId}
          />
        );
      })}
    </svg>
  );
}
