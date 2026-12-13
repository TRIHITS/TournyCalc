import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-md items-center gap-2 rounded-lg border border-amber-400/40 bg-[#121722]/95 px-3.5 py-2 text-xs font-medium text-amber-300 shadow-xl backdrop-blur-sm"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
      <span className="truncate">Offline Mode — Local & cached data active</span>
    </div>
  );
};
