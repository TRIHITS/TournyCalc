import React from 'react';

interface BroadcastPixelFxLayersProps {
  fxVines: boolean;
  fxDragon: boolean;
  fxCyber: boolean;
  fxRetro: boolean;
  auraColor: string;
  petalTint: string;
}

/**
 * Hand-crafted pixel-art serpentine Celestial Wish Dragon facing LEFT.
 * Uses crisp integer rects on a 96x40 pixel grid (rendered with shapeRendering="crispEdges").
 * Gold & Emerald Green palette (#ffd700, #f59e0b, #10b981, #047857).
 */
const PixelCelestialDragonSvg: React.FC<{
  className?: string;
  mirrored?: boolean;
}> = ({ className = '', mirrored = false }) => (
  <svg
    viewBox="0 0 96 40"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className={className}
    style={mirrored ? { transform: 'scaleX(-1)' } : undefined}
  >
    {/* Tail curl & golden tip (far right) */}
    <rect x="86" y="18" width="6" height="4" fill="#047857" />
    <rect x="88" y="14" width="6" height="4" fill="#10b981" />
    <rect x="84" y="12" width="4" height="2" fill="#ffd700" />
    <rect x="90" y="10" width="4" height="4" fill="#f59e0b" />
    <rect x="92" y="8" width="2" height="2" fill="#fef08a" />

    {/* S-curve serpentine body — rear arch */}
    <rect x="68" y="20" width="20" height="8" fill="#047857" />
    <rect x="66" y="22" width="22" height="6" fill="#065f46" />
    <rect x="70" y="18" width="16" height="4" fill="#10b981" />
    <rect x="72" y="16" width="12" height="2" fill="#34d399" />
    {/* Dorsal gold fin spikes */}
    <rect x="74" y="12" width="2" height="4" fill="#ffd700" />
    <rect x="78" y="10" width="2" height="6" fill="#f59e0b" />
    <rect x="82" y="13" width="2" height="3" fill="#ffd700" />
    {/* Belly plates */}
    <rect x="68" y="26" width="18" height="3" fill="#f59e0b" />
    <rect x="70" y="28" width="14" height="2" fill="#ffd700" />
    {/* Rear claw leg */}
    <rect x="74" y="29" width="4" height="5" fill="#047857" />
    <rect x="72" y="34" width="6" height="2" fill="#ffd700" />
    <rect x="70" y="35" width="2" height="2" fill="#fef08a" />

    {/* Mid coil rising crest */}
    <rect x="44" y="14" width="26" height="10" fill="#047857" />
    <rect x="46" y="12" width="22" height="6" fill="#10b981" />
    <rect x="50" y="10" width="14" height="3" fill="#34d399" />
    {/* Gold scale highlights */}
    <rect x="50" y="16" width="3" height="2" fill="#ffd700" />
    <rect x="56" y="18" width="3" height="2" fill="#ffd700" />
    <rect x="62" y="16" width="3" height="2" fill="#f59e0b" />
    {/* Mid dorsal mane */}
    <rect x="48" y="6" width="2" height="6" fill="#f59e0b" />
    <rect x="52" y="4" width="3" height="6" fill="#ffd700" />
    <rect x="57" y="6" width="2" height="4" fill="#f59e0b" />
    <rect x="61" y="8" width="2" height="4" fill="#ffd700" />
    {/* Mid belly plates */}
    <rect x="46" y="22" width="22" height="3" fill="#f59e0b" />
    <rect x="48" y="24" width="18" height="2" fill="#ffd700" />

    {/* Neck dropping down to head */}
    <rect x="28" y="16" width="20" height="12" fill="#047857" />
    <rect x="30" y="14" width="18" height="6" fill="#10b981" />
    <rect x="34" y="12" width="12" height="3" fill="#34d399" />
    <rect x="30" y="26" width="18" height="3" fill="#f59e0b" />
    <rect x="32" y="28" width="14" height="2" fill="#ffd700" />
    {/* Neck scale gems */}
    <rect x="36" y="18" width="3" height="2" fill="#ffd700" />
    <rect x="42" y="20" width="3" height="2" fill="#f59e0b" />
    {/* Front claw leg */}
    <rect x="40" y="29" width="4" height="6" fill="#047857" />
    <rect x="36" y="34" width="6" height="2" fill="#ffd700" />
    <rect x="34" y="35" width="2" height="2" fill="#fef08a" />

    {/* Golden swept antlers / horns */}
    <rect x="26" y="6" width="4" height="4" fill="#ffd700" />
    <rect x="30" y="4" width="4" height="4" fill="#f59e0b" />
    <rect x="34" y="2" width="4" height="3" fill="#ffd700" />
    <rect x="38" y="0" width="2" height="2" fill="#fef08a" />
    <rect x="22" y="8" width="4" height="4" fill="#b45309" />
    <rect x="20" y="10" width="4" height="4" fill="#f59e0b" />

    {/* Emerald mane ruff */}
    <rect x="26" y="10" width="6" height="6" fill="#10b981" />
    <rect x="28" y="8" width="4" height="4" fill="#34d399" />
    <rect x="30" y="10" width="2" height="2" fill="#ffd700" />

    {/* Head block (facing LEFT) */}
    <rect x="10" y="14" width="20" height="10" fill="#10b981" />
    <rect x="12" y="12" width="16" height="4" fill="#34d399" />
    <rect x="14" y="10" width="12" height="2" fill="#ffd700" />
    <rect x="8" y="16" width="10" height="6" fill="#047857" />
    {/* Upper snout ridge */}
    <rect x="4" y="16" width="8" height="4" fill="#10b981" />
    <rect x="2" y="17" width="4" height="3" fill="#f59e0b" />
    {/* Open roaring lower jaw */}
    <rect x="6" y="24" width="14" height="4" fill="#047857" />
    <rect x="8" y="26" width="12" height="2" fill="#f59e0b" />
    <rect x="6" y="23" width="2" height="2" fill="#fef08a" />
    <rect x="10" y="23" width="2" height="1" fill="#fef08a" />
    {/* Fiery inner mouth */}
    <rect x="4" y="20" width="8" height="4" fill="#ff4500" />
    <rect x="6" y="21" width="4" height="2" fill="#ffd700" />

    {/* Glowing eye */}
    <rect x="16" y="15" width="4" height="3" fill="#fef08a" />
    <rect x="17" y="15" width="2" height="3" fill="#ff4500" />
    <rect x="16" y="15" width="1" height="1" fill="#ffffff" />

    {/* Flowing golden whiskers */}
    <rect x="2" y="14" width="4" height="1" fill="#ffd700" />
    <rect x="0" y="12" width="2" height="2" fill="#f59e0b" />
    <rect x="10" y="28" width="2" height="4" fill="#ffd700" />
    <rect x="8" y="32" width="2" height="3" fill="#f59e0b" />
    <rect x="14" y="28" width="2" height="3" fill="#ffd700" />
  </svg>
);

const PixelFireBreath: React.FC<{ direction: 'left' | 'right' }> = ({
  direction,
}) => {
  const isLeft = direction === 'left';
  return (
    <div
      className={`tc-dragon-breath pointer-events-none flex items-center ${
        isLeft ? 'flex-row-reverse' : 'flex-row'
      }`}
      aria-hidden="true"
    >
      {/* Core orange-gold pixel flames */}
      <svg
        viewBox="0 0 120 26"
        shapeRendering="crispEdges"
        className="h-[34px] w-[190px] shrink-0 overflow-visible"
        style={isLeft ? { transform: 'scaleX(-1)' } : undefined}
      >
        <g className="tc-pixel-flame-a">
          <rect x="0" y="10" width="16" height="6" fill="#ffd700" />
          <rect x="8" y="8" width="18" height="10" fill="#ff9900" />
          <rect x="18" y="6" width="20" height="14" fill="#ff4500" />
          <rect x="14" y="10" width="18" height="6" fill="#ffd700" />
          <rect x="30" y="8" width="20" height="10" fill="#ff9900" />
          <rect x="38" y="4" width="10" height="6" fill="#ff4500" />
          <rect x="44" y="10" width="18" height="8" fill="#ff4500" />
          <rect x="56" y="12" width="14" height="6" fill="#ff9900" />
          <rect x="66" y="14" width="10" height="4" fill="#ff4500" />
          <rect x="2" y="11" width="8" height="4" fill="#fef08a" />
        </g>
        <g className="tc-pixel-flame-b">
          <rect x="24" y="3" width="4" height="4" fill="#ffd700" />
          <rect x="48" y="2" width="5" height="5" fill="#ff9900" />
          <rect x="62" y="6" width="4" height="4" fill="#ffd700" />
          <rect x="78" y="10" width="6" height="4" fill="#ff4500" />
          <rect x="88" y="12" width="4" height="4" fill="#ff9900" />
          <rect x="96" y="8" width="4" height="4" fill="#ffd700" />
          <rect x="108" y="13" width="4" height="4" fill="#ff4500" />
        </g>
      </svg>

      {/* Rising grey pixel smoke puffs extending horizontally */}
      <div className="relative h-[38px] w-[150px] shrink-0 overflow-visible">
        {[
          { delay: '0s', top: 14, size: 10, color: '#94a3b8' },
          { delay: '0.45s', top: 10, size: 12, color: '#64748b' },
          { delay: '0.9s', top: 16, size: 10, color: '#475569' },
          { delay: '1.35s', top: 8, size: 14, color: '#64748b' },
          { delay: '1.8s', top: 12, size: 9, color: '#94a3b8' },
        ].map((puff, idx) => (
          <span
            key={idx}
            className={`absolute block ${
              isLeft ? 'tc-pixel-smoke-left' : 'tc-pixel-smoke-right'
            }`}
            style={{
              width: puff.size,
              height: puff.size,
              top: puff.top,
              [isLeft ? 'right' : 'left']: idx * 24,
              backgroundColor: puff.color,
              animationDelay: puff.delay,
              boxShadow: `${puff.size * 0.6}px -${puff.size * 0.4}px 0 #334155`,
            }}
          />
        ))}
      </div>
    </div>
  );
};

const PixelVineStripHorizontal: React.FC<{ edge: 'top' | 'bottom' }> = ({
  edge,
}) => {
  const isTop = edge === 'top';
  return (
    <svg
      viewBox="0 0 1920 26"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`pointer-events-none absolute left-0 right-0 h-[26px] w-full ${
        isTop ? 'top-0' : 'bottom-0 scale-y-[-1]'
      }`}
    >
      {/* Static dark emerald creeping vines — strictly ZERO aura/drop-shadow */}
      <g>
        {Array.from({ length: 16 }).map((_, i) => {
          const x = i * 120;
          const flowerColor = i % 3 === 0 ? 'var(--flower-tint)' : i % 3 === 1 ? '#fde047' : '#a7f3d0';
          return (
            <g key={i} transform={`translate(${x}, 0)`}>
              {/* Vine backbone */}
              <rect x="0" y="2" width="120" height="4" fill="#064e3b" />
              <rect x="10" y="4" width="38" height="4" fill="#047857" />
              <rect x="52" y="2" width="44" height="4" fill="#065f46" />
              <rect x="88" y="4" width="32" height="4" fill="#047857" />
              {/* Hanging pixel tendrils */}
              <rect x="24" y="6" width="4" height="8" fill="#064e3b" />
              <rect x="28" y="10" width="6" height="4" fill="#10b981" />
              <rect x="74" y="6" width="4" height="12" fill="#047857" />
              <rect x="70" y="12" width="4" height="4" fill="#059669" />
              <rect x="78" y="14" width="4" height="4" fill="#10b981" />
              <rect x="104" y="6" width="4" height="6" fill="#065f46" />
              {/* Small emerald pixel leaves */}
              <rect x="6" y="6" width="6" height="4" fill="#059669" />
              <rect x="44" y="6" width="8" height="4" fill="#10b981" />
              <rect x="84" y="8" width="6" height="4" fill="#047857" />
              {/* Tiny static blooming pixel flower */}
              {i % 2 === 0 && (
                <g transform="translate(56, 7)">
                  <rect x="2" y="0" width="4" height="4" fill={flowerColor} />
                  <rect x="0" y="2" width="8" height="4" fill={flowerColor} />
                  <rect x="2" y="6" width="4" height="4" fill={flowerColor} />
                  <rect x="3" y="3" width="2" height="2" fill="#fef9c3" />
                </g>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
};

const PixelVineStripVertical: React.FC<{ side: 'left' | 'right' }> = ({
  side,
}) => {
  const isLeft = side === 'left';
  return (
    <svg
      viewBox="0 0 24 1080"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`pointer-events-none absolute bottom-0 top-0 h-full w-[24px] ${
        isLeft ? 'left-0' : 'right-0 scale-x-[-1]'
      }`}
    >
      {/* Static dark emerald vertical creeping vines — ZERO aura */}
      {Array.from({ length: 12 }).map((_, i) => {
        const y = i * 90;
        const flowerColor = i % 2 === 0 ? 'var(--flower-tint)' : '#6ee7b7';
        return (
          <g key={i} transform={`translate(0, ${y})`}>
            <rect x="0" y="0" width="4" height="90" fill="#064e3b" />
            <rect x="4" y="14" width="4" height="36" fill="#047857" />
            <rect x="8" y="24" width="4" height="8" fill="#10b981" />
            <rect x="4" y="58" width="6" height="4" fill="#059669" />
            <rect x="10" y="60" width="4" height="4" fill="#10b981" />
            {i % 3 === 1 && (
              <g transform="translate(7, 38)">
                <rect x="2" y="0" width="4" height="8" fill={flowerColor} />
                <rect x="0" y="2" width="8" height="4" fill={flowerColor} />
                <rect x="3" y="3" width="2" height="2" fill="#fef08a" />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
};

const FALLING_PETALS = [
  // Left border lane (0px..44px)
  { side: 'left', offset: 8, size: 7, dur: 9.5, delay: 0 },
  { side: 'left', offset: 22, size: 6, dur: 11.2, delay: 1.8 },
  { side: 'left', offset: 12, size: 8, dur: 10.4, delay: 4.1 },
  { side: 'left', offset: 30, size: 6, dur: 12.6, delay: 6.4 },
  { side: 'left', offset: 16, size: 7, dur: 9.8, delay: 8.2 },
  // Right border lane (0px..44px)
  { side: 'right', offset: 10, size: 7, dur: 10.1, delay: 0.7 },
  { side: 'right', offset: 26, size: 6, dur: 12.0, delay: 2.9 },
  { side: 'right', offset: 14, size: 8, dur: 9.6, delay: 5.2 },
  { side: 'right', offset: 28, size: 6, dur: 11.8, delay: 7.4 },
  { side: 'right', offset: 8, size: 7, dur: 10.9, delay: 9.1 },
] as const;

export const BroadcastPixelFxLayers: React.FC<BroadcastPixelFxLayersProps> = ({
  fxVines,
  fxDragon,
  fxCyber,
  fxRetro,
  auraColor,
  petalTint,
}) => {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={
        {
          '--aura-color': auraColor,
          '--flower-tint': petalTint,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      {/* Layer D: Retro 8-Bit Scanlines — strictly confined to the outer frame border band */}
      {fxRetro && (
        <div className="tc-fx-retro-border pointer-events-none absolute inset-0">
          <div className="tc-retro-band absolute left-0 right-0 top-0 h-[36px]" />
          <div className="tc-retro-band absolute bottom-0 left-0 right-0 h-[36px]" />
          <div className="tc-retro-band absolute bottom-[36px] left-0 top-[36px] w-[26px]" />
          <div className="tc-retro-band absolute bottom-[36px] right-0 top-[36px] w-[26px]" />
        </div>
      )}

      {/* Layer C: Cyberpunk HUD beveled corner brackets & animated rail ticks */}
      {fxCyber && (
        <div className="pointer-events-none absolute inset-0">
          {/* Outer frame rails */}
          <div
            className="absolute left-3 right-3 top-2 h-[2px] opacity-80"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${auraColor} 18%, #fde047 50%, ${auraColor} 82%, transparent 100%)`,
              boxShadow: `0 0 10px ${auraColor}`,
            }}
          />
          <div
            className="absolute bottom-2 left-3 right-3 h-[2px] opacity-80"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${auraColor} 18%, #fde047 50%, ${auraColor} 82%, transparent 100%)`,
              boxShadow: `0 0 10px ${auraColor}`,
            }}
          />
          <div
            className="absolute bottom-8 left-2 top-8 w-[2px] opacity-65"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${auraColor} 35%, ${auraColor} 65%, transparent 100%)`,
              boxShadow: `0 0 8px ${auraColor}`,
            }}
          />
          <div
            className="absolute bottom-8 right-2 top-8 w-[2px] opacity-65"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${auraColor} 35%, ${auraColor} 65%, transparent 100%)`,
              boxShadow: `0 0 8px ${auraColor}`,
            }}
          />

          {/* 4 Beveled Corner Brackets */}
          {[
            'top-[6px] left-[6px] border-t-[4px] border-l-[4px]',
            'top-[6px] right-[6px] border-t-[4px] border-r-[4px]',
            'bottom-[6px] left-[6px] border-b-[4px] border-l-[4px]',
            'bottom-[6px] right-[6px] border-b-[4px] border-r-[4px]',
          ].map((pos, idx) => (
            <span
              key={idx}
              className={`absolute h-[40px] w-[40px] ${pos}`}
              style={{
                borderColor: auraColor,
                boxShadow: `0 0 12px ${auraColor}`,
              }}
            />
          ))}

          {/* Pulsing micro tech ticks */}
          <div className="absolute left-[110px] top-[6px] flex items-center gap-2">
            {[0, 1, 2, 3].map((t) => (
              <span
                key={t}
                className="tc-cyber-tick block h-[4px] w-[14px]"
                style={{
                  backgroundColor: t % 2 === 0 ? auraColor : '#ffd700',
                  animationDelay: `${t * 180}ms`,
                }}
              />
            ))}
          </div>
          <div className="absolute bottom-[6px] right-[110px] flex items-center gap-2">
            {[0, 1, 2, 3].map((t) => (
              <span
                key={t}
                className="tc-cyber-tick block h-[4px] w-[14px]"
                style={{
                  backgroundColor: t % 2 === 0 ? '#ffd700' : auraColor,
                  animationDelay: `${t * 180}ms`,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Layer A: Static Pixel Vines (NO aura) + Detached Falling Glowing Petals */}
      {fxVines && (
        <div className="pointer-events-none absolute inset-0">
          <PixelVineStripHorizontal edge="top" />
          <PixelVineStripHorizontal edge="bottom" />
          <PixelVineStripVertical side="left" />
          <PixelVineStripVertical side="right" />

          {/* Falling pixel petals strictly along outer left/right border zones with glowing aura */}
          {FALLING_PETALS.map((petal, idx) => (
            <span
              key={idx}
              className="tc-glowing-petal absolute top-[-20px]"
              style={{
                [petal.side]: `${petal.offset}px`,
                width: `${petal.size}px`,
                height: `${petal.size}px`,
                animationDuration: `${petal.dur}s`,
                animationDelay: `${petal.delay}s`,
              }}
            >
              <svg
                viewBox="0 0 4 4"
                shapeRendering="crispEdges"
                className="h-full w-full block"
              >
                <rect x="1" y="0" width="2" height="4" fill="var(--flower-tint)" />
                <rect x="0" y="1" width="4" height="2" fill="var(--flower-tint)" />
                <rect x="1" y="1" width="1" height="1" fill="#ffffff" opacity="0.85" />
              </svg>
            </span>
          ))}
        </div>
      )}

      {/* Layer B: Golden & Emerald Green Celestial Dragon + Pixel Fire & Smoke */}
      {fxDragon && (
        <div className="pointer-events-none absolute inset-0">
          {/* Top-Left Corner (Reversed/Mirrored): Coiled facing RIGHT, breathing fire & smoke RIGHT along top border */}
          <div className="absolute left-[4px] top-[2px] flex items-center">
            <PixelCelestialDragonSvg
              mirrored
              className="tc-dragon-float h-[62px] w-[148px] shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
            />
            <div className="-ml-[10px] mt-[2px]">
              <PixelFireBreath direction="right" />
            </div>
          </div>

          {/* Bottom-Right Corner: Coiled facing LEFT, breathing fire & smoke LEFT along bottom border */}
          <div className="absolute bottom-[2px] right-[4px] flex flex-row-reverse items-center">
            <PixelCelestialDragonSvg className="tc-dragon-float h-[62px] w-[148px] shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
            <div className="-mr-[10px] mt-[4px]">
              <PixelFireBreath direction="left" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
