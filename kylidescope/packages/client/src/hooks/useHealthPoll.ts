import { useEffect, useRef } from 'react';
import { useInfraStore } from '@/store/infrastructure';
import { getModelHealth, getMachineHealth } from '@/lib/api';

const POLL_INTERVAL = 15000; // 15 seconds

/**
 * Polls model and machine health every 15s.
 * Updates LED indicators on front panels.
 */
export function useHealthPoll() {
  const updateMachineStatus = useInfraStore(s => s.updateMachineStatus);
  const updateModelHealth = useInfraStore(s => s.updateModelHealth);
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    const poll = async () => {
      try {
        const [modelHealth, machineHealth] = await Promise.all([
          getModelHealth(),
          getMachineHealth(),
        ]);

        if (updateMachineStatus) {
          for (const [id, online] of Object.entries(machineHealth)) {
            updateMachineStatus(id, online ? 'online' : 'offline');
          }
        }

        if (updateModelHealth) {
          updateModelHealth(modelHealth);
        }
      } catch {
        // Silent — health polling is best-effort
      }
    };

    // Initial poll
    poll();

    // Start interval
    timerRef.current = setInterval(poll, POLL_INTERVAL);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [updateMachineStatus, updateModelHealth]);
}
