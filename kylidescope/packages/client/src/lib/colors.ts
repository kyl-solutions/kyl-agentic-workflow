import type { SignalType } from '@/types/rack';

export const SIGNAL_COLORS: Record<SignalType, string> = {
  data: '#22c55e',
  control: '#f59e0b',
  error: '#ef4444',
  trigger: '#3b82f6',
};

export const SIGNAL_LABELS: Record<SignalType, string> = {
  data: 'Data',
  control: 'Control',
  error: 'Error',
  trigger: 'Trigger',
};
