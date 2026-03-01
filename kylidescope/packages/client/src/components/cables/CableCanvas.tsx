import { useEffect, useState, useCallback, type RefObject } from 'react';
import { useRackStore } from '@/store/rack';
import { Cable } from './Cable';

interface Props {
  rackRef: RefObject<HTMLDivElement | null>;
}

interface PortPosition {
  portId: string;
  x: number;
  y: number;
}

export function CableCanvas({ rackRef }: Props) {
  const cables = useRackStore(s => s.cables);
  const modules = useRackStore(s => s.modules);
  const [positions, setPositions] = useState<Map<string, PortPosition>>(new Map());

  const recalcPositions = useCallback(() => {
    if (!rackRef.current) return;

    const rackRect = rackRef.current.getBoundingClientRect();
    const scrollTop = rackRef.current.scrollTop;
    const newPositions = new Map<string, PortPosition>();

    const jackElements = rackRef.current.querySelectorAll('[data-port-id]');
    jackElements.forEach(el => {
      const portId = el.getAttribute('data-port-id');
      if (!portId) return;
      const rect = el.getBoundingClientRect();
      newPositions.set(portId, {
        portId,
        x: rect.left + rect.width / 2 - rackRect.left,
        y: rect.top + rect.height / 2 - rackRect.top + scrollTop,
      });
    });

    setPositions(newPositions);
  }, [rackRef]);

  useEffect(() => {
    recalcPositions();
    // Recalc on scroll or resize
    const rack = rackRef.current;
    if (!rack) return;

    const observer = new ResizeObserver(recalcPositions);
    observer.observe(rack);
    rack.addEventListener('scroll', recalcPositions);

    return () => {
      observer.disconnect();
      rack.removeEventListener('scroll', recalcPositions);
    };
  }, [rackRef, recalcPositions, modules, cables]);

  return (
    <svg
      className="absolute inset-0 pointer-events-none z-10"
      style={{ width: '100%', height: '100%' }}
    >
      {cables.map(cable => {
        const from = positions.get(cable.fromPortId);
        const to = positions.get(cable.toPortId);
        if (!from || !to) return null;

        return (
          <Cable
            key={cable.id}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            signalType={cable.signalType}
          />
        );
      })}
    </svg>
  );
}
