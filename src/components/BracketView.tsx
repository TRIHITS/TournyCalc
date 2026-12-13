import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Check,
  Copy,
  Minus,
  Plus,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { CLASH_SQUAD_MAPS, createDefaultBracket } from '../data/presets';
import { BracketMatch, Team, Tournament } from '../types/tournament';
import { copyTextToClipboard } from '../utils/platform';
import { formatBracketText, propagateBracketWinners } from '../utils/scoring';
import { SquadLogoBadge } from './SquadLogoBadge';

interface BracketViewProps {
  tournament: Tournament;
  readOnly?: boolean;
  onUpdateBracket: (bracket: BracketMatch[]) => void;
}

export const BracketView: React.FC<BracketViewProps> = ({
  tournament,
  readOnly = false,
  onUpdateBracket,
}) => {
  const [copiedBracket, setCopiedBracket] = useState(false);

  const bracket =
    tournament.bracket.length > 0
      ? tournament.bracket
      : createDefaultBracket(tournament.teams);

  const teamMap = new Map<string, Team>(
    tournament.teams.map((t) => [t.id, t])
  );

  const updateMatch = (matchId: string, patch: Partial<BracketMatch>) => {
    const updated = bracket.map((m) =>
      m.id === matchId ? { ...m, ...patch } : m
    );
    onUpdateBracket(propagateBracketWinners(updated));
  };

  const handleCopyBracket = async () => {
    const ok = await copyTextToClipboard(formatBracketText(tournament));
    setCopiedBracket(ok);
    if (ok) {
      setTimeout(() => setCopiedBracket(false), 1800);
    }
  };

  const isTwoSquadMode = bracket.length <= 1;

  const rounds = [
    { index: 0, label: 'Quarterfinals' },
    { index: 1, label: 'Semifinals' },
    { index: 2, label: isTwoSquadMode ? '4v4 Squad Faceoff' : 'Grand Final' },
  ].filter((r) =>
    isTwoSquadMode ? r.index === 2 : bracket.some((m) => m.roundIndex === r.index)
  );

  const finalMatch = bracket.find((m) => m.roundIndex === 2) ?? bracket[0];
  const champion = finalMatch?.winnerId
    ? teamMap.get(finalMatch.winnerId)
    : undefined;

  return (
    <div className="flex flex-1 min-h-0 w-full flex-col overflow-hidden gap-2">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121722] p-3">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Clash Squad 4v4 · 2-Squad Match
          </h2>
          <p className="text-[11px] text-slate-400 truncate">
            Score BO3 / BO5 rounds, map, and Match MVP.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyBracket}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.06] whitespace-nowrap"
          >
            {copiedBracket ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>{copiedBracket ? 'Copied' : 'Copy'}</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              onClick={() => onUpdateBracket(createDefaultBracket(tournament.teams))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-3 pr-0.5">

      {champion && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-center gap-3">
            <Trophy className="h-6 w-6 text-amber-400 shrink-0" />
            <SquadLogoBadge
              name={champion.name}
              tag={champion.tag}
              slot={champion.slot}
              logoDataUrl={champion.logoDataUrl}
              size="md"
            />
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-amber-300">
                Clash Squad 4v4 Winner
              </div>
              <div className="font-display text-lg font-bold text-slate-100">
                {champion.tag ? `[${champion.tag}] ` : ''}
                {champion.name}
              </div>
            </div>
          </div>
          {finalMatch?.mvpPlayer && (
            <div className="text-right text-xs">
              <span className="text-slate-400">Match MVP</span>
              <div className="font-mono-num font-semibold text-amber-300">
                {finalMatch.mvpPlayer}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bracket / 2-Squad Faceoff Grid */}
      <div className="grid grid-cols-1 gap-4">
        {rounds.map((round) => {
          const roundMatches = bracket
            .filter((m) => m.roundIndex === round.index)
            .sort((a, b) => a.matchIndex - b.matchIndex);

          return (
            <div key={round.index} className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                <h3 className="font-display text-sm font-semibold text-amber-400">
                  {round.label}
                </h3>
                <span className="font-mono-num text-xs text-slate-500">
                  {isTwoSquadMode
                    ? '2 Squads · 4v4'
                    : `${roundMatches.length} Series`}
                </span>
              </div>

              {roundMatches.map((m) => {
                const teamA = m.teamAId ? teamMap.get(m.teamAId) : undefined;
                const teamB = m.teamBId ? teamMap.get(m.teamBId) : undefined;
                const combinedPlayers = [
                  ...(teamA?.players ?? []),
                  ...(teamB?.players ?? []),
                ].filter(Boolean);
                const allowSelectTeams = m.roundIndex === 0 || isTwoSquadMode;

                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-white/[0.08] bg-[#121722] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      {readOnly ? (
                        <span className="rounded border border-white/10 bg-[#0B0E14] px-2 py-1 text-xs text-slate-300">
                          {m.map}
                        </span>
                      ) : (
                        <select
                          value={m.map}
                          onChange={(e) =>
                            updateMatch(m.id, { map: e.target.value })
                          }
                          className="rounded border border-white/10 bg-[#0B0E14] px-2 py-1 text-xs text-slate-300 focus:border-amber-500 focus:outline-none"
                        >
                          {CLASH_SQUAD_MAPS.map((mp) => (
                            <option key={mp} value={mp}>
                              {mp}
                            </option>
                          ))}
                        </select>
                      )}

                      <div className="flex items-center gap-1.5">
                        {!readOnly && allowSelectTeams && (
                          <button
                            type="button"
                            title="Swap sides"
                            aria-label="Swap teams in matchup"
                            onClick={() =>
                              updateMatch(m.id, {
                                teamAId: m.teamBId,
                                teamBId: m.teamAId,
                                scoreA: m.scoreB,
                                scoreB: m.scoreA,
                              })
                            }
                            className="rounded border border-white/10 bg-[#0B0E14] p-1 text-slate-400 hover:text-slate-100"
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                          </button>
                        )}
                        {!readOnly && (
                          <button
                            type="button"
                            title="Reset series score"
                            aria-label="Reset series score"
                            onClick={() =>
                              updateMatch(m.id, {
                                scoreA: 0,
                                scoreB: 0,
                                winnerId: null,
                              })
                            }
                            className="rounded border border-white/10 bg-[#0B0E14] p-1 text-slate-400 hover:text-rose-400"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                        )}
                        {readOnly ? (
                          <span className="rounded border border-white/10 bg-[#0B0E14] px-2 py-1 font-mono-num text-[11px] font-semibold text-amber-400">
                            BO{m.bestOf}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              updateMatch(m.id, { bestOf: m.bestOf === 3 ? 5 : 3 })
                            }
                            className="rounded border border-white/10 bg-[#0B0E14] px-2 py-1 font-mono-num text-[11px] font-semibold text-amber-400 hover:bg-white/5"
                          >
                            BO{m.bestOf}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Team A & B Rows */}
                    {(['A', 'B'] as const).map((side) => {
                      const team = side === 'A' ? teamA : teamB;
                      const teamId = side === 'A' ? m.teamAId : m.teamBId;
                      const score = side === 'A' ? m.scoreA : m.scoreB;
                      const isWinner = Boolean(teamId && m.winnerId === teamId);

                      return (
                        <div
                          key={side}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 ${
                            isWinner
                              ? 'border-amber-500/60 bg-amber-500/10'
                              : 'border-white/[0.06] bg-[#0B0E14]'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            {team ? (
                              <SquadLogoBadge
                                name={team.name}
                                tag={team.tag}
                                slot={team.slot}
                                logoDataUrl={team.logoDataUrl}
                                size="sm"
                              />
                            ) : null}

                            {!readOnly && allowSelectTeams ? (
                              <select
                                value={teamId ?? ''}
                                onChange={(e) =>
                                  updateMatch(
                                    m.id,
                                    side === 'A'
                                      ? { teamAId: e.target.value || null }
                                      : { teamBId: e.target.value || null }
                                  )
                                }
                                className="min-w-0 flex-1 bg-transparent text-xs font-medium text-slate-100 focus:outline-none"
                              >
                                <option value="">-- Select Squad --</option>
                                {tournament.teams.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    #{t.slot} {t.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="truncate text-xs font-medium text-slate-200">
                                {team ? team.name : 'TBD'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateMatch(
                                    m.id,
                                    side === 'A'
                                      ? { scoreA: Math.max(0, score - 1) }
                                      : { scoreB: Math.max(0, score - 1) }
                                  )
                                }
                                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                            )}
                            <span className="w-6 text-center font-mono-num text-sm font-bold text-amber-400">
                              {score}
                            </span>
                            {!readOnly && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateMatch(
                                    m.id,
                                    side === 'A'
                                      ? { scoreA: Math.min(m.bestOf, score + 1) }
                                      : { scoreB: Math.min(m.bestOf, score + 1) }
                                  )
                                }
                                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Match MVP Tag */}
                    {readOnly ? (
                      m.mvpPlayer ? (
                        <div className="flex items-center gap-2 pt-1 text-xs text-slate-200">
                          <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span>MVP: {m.mvpPlayer}</span>
                        </div>
                      ) : null
                    ) : (
                      <div className="flex items-center gap-2 pt-1 text-xs">
                        <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <input
                          type="text"
                          list={`players-${m.id}`}
                          value={m.mvpPlayer ?? ''}
                          onChange={(e) =>
                            updateMatch(m.id, { mvpPlayer: e.target.value })
                          }
                          placeholder="Match MVP IGN..."
                          className="w-full rounded border border-white/10 bg-[#0B0E14] px-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                        />
                        <datalist id={`players-${m.id}`}>
                          {combinedPlayers.map((p) => (
                            <option key={p} value={p} />
                          ))}
                        </datalist>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
};
