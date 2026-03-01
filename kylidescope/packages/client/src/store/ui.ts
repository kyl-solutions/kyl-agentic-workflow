import { create } from 'zustand';

type RightPanelTab = 'inspector' | 'plugins' | 'agent';

interface UIState {
  leftPanelOpen: boolean;
  rightPanelTab: RightPanelTab;
  pipelineInput: string;

  toggleLeftPanel: () => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  setPipelineInput: (value: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  leftPanelOpen: true,
  rightPanelTab: 'inspector',
  pipelineInput: 'hello world',

  toggleLeftPanel: () => set(state => ({ leftPanelOpen: !state.leftPanelOpen })),
  setRightPanelTab: (tab) => set({ rightPanelTab: tab }),
  setPipelineInput: (value) => set({ pipelineInput: value }),
}));
