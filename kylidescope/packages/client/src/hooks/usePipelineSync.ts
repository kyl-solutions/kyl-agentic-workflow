import { useEffect, useRef } from 'react';
import { useRackStore } from '@/store/rack';
import { usePipelineStore } from '@/store/pipeline';
import { useAgentStore } from '@/store/agent';

export function usePipelineSync() {
  const modules = useRackStore(s => s.modules);
  const cables = useRackStore(s => s.cables);
  const syncFromRack = usePipelineStore(s => s.syncFromRack);
  const pipelineNodes = usePipelineStore(s => s.pipelineNodes);
  const logPipelineChange = useAgentStore(s => s.logPipelineChange);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Sync rack state to pipeline whenever modules or cables change
  useEffect(() => {
    syncFromRack(modules, cables);
  }, [modules, cables, syncFromRack]);

  // Debounced agent log on pipeline changes
  useEffect(() => {
    if (pipelineNodes.length === 0) return;

    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      logPipelineChange(pipelineNodes);
    }, 800);

    return () => clearTimeout(timerRef.current);
  }, [pipelineNodes, logPipelineChange]);
}
