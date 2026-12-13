import React, { useEffect, useRef, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { compressTeamLogo } from '../utils/imageUtils';

interface SquadLogoBadgeProps {
  name: string;
  tag?: string;
  slot?: number;
  logoDataUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  editable?: boolean;
  onLogoChange?: (dataUrl: string) => void;
  onError?: (message: string) => void;
}

const SIZE_CLASSES: Record<NonNullable<SquadLogoBadgeProps['size']>, string> = {
  xs: 'h-6 w-6 rounded-md text-[10px]',
  sm: 'h-8 w-8 rounded-lg text-xs',
  md: 'h-9 w-9 rounded-lg text-xs',
  lg: 'h-11 w-11 rounded-xl text-sm',
};

export const SquadLogoBadge: React.FC<SquadLogoBadgeProps> = ({
  name,
  tag,
  slot,
  logoDataUrl,
  size = 'sm',
  editable = false,
  onLogoChange,
  onError,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoDataUrl]);

  const initials = (tag || name || (slot ? `S${slot}` : 'FF'))
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 2)
    .toUpperCase();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onLogoChange) return;
    try {
      const compressed = await compressTeamLogo(file);
      onLogoChange(compressed);
    } catch (err) {
      onError?.(
        err instanceof Error
          ? err.message
          : 'Could not read image. Try a PNG or JPG.'
      );
    }
  };

  const hasValidImage = Boolean(logoDataUrl) && !imgFailed;

  const content = hasValidImage ? (
    <img
      src={logoDataUrl}
      alt={`${name} logo`}
      onError={() => setImgFailed(true)}
      className="h-full w-full object-contain p-0.5"
    />
  ) : (
    <span className="font-mono-num font-bold tracking-tight text-amber-400">
      {editable ? <Plus className="h-3.5 w-3.5" /> : initials || 'FF'}
    </span>
  );

  if (!editable || !onLogoChange) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-amber-500/35 bg-[#1B2232] flex items-center justify-center ${SIZE_CLASSES[size]}`}
      >
        {content}
      </div>
    );
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
        title={`Change logo for ${name}`}
        aria-label={`Change logo for ${name}`}
        className={`group relative shrink-0 overflow-hidden border ${
          logoDataUrl
            ? 'border-amber-500/45 bg-[#1B2232]'
            : 'border-dashed border-amber-500/50 bg-[#0B0E14]'
        } flex items-center justify-center transition-colors hover:border-amber-400 ${SIZE_CLASSES[size]}`}
      >
        {content}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/70 text-white opacity-0 transition-opacity group-hover:opacity-100">
          <Pencil className="h-3.5 w-3.5" />
        </span>
      </button>
    </>
  );
};
