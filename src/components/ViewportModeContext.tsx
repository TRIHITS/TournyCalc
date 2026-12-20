import { createContext, useContext } from 'react';
import { ViewportMode } from '../utils/viewportMode';

export interface ViewportModeContextValue {
  viewportMode: ViewportMode;
  isMobileMode: boolean;
  setViewportMode: (mode: ViewportMode) => void;
}

export const ViewportModeContext = createContext<ViewportModeContextValue>({
  viewportMode: 'desktop',
  isMobileMode: false,
  setViewportMode: () => {},
});

export function useViewportMode(): ViewportModeContextValue {
  return useContext(ViewportModeContext);
}
