import React from 'react';
import { Crown, Flame, Skull, Trophy } from 'lucide-react';
import {
  EffectivePosterColors,
  PosterLayoutDefinition,
} from '../data/posterLayouts';
import {
  PosterConfig,
  PosterOverride,
  PosterStandingRow,
} from '../types/tournament';
import { SquadLogoBadge } from './SquadLogoBadge';

export interface LayoutBodyRendererArgs {
  poster: PosterConfig;
  posterRows: PosterStandingRow[];
  layout: PosterLayoutDefinition;
  colors: EffectivePosterColors;
  isMangaPanel: boolean;
  isGothic: boolean;
  hasThreeBackdrop: boolean;
  renderColumnHeaderBar: () => React.ReactNode;
  renderStandardRow: (
    row: PosterStandingRow,
    idx: number,
    options?: { compact?: boolean }
  ) => React.ReactNode;
  onSetOverride: (
    teamId: string,
    field: keyof PosterOverride,
    raw: string
  ) => void;
  onUpdateTeamLogo: (teamId: string, logoDataUrl: string) => void;
  onAssetError: (err: string | null) => void;
}

export const renderLayoutBody = (
  args: LayoutBodyRendererArgs
): React.ReactNode => {
  const {
    poster,
    posterRows,
    layout,
    colors,
    isMangaPanel,
    isGothic,
    renderColumnHeaderBar,
    renderStandardRow,
    onSetOverride,
    onUpdateTeamLogo,
    onAssetError,
  } = args;

  // 0S. Pro Broadcast Slanted Bars (#3) — Segmented -skew-x-[12deg] parallelogram cells with '|' dividers
  if (layout.structure === 'slanted-broadcast') {
    return (
      <div className="relative z-10 space-y-1.5">
        {/* Segmented Slanted Header Bar */}
        <div className="flex items-stretch gap-1 px-0.5 font-mono-num text-[9px] font-extrabold uppercase tracking-wider">
          <div
            style={{ background: colors.headerBg, color: colors.headerText, borderColor: colors.borderColor }}
            className="flex w-9 shrink-0 -skew-x-[12deg] items-center justify-center border py-1.5"
          >
            <span className="skew-x-[12deg]">RANK</span>
          </div>
          <div
            style={{ background: colors.headerBg, color: colors.headerText, borderColor: colors.borderColor }}
            className="flex min-w-0 flex-1 -skew-x-[12deg] items-center border px-2 py-1.5"
          >
            <span className="skew-x-[12deg] truncate">TEAM</span>
          </div>
          {poster.showBooyah && (
            <div
              style={{ background: colors.headerBg, color: colors.headerText, borderColor: colors.borderColor }}
              className="flex w-7 shrink-0 -skew-x-[12deg] items-center justify-center border py-1.5"
            >
              <span className="skew-x-[12deg]">WIN</span>
            </div>
          )}
          {poster.showBreakdown && (
            <>
              <div
                style={{ background: colors.headerBg, color: colors.headerText, borderColor: colors.borderColor }}
                className="flex w-8 shrink-0 -skew-x-[12deg] items-center justify-center border py-1.5"
              >
                <span className="skew-x-[12deg]">POINT</span>
              </div>
              <div
                style={{ background: colors.headerBg, color: colors.headerText, borderColor: colors.borderColor }}
                className="flex w-8 shrink-0 -skew-x-[12deg] items-center justify-center border py-1.5"
              >
                <span className="skew-x-[12deg]">KILLS</span>
              </div>
            </>
          )}
          <div
            style={{ background: colors.primary, color: colors.primaryContrast, borderColor: colors.primary }}
            className="flex w-10 shrink-0 -skew-x-[12deg] items-center justify-center border py-1.5"
          >
            <span className="skew-x-[12deg]">TOTAL</span>
          </div>
        </div>

        {/* Slanted Parallelogram Team Rows */}
        <div className="space-y-1">
          {posterRows.map((row, idx) => {
            const isTop1 = row.rank === 1;
            const cellBg = isTop1
              ? colors.r1Bg
              : idx % 2 === 0
                ? colors.rowBg
                : colors.rowAltBg;
            const cellText = isTop1 ? colors.r1Text : colors.textColor;
            const cellBorder = isTop1 ? colors.primary : colors.subtleBorder;

            return (
              <div
                key={row.team.id}
                className="flex items-stretch gap-1 px-0.5"
              >
                {/* RANK Cell */}
                <div
                  style={{
                    background: isTop1 ? colors.primary : cellBg,
                    color: isTop1 ? colors.primaryContrast : colors.primary,
                    borderColor: cellBorder,
                  }}
                  className="flex w-9 shrink-0 -skew-x-[12deg] items-center justify-center border py-1.5 font-mono-num text-[11px] font-black"
                >
                  <span className="skew-x-[12deg]">#{row.rank}</span>
                </div>

                {/* TEAM Cell */}
                <div
                  style={{
                    background: cellBg,
                    color: cellText,
                    borderColor: cellBorder,
                  }}
                  className="flex min-w-0 flex-1 -skew-x-[12deg] items-center gap-1.5 border px-2 py-1"
                >
                  <div className="flex min-w-0 flex-1 skew-x-[12deg] items-center gap-1.5">
                    {poster.showLogos && (
                      <div className="shrink-0">
                        <SquadLogoBadge
                          name={row.team.name}
                          tag={row.team.tag}
                          slot={row.team.slot}
                          logoDataUrl={row.team.logoDataUrl}
                          size="sm"
                          editable
                          onLogoChange={(url) =>
                            onUpdateTeamLogo(row.team.id, url)
                          }
                          onError={onAssetError}
                        />
                      </div>
                    )}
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
                      className="block min-w-0 flex-1 truncate text-xs font-bold outline-none focus:ring-1 focus:ring-amber-400/70 rounded px-0.5"
                    >
                      {row.displayName}
                    </span>
                  </div>
                </div>

                {/* WIN Cell */}
                {poster.showBooyah && (
                  <div
                    style={{
                      background: cellBg,
                      color: cellText,
                      borderColor: cellBorder,
                    }}
                    className="flex w-7 shrink-0 -skew-x-[12deg] items-center justify-center border py-1 font-mono-num text-[11px] font-semibold"
                  >
                    <span
                      contentEditable
                      suppressContentEditableWarning
                      inputMode="numeric"
                      onBlur={(e) =>
                        onSetOverride(
                          row.team.id,
                          'booyah',
                          e.currentTarget.textContent ?? ''
                        )
                      }
                      className="skew-x-[12deg] outline-none"
                    >
                      {row.booyah}
                    </span>
                  </div>
                )}

                {/* PLACEMENT POINT & KILLS Cells */}
                {poster.showBreakdown && (
                  <>
                    <div
                      style={{
                        background: cellBg,
                        color: cellText,
                        borderColor: cellBorder,
                      }}
                      className="flex w-8 shrink-0 -skew-x-[12deg] items-center justify-center border py-1 font-mono-num text-[11px] font-semibold"
                    >
                      <span
                        contentEditable
                        suppressContentEditableWarning
                        inputMode="numeric"
                        onBlur={(e) =>
                          onSetOverride(
                            row.team.id,
                            'place',
                            e.currentTarget.textContent ?? ''
                          )
                        }
                        className="skew-x-[12deg] outline-none"
                      >
                        {row.place}
                      </span>
                    </div>
                    <div
                      style={{
                        background: cellBg,
                        color: cellText,
                        borderColor: cellBorder,
                      }}
                      className="flex w-8 shrink-0 -skew-x-[12deg] items-center justify-center border py-1 font-mono-num text-[11px] font-semibold"
                    >
                      <span
                        contentEditable
                        suppressContentEditableWarning
                        inputMode="numeric"
                        onBlur={(e) =>
                          onSetOverride(
                            row.team.id,
                            'kills',
                            e.currentTarget.textContent ?? ''
                          )
                        }
                        className="skew-x-[12deg] outline-none"
                      >
                        {row.kills}
                      </span>
                    </div>
                  </>
                )}

                {/* TOTAL Cell */}
                <div
                  style={{
                    background: isTop1 ? colors.totalBg : colors.headerBg,
                    color: isTop1 ? colors.totalText : colors.primary,
                    borderColor: colors.primary,
                  }}
                  className="flex w-10 shrink-0 -skew-x-[12deg] items-center justify-center border py-1 font-mono-num text-xs font-black"
                >
                  <span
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
                    className="skew-x-[12deg] outline-none"
                  >
                    {row.total}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 0A. Anime Manga Impact (#2)
  if (isMangaPanel) {
    const top3 = posterRows.slice(0, 3);
    const rest = posterRows.slice(3);
    return (
      <div className="relative z-10 space-y-2.5">
        {top3.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5">
            {top3.map((row, idx) => {
              const isFirst = idx === 0;
              return (
                <div
                  key={row.team.id}
                  style={{
                    background: isFirst ? colors.r1Bg : colors.rowBg,
                    color: isFirst ? colors.r1Text : colors.textColor,
                    boxShadow: `3px 3px 0px ${isFirst ? colors.secondary : '#000000'}`,
                  }}
                  className="-skew-x-2 flex min-w-0 flex-col items-center border-2 border-black p-1.5 text-center"
                >
                  <span
                    style={{
                      backgroundColor: isFirst ? '#000000' : colors.primary,
                      color: isFirst ? colors.primary : colors.primaryContrast,
                    }}
                    className="px-1.5 py-0.5 font-mono-num text-[9px] font-black uppercase"
                  >
                    {isFirst ? '#1 覇者' : `#${row.rank}`}
                  </span>
                  {poster.showLogos && (
                    <div className="my-1 skew-x-2">
                      <SquadLogoBadge
                        name={row.team.name}
                        tag={row.team.tag}
                        slot={row.team.slot}
                        logoDataUrl={row.team.logoDataUrl}
                        size="sm"
                        editable
                        onLogoChange={(url) =>
                          onUpdateTeamLogo(row.team.id, url)
                        }
                        onError={onAssetError}
                      />
                    </div>
                  )}
                  <span className="w-full truncate text-[11px] font-black uppercase">
                    {row.displayName}
                  </span>
                  <span className="font-mono-num text-[9px] opacity-80">
                    {row.kills}K · {row.booyah}B
                  </span>
                  <span
                    style={{
                      background: colors.totalBg,
                      color: colors.totalText,
                    }}
                    className="mt-1 w-full border border-black py-0.5 font-mono-num text-xs font-black"
                  >
                    {row.total} PTS
                  </span>
                </div>
              );
            })}
          </div>
        )}
        {rest.length > 0 && (
          <div className="space-y-1.5">
            {renderColumnHeaderBar()}
            {rest.map((row, idx) => renderStandardRow(row, idx + 3))}
          </div>
        )}
      </div>
    );
  }

  // 0B. Graveyard Gothic
  if (isGothic) {
    const top3 = posterRows.slice(0, 3);
    const rest = posterRows.slice(3);
    return (
      <div className="relative z-10 space-y-2.5">
        {top3.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5 items-end">
            {top3.map((row, idx) => {
              const isFirst = idx === 0;
              return (
                <div
                  key={row.team.id}
                  style={{
                    background: isFirst ? colors.r1Bg : colors.rowBg,
                    color: isFirst ? colors.r1Text : colors.textColor,
                    borderColor: colors.primary,
                    boxShadow: isFirst
                      ? `0 0 18px ${colors.secondaryGlowRgba}`
                      : undefined,
                  }}
                  className={`flex min-w-0 flex-col items-center rounded-t-[24px] rounded-b-sm border p-2 text-center ${
                    isFirst ? 'pt-3' : 'pt-2'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1 font-serif text-[10px] font-black uppercase">
                    {isFirst ? (
                      <Skull className="h-3.5 w-3.5" />
                    ) : (
                      <Crown className="h-3 w-3 opacity-75" />
                    )}
                    <span>#{row.rank}</span>
                  </div>
                  {poster.showLogos && (
                    <div className="mb-1">
                      <SquadLogoBadge
                        name={row.team.name}
                        tag={row.team.tag}
                        slot={row.team.slot}
                        logoDataUrl={row.team.logoDataUrl}
                        size="sm"
                        editable
                        onLogoChange={(url) =>
                          onUpdateTeamLogo(row.team.id, url)
                        }
                        onError={onAssetError}
                      />
                    </div>
                  )}
                  <div className="w-full truncate font-serif text-[11px] font-bold">
                    {row.displayName}
                  </div>
                  <div className="font-mono-num text-[9px] opacity-75">
                    {row.kills}K · {row.booyah}B
                  </div>
                  <div
                    style={{
                      background: colors.totalBg,
                      color: colors.totalText,
                    }}
                    className="mt-1.5 w-full rounded-xs py-0.5 font-mono-num text-xs font-black"
                  >
                    {row.total} PTS
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {rest.length > 0 && (
          <div className="space-y-1.5">
            <svg
              className="h-3 w-full opacity-70"
              viewBox="0 0 320 12"
              preserveAspectRatio="none"
              fill="none"
            >
              <line x1="0" y1="8" x2="320" y2="8" stroke={colors.primary} strokeWidth="1.2" />
              <path
                d="M16 12V3L20 0L24 3V12M48 12V3L52 0L56 3V12M80 12V3L84 0L88 3V12M112 12V3L116 0L120 3V12M144 12V3L148 0L152 3V12M176 12V3L180 0L184 3V12M208 12V3L212 0L216 3V12M240 12V3L244 0L248 3V12M272 12V3L276 0L280 3V12M304 12V3L308 0L312 3V12"
                stroke={colors.primary}
                strokeWidth="1.2"
              />
            </svg>
            {renderColumnHeaderBar()}
            {rest.map((row, idx) => renderStandardRow(row, idx + 3))}
          </div>
        )}
      </div>
    );
  }

  // 1. Classic Split Grid & Dual-Column Trophy Tower
  if (
    layout.structure === 'split-grid' ||
    layout.structure === 'trophy-tower'
  ) {
    const top1 = posterRows[0];
    const pool =
      layout.structure === 'split-grid' ? posterRows : posterRows.slice(1);
    const mid = Math.ceil(pool.length / 2);
    const leftCol = pool.slice(0, mid);
    const rightCol = pool.slice(mid);

    return (
      <div className="relative z-10 space-y-2">
        {layout.structure === 'trophy-tower' && top1 && (
          <div
            style={{
              background: colors.r1Bg,
              color: colors.r1Text,
              borderColor: colors.primary,
              boxShadow: `0 6px 20px ${colors.secondaryGlowRgba}`,
            }}
            className="flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Crown className="h-4 w-4 shrink-0" />
              {poster.showLogos && (
                <SquadLogoBadge
                  name={top1.team.name}
                  tag={top1.team.tag}
                  slot={top1.team.slot}
                  logoDataUrl={top1.team.logoDataUrl}
                  size="sm"
                  editable
                  onLogoChange={(url) => onUpdateTeamLogo(top1.team.id, url)}
                  onError={onAssetError}
                />
              )}
              <div className="min-w-0">
                <span className="block font-mono-num text-[9px] font-bold uppercase opacity-80">
                  #01 Tournament Leader
                </span>
                <span className="block truncate text-xs font-extrabold">
                  {top1.displayName}
                </span>
              </div>
            </div>
            <div
              style={{ background: colors.totalBg, color: colors.totalText }}
              className="shrink-0 rounded-lg px-2.5 py-1 font-mono-num text-sm font-black border border-black/20"
            >
              {top1.total}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5 items-start">
          <div className="space-y-1.5 min-w-0">
            {leftCol.map((row, idx) =>
              renderStandardRow(row, idx, { compact: true })
            )}
          </div>
          <div className="space-y-1.5 min-w-0">
            {rightCol.map((row, idx) =>
              renderStandardRow(row, idx + mid, { compact: true })
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. Magazine Hero Split
  if (layout.structure === 'magazine-hero') {
    const leader = posterRows[0];
    return (
      <div className="relative z-10 grid grid-cols-12 gap-2 items-stretch">
        <div
          style={{
            background: colors.rowBg,
            borderColor: colors.primary,
            boxShadow: `0 0 18px ${colors.secondaryGlowRgba}`,
          }}
          className="col-span-5 relative flex flex-col justify-between overflow-hidden rounded-xl border p-2.5"
        >
          <span
            style={{ color: colors.primary }}
            className="pointer-events-none absolute -top-3 -right-2 font-display text-6xl font-black opacity-15 leading-none"
          >
            #1
          </span>
          <div>
            <span
              style={{ backgroundColor: colors.primary, color: colors.primaryContrast }}
              className="inline-block rounded px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold uppercase tracking-wider"
            >
              MVP / Leader
            </span>
            {leader && (
              <div className="mt-2.5 flex flex-col items-start gap-1.5">
                {poster.showLogos && (
                  <SquadLogoBadge
                    name={leader.team.name}
                    tag={leader.team.tag}
                    slot={leader.team.slot}
                    logoDataUrl={leader.team.logoDataUrl}
                    size="md"
                    editable
                    onLogoChange={(url) =>
                      onUpdateTeamLogo(leader.team.id, url)
                    }
                    onError={onAssetError}
                  />
                )}
                <div
                  style={{ color: colors.textColor }}
                  className="w-full break-words font-display text-sm font-extrabold leading-tight"
                >
                  {leader.displayName}
                </div>
              </div>
            )}
          </div>

          {leader && (
            <div className="mt-3 space-y-1 border-t border-white/10 pt-2">
              <div className="flex justify-between font-mono-num text-[10px]">
                <span style={{ color: colors.mutedText }}>KILLS</span>
                <span style={{ color: colors.textColor }} className="font-bold">
                  {leader.kills}
                </span>
              </div>
              <div className="flex justify-between font-mono-num text-[10px]">
                <span style={{ color: colors.mutedText }}>BOOYAH</span>
                <span style={{ color: colors.textColor }} className="font-bold">
                  {leader.booyah}
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span
                  style={{ color: colors.primary }}
                  className="font-mono-num text-[10px] font-bold uppercase"
                >
                  PTS
                </span>
                <span
                  style={{ color: colors.primary }}
                  className="font-mono-num text-xl font-black leading-none"
                >
                  {leader.total}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="col-span-7 min-w-0 space-y-1">
          {posterRows.map((row, idx) =>
            renderStandardRow(row, idx, { compact: true })
          )}
        </div>
      </div>
    );
  }

  // 3. Podium Spotlight Top-3
  if (layout.structure === 'podium-top3') {
    const top1 = posterRows[0];
    const top2 = posterRows[1];
    const top3 = posterRows[2];
    const rest = posterRows.slice(3);
    const podiumOrder = [
      top2 ? { row: top2, place: 2, heightClass: 'mt-3' } : null,
      top1 ? { row: top1, place: 1, heightClass: 'mt-0' } : null,
      top3 ? { row: top3, place: 3, heightClass: 'mt-4' } : null,
    ].filter(Boolean) as Array<{
      row: PosterStandingRow;
      place: number;
      heightClass: string;
    }>;

    return (
      <div className="relative z-10 space-y-3">
        {podiumOrder.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5 items-end">
            {podiumOrder.map(({ row, place, heightClass }) => {
              const isFirst = place === 1;
              return (
                <div
                  key={row.team.id}
                  style={{
                    background: isFirst ? colors.r1Bg : colors.rowBg,
                    color: isFirst ? colors.r1Text : colors.textColor,
                    borderColor: isFirst ? colors.primary : colors.borderColor,
                    boxShadow: isFirst
                      ? `0 6px 20px ${colors.secondaryGlowRgba}`
                      : undefined,
                  }}
                  className={`${heightClass} flex min-w-0 flex-col items-center rounded-xl border p-2 text-center`}
                >
                  <div className="mb-1 flex items-center gap-1 font-mono-num text-[10px] font-black uppercase">
                    {isFirst ? (
                      <Crown className="h-3.5 w-3.5" />
                    ) : (
                      <Trophy className="h-3 w-3 opacity-80" />
                    )}
                    <span>#{place}</span>
                  </div>
                  {poster.showLogos && (
                    <div className="mb-1">
                      <SquadLogoBadge
                        name={row.team.name}
                        tag={row.team.tag}
                        slot={row.team.slot}
                        logoDataUrl={row.team.logoDataUrl}
                        size="sm"
                        editable
                        onLogoChange={(url) =>
                          onUpdateTeamLogo(row.team.id, url)
                        }
                        onError={onAssetError}
                      />
                    </div>
                  )}
                  <div className="w-full truncate text-[11px] font-bold">
                    {row.displayName}
                  </div>
                  <div className="mt-0.5 text-[9px] font-mono-num opacity-80">
                    {row.kills}K · {row.booyah}B
                  </div>
                  <div
                    style={{
                      background: colors.totalBg,
                      color: colors.totalText,
                    }}
                    className="mt-1.5 w-full rounded-md py-0.5 font-mono-num text-xs font-black"
                  >
                    {row.total} PTS
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {rest.length > 0 && (
          <div className="space-y-1.5">
            {renderColumnHeaderBar()}
            {rest.map((row, idx) => renderStandardRow(row, idx + 3))}
          </div>
        )}
      </div>
    );
  }

  // 4. Compact 16-Team Matrix
  if (layout.structure === 'matrix-16') {
    return (
      <div className="relative z-10 grid grid-cols-2 gap-1.5">
        {posterRows.map((row, idx) => {
          const isTop1 = row.rank === 1;
          return (
            <div
              key={row.team.id}
              style={{
                background: isTop1
                  ? colors.r1Bg
                  : idx % 2 === 0
                    ? colors.rowBg
                    : colors.rowAltBg,
                color: isTop1 ? colors.r1Text : colors.textColor,
                borderColor: isTop1 ? colors.primary : colors.borderColor,
              }}
              className="flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  style={{
                    color: isTop1 ? colors.r1Text : colors.primary,
                  }}
                  className="font-mono-num text-[10px] font-extrabold shrink-0"
                >
                  #{String(row.rank).padStart(2, '0')}
                </span>
                {poster.showLogos && (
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
                )}
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-bold">
                    {row.displayName}
                  </div>
                  <div className="font-mono-num text-[9px] opacity-75">
                    {row.kills}K · {row.place}P
                  </div>
                </div>
              </div>
              <span
                style={{
                  background: colors.totalBg,
                  color: colors.totalText,
                }}
                className="shrink-0 rounded px-1.5 py-0.5 font-mono-num text-xs font-black"
              >
                {row.total}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  // 5. Split VS Rivalry Header
  if (layout.structure === 'rivalry-vs') {
    const t1 = posterRows[0];
    const t2 = posterRows[1];
    const gap = t1 && t2 ? t1.total - t2.total : 0;

    return (
      <div className="relative z-10 space-y-2.5">
        {t1 && t2 && (
          <div
            style={{
              background: colors.rowBg,
              borderColor: colors.primary,
            }}
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border p-2.5"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              {poster.showLogos && (
                <SquadLogoBadge
                  name={t1.team.name}
                  tag={t1.team.tag}
                  slot={t1.team.slot}
                  logoDataUrl={t1.team.logoDataUrl}
                  size="sm"
                  editable
                  onLogoChange={(url) => onUpdateTeamLogo(t1.team.id, url)}
                  onError={onAssetError}
                />
              )}
              <div className="min-w-0">
                <span
                  style={{ color: colors.primary }}
                  className="block font-mono-num text-[9px] font-bold"
                >
                  #1 · {t1.total} PTS
                </span>
                <span className="block truncate text-xs font-extrabold">
                  {t1.displayName}
                </span>
              </div>
            </div>

            <div className="text-center">
              <span
                style={{
                  background: colors.primary,
                  color: colors.primaryContrast,
                }}
                className="inline-block rounded-full px-2 py-0.5 font-mono-num text-[10px] font-black"
              >
                VS
              </span>
              <span
                style={{ color: colors.mutedText }}
                className="mt-0.5 block font-mono-num text-[9px]"
              >
                +{gap} GAP
              </span>
            </div>

            <div className="flex min-w-0 flex-row-reverse items-center gap-1.5 text-right">
              {poster.showLogos && (
                <SquadLogoBadge
                  name={t2.team.name}
                  tag={t2.team.tag}
                  slot={t2.team.slot}
                  logoDataUrl={t2.team.logoDataUrl}
                  size="sm"
                  editable
                  onLogoChange={(url) => onUpdateTeamLogo(t2.team.id, url)}
                  onError={onAssetError}
                />
              )}
              <div className="min-w-0">
                <span
                  style={{ color: colors.secondary }}
                  className="block font-mono-num text-[9px] font-bold"
                >
                  #2 · {t2.total} PTS
                </span>
                <span className="block truncate text-xs font-extrabold">
                  {t2.displayName}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          {renderColumnHeaderBar()}
          {posterRows.map((row, idx) => renderStandardRow(row, idx))}
        </div>
      </div>
    );
  }

  // 6. Clean Swiss Bento Grid
  if (layout.structure === 'bento-swiss') {
    const top1 = posterRows[0];
    const topFragger = [...posterRows].sort((a, b) => b.kills - a.kills)[0];
    return (
      <div className="relative z-10 space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          <div
            style={{
              background: colors.r1Bg,
              color: colors.r1Text,
              borderColor: colors.primary,
            }}
            className="col-span-2 rounded-xl border p-2 min-w-0"
          >
            <span className="font-mono-num text-[9px] font-bold uppercase opacity-75">
              #1 Overall Leader
            </span>
            <div className="mt-0.5 truncate font-display text-sm font-black">
              {top1?.displayName || '—'}
            </div>
            <div className="font-mono-num text-[10px] font-bold opacity-85">
              {top1 ? `${top1.total} PTS · ${top1.booyah} BOOYAH` : ''}
            </div>
          </div>
          <div
            style={{
              background: colors.rowBg,
              color: colors.textColor,
              borderColor: colors.borderColor,
            }}
            className="rounded-xl border p-2 min-w-0"
          >
            <span
              style={{ color: colors.primary }}
              className="block font-mono-num text-[9px] font-bold uppercase"
            >
              Kill Leader
            </span>
            <div className="mt-0.5 truncate text-[11px] font-bold">
              {topFragger?.displayName || '—'}
            </div>
            <div
              style={{ color: colors.primary }}
              className="font-mono-num text-sm font-black"
            >
              {topFragger ? `${topFragger.kills} K` : '0'}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          {renderColumnHeaderBar()}
          {posterRows.map((row, idx) => renderStandardRow(row, idx))}
        </div>
      </div>
    );
  }

  // 7. Polaroid Squad Cards
  if (layout.structure === 'polaroid-cards') {
    const top3 = posterRows.slice(0, 3);
    const rest = posterRows.slice(3);
    return (
      <div className="relative z-10 space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          {top3.map((row, idx) => (
            <div
              key={row.team.id}
              style={{
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                transform:
                  idx === 0
                    ? 'rotate(-1.5deg)'
                    : idx === 1
                      ? 'rotate(1deg)'
                      : 'rotate(-0.8deg)',
              }}
              className="rounded-sm p-1.5 pb-2 shadow-lg min-w-0"
            >
              <div
                style={{
                  background: idx === 0 ? colors.r1Bg : '#111827',
                  color: idx === 0 ? colors.r1Text : '#f8fafc',
                }}
                className="flex flex-col items-center justify-center rounded-xs py-2 px-1"
              >
                <span className="font-mono-num text-[9px] font-black uppercase">
                  RANK #{row.rank}
                </span>
                {poster.showLogos && (
                  <div className="my-1">
                    <SquadLogoBadge
                      name={row.team.name}
                      tag={row.team.tag}
                      slot={row.team.slot}
                      logoDataUrl={row.team.logoDataUrl}
                      size="sm"
                      editable
                      onLogoChange={(url) =>
                        onUpdateTeamLogo(row.team.id, url)
                      }
                      onError={onAssetError}
                    />
                  </div>
                )}
                <span className="font-mono-num text-xs font-black">
                  {row.total} PTS
                </span>
              </div>
              <div className="mt-1 truncate text-center font-mono-num text-[10px] font-bold">
                {row.displayName}
              </div>
            </div>
          ))}
        </div>
        {rest.length > 0 && (
          <div className="space-y-1">
            {renderColumnHeaderBar()}
            {rest.map((row, idx) => renderStandardRow(row, idx + 3))}
          </div>
        )}
      </div>
    );
  }

  // 8. Scoreboard LED Matrix
  if (layout.structure === 'led-matrix') {
    return (
      <div
        style={{
          borderColor: colors.primary,
          backgroundColor: 'rgba(5, 8, 14, 0.78)',
        }}
        className="relative z-10 rounded-xl border-2 p-2 space-y-1.5"
      >
        <div
          style={{ color: colors.primary, borderColor: `${colors.primary}44` }}
          className="flex items-center justify-between border-b pb-1 font-mono-num text-[10px] font-bold uppercase tracking-widest"
        >
          <span className="inline-flex items-center gap-1">
            <Flame className="h-3 w-3" />
            ARENA SCOREBOARD
          </span>
          <span>{posterRows.length} SQUADS</span>
        </div>
        {renderColumnHeaderBar()}
        <div className="space-y-1">
          {posterRows.map((row, idx) => renderStandardRow(row, idx))}
        </div>
      </div>
    );
  }

  // 9. Default / Standard / Glass / Broadcast / HUD / Chamfer / Brutalist / Mono / Pills / Ribbon / Newspaper
  return (
    <div className="relative z-10 space-y-1.5">
      {renderColumnHeaderBar()}
      {posterRows.map((row, idx) => renderStandardRow(row, idx))}
    </div>
  );
};
