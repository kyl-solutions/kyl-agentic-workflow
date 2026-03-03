import type { SignalType } from '@/types/rack';

export const SIGNAL_COLORS: Record<SignalType, string> = {
  data: '#66E0A0',
  control: '#4AE88F',
  error: '#FF6B6B',
  trigger: '#3DFFA0',
};

export const SIGNAL_LABELS: Record<SignalType, string> = {
  data: 'Data',
  control: 'Control',
  error: 'Error',
  trigger: 'Trigger',
};
