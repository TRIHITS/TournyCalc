import React from 'react';
import {
  Anchor,
  RotateCcw,
  Skull,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  EffectivePosterColors,
  PosterLayoutDefinition,
} from '../data/posterLayouts';
import {
  PlayerMvpStanding,
  PosterConfig,
  PosterOverride,
  PosterStandingRow,
  Tournament,
} from '../types/tournament';
import { isMatchActive } from '../utils/scoring';
import { renderLayoutBody } from './layoutRenderer';
import { PosterLayoutDecorations } from './posterDecorations';
import { SquadLogoBadge } from './SquadLogoBadge';

interface PosterLayoutPreviewProps {
  tournament: Tournament;
  poster: PosterConfig;
  posterRows: PosterStandingRow[];
  mvpRows?: PlayerMvpStanding[];
  layout: PosterLayoutDefinition;
  colors: EffectivePosterColors;
  posterStyle: React.CSSProperties;
  posterLogoSrc: string | null;
  decorVariant?: string;
  readOnlyPreview?: boolean;
  hasThreeBackdrop?: boolean;
  threeBackdropNode?: React.ReactNode;
  onUpdateField: <K extends keyof PosterConfig>(
    key: K,
    value: PosterConfig[K]
  ) => void;
  onSetOverride: (
    teamId: string,
    field: keyof PosterOverride,
    raw: string
  ) => void;
  onResetRowOverride: (teamId: string) => void;
  onUpdateTeamLogo: (teamId: string, logoDataUrl: string) => void;
  onClickPosterLogoUpload: () => void;
  onAssetError: (err: string | null) => void;
}

const CHAMFER_CLIP =
  'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)';

const HEX_CLIP =
  'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)';

const STARBURST_CLIP =
  'polygon(50% 0%, 64% 24%, 92% 12%, 78% 38%, 100% 54%, 76% 68%, 88% 96%, 56% 80%, 30% 98%, 34% 70%, 2% 62%, 26% 42%, 10% 14%, 38% 24%)';

export const PosterLayoutPreview: React.FC<PosterLayoutPreviewProps> = ({
  tournament,
  poster,
  posterRows,
  mvpRows = [],
  layout,
  colors,
  posterStyle,
  posterLogoSrc,
  decorVariant,
  readOnlyPreview = false,
  hasThreeBackdrop = false,
  threeBackdropNode,
  onUpdateField,
  onSetOverride,
  onResetRowOverride,
  onUpdateTeamLogo,
  onClickPosterLogoUpload,
  onAssetError,
}) => {
  const posterMode = poster.posterMode ?? 'standings';
  const cutoff = tournament.rules.qualificationCutoff;
  const hasCutoff =
    poster.showCutoffLine && cutoff > 0 && cutoff < posterRows.length;
  const activeMatches = tournament.matches.filter(isMatchActive).length;

  const isSpiderWeb = layout.structure === 'spider-web';
  const isMangaPanel = layout.structure === 'manga-panel';
  const isBoomBoom = layout.id === 'boomboom-explosive';
  const isSamurai =
    layout.id === 'samurai-bushido-scroll' || layout.id === 'samurai-ink-brush';
  const isDragon = layout.id === 'dragon-scale-martial';

  const isSerifTheme =
    layout.id === 'graveyard-gothic' ||
    layout.id === 'newspaper-sports-page' ||
    layout.id === 'wild-west-wanted' ||
    layout.id === 'vampire-cathedral-arch';
  const isGlitch = layout.id === 'cyberpunk-glitch';
  const isGlass =
    layout.structure === 'glass-pro' || layout.id === 'space-orbit-galaxy';
  const isBrutalist = layout.structure === 'brutalist' || isMangaPanel;
  const isChamfer = layout.structure === 'chamfer-hud';
  const isPills = layout.structure === 'floating-pills';
  const isMonoLine = layout.structure === 'mono-line';
  const isChristmas = layout.id === 'christmas-frost-holly';
  const isPirate =
    layout.id === 'sea-ship-pirate-armada' || layout.id === 'deep-ocean-trident';
  const isGothic =
    layout.id === 'graveyard-gothic' || layout.id === 'vampire-cathedral-arch';
  const isSlanted =
    layout.structure === 'diagonal-slash' || layout.id === 'classic-split-grid';

  const getRankStyle = (row: PosterStandingRow, idx: number): React.CSSProperties => {
    const isTop1 = row.rank === 1;
    if (isMonoLine) {
      return {
        background: isTop1 ? `${colors.primary}26` : 'transparent',
        color: colors.textColor,
        borderBottom: `1px solid ${isTop1 ? colors.primary : colors.subtleBorder}`,
      };
    }
    if (isBoomBoom || isMangaPanel) {
      return {
        background: isTop1
          ? colors.r1Bg
          : idx % 2 === 0
            ? colors.rowBg
            : colors.rowAltBg,
        color: isTop1 ? colors.r1Text : colors.textColor,
        border: '2px solid #000000',
        boxShadow: isTop1
          ? `4px 4px 0px ${colors.secondary}`
          : '3px 3px 0px #000000',
      };
    }
    if (isTop1 && isChristmas) {
      return {
        background: `repeating-linear-gradient(135deg, ${colors.r1Bg} 0 12px, #dc2626 12px 24px)`,
        color: '#ffffff',
        border: `1.5px solid ${colors.primary}`,
        boxShadow: `0 0 14px ${colors.secondaryGlowRgba}`,
      };
    }
    if (isTop1) {
      return {
        background: colors.r1Bg,
        color: colors.r1Text,
        border: `1.5px solid ${colors.primary}`,
        boxShadow: isBrutalist
          ? `3px 3px 0px ${colors.secondary}`
          : `0 4px 16px ${colors.secondaryGlowRgba}`,
      };
    }
    return {
      background: idx % 2 === 0 ? colors.rowBg : colors.rowAltBg,
      color: colors.textColor,
      border: `${isBrutalist ? '1.5px' : '1px'} solid ${colors.borderColor}`,
      boxShadow: isBrutalist ? `2px 2px 0px ${colors.primary}88` : undefined,
    };
  };

  const getRowRadiusClass = () => {
    if (isBrutalist || isMonoLine || isChamfer) return 'rounded-none';
    if (isPills) return 'rounded-full';
    if (isGothic) return 'rounded-t-xl rounded-b-sm';
    if (
      layout.id === 'ribbon-banner-cascade' ||
      layout.id === 'sakura-petal-frame'
    )
      return 'rounded-r-xl rounded-l-sm';
    return 'rounded-lg';
  };

  const renderPosterHeader = (compact = false) => {
    const isBottomCinema = layout.structure === 'bottom-cinema';
    const isNewspaper = layout.structure === 'newspaper';

    return (
      <div
        style={{ borderColor: `${colors.primary}66` }}
        className={`relative z-10 ${
          isBottomCinema ? 'mt-20 pt-4' : ''
        } ${compact ? 'pb-2.5 mb-2.5' : 'pb-3.5 mb-3.5'} ${
          isNewspaper
            ? 'border-y-2 py-2.5 text-center'
            : 'border-b text-center'
        }`}
      >
        {isNewspaper && (
          <div
            style={{ color: colors.mutedText, borderColor: colors.subtleBorder }}
            className="mb-1.5 flex items-center justify-between border-b pb-1 font-mono-num text-[9px] font-bold uppercase tracking-widest"
          >
            <span>ESPORTS CHRONICLE</span>
            <span>OFFICIAL BOX SCORE</span>
            <span>{activeMatches} MATCHES</span>
          </div>
        )}

        {posterLogoSrc ? (
          <div className="relative mx-auto mb-1.5 inline-block">
            <img
              src={posterLogoSrc}
              alt="Organizer crest"
              title="Tap to change organizer logo"
              onClick={onClickPosterLogoUpload}
              className={`mx-auto w-auto cursor-pointer object-contain transition-transform hover:scale-105 ${
                compact ? 'h-10' : 'h-12'
              }`}
            />
            <button
              type="button"
              onClick={() => onUpdateField('posterLogoDataUrl', '')}
              title="Remove organizer logo"
              aria-label="Remove organizer logo"
              className="absolute -top-1.5 -right-2.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-white/25 bg-black/80 text-slate-300 hover:bg-rose-500 hover:text-white"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClickPosterLogoUpload}
            className="mx-auto mb-1.5 inline-flex items-center gap-1 rounded-md border border-dashed border-white/30 px-2 py-0.5 text-[10px] opacity-75 hover:opacity-100"
          >
            <Upload className="h-2.5 w-2.5" />
            <span>Add Logo</span>
          </button>
        )}

        <div
          contentEditable
          suppressContentEditableWarning
          onBlur={(e) =>
            onUpdateField('organizer', e.currentTarget.textContent?.trim() || '')
          }
          style={{ color: colors.primary }}
          className="font-mono-num text-[11px] font-bold tracking-[2px] uppercase outline-none focus:ring-1 focus:ring-amber-400/60 rounded px-1.5 inline-block max-w-full truncate"
        >
          {poster.organizer || 'D.A.G ESPORTS'}
        </div>

        <h1
          contentEditable
          suppressContentEditableWarning
          onBlur={(e) =>
            onUpdateField(
              'title',
              e.currentTarget.textContent?.trim() || tournament.name
            )
          }
          style={{
            color: colors.headlineColor,
            textShadow: isGlitch
              ? `-2px 0 ${colors.primary}, 2px 0 ${colors.secondary}`
              : isBoomBoom
                ? `3px 3px 0px #000000, 0 2px 10px ${colors.secondaryGlowRgba}`
                : `0 2px 12px ${colors.secondaryGlowRgba}`,
          }}
          className={`mt-0.5 font-extrabold tracking-wide uppercase outline-none focus:ring-1 focus:ring-amber-400/60 rounded px-2 break-words leading-tight ${
            isSerifTheme ? 'font-serif' : 'font-display'
          } ${compact ? 'text-lg' : 'text-xl sm:text-2xl'} ${
            isBoomBoom || isMangaPanel ? '-skew-x-6' : ''
          }`}
        >
          {isSpiderWeb && (
            <svg
              className="mr-1.5 inline-block h-4 w-4 align-middle"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle cx="12" cy="14" r="4" fill={colors.primary} stroke="#000" strokeWidth="1" />
              <circle cx="12" cy="8" r="2.2" fill={colors.secondary} />
              <path
                d="M8 11L3 7M8 14L2 14M8 17L4 21M16 11L21 7M16 14L22 14M16 17L20 21"
                stroke={colors.primary}
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          )}
          {poster.title || tournament.name}
        </h1>

        <p
          contentEditable
          suppressContentEditableWarning
          onBlur={(e) =>
            onUpdateField('subtitle', e.currentTarget.textContent?.trim() || '')
          }
          style={{ color: colors.textColor }}
          className="mt-1 text-[11px] font-medium opacity-85 outline-none focus:ring-1 focus:ring-amber-400/60 rounded px-2 inline-block max-w-full"
        >
          {poster.subtitle ||
            (posterMode === 'slots'
              ? `${tournament.stage} · Official Slot List (${tournament.teams.length} Teams)`
              : posterMode === 'mvp'
                ? `${tournament.stage} · Top Fraggers & MVP`
                : posterMode === 'champions'
                  ? `${tournament.stage} · Tournament Champions`
                  : `${tournament.stage} · ${activeMatches} Matches`)}
        </p>
      </div>
    );
  };

  const renderColumnHeaderBar = () => (
    <div
      style={{
        background: colors.headerBg,
        color: colors.headerText,
        borderColor: colors.borderColor,
        clipPath: isChamfer ? CHAMFER_CLIP : undefined,
      }}
      className={`relative z-10 mb-1.5 flex items-center gap-1.5 border px-2 py-1.5 font-mono-num text-[10px] font-bold uppercase tracking-wider ${getRowRadiusClass()}`}
    >
      <span className="w-6 shrink-0 text-center">#</span>
      <span className="min-w-0 flex-1 text-left">SQUAD</span>
      {poster.showMatches && <span className="w-6 shrink-0 text-center">M</span>}
      {poster.showBooyah && <span className="w-6 shrink-0 text-center">B</span>}
      {poster.showBreakdown && (
        <>
          <span className="w-8 shrink-0 text-center">PL</span>
          <span className="w-8 shrink-0 text-center">KP</span>
        </>
      )}
      <span className="w-11 shrink-0 text-center">PTS</span>
    </div>
  );

  const renderStandardRow = (
    row: PosterStandingRow,
    idx: number,
    options: { compact?: boolean } = {}
  ) => {
    const isTop1 = row.rank === 1;
    const compact = Boolean(options.compact);
    const rowStyle = getRankStyle(row, idx);
    const radiusClass = getRowRadiusClass();

    return (
      <React.Fragment key={row.team.id}>
        <div
          style={{
            ...rowStyle,
            clipPath: isChamfer ? CHAMFER_CLIP : undefined,
          }}
          className={`relative flex items-center gap-1.5 px-2 ${
            compact ? 'py-1' : 'py-1.5'
          } ${radiusClass} ${
            isGlass && !hasThreeBackdrop ? 'backdrop-blur-md' : ''
          } transition-colors`}
        >
          {/* Left ribbon / accent bar for broadcast / ribbon / side accent */}
          {(layout.structure === 'broadcast-tv' ||
            layout.structure === 'ribbon-cascade' ||
            layout.id === 'sakura-petal-frame' ||
            layout.id === 'pro-league-minimal-dark') && (
            <span
              className="absolute inset-y-0 left-0 w-1"
              style={{
                backgroundColor: isTop1 ? colors.r1Text : colors.primary,
              }}
            />
          )}

          {/* Christmas Snow-Cap Accumulation Rim along top edge of every row */}
          {isChristmas && (
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-lg opacity-85"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(224,242,254,0.85) 55%, rgba(255,255,255,0.95) 100%)',
              }}
            />
          )}

          {/* Rank Badge */}
          <div
            style={{
              backgroundColor: isSamurai
                ? '#dc2626'
                : isBoomBoom
                  ? colors.secondary
                  : isTop1
                    ? 'rgba(0,0,0,0.22)'
                    : `${colors.primary}22`,
              color: isSamurai
                ? '#ffffff'
                : isBoomBoom
                  ? '#090c14'
                  : isTop1
                    ? colors.r1Text
                    : colors.primary,
              borderColor: isSamurai
                ? '#fca5a5'
                : isBoomBoom
                  ? '#000000'
                  : isTop1
                    ? colors.r1Text
                    : `${colors.primary}44`,
              clipPath: isSpiderWeb
                ? HEX_CLIP
                : isBoomBoom
                  ? STARBURST_CLIP
                  : undefined,
            }}
            className={`flex shrink-0 items-center justify-center border font-mono-num text-[11px] font-extrabold ${
              compact ? 'h-5 w-6' : 'h-6 w-6'
            } ${
              isGothic
                ? 'rounded-t-full'
                : isSlanted
                  ? '-skew-x-12 rounded-sm'
                  : isPills
                    ? 'rounded-full'
                    : isSamurai
                      ? 'rounded-xs'
                      : 'rounded'
            }`}
          >
            {isPirate && row.rank === 1 ? (
              <Anchor className="h-3 w-3" />
            ) : (isPirate && row.rank <= 3) || (isGothic && row.rank === 1) ? (
              <Skull className="h-3 w-3" />
            ) : (
              String(row.rank).padStart(2, '0')
            )}
          </div>

          {/* Squad Logo + Editable Name */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {poster.showLogos && !compact && (
              <div className="shrink-0">
                <SquadLogoBadge
                  name={row.team.name}
                  tag={row.team.tag}
                  slot={row.team.slot}
                  logoDataUrl={row.team.logoDataUrl}
                  size="sm"
                  editable
                  onLogoChange={(url) => onUpdateTeamLogo(row.team.id, url)}
                  onError={onAssetError}
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <span
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    onSetOverride(
                      row.team.id,
                      'name',
                      e.currentTarget.textContent ?? ''
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  className={`block min-w-0 truncate font-semibold outline-none focus:ring-1 focus:ring-amber-400/70 rounded px-0.5 ${
                    compact ? 'text-[11px]' : 'text-xs'
                  }`}
                >
                  {row.displayName}
                </span>
                {row.hasOverride && (
                  <button
                    type="button"
                    onClick={() => onResetRowOverride(row.team.id)}
                    title="Reset manual edits for this squad"
                    aria-label={`Reset overrides for ${row.displayName}`}
                    className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
              {!compact &&
                (row.championRushWinner || row.championRushEligible) && (
                  <span
                    style={{ color: isTop1 ? colors.r1Text : colors.primary }}
                    className="block font-mono-num text-[9px] font-bold uppercase tracking-wider leading-none"
                  >
                    {row.championRushWinner ? 'Champion' : 'Match Pt'}
                  </span>
                )}
            </div>
          </div>

          {/* Numeric Columns (Editable) */}
          {!compact && poster.showMatches && (
            <EditableCell
              value={row.matches}
              widthClass="w-6"
              onCommit={(val) => onSetOverride(row.team.id, 'matches', val)}
            />
          )}
          {!compact && poster.showBooyah && (
            <EditableCell
              value={row.booyah}
              widthClass="w-6"
              onCommit={(val) => onSetOverride(row.team.id, 'booyah', val)}
            />
          )}
          {!compact && poster.showBreakdown && (
            <>
              <EditableCell
                value={row.place}
                widthClass="w-8"
                onCommit={(val) => onSetOverride(row.team.id, 'place', val)}
              />
              <EditableCell
                value={row.kills}
                widthClass="w-8"
                onCommit={(val) => onSetOverride(row.team.id, 'kills', val)}
              />
            </>
          )}

          {/* Total Badge */}
          <div
            contentEditable
            suppressContentEditableWarning
            inputMode="numeric"
            onBlur={(e) =>
              onSetOverride(
                row.team.id,
                'total',
                e.currentTarget.textContent ?? ''
              )
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            style={{
              background: colors.totalBg,
              color: colors.totalText,
              clipPath: isChamfer
                ? 'polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)'
                : undefined,
            }}
            className={`shrink-0 py-1 text-center font-mono-num font-extrabold outline-none focus:ring-1 focus:ring-white cursor-text ${
              compact ? 'w-9 text-xs' : 'w-11 text-sm'
            } ${
              isPills
                ? 'rounded-full'
                : isBrutalist || isChamfer
                  ? 'rounded-none'
                  : 'rounded-md'
            }`}
          >
            {row.total}
          </div>
        </div>

        {isSpiderWeb && idx < posterRows.length - 1 && (
          <svg
            className="h-2 w-full opacity-45"
            viewBox="0 0 320 10"
            preserveAspectRatio="none"
            fill="none"
          >
            <path
              d="M0 5Q40 0 80 5T160 5T240 5T320 5"
              stroke={colors.primary}
              strokeWidth="1"
              strokeDasharray="4 3"
            />
          </svg>
        )}

        {isDragon && row.rank === 3 && posterRows.length > 3 && (
          <svg
            className="my-1 h-3 w-full opacity-75"
            viewBox="0 0 320 14"
            preserveAspectRatio="none"
            fill="none"
          >
            <path
              d="M12 12L96 2M110 12L210 2M224 12L308 2"
              stroke={colors.primary}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        )}

        {hasCutoff && row.rank === cutoff && (
          <div
            style={{ color: colors.primary, borderColor: `${colors.primary}66` }}
            className="my-1 border-y border-dashed py-0.5 text-center font-mono-num text-[10px] font-bold uppercase tracking-widest"
          >
            Top {cutoff} Qualify
          </div>
        )}
      </React.Fragment>
    );
  };

  const bodyArgs = {
    poster,
    posterRows,
    layout,
    colors,
    isMangaPanel,
    isGothic,
    hasThreeBackdrop,
    renderColumnHeaderBar,
    renderStandardRow,
    onSetOverride,
    onUpdateTeamLogo,
    onAssetError,
  };

  /* -------------------- OUTER FRAME & SIDE-RIBBON WRAPPER -------------------- */

  const isSideRibbon = layout.structure === 'side-ribbon';
  const isBroadcastFooter =
    layout.structure === 'broadcast-tv' ||
    layout.structure === 'slanted-broadcast' ||
    layout.id === 'esports-broadcast-tv';

  return (
    <div
      style={{
        ...posterStyle,
        borderColor: colors.primary,
        color: colors.textColor,
        boxShadow: `0 18px 42px rgba(0,0,0,0.65), 0 0 24px ${colors.secondaryGlowRgba}`,
      }}
      className={`relative w-full overflow-hidden border-2 shadow-2xl transition-all ${
        isBrutalist ? 'rounded-none' : 'rounded-2xl'
      } ${readOnlyPreview ? 'pointer-events-none select-none' : ''}`}
    >
      {/* Optional Live 3D Three.js Stage (rendered behind SVG frames & scoreboard) */}
      {threeBackdropNode}

      {/* Optional Floating Character Cutout Artwork Layer */}
      {poster.characterCutoutDataUrl && (
        <img
          src={poster.characterCutoutDataUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-6 z-[4] max-h-[68%] w-auto max-w-[78%] object-contain object-right-top opacity-85 drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
        />
      )}

      {/* Per-Layout + Backdrop Custom Inline SVG Decorations */}
      <PosterLayoutDecorations
        layout={layout}
        colors={colors}
        decorVariant={decorVariant}
      />

      <div className={`relative z-10 flex ${isSideRibbon ? 'flex-row' : 'flex-col'}`}>
        {isSideRibbon && (
          <div
            style={{
              background: colors.primary,
              color: colors.primaryContrast,
            }}
            className="flex w-7 shrink-0 flex-col items-center justify-between py-3 px-1 font-mono-num text-[9px] font-black uppercase tracking-[2px]"
          >
            {isSamurai ? (
              <span className="rounded-xs border border-current px-0.5 py-0.5 text-[8px] font-black">
                DAG
              </span>
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span
              style={{ writingMode: 'vertical-rl' }}
              className="rotate-180 truncate max-h-56"
            >
              {(poster.organizer || 'D.A.G ESPORTS')} · {tournament.stage}
            </span>
            <span className="font-mono-num text-[8px]">#1–{posterRows.length}</span>
          </div>
        )}

        <div className="min-w-0 flex-1 p-3.5">
          {renderPosterHeader(isSideRibbon)}

          {posterMode === 'slots' ? (
            <div className="relative z-10 space-y-1.5">
              <div
                style={{
                  background: colors.headerBg,
                  color: colors.headerText,
                  borderColor: colors.borderColor,
                }}
                className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 font-mono-num text-[10px] font-bold uppercase tracking-wider"
              >
                <span>SLOT · SQUAD</span>
                <span>TAG / ROSTER</span>
              </div>
              <div className="grid grid-cols-1 gap-1">
                {[...tournament.teams]
                  .sort((a, b) => a.slot - b.slot)
                  .slice(0, 12)
                  .map((team, idx) => (
                    <div
                      key={team.id}
                      style={{
                        background: idx % 2 === 0 ? colors.rowBg : colors.rowAltBg,
                        color: colors.textColor,
                        borderColor: colors.borderColor,
                      }}
                      className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          style={{
                            backgroundColor: `${colors.primary}22`,
                            color: colors.primary,
                            borderColor: `${colors.primary}55`,
                          }}
                          className="flex h-6 w-7 shrink-0 items-center justify-center rounded border font-mono-num text-[11px] font-extrabold"
                        >
                          #{String(team.slot).padStart(2, '0')}
                        </span>
                        {poster.showLogos && (
                          <SquadLogoBadge
                            name={team.name}
                            tag={team.tag}
                            slot={team.slot}
                            logoDataUrl={team.logoDataUrl}
                            size="xs"
                          />
                        )}
                        <span className="truncate text-xs font-semibold">
                          {team.name}
                        </span>
                      </div>
                      <span
                        style={{ color: colors.primary }}
                        className="shrink-0 font-mono-num text-[10px] font-bold uppercase"
                      >
                        {team.tag || `S${team.slot}`}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          ) : posterMode === 'mvp' ? (
            <div className="relative z-10 space-y-1.5">
              <div
                style={{
                  background: colors.headerBg,
                  color: colors.headerText,
                  borderColor: colors.borderColor,
                }}
                className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5 font-mono-num text-[10px] font-bold uppercase tracking-wider"
              >
                <span className="w-6 text-center">#</span>
                <span className="min-w-0 flex-1">PLAYER IGN</span>
                <span className="w-10 text-center">AVG</span>
                <span className="w-11 text-center">KILLS</span>
              </div>
              {mvpRows.length === 0 ? (
                <div
                  style={{
                    background: colors.rowBg,
                    color: colors.mutedText,
                    borderColor: colors.borderColor,
                  }}
                  className="rounded-lg border px-3 py-6 text-center text-xs"
                >
                  Assign per-player kills inside Matches to display MVP Leaderboard.
                </div>
              ) : (
                mvpRows.slice(0, 10).map((mRow, idx) => {
                  const isTop1 = mRow.rank === 1;
                  return (
                    <div
                      key={`${mRow.team.id}-${mRow.playerName}`}
                      style={{
                        background: isTop1
                          ? colors.r1Bg
                          : idx % 2 === 0
                            ? colors.rowBg
                            : colors.rowAltBg,
                        color: isTop1 ? colors.r1Text : colors.textColor,
                        borderColor: isTop1 ? colors.primary : colors.borderColor,
                      }}
                      className="flex items-center gap-2 rounded-lg border px-2 py-1.5"
                    >
                      <span
                        style={{
                          backgroundColor: isTop1
                            ? 'rgba(0,0,0,0.22)'
                            : `${colors.primary}22`,
                          color: isTop1 ? colors.r1Text : colors.primary,
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono-num text-[11px] font-extrabold"
                      >
                        {String(mRow.rank).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold">
                          {mRow.playerName}
                        </div>
                        <div className="truncate font-mono-num text-[9px] opacity-75">
                          {mRow.team.tag ? `[${mRow.team.tag}] ` : ''}
                          {mRow.team.name}
                        </div>
                      </div>
                      <span className="w-10 shrink-0 text-center font-mono-num text-[11px] font-semibold">
                        {mRow.avgKills.toFixed(1)}
                      </span>
                      <span
                        style={{
                          background: colors.totalBg,
                          color: colors.totalText,
                        }}
                        className="w-11 shrink-0 rounded-md py-1 text-center font-mono-num text-xs font-extrabold"
                      >
                        {mRow.totalKills}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          ) : posterMode === 'champions' ? (
            <div className="relative z-10 space-y-2">
              {/* Top 3 Champions Showcase */}
              <div className="grid grid-cols-3 gap-1.5 items-end">
                {[posterRows[1], posterRows[0], posterRows[2]].map((pRow, podIdx) => {
                  if (!pRow) return <div key={podIdx} />;
                  const isFirst = pRow.rank === 1;
                  return (
                    <div
                      key={pRow.team.id}
                      style={{
                        background: isFirst ? colors.r1Bg : colors.rowBg,
                        color: isFirst ? colors.r1Text : colors.textColor,
                        borderColor: isFirst ? colors.primary : colors.borderColor,
                      }}
                      className={`flex flex-col items-center rounded-xl border p-2 text-center ${
                        isFirst ? 'pb-3 shadow-lg' : 'opacity-95'
                      }`}
                    >
                      <span
                        style={{
                          background: isFirst ? colors.totalBg : `${colors.primary}25`,
                          color: isFirst ? colors.totalText : colors.primary,
                        }}
                        className="mb-1 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-extrabold"
                      >
                        {isFirst ? '#1 CHAMP' : `#${pRow.rank}`}
                      </span>
                      {poster.showLogos && (
                        <SquadLogoBadge
                          name={pRow.team.name}
                          tag={pRow.team.tag}
                          slot={pRow.team.slot}
                          logoDataUrl={pRow.team.logoDataUrl}
                          size={isFirst ? 'md' : 'sm'}
                        />
                      )}
                      <div className="mt-1 w-full truncate text-[11px] font-bold">
                        {pRow.displayName}
                      </div>
                      <div className="font-mono-num text-xs font-extrabold">
                        {pRow.total} PTS
                      </div>
                    </div>
                  );
                })}
              </div>

              {mvpRows[0] && (
                <div
                  style={{
                    background: colors.headerBg,
                    color: colors.headerText,
                    borderColor: colors.primary,
                  }}
                  className="flex items-center justify-between rounded-xl border px-3 py-2"
                >
                  <div className="min-w-0">
                    <div
                      style={{ color: colors.primary }}
                      className="font-mono-num text-[9px] font-bold uppercase tracking-widest"
                    >
                      FINALS MVP · TOP FRAGGER
                    </div>
                    <div className="truncate text-xs font-extrabold">
                      {mvpRows[0].playerName} ({mvpRows[0].team.tag || mvpRows[0].team.name})
                    </div>
                  </div>
                  <div
                    style={{
                      background: colors.totalBg,
                      color: colors.totalText,
                    }}
                    className="rounded-lg px-2.5 py-1 font-mono-num text-xs font-extrabold shrink-0"
                  >
                    {mvpRows[0].totalKills} KILLS
                  </div>
                </div>
              )}

              <div className="space-y-1">
                {posterRows.slice(3, 8).map((row, idx) =>
                  renderStandardRow(row, idx + 3, { compact: true })
                )}
              </div>
            </div>
          ) : (
            renderLayoutBody(bodyArgs)
          )}

          {/* Footer / Broadcast Ticker */}
          <div
            style={{
              borderColor: `${colors.primary}44`,
              color: colors.mutedText,
            }}
            className={`relative z-10 mt-3 flex flex-wrap items-center justify-between gap-1 border-t pt-2 font-mono-num text-[9px] uppercase tracking-wider ${
              isBroadcastFooter ? 'px-2 py-1 rounded bg-black/35' : ''
            }`}
          >
            <span>
              {isBroadcastFooter
                ? `LIVE BROADCAST · ${tournament.stage}`
                : `${poster.organizer || 'D.A.G'} · ${
                    posterMode === 'slots'
                      ? 'SLOT LIST'
                      : posterMode === 'mvp'
                        ? 'MVP LEADERBOARD'
                        : posterMode === 'champions'
                          ? 'CHAMPIONS PODIUM'
                          : 'OFFICIAL STANDINGS'
                  }`}
            </span>
            <span style={{ color: colors.primary }}>#{layout.number} {layout.name}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface EditableCellProps {
  value: number;
  widthClass: string;
  onCommit: (raw: string) => void;
}

const EditableCell: React.FC<EditableCellProps> = ({
  value,
  widthClass,
  onCommit,
}) => (
  <span
    contentEditable
    suppressContentEditableWarning
    inputMode="numeric"
    onBlur={(e) => onCommit(e.currentTarget.textContent ?? '')}
    onKeyDown={(e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.currentTarget.blur();
      }
    }}
    className={`${widthClass} shrink-0 text-center font-mono-num text-[11px] font-semibold outline-none focus:ring-1 focus:ring-amber-400/70 rounded cursor-text`}
  >
    {value}
  </span>
);
