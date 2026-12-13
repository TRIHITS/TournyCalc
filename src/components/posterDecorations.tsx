import React from 'react';
import { EffectivePosterColors, PosterLayoutDefinition } from '../data/posterLayouts';

interface PosterDecorationsProps {
  layout: PosterLayoutDefinition;
  colors: EffectivePosterColors;
  decorVariant?: string;
}

export const PosterLayoutDecorations: React.FC<PosterDecorationsProps> = ({
  layout,
  colors,
  decorVariant,
}) => {
  const { primary, secondary, textColor } = colors;

  const renderVariantOverlay = () => {
    switch (decorVariant) {
      case 'scope-reticle':
        return (
          <svg
            className="pointer-events-none absolute top-4 right-4 h-24 w-24 opacity-35"
            viewBox="0 0 100 100"
            fill="none"
          >
            <circle cx="50" cy="50" r="36" stroke={primary} strokeWidth="1.5" strokeDasharray="6 4" />
            <circle cx="50" cy="50" r="14" stroke={secondary} strokeWidth="1.5" />
            <path d="M50 4V28M50 72V96M4 50H28M72 50H96" stroke={primary} strokeWidth="1.5" />
          </svg>
        );
      case 'checkered-racing':
        return (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-2 opacity-65"
            style={{
              backgroundImage: `repeating-conic-gradient(${primary} 0% 25%, #090c14 0% 50%)`,
              backgroundSize: '14px 14px',
            }}
          />
        );
      case 'torii-gate':
        return (
          <svg
            className="pointer-events-none absolute top-3 left-3 h-20 w-20 opacity-28"
            viewBox="0 0 100 100"
            fill="none"
          >
            <path d="M12 22Q50 32 88 22M20 38H80M30 28V86M70 28V86" stroke={primary} strokeWidth="5" strokeLinecap="round" />
          </svg>
        );
      case 'kraken-trident':
        return (
          <svg
            className="pointer-events-none absolute top-2 right-3 h-24 w-20 opacity-30"
            viewBox="0 0 80 100"
            fill="none"
          >
            <path d="M40 12V88M24 22V44Q24 54 40 54Q56 54 56 44V22" stroke={primary} strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        );
      case 'sakura-petals':
        return (
          <svg
            className="pointer-events-none absolute top-3 right-3 h-24 w-28 opacity-55"
            viewBox="0 0 120 90"
            fill="none"
          >
            <ellipse cx="26" cy="22" rx="6" ry="3" transform="rotate(28 26 22)" fill={primary} />
            <ellipse cx="78" cy="18" rx="5" ry="2.5" transform="rotate(-24 78 18)" fill={secondary} />
            <ellipse cx="98" cy="46" rx="6" ry="3" transform="rotate(42 98 46)" fill={primary} />
            <ellipse cx="52" cy="64" rx="4.5" ry="2.2" transform="rotate(-15 52 64)" fill={primary} />
          </svg>
        );
      case 'sheriff-star':
        return (
          <svg
            className="pointer-events-none absolute top-3 right-3 h-20 w-20 opacity-32"
            viewBox="0 0 100 100"
            fill="none"
          >
            <polygon
              points="50,12 60,36 86,36 65,52 73,78 50,62 27,78 35,52 14,36 40,36"
              stroke={primary}
              strokeWidth="2.5"
              fill={secondary}
              fillOpacity="0.16"
            />
          </svg>
        );
      case 'spider-webs':
        if (layout.id === 'spider-web-arachnid') return null;
        return (
          <>
            <svg
              className="pointer-events-none absolute top-0 left-0 h-28 w-28 opacity-55"
              viewBox="0 0 120 120"
              fill="none"
            >
              <path
                d="M0 0L110 38M0 0L84 78M0 0L46 106M0 0L10 116"
                stroke={primary}
                strokeWidth="1.4"
              />
              <path
                d="M94 32Q72 48 66 62Q46 66 36 84Q18 82 8 96"
                stroke={secondary}
                strokeWidth="1.2"
              />
              <path
                d="M62 21Q48 32 43 41Q30 44 23 55Q12 54 5 64"
                stroke={primary}
                strokeWidth="1.1"
              />
            </svg>
            <svg
              className="pointer-events-none absolute top-0 right-10 h-20 w-10 opacity-75"
              viewBox="0 0 40 90"
              fill="none"
            >
              <line x1="20" y1="0" x2="20" y2="54" stroke={primary} strokeWidth="1.2" />
              <circle cx="20" cy="60" r="5" fill="#090c14" stroke={primary} strokeWidth="1.6" />
              <circle cx="20" cy="52" r="3" fill={primary} />
              <path
                d="M15 56L6 48M15 60L5 60M16 64L8 72M25 56L34 48M25 60L35 60M24 64L32 72"
                stroke={primary}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </>
        );
      case 'manga-katakana':
        if (layout.id === 'anime-manga-impact') return null;
        return (
          <div className="pointer-events-none absolute top-2 right-2 rotate-6 rounded border-2 border-black bg-amber-400 px-1.5 py-0.5 font-mono-num text-[9px] font-black text-black shadow-[2px_2px_0px_#000] opacity-85">
            バースト!
          </div>
        );
      default:
        return null;
    }
  };

  const renderBaseDecor = () => {
    switch (layout.id) {
    case 'spider-web-arachnid':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Top-Left Anchor Spiderweb */}
          <svg
            className="absolute -top-1 -left-1 h-32 w-32 opacity-70"
            viewBox="0 0 130 130"
            fill="none"
          >
            <path
              d="M0 0L122 30M0 0L106 68M0 0L74 102M0 0L34 122M0 0L6 126"
              stroke={primary}
              strokeWidth="1.6"
            />
            <path
              d="M108 26Q88 46 84 54Q66 66 58 78Q38 82 27 96Q14 96 5 104"
              stroke={secondary}
              strokeWidth="1.4"
            />
            <path
              d="M78 19Q64 33 60 39Q47 48 41 56Q27 59 19 69Q9 69 4 75"
              stroke={primary}
              strokeWidth="1.2"
            />
            <path
              d="M46 11Q38 20 35 23Q27 28 24 33Q16 35 11 41"
              stroke={secondary}
              strokeWidth="1.1"
            />
          </svg>
          {/* Top-Right Anchor Spiderweb */}
          <svg
            className="absolute -top-1 -right-1 h-32 w-32 opacity-70 -scale-x-100"
            viewBox="0 0 130 130"
            fill="none"
          >
            <path
              d="M0 0L122 30M0 0L106 68M0 0L74 102M0 0L34 122M0 0L6 126"
              stroke={primary}
              strokeWidth="1.6"
            />
            <path
              d="M108 26Q88 46 84 54Q66 66 58 78Q38 82 27 96Q14 96 5 104"
              stroke={secondary}
              strokeWidth="1.4"
            />
            <path
              d="M78 19Q64 33 60 39Q47 48 41 56Q27 59 19 69Q9 69 4 75"
              stroke={primary}
              strokeWidth="1.2"
            />
          </svg>
          {/* Hanging Arachnid on Silk Thread */}
          <svg
            className="absolute top-0 right-14 h-24 w-12 opacity-90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
            viewBox="0 0 48 100"
            fill="none"
          >
            <line x1="24" y1="0" x2="24" y2="58" stroke={secondary} strokeWidth="1.4" />
            <ellipse cx="24" cy="68" rx="6.5" ry="8" fill="#090c14" stroke={primary} strokeWidth="2" />
            <circle cx="24" cy="57" r="4" fill={primary} />
            <path
              d="M18 62L6 52M17 67L4 66M18 72L7 82M19 75L12 88M30 62L42 52M31 67L44 66M30 72L41 82M29 75L36 88"
              stroke={primary}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          {/* Sharp Spider Fang Corner Brackets */}
          <svg
            className="absolute bottom-2 left-2 h-8 w-8 opacity-75"
            viewBox="0 0 32 32"
            fill="none"
          >
            <path d="M2 8V30H24M6 26L14 18" stroke={primary} strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <svg
            className="absolute bottom-2 right-2 h-8 w-8 opacity-75 -scale-x-100"
            viewBox="0 0 32 32"
            fill="none"
          >
            <path d="M2 8V30H24M6 26L14 18" stroke={primary} strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'anime-manga-impact':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Comic Halftone Dot Screen Corners */}
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: `radial-gradient(${primary} 1.4px, transparent 1.6px)`,
              backgroundSize: '10px 10px',
            }}
          />
          {/* Perimeter Manga Speed Lines */}
          <svg
            className="absolute inset-0 h-full w-full opacity-35"
            viewBox="0 0 400 500"
            preserveAspectRatio="none"
            fill="none"
          >
            <path
              d="M0 40L95 95M0 80L70 112M400 30L305 88M400 72L325 108M0 460L85 405M400 465L310 410M18 0L68 65M382 0L332 65"
              stroke={secondary}
              strokeWidth="2.4"
            />
            <path
              d="M0 16L62 42M400 16L338 42M0 486L58 456M400 486L342 456"
              stroke={primary}
              strokeWidth="3.5"
            />
          </svg>
          {/* Katakana Action Impact Stamp */}
          <div
            style={{
              backgroundColor: primary,
              color: colors.primaryContrast,
              boxShadow: '3px 3px 0px #000000',
            }}
            className="absolute top-2.5 right-2.5 rotate-6 border-2 border-black px-2 py-0.5 font-mono-num text-[10px] font-black tracking-wider"
          >
            決戦・覇者
          </div>
        </div>
      );

    case 'christmas-frost-holly':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-x-0 top-0 h-28 opacity-30"
            style={{
              background: `radial-gradient(circle at 50% 0%, ${secondary}, transparent 75%)`,
            }}
          />
          {/* Snowflakes & Holly Corners */}
          <svg
            className="absolute -top-2 -left-2 h-24 w-24 opacity-85"
            viewBox="0 0 100 100"
            fill="none"
          >
            <path
              d="M12 36C20 26 22 14 34 12C30 22 36 30 42 36C30 34 22 38 12 36Z"
              fill="#15803d"
            />
            <path
              d="M36 12C48 14 54 6 62 12C54 20 56 26 48 32C44 24 40 18 36 12Z"
              fill="#166534"
            />
            <circle cx="32" cy="24" r="4" fill="#ef4444" />
            <circle cx="40" cy="20" r="3.5" fill="#dc2626" />
            <circle cx="38" cy="28" r="3.5" fill="#ef4444" />
            {/* Hanging Ornament */}
            <line x1="78" y1="0" x2="78" y2="24" stroke="#f8fafc" strokeWidth="1.2" />
            <circle cx="78" cy="31" r="7" fill={primary} stroke="#ffffff" strokeWidth="1.2" />
          </svg>
          <svg
            className="absolute -top-2 -right-2 h-24 w-24 opacity-85"
            viewBox="0 0 100 100"
            fill="none"
          >
            <path
              d="M88 36C80 26 78 14 66 12C70 22 64 30 58 36C70 34 78 38 88 36Z"
              fill="#15803d"
            />
            <circle cx="68" cy="24" r="4" fill="#ef4444" />
            <circle cx="60" cy="20" r="3.5" fill="#dc2626" />
            <line x1="22" y1="0" x2="22" y2="22" stroke="#f8fafc" strokeWidth="1.2" />
            <circle cx="22" cy="29" r="6.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.2" />
          </svg>
          <div
            className="absolute inset-0 opacity-28"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(255,255,255,0.85) 1.5px, transparent 2px)',
              backgroundSize: '36px 36px',
            }}
          />
        </div>
      );

    case 'boomboom-explosive':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 opacity-24"
            style={{
              backgroundImage: `radial-gradient(${primary} 1.5px, transparent 1.7px)`,
              backgroundSize: '12px 12px',
            }}
          />
          <svg
            className="absolute -top-8 left-1/2 h-44 w-72 -translate-x-1/2 opacity-35"
            viewBox="0 0 300 160"
            fill="none"
          >
            <polygon
              points="150,4 176,46 232,16 206,66 286,58 224,96 278,136 204,122 186,156 150,124 114,156 96,122 22,136 76,96 14,58 94,66 68,16 124,46"
              fill={secondary}
              stroke="#000000"
              strokeWidth="4"
            />
          </svg>
          <div
            style={{
              backgroundColor: secondary,
              color: '#090c14',
              boxShadow: '3px 3px 0px #000000',
            }}
            className="absolute top-2.5 right-2.5 -rotate-6 border-2 border-black px-2 py-0.5 font-display text-[10px] font-black uppercase tracking-wider"
          >
            BOOM!
          </div>
        </div>
      );

    case 'graveyard-gothic':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              boxShadow: 'inset 0 0 60px rgba(0,0,0,0.85)',
            }}
          />
          <svg
            className="absolute bottom-0 inset-x-0 h-28 w-full opacity-25"
            viewBox="0 0 400 100"
            preserveAspectRatio="none"
          >
            <path
              d="M15 100V48Q15 24 36 24Q57 24 57 48V100ZM110 100V58Q110 38 128 38Q146 38 146 58V100ZM254 100V52Q254 30 274 30Q294 30 294 52V100ZM342 100V44Q342 20 364 20Q386 20 386 44V100Z"
              fill={primary}
            />
          </svg>
          {/* Gothic Iron Filigree Top Corners */}
          <svg
            className="absolute top-2 left-2 h-12 w-12 opacity-60"
            viewBox="0 0 48 48"
            fill="none"
          >
            <path
              d="M4 36V12C4 6 10 4 16 4H38M4 18C12 18 18 12 18 4M10 10L22 22"
              stroke={primary}
              strokeWidth="2"
            />
          </svg>
          <svg
            className="absolute top-2 right-2 h-12 w-12 opacity-60 -scale-x-100"
            viewBox="0 0 48 48"
            fill="none"
          >
            <path
              d="M4 36V12C4 6 10 4 16 4H38M4 18C12 18 18 12 18 4M10 10L22 22"
              stroke={primary}
              strokeWidth="2"
            />
          </svg>
        </div>
      );

    case 'sea-ship-pirate-armada':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Giant Ship Helm + Nautical Compass Watermark */}
          <svg
            className="absolute top-1/2 left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 opacity-18"
            viewBox="0 0 200 200"
            fill="none"
          >
            <circle
              cx="100"
              cy="100"
              r="78"
              stroke={primary}
              strokeWidth="3.5"
              strokeDasharray="8 5"
            />
            <circle cx="100" cy="100" r="56" stroke={secondary} strokeWidth="2.5" />
            <path
              d="M100 10V190M10 100H190M36 36L164 164M164 36L36 164"
              stroke={primary}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <polygon
              points="100,14 114,86 186,100 114,114 100,186 86,114 14,100 86,86"
              stroke={primary}
              strokeWidth="2"
              fill={primary}
              fillOpacity="0.18"
            />
          </svg>
          {/* Weathered Wood & Twisted Rope Border Trim */}
          <div
            className="absolute inset-x-0 top-0 h-2 opacity-75"
            style={{
              backgroundImage: `repeating-linear-gradient(45deg, ${primary} 0 7px, #451a03 7px 14px)`,
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-2 opacity-75"
            style={{
              backgroundImage: `repeating-linear-gradient(45deg, ${primary} 0 7px, #451a03 7px 14px)`,
            }}
          />
        </div>
      );

    case 'samurai-bushido-scroll':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Top & Bottom Wooden Scroll Rollers */}
          <div
            className="absolute inset-x-0 top-0 h-2.5 border-b border-black/50"
            style={{
              background: `linear-gradient(90deg, ${primary} 0%, #451a03 14%, #78350f 50%, #451a03 86%, ${primary} 100%)`,
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-2.5 border-t border-black/50"
            style={{
              background: `linear-gradient(90deg, ${primary} 0%, #451a03 14%, #78350f 50%, #451a03 86%, ${primary} 100%)`,
            }}
          />
          {/* Ink-Wash Corner Seal */}
          <div
            style={{ borderColor: '#dc2626', color: '#dc2626' }}
            className="absolute top-4 right-3 border-2 px-1 py-0.5 font-mono-num text-[9px] font-black leading-none opacity-80"
          >
            武士道
          </div>
        </div>
      );

    case 'cyber-hud-chamfered':
    case 'neon-street-valorant':
    case 'circuit-board-tech':
    case 'mecha-armor-plate':
    case 'laser-grid-horizon':
    case 'cyberpunk-glitch':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* HUD blueprint grid */}
          <div
            className="absolute inset-0 opacity-15"
            style={{
              backgroundImage: `linear-gradient(${primary} 1px, transparent 1px), linear-gradient(90deg, ${primary} 1px, transparent 1px)`,
              backgroundSize: '28px 28px',
            }}
          />
          {layout.id === 'cyberpunk-glitch' && (
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(255,255,255,0.18) 0 1px, transparent 1px 4px)',
              }}
            />
          )}
          {layout.id === 'circuit-board-tech' && (
            <svg
              className="absolute top-0 right-0 h-32 w-32 opacity-40"
              viewBox="0 0 120 120"
              fill="none"
            >
              <path
                d="M120 20H78L58 40H24M120 46H92L70 68H44M92 0V28L76 44"
                stroke={primary}
                strokeWidth="2"
              />
              <circle cx="24" cy="40" r="3.5" fill={secondary} />
              <circle cx="44" cy="68" r="3.5" fill={primary} />
              <circle cx="76" cy="44" r="3.5" fill={secondary} />
            </svg>
          )}
          {layout.id === 'laser-grid-horizon' && (
            <div
              className="absolute inset-x-0 bottom-0 h-28 opacity-35"
              style={{
                backgroundImage: `linear-gradient(to top, ${secondary}44, transparent), repeating-linear-gradient(90deg, ${primary}55 0 1px, transparent 1px 24px), repeating-linear-gradient(0deg, ${primary}44 0 1px, transparent 1px 14px)`,
              }}
            />
          )}
          {layout.id === 'mecha-armor-plate' && (
            <div
              className="absolute inset-x-0 top-0 h-2 opacity-75"
              style={{
                backgroundImage: `repeating-linear-gradient(-45deg, ${primary} 0 8px, #090b10 8px 16px)`,
              }}
            />
          )}
          {/* Corner HUD Brackets */}
          <svg
            className="absolute top-2 left-2 h-6 w-6 opacity-80"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path d="M2 12V2H12" stroke={primary} strokeWidth="2.5" />
          </svg>
          <svg
            className="absolute top-2 right-2 h-6 w-6 opacity-80"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path d="M22 12V2H12" stroke={primary} strokeWidth="2.5" />
          </svg>
          <svg
            className="absolute bottom-2 left-2 h-6 w-6 opacity-80"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path d="M2 12V22H12" stroke={primary} strokeWidth="2.5" />
          </svg>
          <svg
            className="absolute bottom-2 right-2 h-6 w-6 opacity-80"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path d="M22 12V22H12" stroke={primary} strokeWidth="2.5" />
          </svg>
        </div>
      );

    case 'hexagon-tactical-ops':
    case 'venom-biohazard':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute inset-0 h-full w-full opacity-15"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id={`hex-${layout.id}`}
                width="36"
                height="31.2"
                patternUnits="userSpaceOnUse"
              >
                <polygon
                  points="18,1 35,9.5 35,21.7 18,30.2 1,21.7 1,9.5"
                  fill="none"
                  stroke={primary}
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#hex-${layout.id})`} />
          </svg>
          {layout.id === 'venom-biohazard' && (
            <div
              className="absolute inset-x-0 bottom-0 h-1.5 opacity-80"
              style={{
                backgroundImage: `repeating-linear-gradient(45deg, ${primary} 0 10px, #0b0e14 10px 20px)`,
              }}
            />
          )}
        </div>
      );

    case 'trophy-crest-watermark':
    case 'royal-championship-gold':
    case 'royal-crown-jewel':
    case 'podium-spotlight-top3':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -top-10 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full blur-2xl opacity-35"
            style={{ backgroundColor: secondary }}
          />
          <svg
            className="absolute top-1/2 left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 opacity-12"
            viewBox="0 0 120 120"
            fill="none"
          >
            <path
              d="M36 26H84V46C84 62 74 74 60 76C46 74 36 62 36 46V26Z"
              stroke={primary}
              strokeWidth="4"
            />
            <path
              d="M36 32H22C22 48 28 56 38 56M84 32H98C98 48 92 56 82 56M60 76V94M42 94H78"
              stroke={primary}
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    case 'dragon-scale-martial':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute inset-0 h-full w-full opacity-14"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id="dragon-scales"
                width="32"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 12Q16 24 32 12M-16 0Q0 12 16 0M16 0Q32 12 48 0"
                  fill="none"
                  stroke={primary}
                  strokeWidth="1.5"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#dragon-scales)" />
          </svg>
          {/* Fierce Claw Slashes */}
          <svg
            className="absolute top-2 right-2 h-20 w-20 opacity-45"
            viewBox="0 0 80 80"
            fill="none"
          >
            <path
              d="M14 6L68 58M26 2L74 44M6 20L52 68"
              stroke={primary}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    case 'stadium-floodlight':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -top-6 -left-8 h-56 w-48 rotate-12 opacity-25 blur-xl"
            style={{
              background: `linear-gradient(180deg, ${secondary}, transparent)`,
            }}
          />
          <div
            className="absolute -top-6 -right-8 h-56 w-48 -rotate-12 opacity-25 blur-xl"
            style={{
              background: `linear-gradient(180deg, ${secondary}, transparent)`,
            }}
          />
        </div>
      );

    case 'lava-magma-cracks':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-x-0 bottom-0 h-32 opacity-35"
            style={{
              background: `radial-gradient(circle at 50% 100%, ${secondary}, transparent 75%)`,
            }}
          />
          <svg
            className="absolute inset-0 h-full w-full opacity-35"
            viewBox="0 0 320 420"
            preserveAspectRatio="none"
            fill="none"
          >
            <path
              d="M0 84L26 98L18 134L44 152M320 120L286 142L298 172L264 198M22 390L54 360L42 332L76 312"
              stroke={primary}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    case 'arctic-glacier-shard':
    case 'diamond-royale-prism':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-0 left-0 h-28 w-28 opacity-30"
            viewBox="0 0 100 100"
          >
            <polygon points="0,0 74,0 26,56 0,44" fill={primary} />
            <polygon points="0,44 26,56 12,92 0,92" fill={secondary} />
          </svg>
          <svg
            className="absolute bottom-0 right-0 h-28 w-28 opacity-30"
            viewBox="0 0 100 100"
          >
            <polygon points="100,100 28,100 72,42 100,56" fill={primary} />
          </svg>
        </div>
      );

    case 'lightning-storm-bolt':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-2 left-1 h-32 w-20 opacity-45"
            viewBox="0 0 80 120"
            fill="none"
          >
            <polyline
              points="46,4 18,54 38,54 14,114"
              stroke={primary}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </svg>
          <svg
            className="absolute top-2 right-1 h-32 w-20 opacity-45"
            viewBox="0 0 80 120"
            fill="none"
          >
            <polyline
              points="34,4 62,54 42,54 66,114"
              stroke={secondary}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );

    case 'desert-dune-pharaoh':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute bottom-0 inset-x-0 h-24 w-full opacity-20"
            viewBox="0 0 400 100"
            preserveAspectRatio="none"
          >
            <polygon points="0,100 90,26 180,100" fill={primary} />
            <polygon points="130,100 250,12 370,100" fill={secondary} />
          </svg>
          <div
            className="absolute inset-x-0 top-0 h-1.5 opacity-65"
            style={{
              backgroundImage: `repeating-linear-gradient(90deg, ${primary} 0 12px, transparent 12px 20px)`,
            }}
          />
        </div>
      );

    case 'steampunk-brass':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute -top-6 -right-6 h-28 w-28 opacity-25"
            viewBox="0 0 100 100"
            fill="none"
          >
            <circle cx="50" cy="50" r="26" stroke={primary} strokeWidth="6" strokeDasharray="8 6" />
            <circle cx="50" cy="50" r="14" stroke={secondary} strokeWidth="3" />
          </svg>
          <svg
            className="absolute -bottom-6 -left-6 h-24 w-24 opacity-25"
            viewBox="0 0 100 100"
            fill="none"
          >
            <circle cx="50" cy="50" r="24" stroke={primary} strokeWidth="6" strokeDasharray="8 6" />
            <circle cx="50" cy="50" r="12" stroke={secondary} strokeWidth="3" />
          </svg>
        </div>
      );

    case 'inferno-wings':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-2 left-1/2 h-32 w-72 -translate-x-1/2 opacity-25"
            viewBox="0 0 280 120"
            fill="none"
          >
            <path
              d="M120 64C88 60 54 38 14 14C34 38 42 54 64 62C40 60 22 50 10 42C28 60 48 70 74 74C52 76 34 74 22 70C46 86 78 90 116 82"
              stroke={primary}
              strokeWidth="3"
            />
            <path
              d="M160 64C192 60 226 38 266 14C246 38 238 54 216 62C240 60 258 50 270 42C252 60 232 70 206 74C228 76 246 74 258 70C234 86 202 90 164 82"
              stroke={primary}
              strokeWidth="3"
            />
          </svg>
        </div>
      );

    case 'street-graffiti-tag':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-1 left-2 h-20 w-24 opacity-35"
            viewBox="0 0 100 80"
          >
            <circle cx="24" cy="24" r="14" fill={primary} />
            <circle cx="48" cy="18" r="7" fill={secondary} />
            <circle cx="14" cy="48" r="5" fill={primary} />
            <path d="M24 38V68" stroke={primary} strokeWidth="5" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'space-orbit-galaxy':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(255,255,255,0.75) 1px, transparent 1.5px)',
              backgroundSize: '32px 32px',
            }}
          />
          <svg
            className="absolute top-1/2 left-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 opacity-22"
            viewBox="0 0 200 200"
            fill="none"
          >
            <ellipse
              cx="100"
              cy="100"
              rx="88"
              ry="34"
              transform="rotate(-24 100 100)"
              stroke={primary}
              strokeWidth="1.5"
            />
            <ellipse
              cx="100"
              cy="100"
              rx="70"
              ry="24"
              transform="rotate(28 100 100)"
              stroke={secondary}
              strokeWidth="1.2"
            />
          </svg>
        </div>
      );

    case 'jungle-temple-relic':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-0 left-0 h-28 w-24 opacity-40"
            viewBox="0 0 80 100"
            fill="none"
          >
            <path
              d="M6 0C8 24 22 36 16 62C12 78 24 88 28 96"
              stroke={primary}
              strokeWidth="2.5"
            />
            <ellipse cx="20" cy="28" rx="8" ry="4" transform="rotate(-25 20 28)" fill={primary} />
            <ellipse cx="12" cy="54" rx="7" ry="3.5" transform="rotate(25 12 54)" fill={secondary} />
          </svg>
        </div>
      );

    case 'blood-moon-eclipse':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-3 right-3 h-28 w-28 opacity-45"
            viewBox="0 0 100 100"
          >
            <circle cx="50" cy="50" r="36" fill={secondary} opacity="0.28" />
            <circle cx="50" cy="50" r="28" stroke={primary} strokeWidth="2.5" fill="#090a10" />
          </svg>
        </div>
      );

    case 'scoreboard-led-matrix':
      return (
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: `radial-gradient(${textColor} 0.9px, transparent 1px)`,
            backgroundSize: '6px 6px',
          }}
        />
      );

    case 'dark-vignette-spotlight':
      return (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 25%, ${secondary}28 0%, transparent 55%, rgba(0,0,0,0.68) 100%)`,
          }}
        />
      );

    case 'diagonal-slash-arena':
      return (
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage: `repeating-linear-gradient(125deg, ${primary} 0 10px, transparent 10px 36px)`,
          }}
        />
      );

    case 'royal-championship-gold':
    case 'grand-finals-double-crest':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -top-10 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full blur-2xl opacity-30"
            style={{ backgroundColor: secondary }}
          />
          {/* Sovereign Laurel Wreath Corner Flourishes */}
          <svg
            className="absolute top-2 left-2 h-16 w-16 opacity-65"
            viewBox="0 0 80 80"
            fill="none"
          >
            <path d="M10 66C10 38 24 18 52 10" stroke={primary} strokeWidth="2.2" strokeLinecap="round" />
            <ellipse cx="22" cy="48" rx="7" ry="3.2" transform="rotate(-35 22 48)" fill={primary} fillOpacity="0.65" />
            <ellipse cx="28" cy="34" rx="7" ry="3.2" transform="rotate(-25 28 34)" fill={secondary} fillOpacity="0.7" />
            <ellipse cx="40" cy="22" rx="7" ry="3.2" transform="rotate(-10 40 22)" fill={primary} fillOpacity="0.65" />
          </svg>
          <svg
            className="absolute top-2 right-2 h-16 w-16 opacity-65 -scale-x-100"
            viewBox="0 0 80 80"
            fill="none"
          >
            <path d="M10 66C10 38 24 18 52 10" stroke={primary} strokeWidth="2.2" strokeLinecap="round" />
            <ellipse cx="22" cy="48" rx="7" ry="3.2" transform="rotate(-35 22 48)" fill={primary} fillOpacity="0.65" />
            <ellipse cx="28" cy="34" rx="7" ry="3.2" transform="rotate(-25 28 34)" fill={secondary} fillOpacity="0.7" />
            <ellipse cx="40" cy="22" rx="7" ry="3.2" transform="rotate(-10 40 22)" fill={primary} fillOpacity="0.65" />
          </svg>
          <div
            className="pointer-events-none absolute inset-1.5 rounded-xl border opacity-35"
            style={{ borderColor: primary }}
          />
        </div>
      );

    case 'samurai-ink-brush':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute -top-2 right-2 h-24 w-24 opacity-35"
            viewBox="0 0 100 100"
            fill="none"
          >
            <circle
              cx="50"
              cy="50"
              r="34"
              stroke={primary}
              strokeWidth="6"
              strokeDasharray="135 22"
              strokeLinecap="round"
            />
            <path d="M18 82L82 18" stroke={secondary} strokeWidth="3.5" strokeLinecap="round" />
          </svg>
          <div
            style={{ borderColor: '#dc2626', color: '#dc2626' }}
            className="absolute top-3 right-3 border-2 px-1.5 py-0.5 font-mono-num text-[9px] font-black leading-none opacity-80"
          >
            剣聖
          </div>
        </div>
      );

    case 'aviation-radar-hud':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-2 right-2 h-28 w-28 opacity-35"
            viewBox="0 0 120 120"
            fill="none"
          >
            <circle cx="60" cy="60" r="46" stroke={primary} strokeWidth="1.2" strokeDasharray="5 4" />
            <circle cx="60" cy="60" r="28" stroke={secondary} strokeWidth="1.2" />
            <circle cx="60" cy="60" r="8" stroke={primary} strokeWidth="1.4" />
            <path d="M60 6V114M6 60H114" stroke={primary} strokeWidth="1" opacity="0.7" />
            <path d="M60 60L96 28" stroke={secondary} strokeWidth="2" strokeLinecap="round" />
          </svg>
          <svg className="absolute top-2 left-2 h-6 w-6 opacity-80" viewBox="0 0 24 24" fill="none">
            <path d="M2 12V2H12" stroke={primary} strokeWidth="2.5" />
          </svg>
          <svg className="absolute bottom-2 right-2 h-6 w-6 opacity-80" viewBox="0 0 24 24" fill="none">
            <path d="M22 12V22H12" stroke={primary} strokeWidth="2.5" />
          </svg>
        </div>
      );

    case 'grand-prix-checkered':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-x-0 top-0 h-2 opacity-80"
            style={{
              backgroundImage: `repeating-conic-gradient(${primary} 0% 25%, #090c14 0% 50%)`,
              backgroundSize: '12px 12px',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-2 opacity-80"
            style={{
              backgroundImage: `repeating-conic-gradient(${primary} 0% 25%, #090c14 0% 50%)`,
              backgroundSize: '12px 12px',
            }}
          />
        </div>
      );

    case 'wild-west-wanted':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-2 border-2 border-dashed opacity-35"
            style={{ borderColor: primary }}
          />
          <svg
            className="absolute top-3 right-3 h-16 w-16 opacity-35"
            viewBox="0 0 100 100"
            fill="none"
          >
            <polygon
              points="50,12 60,36 86,36 65,52 73,78 50,62 27,78 35,52 14,36 40,36"
              stroke={primary}
              strokeWidth="2.5"
              fill={secondary}
              fillOpacity="0.2"
            />
          </svg>
        </div>
      );

    case 'sakura-petal-frame':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-2 right-2 h-24 w-28 opacity-60"
            viewBox="0 0 120 90"
            fill="none"
          >
            <ellipse cx="26" cy="22" rx="6" ry="3" transform="rotate(28 26 22)" fill={primary} />
            <ellipse cx="78" cy="18" rx="5.5" ry="2.6" transform="rotate(-24 78 18)" fill={secondary} />
            <ellipse cx="98" cy="46" rx="6" ry="3" transform="rotate(42 98 46)" fill={primary} />
            <ellipse cx="52" cy="64" rx="4.5" ry="2.2" transform="rotate(-15 52 64)" fill={primary} />
          </svg>
          <svg
            className="absolute bottom-3 left-3 h-20 w-24 opacity-50"
            viewBox="0 0 100 80"
            fill="none"
          >
            <ellipse cx="20" cy="54" rx="6" ry="3" transform="rotate(-22 20 54)" fill={primary} />
            <ellipse cx="54" cy="42" rx="5" ry="2.5" transform="rotate(34 54 42)" fill={secondary} />
          </svg>
        </div>
      );

    case 'vampire-cathedral-arch':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute inset-0 h-full w-full opacity-22"
            viewBox="0 0 400 500"
            preserveAspectRatio="none"
            fill="none"
          >
            <path d="M24 500V90Q24 22 200 12Q376 22 376 90V500" stroke={primary} strokeWidth="3" />
            <path d="M48 500V110Q48 48 200 38Q352 48 352 110V500" stroke={secondary} strokeWidth="1.5" />
          </svg>
        </div>
      );

    case 'deep-ocean-trident':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-3 right-3 h-24 w-20 opacity-35"
            viewBox="0 0 80 100"
            fill="none"
          >
            <path d="M40 10V90M22 22V44Q22 56 40 56Q58 56 58 44V22" stroke={primary} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M12 78Q40 66 68 78" stroke={secondary} strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'solar-corona-halo':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-3 left-1/2 h-32 w-32 -translate-x-1/2 opacity-40"
            viewBox="0 0 120 120"
          >
            <circle cx="60" cy="60" r="44" fill={secondary} opacity="0.22" />
            <circle cx="60" cy="60" r="32" stroke={primary} strokeWidth="2.5" fill="none" />
          </svg>
        </div>
      );

    case 'viking-rune-shield':
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            className="absolute top-1/2 left-1/2 h-60 w-60 -translate-x-1/2 -translate-y-1/2 opacity-14"
            viewBox="0 0 160 160"
            fill="none"
          >
            <circle cx="80" cy="80" r="68" stroke={primary} strokeWidth="4" strokeDasharray="10 6" />
            <circle cx="80" cy="80" r="48" stroke={secondary} strokeWidth="2" />
            <path d="M80 12V148M12 80H148" stroke={primary} strokeWidth="2" />
          </svg>
        </div>
      );

    default:
      return (
        <div
          className="pointer-events-none absolute -top-14 left-1/2 h-36 w-64 -translate-x-1/2 rounded-full blur-2xl opacity-25"
          style={{ backgroundColor: secondary }}
        />
      );
    }
  };

  return (
    <>
      {renderBaseDecor()}
      {renderVariantOverlay()}
    </>
  );
};
