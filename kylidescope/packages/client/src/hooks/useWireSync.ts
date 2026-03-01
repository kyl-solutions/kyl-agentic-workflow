import { useEffect, useRef } from 'react';
import { useInfraStore } from '@/store/infrastructure';
import { saveWires, getConfig } from '@/lib/api';

/**
 * Syncs wire state with the backend:
 * - On mount: loads persisted wires from server
 * - On wire change: debounced save to server
 */
export function useWireSync() {
  const wires = useInfraStore(s => s.wires);
  const hydrateWires = useInfraStore(s => s.hydrateWires);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isHydratedRef = useRef(false);

  // Load persisted wires on mount
  useEffect(() => {
    getConfig()
      .then(config => {
        if (config.wires?.length > 0 && hydrateWires) {
          hydrateWires(config.wires);
        }
        isHydratedRef.current = true;
      })
      .catch(() => {
        isHydratedRef.current = true;
      });
  }, [hydrateWires]);

  // Save wires on change (debounced)
  useEffect(() => {
    if (!isHydratedRef.current) return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveWires(wires.map(w => ({
        id: w.id,
        fromPortId: w.fromPortId,
        toPortId: w.toPortId,
        signalType: w.signalType,
      }))).catch(() => {
        // Silent — don't interrupt UI for persistence failures
      });
    }, 500);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [wires]);
}
