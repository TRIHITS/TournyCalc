import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useViewportMode } from './ViewportModeContext';
import {
  AlertTriangle,
  Backpack,
  Check,
  ClipboardPaste,
  ImageOff,
  Layers,
  Link2,
  Plus,
  RefreshCw,
  Shield,
  Shuffle,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  User,
  Users,
  Zap,
} from 'lucide-react';
import {
  FF_ACTIVE_SKILLS,
  FF_LOADOUTS,
  FF_PASSIVE_SKILLS,
  FF_PETS,
  getFfSkillImageUrl,
  getPlayerLoadout,
  hasAnyLoadoutConfigured,
  PRO_META_PRESETS,
} from '../data/ffSkills';
import {
  buildMultiGroupSchedule,
  clampGroupTeamLimit,
  clampLobbyCap,
  createDefaultTeams,
  FORMAT_META,
  getMultiGroupConditionMode,
  getMultiGroupLobbyCap,
  getMultiGroupTeamLimit,
} from '../data/presets';
import {
  EMBLEM_BY_ID,
  PRESET_EMBLEMS,
  PresetEmblemId,
} from '../data/trihitsAssets';
import {
  MultiGroupConditionMode,
  PlayerSkillLoadout,
  Team,
  Tournament,
  TournamentFormat,
} from '../types/tournament';
import { compressTeamLogo } from '../utils/imageUtils';
import { DiscordOrganizerAccount } from '../utils/discordAuth';
import {
  autoGenerateSubGroupsInTournament,
  DISCORD_GROUP_SIZE,
  DiscordSyncSnapshot,
  getSubGroups,
  hasSubGroups,
  snakeSeedSubGroupsInTournament,
  VerifiedDiscordTeam,
} from '../utils/discordSlotsSync';
import {
  calculateOverallSeedOrder,
  getMultiGroupStageOptions,
  hasAbcMultiGroups,
} from '../utils/scoring';
import { DiscordSlotsPanel } from './DiscordSlotsPanel';
import { SquadLogoBadge } from './SquadLogoBadge';

interface TeamsViewProps {
  tournament: Tournament;
  readOnly?: boolean;
  isCoAdmin?: boolean;
  discordAccount?: DiscordOrganizerAccount | null;
  discordSync?: DiscordSyncSnapshot | null;
  verifiedTeams?: VerifiedDiscordTeam[];
  teamsPerGroupLimit?: number;
  selectedDiscordGroupKey?: string | null;
  isSyncingDiscord?: boolean;
  isRebalancingDiscord?: boolean;
  discordSyncError?: string | null;
  discordSyncNotice?: string | null;
  onSyncDiscordSlots?: () => void;
  onSelectDiscordGroup?: (groupKey: string) => void;
  onOpenConnectBot?: () => void;
  onOpenQuickPaste?: () => void;
  onRebalanceGroups?: () => void;
  onRemoveVerifiedTeam?: (teamId: string) => void;
  onSelectGroup?: (groupId: string) => void;
  onCreateSubGroup?: () => void;
  onAutoGenerateSubGroups?: () => void;
  onRequestCloudSignIn?: () => void;
  onOpenShareLinks?: () => void;
  onUpdateTeams: (teams: Team[]) => void;
  onUpdateTournamentMeta: (
    name: string,
    stage: string,
    format: TournamentFormat
  ) => void;
  onMoveTeamGroup?: (teamId: string, groupId: string) => void;
  onUpdateTournament?: (updater: (prev: Tournament) => Tournament) => void;
  onNavigateMatches?: (groupId: string) => void;
  onNavigateStandings?: () => void;
  onDeleteTournament: (id: string) => void;
}

export const TeamsView: React.FC<TeamsViewProps> = ({
  tournament,
  readOnly = false,
  isCoAdmin = false,
  discordAccount = null,
  discordSync = null,
  verifiedTeams = [],
  teamsPerGroupLimit = DISCORD_GROUP_SIZE,
  selectedDiscordGroupKey = null,
  isSyncingDiscord = false,
  isRebalancingDiscord = false,
  discordSyncError = null,
  discordSyncNotice = null,
  onSyncDiscordSlots,
  onSelectDiscordGroup,
  onOpenConnectBot,
  onOpenQuickPaste,
  onRebalanceGroups,
  onRemoveVerifiedTeam,
  onSelectGroup,
  onCreateSubGroup,
  onAutoGenerateSubGroups,
  onRequestCloudSignIn,
  onOpenShareLinks,
  onUpdateTeams,
  onUpdateTournamentMeta,
  onMoveTeamGroup,
  onUpdateTournament,
  onNavigateMatches,
  onNavigateStandings,
  onDeleteTournament,
}) => {
  const { isMobileMode } = useViewportMode();
  const sortedTeams = useMemo(
    () => [...tournament.teams].sort((a, b) => a.slot - b.slot),
    [tournament.teams]
  );

  const [activeSubTab, setActiveSubTab] = useState<
    'squads' | 'register' | 'bulk' | 'format'
  >('squads');
  const [bulkText, setBulkText] = useState('');
  const [selectedTarget, setSelectedTarget] = useState<string>(
    () => sortedTeams[0]?.id ?? '__new__'
  );
  const [regName, setRegName] = useState(() => sortedTeams[0]?.name ?? '');
  const [regTag, setRegTag] = useState(() => sortedTeams[0]?.tag ?? '');
  const [regPreset, setRegPreset] = useState<PresetEmblemId>(() => {
    const firstLogo = sortedTeams[0]?.logoDataUrl ?? '';
    if (!firstLogo) return 'none';
    return (
      PRESET_EMBLEMS.find((p) => p.dataUrl === firstLogo)?.id ?? 'shield'
    );
  });
  const [regCustomLogo, setRegCustomLogo] = useState<string | null>(() => {
    const firstLogo = sortedTeams[0]?.logoDataUrl ?? '';
    if (!firstLogo) return null;
    const isPreset = PRESET_EMBLEMS.some((p) => p.dataUrl === firstLogo);
    return isPreset ? null : firstLogo;
  });
  const [isReadingLogo, setIsReadingLogo] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [expandedRosterId, setExpandedRosterId] = useState<string | null>(null);
  const [editingSkillSlot, setEditingSkillSlot] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<
    'all' | 'group-a' | 'group-b' | 'group-c' | 'group-d' | 'unassigned'
  >('all');
  const [bulkTargetGroup, setBulkTargetGroup] = useState<
    'all' | 'group-a' | 'group-b' | 'group-c' | 'group-d'
  >('all');
  const [regGroupId, setRegGroupId] = useState<string>('group-a');
  const [multiNotice, setMultiNotice] = useState<string | null>(null);
  const [snakeNotice, setSnakeNotice] = useState<string | null>(null);
  const [snakeGroupCount, setSnakeGroupCount] = useState<2 | 3 | 4 | 'auto'>('auto');
  const regFileRef = useRef<HTMLInputElement | null>(null);

  const isSoloDuo = tournament.format === 'solo_duo';
  const isMultiGroup = tournament.format === 'multi_group';
  const isClashSquad = tournament.format === 'clash_squad';
  const activeFormatSpec = FORMAT_META[tournament.format];

  const isDuoLobby =
    isSoloDuo &&
    (sortedTeams.length === 24 ||
      (sortedTeams.length < 24 &&
        sortedTeams.some((t) => (t.players?.length ?? 0) >= 2)));

  const isAbcMulti = isMultiGroup && hasAbcMultiGroups(tournament);
  const multiConditionMode = getMultiGroupConditionMode(tournament.groups);
  const multiGroupLimit = getMultiGroupTeamLimit(tournament.groups);
  const multiLobbyCap = getMultiGroupLobbyCap(tournament.groups);

  const allNonFinalsGroups = useMemo(
    () => tournament.groups.filter((g) => !g.isFinals),
    [tournament.groups]
  );

  const qualifierGroups = useMemo(
    () =>
      tournament.groups.filter((g) => {
        if (g.isFinals) return false;
        if (
          tournament.format === 'multi_group' &&
          multiConditionMode === '3-group' &&
          g.id === 'group-d'
        ) {
          return false;
        }
        return true;
      }),
    [tournament.groups, tournament.format, multiConditionMode]
  );

  const expectedFormatSlotCount = isMultiGroup
    ? (multiConditionMode === '4-group' ? 4 : 3) * multiGroupLimit
    : activeFormatSpec.defaultTeamCount;

  const teamGroupMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of qualifierGroups) {
      for (const id of g.teamIds) {
        if (!map.has(id)) map.set(id, g.id);
      }
    }
    return map;
  }, [qualifierGroups]);

  const unassignedTeamsCount = useMemo(
    () =>
      isMultiGroup
        ? sortedTeams.filter((t) => !teamGroupMap.has(t.id)).length
        : 0,
    [isMultiGroup, sortedTeams, teamGroupMap]
  );

  const isUsingSubGroups = useMemo(
    () => hasSubGroups(tournament),
    [tournament]
  );
  const subGroups = useMemo(
    () => (isUsingSubGroups ? getSubGroups(tournament) : []),
    [isUsingSubGroups, tournament]
  );

  const displayedTeams = useMemo(() => {
    if (isUsingSubGroups) {
      const activeSub =
        subGroups.find((g) => g.id === tournament.activeGroupId) ?? subGroups[0];
      if (activeSub) {
        const idOrder = new Map(activeSub.teamIds.map((id, idx) => [id, idx]));
        return sortedTeams
          .filter((t) => idOrder.has(t.id))
          .sort((a, b) => (idOrder.get(a.id) ?? 0) - (idOrder.get(b.id) ?? 0));
      }
    }
    if (!isMultiGroup || groupFilter === 'all') return sortedTeams;
    if (groupFilter === 'unassigned') {
      return sortedTeams.filter((t) => !teamGroupMap.has(t.id));
    }
    const targetGrp = allNonFinalsGroups.find((g) => g.id === groupFilter);
    if (!targetGrp) return sortedTeams;
    const idSet = new Set(targetGrp.teamIds);
    return sortedTeams.filter((t) => idSet.has(t.id));
  }, [
    isUsingSubGroups,
    subGroups,
    tournament.activeGroupId,
    isMultiGroup,
    groupFilter,
    sortedTeams,
    teamGroupMap,
    allNonFinalsGroups,
  ]);

  const matchLobbyOptions = useMemo(
    () =>
      isMultiGroup
        ? getMultiGroupStageOptions(tournament, 'matches').filter((opt) =>
            opt.id.startsWith('lobby-')
          )
        : [],
    [isMultiGroup, tournament]
  );

  const showMultiNotice = (msg: string) => {
    setMultiNotice(msg);
    setTimeout(() => setMultiNotice(null), 3000);
  };

  const applyMultiScheduleRebuild = (
    nextMode: MultiGroupConditionMode,
    nextLimit: number,
    nextCap: number,
    opts: {
      preserveAssignments: boolean;
      autoExpandTeams: boolean;
      seedingMode?: 'sequential' | 'snake';
    },
    noticeMsg: string
  ) => {
    if (!onUpdateTournament) return;
    onUpdateTournament((prev) => {
      const hasScores = prev.matches.some((m) =>
        Object.values(m.entries).some((e) => e.rank !== null || e.kills > 0)
      );
      const orderedTeamIds =
        opts.seedingMode === 'snake' && hasScores
          ? calculateOverallSeedOrder(prev)
          : undefined;
      const built = buildMultiGroupSchedule(prev.teams, {
        conditionMode: nextMode,
        teamLimit: nextLimit,
        lobbyCap: nextCap,
        existingGroups: prev.groups,
        existingMatches: prev.matches,
        preserveAssignments: opts.preserveAssignments,
        autoExpandTeams: opts.autoExpandTeams,
        seedingMode: opts.seedingMode,
        orderedTeamIds,
      });
      return {
        ...prev,
        teams: built.teams,
        groups: built.groups,
        matches: built.matches,
        activeGroupId: built.activeGroupId,
      };
    });
    showMultiNotice(noticeMsg);
  };

  const handleApplySubGroupSplit = (mode: 'sequential' | 'snake') => {
    if (!onUpdateTournament) return;
    const explicitGroups = snakeGroupCount === 'auto' ? undefined : snakeGroupCount;
    const computeSplit = (prev: Tournament) => {
      const hasScores = prev.matches.some((m) =>
        Object.values(m.entries).some((e) => e.rank !== null || e.kills > 0)
      );
      const orderedTeamIds =
        mode === 'snake' && hasScores
          ? calculateOverallSeedOrder(prev)
          : undefined;
      return mode === 'snake'
        ? snakeSeedSubGroupsInTournament(
            prev,
            explicitGroups,
            DISCORD_GROUP_SIZE,
            orderedTeamIds
          )
        : autoGenerateSubGroupsInTournament(
            prev,
            explicitGroups,
            DISCORD_GROUP_SIZE
          );
    };
    const previewNext = computeSplit(tournament);
    const letters = previewNext.groups
      .map((g) => g.name.replace(/^Group\s+/i, ''))
      .join('·');
    const groupSummary = `${previewNext.teams.length} squads across ${previewNext.groups.length} groups (${letters}, ${DISCORD_GROUP_SIZE}/group)`;
    onUpdateTournament((prev) => computeSplit(prev));
    setSnakeNotice(
      mode === 'snake'
        ? `Snake-Seeded ${groupSummary} (1→A, 2→B…).`
        : `Split ${groupSummary} sequentially.`
    );
    window.setTimeout(() => setSnakeNotice(null), 3500);
  };

  const handleSelectMultiCondition = (nextMode: MultiGroupConditionMode) => {
    if (nextMode === '3-group' && groupFilter === 'group-d') {
      setGroupFilter('all');
    }
    if (nextMode === '3-group' && bulkTargetGroup === 'group-d') {
      setBulkTargetGroup('all');
    }
    applyMultiScheduleRebuild(
      nextMode,
      multiGroupLimit,
      multiLobbyCap,
      { preserveAssignments: false, autoExpandTeams: true },
      nextMode === '3-group'
        ? 'Switched to 3-Group Rotation (AB, BC, CA). Group D ignored; generated 3 combined lobbies.'
        : 'Switched to 4-Group Cross (AB, BC, CD, DA). Using Groups A–D; generated 4 combined lobbies.'
    );
  };

  const handleChangeMultiGroupLimit = (nextLimitRaw: number) => {
    const nextLimit = clampGroupTeamLimit(nextLimitRaw);
    const nextCap =
      nextLimit > 6 && multiLobbyCap === 12 ? nextLimit * 2 : multiLobbyCap;
    applyMultiScheduleRebuild(
      multiConditionMode,
      nextLimit,
      nextCap,
      { preserveAssignments: false, autoExpandTeams: true },
      `Set per-group limit to ${nextLimit} (6–12) across ${
        multiConditionMode === '4-group' ? 'Groups A–D' : 'Groups A–C'
      }.`
    );
  };

  const handleChangeMultiLobbyCap = (nextCapRaw: number) => {
    const nextCap = clampLobbyCap(nextCapRaw);
    applyMultiScheduleRebuild(
      multiConditionMode,
      multiGroupLimit,
      nextCap,
      { preserveAssignments: true, autoExpandTeams: false },
      `Updated combined lobby cap to max ${nextCap} teams.`
    );
  };

  const handleChangePerGroupLimit = (groupId: string, nextLimitRaw: number) => {
    if (!onUpdateTournament) return;
    const nextLimit = clampGroupTeamLimit(nextLimitRaw);
    onUpdateTournament((prev) => {
      const updatedGroups = prev.groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              teamLimit: nextLimit,
              teamIds: g.teamIds.slice(0, nextLimit),
            }
          : g
      );
      const built = buildMultiGroupSchedule(prev.teams, {
        conditionMode: multiConditionMode,
        lobbyCap: multiLobbyCap,
        existingGroups: updatedGroups,
        existingMatches: prev.matches,
        preserveAssignments: true,
        autoExpandTeams: false,
      });
      return {
        ...prev,
        groups: built.groups,
        matches: built.matches,
      };
    });
  };

  const clashSeedPairingLabel = (slotIndex: number) => {
    if (slotIndex === 1) return 'Squad A (Side 1)';
    if (slotIndex === 2) return 'Squad B (Side 2)';
    return 'Reserve';
  };

  const handleSwitchSoloDuoVariant = (variant: 'solo_48' | 'duo_24') => {
    const targetCount = variant === 'duo_24' ? 24 : 48;
    const fresh = createDefaultTeams(targetCount, 'solo_duo', variant);
    const nextTeams = fresh.map((def, idx) => {
      const existing = sortedTeams[idx];
      if (!existing) return def;
      const isAutoName =
        /^Player \d+$/i.test(existing.name) || /^Duo \d+$/i.test(existing.name);
      const isAutoTag = /^[PD]\d{2}$/i.test(existing.tag);
      return {
        ...def,
        id: existing.id,
        name: isAutoName ? def.name : existing.name,
        tag: isAutoTag ? def.tag : existing.tag,
        logoDataUrl: existing.logoDataUrl || def.logoDataUrl,
        igl: variant === 'duo_24' ? (existing.igl ?? '') : '',
        players:
          variant === 'duo_24'
            ? [
                existing.players?.[0] || def.players[0],
                existing.players?.[1] || existing.igl || def.players[1],
              ]
            : [existing.players?.[0] || (!isAutoName ? existing.name : def.players[0])],
      };
    });
    onUpdateTeams(nextTeams);
  };

  const handleSyncSlotsToFormat = () => {
    if (isMultiGroup && onUpdateTournament) {
      applyMultiScheduleRebuild(
        multiConditionMode,
        multiGroupLimit,
        multiLobbyCap,
        { preserveAssignments: false, autoExpandTeams: true },
        `Synced multi-group lobby to ${expectedFormatSlotCount} squads (${multiGroupLimit} per group).`
      );
      return;
    }
    const targetCount = expectedFormatSlotCount;
    if (sortedTeams.length === targetCount) return;
    if (sortedTeams.length < targetCount) {
      const needed = targetCount - sortedTeams.length;
      const extras = createDefaultTeams(needed, tournament.format).map(
        (t, idx) => ({
          ...t,
          slot: sortedTeams.length + idx + 1,
          name: isSoloDuo
            ? `${isDuoLobby ? 'Duo' : 'Player'} ${sortedTeams.length + idx + 1}`
            : `Squad ${sortedTeams.length + idx + 1}`,
          tag: isSoloDuo
            ? `${isDuoLobby ? 'D' : 'P'}${String(sortedTeams.length + idx + 1).padStart(2, '0')}`
            : `SQ${String(sortedTeams.length + idx + 1).padStart(2, '0')}`,
        })
      );
      onUpdateTeams([...sortedTeams, ...extras]);
    } else {
      onUpdateTeams(
        sortedTeams.slice(0, targetCount).map((t, idx) => ({
          ...t,
          slot: idx + 1,
        }))
      );
    }
  };

  const loadSlotIntoForm = (targetId: string, teamList: Team[] = sortedTeams) => {
    setSelectedTarget(targetId);
    setLogoError(null);
    if (regFileRef.current) regFileRef.current.value = '';

    if (targetId === '__new__') {
      setRegName('');
      setRegTag('');
      setRegCustomLogo(null);
      setRegPreset('shield');
      if (isMultiGroup) {
        if (
          groupFilter === 'group-a' ||
          groupFilter === 'group-b' ||
          groupFilter === 'group-c' ||
          (groupFilter === 'group-d' && multiConditionMode === '4-group')
        ) {
          setRegGroupId(groupFilter);
        } else {
          const smallest = [...qualifierGroups].sort(
            (a, b) => a.teamIds.length - b.teamIds.length
          )[0];
          if (smallest) setRegGroupId(smallest.id);
        }
      }
      return;
    }

    const team = teamList.find((t) => t.id === targetId);
    if (!team) {
      setSelectedTarget('__new__');
      setRegName('');
      setRegTag('');
      setRegCustomLogo(null);
      setRegPreset('shield');
      return;
    }

    setRegName(team.name);
    setRegTag(team.tag);
    if (isMultiGroup) {
      setRegGroupId(
        teamGroupMap.get(team.id) ?? qualifierGroups[0]?.id ?? 'group-a'
      );
    }
    if (!team.logoDataUrl) {
      setRegCustomLogo(null);
      setRegPreset('none');
    } else {
      const matchingPreset = PRESET_EMBLEMS.find(
        (p) => p.dataUrl === team.logoDataUrl
      );
      if (matchingPreset) {
        setRegCustomLogo(null);
        setRegPreset(matchingPreset.id);
      } else {
        setRegCustomLogo(team.logoDataUrl);
        setRegPreset('shield');
      }
    }
  };

  // Re-sync when switching tournaments or if the selected team was deleted
  useEffect(() => {
    setGroupFilter('all');
    setBulkTargetGroup('all');
    const firstId = sortedTeams[0]?.id ?? '__new__';
    loadSlotIntoForm(firstId, sortedTeams);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournament.id]);

  useEffect(() => {
    if (
      selectedTarget !== '__new__' &&
      !sortedTeams.some((t) => t.id === selectedTarget)
    ) {
      loadSlotIntoForm(sortedTeams[0]?.id ?? '__new__', sortedTeams);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortedTeams]);

  const previewLogoUrl =
    regCustomLogo ?? (regPreset === 'none' ? '' : EMBLEM_BY_ID[regPreset]);

  const activeTargetTeam =
    selectedTarget === '__new__'
      ? undefined
      : sortedTeams.find((t) => t.id === selectedTarget);

  const handleFieldChange = (
    teamId: string,
    field: keyof Team,
    value: string | number | string[]
  ) => {
    const updated = tournament.teams.map((t) =>
      t.id === teamId ? { ...t, [field]: value } : t
    );
    onUpdateTeams(updated);
    if (teamId === selectedTarget) {
      if (field === 'name' && typeof value === 'string') setRegName(value);
      if (field === 'tag' && typeof value === 'string') setRegTag(value);
      if (field === 'logoDataUrl' && typeof value === 'string') {
        if (!value) {
          setRegCustomLogo(null);
          setRegPreset('none');
        } else {
          const preset = PRESET_EMBLEMS.find((p) => p.dataUrl === value);
          if (preset) {
            setRegCustomLogo(null);
            setRegPreset(preset.id);
          } else {
            setRegCustomLogo(value);
          }
        }
      }
    }
  };

  const handleUpdatePlayerLoadout = (
    teamId: string,
    playerIdx: number,
    patch: Partial<PlayerSkillLoadout>
  ) => {
    const updated = tournament.teams.map((t) => {
      if (t.id !== teamId) return t;
      const current = getPlayerLoadout(t, playerIdx);
      const nextEntry: PlayerSkillLoadout = {
        ...current,
        ...patch,
      };
      const nextMap: Record<string, PlayerSkillLoadout> = {
        ...(t.playerLoadouts ?? {}),
        [String(playerIdx)]: nextEntry,
      };
      return {
        ...t,
        playerLoadouts: nextMap,
      };
    });
    onUpdateTeams(updated);
  };

  const handleTogglePassiveSkill = (
    teamId: string,
    playerIdx: number,
    skillId: string
  ) => {
    const team = tournament.teams.find((t) => t.id === teamId);
    const current = getPlayerLoadout(team, playerIdx);
    const exists = current.passiveSkills.includes(skillId);
    let nextPassives: string[];
    if (exists) {
      nextPassives = current.passiveSkills.filter((s) => s !== skillId);
    } else if (current.passiveSkills.length < 3) {
      nextPassives = [...current.passiveSkills, skillId];
    } else {
      nextPassives = [...current.passiveSkills.slice(1), skillId];
    }
    handleUpdatePlayerLoadout(teamId, playerIdx, {
      passiveSkills: nextPassives,
    });
  };

  const handleAutoFillSquadLoadouts = (teamId: string) => {
    const updated = tournament.teams.map((t) => {
      if (t.id !== teamId) return t;
      const nextMap: Record<string, PlayerSkillLoadout> = {
        ...(t.playerLoadouts ?? {}),
      };
      for (let i = 0; i < 4; i++) {
        nextMap[String(i)] = { ...PRO_META_PRESETS[i % PRO_META_PRESETS.length] };
      }
      return {
        ...t,
        playerLoadouts: nextMap,
      };
    });
    onUpdateTeams(updated);
  };

  const handleQuickRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadingLogo) return;
    setLogoError(null);

    const trimmed =
      regName.trim() ||
      activeTargetTeam?.name ||
      `${isSoloDuo ? 'Player' : 'Squad'} ${sortedTeams.length + 1}`;

    const logoDataUrl =
      regCustomLogo ?? (regPreset === 'none' ? '' : EMBLEM_BY_ID[regPreset]);

    const derivedTag =
      regTag.trim().toUpperCase() ||
      trimmed
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 4)
        .toUpperCase() ||
      `S${activeTargetTeam?.slot ?? sortedTeams.length + 1}`;

    if (activeTargetTeam) {
      const updated = tournament.teams.map((t) =>
        t.id === activeTargetTeam.id
          ? {
              ...t,
              name: trimmed,
              tag: derivedTag,
              logoDataUrl,
            }
          : t
      );
      onUpdateTeams(updated);
      if (
        isMultiGroup &&
        regGroupId &&
        regGroupId !== teamGroupMap.get(activeTargetTeam.id)
      ) {
        onMoveTeamGroup?.(activeTargetTeam.id, regGroupId);
      }
      setSavedNotice(
        `Updated Slot #${String(activeTargetTeam.slot).padStart(2, '0')}`
      );
      setTimeout(() => setSavedNotice(null), 2000);

      const currentIdx = sortedTeams.findIndex(
        (t) => t.id === activeTargetTeam.id
      );
      const nextTeam =
        currentIdx >= 0 && currentIdx + 1 < sortedTeams.length
          ? sortedTeams[currentIdx + 1]
          : undefined;
      if (nextTeam) {
        loadSlotIntoForm(nextTeam.id, updated);
      } else {
        loadSlotIntoForm(activeTargetTeam.id, updated);
      }
      return;
    }

    const existingByName = tournament.teams.find(
      (t) => t.name.toLowerCase() === trimmed.toLowerCase()
    );

    if (existingByName) {
      const updated = tournament.teams.map((t) =>
        t.id === existingByName.id
          ? {
              ...t,
              tag: regTag.trim() ? derivedTag : t.tag,
              logoDataUrl,
            }
          : t
      );
      onUpdateTeams(updated);
      if (
        isMultiGroup &&
        regGroupId &&
        regGroupId !== teamGroupMap.get(existingByName.id)
      ) {
        onMoveTeamGroup?.(existingByName.id, regGroupId);
      }
      setSavedNotice(
        `Updated Slot #${String(existingByName.slot).padStart(2, '0')}`
      );
      setTimeout(() => setSavedNotice(null), 2000);
      loadSlotIntoForm(existingByName.id, updated);
      return;
    }

    const nextSlot =
      tournament.teams.reduce((max, t) => Math.max(max, t.slot), 0) + 1;
    const newTeam: Team = {
      id: `team-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      slot: nextSlot,
      name: trimmed,
      tag: derivedTag,
      igl: '',
      logoDataUrl,
      players: isSoloDuo
        ? isDuoLobby
          ? [trimmed, `${trimmed} P2`]
          : [trimmed]
        : [
            `${derivedTag} Alpha`,
            `${derivedTag} Rush`,
            `${derivedTag} Sniper`,
            `${derivedTag} Sup`,
          ],
    };

    if (isMultiGroup && onUpdateTournament && regGroupId) {
      onUpdateTournament((prev) => {
        const nextTeams = [...prev.teams, newTeam];
        const nextGroups = prev.groups.map((g) => {
          if (g.id !== regGroupId) return g;
          const nextIds = [...g.teamIds, newTeam.id];
          const curLim = clampGroupTeamLimit(g.teamLimit);
          return {
            ...g,
            teamIds: nextIds,
            teamLimit:
              nextIds.length > curLim && nextIds.length <= 12
                ? clampGroupTeamLimit(nextIds.length)
                : g.teamLimit,
          };
        });
        const built = buildMultiGroupSchedule(nextTeams, {
          conditionMode: multiConditionMode,
          lobbyCap: multiLobbyCap,
          existingGroups: nextGroups,
          existingMatches: prev.matches,
          preserveAssignments: true,
          autoExpandTeams: false,
        });
        return {
          ...prev,
          teams: built.teams,
          groups: built.groups,
          matches: built.matches,
        };
      });
      setSavedNotice(`Added Slot #${String(nextSlot).padStart(2, '0')}`);
      setTimeout(() => setSavedNotice(null), 2000);
      loadSlotIntoForm('__new__', [...tournament.teams, newTeam]);
      return;
    }

    const nextTeams = [...tournament.teams, newTeam];
    onUpdateTeams(nextTeams);
    setSavedNotice(`Added Slot #${String(nextSlot).padStart(2, '0')}`);
    setTimeout(() => setSavedNotice(null), 2000);
    loadSlotIntoForm('__new__', nextTeams);
  };

  const handleRegFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    setIsReadingLogo(true);
    try {
      const dataUrl = await compressTeamLogo(file);
      setRegCustomLogo(dataUrl);
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : 'Could not read logo image.'
      );
    } finally {
      setIsReadingLogo(false);
    }
  };

  const handleAddEmptySlot = () => {
    const nextSlot =
      tournament.teams.reduce((max, t) => Math.max(max, t.slot), 0) + 1;
    const emblem =
      PRESET_EMBLEMS[(nextSlot - 1) % PRESET_EMBLEMS.length].dataUrl;
    const newTeam: Team = {
      id: `team-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      slot: nextSlot,
      name: isSoloDuo
        ? isDuoLobby
          ? `Duo ${nextSlot}`
          : `Player ${nextSlot}`
        : `Squad ${nextSlot}`,
      tag: isSoloDuo
        ? isDuoLobby
          ? `D${String(nextSlot).padStart(2, '0')}`
          : `P${String(nextSlot).padStart(2, '0')}`
        : `SQ${String(nextSlot).padStart(2, '0')}`,
      igl: '',
      logoDataUrl: emblem,
      players: isSoloDuo
        ? isDuoLobby
          ? [`Duo ${nextSlot} P1`, `Duo ${nextSlot} P2`]
          : [`Player ${nextSlot}`]
        : [
            `P${nextSlot} Alpha`,
            `P${nextSlot} Rush`,
            `P${nextSlot} Sniper`,
            `P${nextSlot} Sup`,
          ],
    };

    if (
      isMultiGroup &&
      onUpdateTournament &&
      (groupFilter === 'group-a' ||
        groupFilter === 'group-b' ||
        groupFilter === 'group-c' ||
        (groupFilter === 'group-d' && multiConditionMode === '4-group'))
    ) {
      onUpdateTournament((prev) => {
        const nextTeams = [...prev.teams, newTeam];
        const nextGroups = prev.groups.map((g) => {
          if (g.id !== groupFilter) return g;
          const nextIds = [...g.teamIds, newTeam.id];
          const curLim = clampGroupTeamLimit(g.teamLimit);
          return {
            ...g,
            teamIds: nextIds,
            teamLimit:
              nextIds.length > curLim && nextIds.length <= 12
                ? clampGroupTeamLimit(nextIds.length)
                : g.teamLimit,
          };
        });
        const built = buildMultiGroupSchedule(nextTeams, {
          conditionMode: multiConditionMode,
          lobbyCap: multiLobbyCap,
          existingGroups: nextGroups,
          existingMatches: prev.matches,
          preserveAssignments: true,
          autoExpandTeams: false,
        });
        return {
          ...prev,
          teams: built.teams,
          groups: built.groups,
          matches: built.matches,
        };
      });
      return;
    }

    onUpdateTeams([...tournament.teams, newTeam]);
  };

  const handleRemoveTeam = (teamId: string) => {
    if (tournament.teams.length <= 2) return;
    const remaining = tournament.teams
      .filter((t) => t.id !== teamId)
      .map((t, index) => ({ ...t, slot: index + 1 }));
    onUpdateTeams(remaining);
  };

  const handleApplyBulkImport = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((line) => line.replace(/^\d+[\.\)\-\s]+/, '').trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const buildTeamFromLine = (
      rawName: string,
      idx: number,
      existing?: Team
    ): Team => {
      const tagMatch = rawName.match(/^\[([A-Za-z0-9]{2,5})\]\s*(.+)$/);
      const name = tagMatch ? tagMatch[2].trim() : rawName;
      const derivedTag = tagMatch
        ? tagMatch[1].toUpperCase()
        : name
            .replace(/[^A-Za-z0-9]/g, '')
            .slice(0, 4)
            .toUpperCase() || `S${idx + 1}`;

      return {
        id:
          existing?.id ??
          `team-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        slot: idx + 1,
        name,
        tag: derivedTag,
        igl: existing?.igl ?? '',
        logoDataUrl:
          existing?.logoDataUrl ??
          PRESET_EMBLEMS[idx % PRESET_EMBLEMS.length].dataUrl,
        players: existing?.players ?? [
          `${derivedTag} Alpha`,
          `${derivedTag} Rush`,
          `${derivedTag} Sniper`,
          `${derivedTag} Sup`,
        ],
      };
    };

    if (isMultiGroup && onUpdateTournament && bulkTargetGroup !== 'all') {
      const groupLines = lines.slice(0, 12);
      onUpdateTournament((prev) => {
        const targetGrp = prev.groups.find((g) => g.id === bulkTargetGroup);
        const prevGroupIds = new Set(targetGrp?.teamIds ?? []);
        const prevGroupTeams = prev.teams.filter((t) => prevGroupIds.has(t.id));
        const otherTeams = prev.teams.filter((t) => !prevGroupIds.has(t.id));

        const newGroupTeams = groupLines.map((line, idx) =>
          buildTeamFromLine(line, idx, prevGroupTeams[idx])
        );
        const newGroupTeamIds = newGroupTeams.map((t) => t.id);

        // Merge and order teams cleanly by Group A..D then any remaining
        const nextGroupIdsByKey = new Map<string, string[]>();
        for (const g of prev.groups) {
          if (g.isFinals) continue;
          nextGroupIdsByKey.set(
            g.id,
            g.id === bulkTargetGroup ? newGroupTeamIds : g.teamIds
          );
        }

        const teamById = new Map<string, Team>();
        for (const t of [...otherTeams, ...newGroupTeams]) {
          teamById.set(t.id, t);
        }

        const orderedTeams: Team[] = [];
        const seen = new Set<string>();
        for (const gid of ['group-a', 'group-b', 'group-c', 'group-d']) {
          for (const id of nextGroupIdsByKey.get(gid) ?? []) {
            const tm = teamById.get(id);
            if (tm && !seen.has(id)) {
              seen.add(id);
              orderedTeams.push(tm);
            }
          }
        }
        for (const tm of [...otherTeams, ...newGroupTeams]) {
          if (!seen.has(tm.id)) {
            seen.add(tm.id);
            orderedTeams.push(tm);
          }
        }

        const renumberedTeams = orderedTeams.map((t, idx) => ({
          ...t,
          slot: idx + 1,
        }));

        const targetLimit = clampGroupTeamLimit(
          Math.max(
            clampGroupTeamLimit(targetGrp?.teamLimit ?? multiGroupLimit),
            newGroupTeams.length
          )
        );
        const updatedGroups = prev.groups.map((g) =>
          g.id === bulkTargetGroup
            ? { ...g, teamIds: newGroupTeamIds, teamLimit: targetLimit }
            : g
        );

        const built = buildMultiGroupSchedule(renumberedTeams, {
          conditionMode: multiConditionMode,
          lobbyCap: multiLobbyCap,
          existingGroups: updatedGroups,
          existingMatches: prev.matches,
          preserveAssignments: true,
          autoExpandTeams: false,
        });

        return {
          ...prev,
          teams: built.teams,
          groups: built.groups,
          matches: built.matches,
        };
      });
      const label =
        allNonFinalsGroups.find((g) => g.id === bulkTargetGroup)?.name ??
        'Group';
      showMultiNotice(
        `Imported ${groupLines.length} teams into ${label} and updated combined lobbies.`
      );
      setBulkText('');
      setActiveSubTab('squads');
      return;
    }

    const importedTeams: Team[] = lines
      .slice(0, 48)
      .map((rawName, idx) => buildTeamFromLine(rawName, idx, tournament.teams[idx]));

    if (isMultiGroup && onUpdateTournament) {
      const activeGroupCount = multiConditionMode === '4-group' ? 4 : 3;
      const inferredLimit = clampGroupTeamLimit(
        Math.ceil(importedTeams.length / activeGroupCount)
      );
      const nextCap =
        inferredLimit > 6 && multiLobbyCap === 12
          ? inferredLimit * 2
          : multiLobbyCap;
      onUpdateTournament((prev) => {
        const built = buildMultiGroupSchedule(importedTeams, {
          conditionMode: multiConditionMode,
          teamLimit: inferredLimit,
          lobbyCap: nextCap,
          existingGroups: prev.groups,
          existingMatches: prev.matches,
          preserveAssignments: false,
          autoExpandTeams: false,
        });
        return {
          ...prev,
          teams: built.teams,
          groups: built.groups,
          matches: built.matches,
          activeGroupId: built.activeGroupId,
        };
      });
      showMultiNotice(
        `Imported ${importedTeams.length} squads across ${
          multiConditionMode === '4-group' ? 'Groups A–D' : 'Groups A–C'
        } and rebuilt combined lobbies.`
      );
      setBulkText('');
      setActiveSubTab('squads');
      return;
    }

    onUpdateTeams(importedTeams);
    setBulkText('');
    setActiveSubTab('squads');
  };

  return (
    <div className="flex flex-1 min-h-0 w-full flex-col overflow-hidden gap-2">
      {/* Pinned Top Summary + Sub-Tabs */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121722] px-3 py-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
              <Users className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="truncate">
                {tournament.teams.length}{' '}
                {isSoloDuo
                  ? isDuoLobby
                    ? 'Duos'
                    : 'Solos'
                  : isClashSquad
                    ? 'CS Squads'
                    : 'Squads'}
              </span>
              <span className="text-[11px] font-normal text-slate-400 shrink-0">
                · {activeFormatSpec.shortLabel}
              </span>
            </div>
          </div>

          {!readOnly && (
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenShareLinks && (
                <button
                  type="button"
                  onClick={onOpenShareLinks}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Share Links</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  handleAddEmptySlot();
                  setActiveSubTab('squads');
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Slot</span>
              </button>
              {!isCoAdmin && (
                <button
                  type="button"
                  onClick={() => onDeleteTournament(tournament.id)}
                  title="Delete Tournament"
                  aria-label="Delete Tournament"
                  className="inline-flex items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sub-Tabs (hidden in Read-Only Viewer) */}
        {!readOnly && (
          <div
            className={`grid gap-1 rounded-xl border border-white/[0.08] bg-[#121722] p-1 ${
              isCoAdmin ? 'grid-cols-3' : 'grid-cols-4'
            }`}
          >
            {[
              { id: 'squads' as const, label: `Squads (${sortedTeams.length})` },
              { id: 'register' as const, label: 'Register' },
              { id: 'bulk' as const, label: 'Bulk Paste' },
              ...(!isCoAdmin ? [{ id: 'format' as const, label: 'Format' }] : []),
            ].map((tab) => {
              const active = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (
                      tab.id === 'bulk' &&
                      isMultiGroup &&
                      (groupFilter === 'group-a' ||
                        groupFilter === 'group-b' ||
                        groupFilter === 'group-c' ||
                        (groupFilter === 'group-d' &&
                          multiConditionMode === '4-group'))
                    ) {
                      setBulkTargetGroup(groupFilter);
                    }
                    setActiveSubTab(tab.id);
                  }}
                  className={`rounded-lg px-1.5 py-1.5 text-[11px] font-semibold transition-colors truncate ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {isMultiGroup && activeSubTab === 'squads' && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                groupFilter === 'all'
                  ? 'border-amber-500 bg-amber-500 text-slate-950 font-semibold'
                  : 'border-white/10 bg-[#121722] text-slate-300'
              }`}
            >
              All ({sortedTeams.length})
            </button>
            {qualifierGroups.map((g) => {
              const gLimit = clampGroupTeamLimit(g.teamLimit ?? multiGroupLimit);
              const active = groupFilter === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupFilter(g.id as typeof groupFilter)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-amber-500 bg-amber-500 text-slate-950 font-semibold'
                      : 'border-white/10 bg-[#121722] text-slate-300'
                  }`}
                >
                  {g.name.replace('Group ', 'Grp ')} ({g.teamIds.length}/{gLimit})
                </button>
              );
            })}
            {unassignedTeamsCount > 0 && (
              <button
                type="button"
                onClick={() => setGroupFilter('unassigned')}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  groupFilter === 'unassigned'
                    ? 'border-amber-500 bg-amber-500 text-slate-950 font-semibold'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                }`}
              >
                Unassigned ({unassignedTeamsCount})
              </button>
            )}
          </div>
        )}

        {isUsingSubGroups && (readOnly || activeSubTab === 'squads') && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {subGroups.map((sg) => {
              const active = sg.id === tournament.activeGroupId;
              return (
                <button
                  key={sg.id}
                  type="button"
                  onClick={() => onSelectGroup?.(sg.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-amber-500 bg-amber-500 text-slate-950 font-semibold'
                      : 'border-white/10 bg-[#121722] text-slate-300'
                  }`}
                >
                  {sg.name} ({sg.teamIds.length})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Internal Scrollable Body — ZERO Horizontal Scroll */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-2.5 pr-0.5">
        {(readOnly || activeSubTab === 'squads') && (
          <div className="space-y-2">
            {!readOnly && onSyncDiscordSlots && onSelectDiscordGroup && (
              <DiscordSlotsPanel
                variant="full"
                discordSync={discordSync}
                verifiedTeams={verifiedTeams}
                teamsPerGroupLimit={teamsPerGroupLimit}
                selectedGroupKey={selectedDiscordGroupKey}
                discordAccount={discordAccount}
                subGroups={subGroups}
                activeSubGroupId={tournament.activeGroupId}
                isSyncing={isSyncingDiscord}
                isRebalancing={isRebalancingDiscord}
                syncError={discordSyncError}
                syncNotice={discordSyncNotice}
                onSyncDiscordSlots={onSyncDiscordSlots}
                onSelectDiscordGroup={onSelectDiscordGroup}
                onOpenConnectBot={onOpenConnectBot}
                onOpenQuickPaste={onOpenQuickPaste}
                onRebalanceGroups={onRebalanceGroups}
                onRemoveVerifiedTeam={onRemoveVerifiedTeam}
                onSelectSubGroup={onSelectGroup}
                onCreateSubGroup={onCreateSubGroup}
                onAutoGenerateSubGroups={onAutoGenerateSubGroups}
                onRequestSignIn={onRequestCloudSignIn}
                onNavigateMatches={() =>
                  onNavigateMatches?.(tournament.activeGroupId)
                }
                onNavigateStandings={onNavigateStandings}
              />
            )}
            <div
              className={
                isMobileMode
                  ? 'grid grid-cols-1 gap-2 items-start content-start'
                  : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 lg:gap-4 items-start content-start'
              }
            >
            {displayedTeams.map((team) => {
              const rosterOpen = expandedRosterId === team.id;
              if (readOnly) {
                return (
                  <div
                    key={team.id}
                    className="rounded-xl border border-white/[0.08] bg-[#121722] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="font-mono-num text-[11px] font-semibold text-slate-500 w-7 shrink-0">
                          {isClashSquad
                            ? team.slot === 1
                              ? 'SideA'
                              : team.slot === 2
                                ? 'SideB'
                                : `#${team.slot}`
                            : `#${String(team.slot).padStart(2, '0')}`}
                        </span>
                        <SquadLogoBadge
                          name={team.name}
                          tag={team.tag}
                          slot={team.slot}
                          logoDataUrl={team.logoDataUrl}
                          size="sm"
                        />
                        {team.tag && (
                          <span className="shrink-0 rounded bg-[#0B0E14] px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-amber-400">
                            {team.tag}
                          </span>
                        )}
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-100">
                          {team.name}
                        </span>
                      </div>
                      {team.selfRegistered && (
                        <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Registered
                        </span>
                      )}
                    </div>
                    {team.players.filter(Boolean).length > 0 && (
                      <div className="space-y-1.5 pt-0.5">
                        {team.players.map((player, pIdx) => {
                          if (!player?.trim()) return null;
                          const loadout = getPlayerLoadout(team, pIdx);
                          const hasSkills = hasAnyLoadoutConfigured(loadout);
                          return (
                            <div
                              key={`${team.id}-${pIdx}`}
                              className="rounded-lg border border-white/[0.06] bg-[#0B0E14] px-2 py-1.5 space-y-1"
                            >
                              <div className="text-[11px] font-semibold text-slate-200">
                                {player}
                              </div>
                              {hasSkills && (
                                <div className="flex flex-wrap gap-1">
                                  {loadout.activeSkill && (() => {
                                    const actImg = getFfSkillImageUrl(loadout.activeSkill);
                                    return (
                                      <span className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-300">
                                        {actImg ? (
                                          <img
                                            src={actImg}
                                            alt={loadout.activeSkill}
                                            className="h-3.5 w-3.5 rounded-sm object-cover object-top shrink-0"
                                          />
                                        ) : (
                                          <Zap className="h-2.5 w-2.5 shrink-0" />
                                        )}
                                        <span>{loadout.activeSkill}</span>
                                      </span>
                                    );
                                  })()}
                                  {loadout.passiveSkills.map((ps) => {
                                    const psImg = getFfSkillImageUrl(ps);
                                    return (
                                      <span
                                        key={ps}
                                        className="inline-flex items-center gap-1 rounded border border-purple-400/45 bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-purple-200"
                                      >
                                        {psImg ? (
                                          <img
                                            src={psImg}
                                            alt={ps}
                                            className="h-3.5 w-3.5 rounded-sm object-cover object-top shrink-0"
                                          />
                                        ) : (
                                          <Shield className="h-2.5 w-2.5 shrink-0" />
                                        )}
                                        <span>{ps}</span>
                                      </span>
                                    );
                                  })}
                                  {loadout.pet && (
                                    <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-200">
                                      <Sparkles className="h-2.5 w-2.5 shrink-0" />
                                      <span>{loadout.pet}</span>
                                    </span>
                                  )}
                                  {loadout.loadout && (() => {
                                    const loadoutImg = getFfSkillImageUrl(loadout.loadout);
                                    return (
                                      <span className="inline-flex items-center gap-1 rounded border border-purple-500/35 bg-purple-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-purple-300">
                                        {loadoutImg ? (
                                          <img
                                            src={loadoutImg}
                                            alt={loadout.loadout}
                                            className="h-3.5 w-3.5 rounded-sm object-cover shrink-0"
                                          />
                                        ) : (
                                          <Backpack className="h-2.5 w-2.5 shrink-0" />
                                        )}
                                        <span>{loadout.loadout}</span>
                                      </span>
                                    );
                                  })()}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <div
                  key={team.id}
                  className="rounded-xl border border-white/[0.08] bg-[#121722] p-2.5 space-y-2"
                >
                  {/* Top Row: Slot + Logo + Tag + Name + Delete */}
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num text-[11px] font-semibold text-slate-500 w-7 shrink-0">
                      {isClashSquad
                        ? team.slot === 1
                          ? 'SideA'
                          : team.slot === 2
                            ? 'SideB'
                            : `#${team.slot}`
                        : `#${String(team.slot).padStart(2, '0')}`}
                    </span>

                    <SquadLogoBadge
                      name={team.name}
                      tag={team.tag}
                      slot={team.slot}
                      logoDataUrl={team.logoDataUrl}
                      size="sm"
                      editable
                      onLogoChange={(url) =>
                        handleFieldChange(team.id, 'logoDataUrl', url)
                      }
                      onError={setLogoError}
                    />

                    <input
                      type="text"
                      maxLength={5}
                      value={team.tag}
                      onChange={(e) =>
                        handleFieldChange(
                          team.id,
                          'tag',
                          e.target.value.toUpperCase()
                        )
                      }
                      placeholder="TAG"
                      className="w-14 shrink-0 rounded-md border border-white/10 bg-[#0B0E14] px-1.5 py-1 font-mono-num text-xs font-semibold text-amber-400 focus:border-amber-500 focus:outline-none"
                    />

                    <input
                      type="text"
                      value={team.name}
                      onChange={(e) =>
                        handleFieldChange(team.id, 'name', e.target.value)
                      }
                      placeholder="Squad Name"
                      className="min-w-0 flex-1 rounded-md border border-white/10 bg-[#0B0E14] px-2.5 py-1 text-xs font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
                    />

                    <button
                      type="button"
                      disabled={tournament.teams.length <= 2}
                      onClick={() => handleRemoveTeam(team.id)}
                      aria-label={`Remove ${team.name}`}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-30 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Second Row: Logo Actions + IGL + Roster Toggle */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      className="cursor-pointer rounded-md border border-white/10 bg-[#0B0E14] p-1 text-slate-400 hover:border-amber-500/50 hover:text-amber-300 shrink-0"
                      title="Upload custom squad logo"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          try {
                            const url = await compressTeamLogo(f);
                            handleFieldChange(team.id, 'logoDataUrl', url);
                          } catch (err) {
                            setLogoError(
                              err instanceof Error
                                ? err.message
                                : 'Invalid logo image.'
                            );
                          }
                        }}
                      />
                    </label>

                    <select
                      aria-label={`Choose preset logo for Slot #${team.slot}`}
                      value={
                        !team.logoDataUrl
                          ? 'none'
                          : PRESET_EMBLEMS.find(
                              (p) => p.dataUrl === team.logoDataUrl
                            )?.id ?? 'custom'
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'none') {
                          handleFieldChange(team.id, 'logoDataUrl', '');
                        } else if (val !== 'custom') {
                          handleFieldChange(
                            team.id,
                            'logoDataUrl',
                            EMBLEM_BY_ID[
                              val as Exclude<PresetEmblemId, 'none'>
                            ]
                          );
                        }
                      }}
                      className="max-w-[5.75rem] rounded-md border border-white/10 bg-[#0B0E14] px-1.5 py-1 text-[11px] text-slate-300 focus:border-amber-500 focus:outline-none"
                    >
                      {team.logoDataUrl &&
                        !PRESET_EMBLEMS.some(
                          (p) => p.dataUrl === team.logoDataUrl
                        ) && <option value="custom">Custom</option>}
                      <option value="none">No Logo</option>
                      {PRESET_EMBLEMS.map((em) => (
                        <option key={em.id} value={em.id}>
                          {em.label}
                        </option>
                      ))}
                    </select>

                    {team.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          handleFieldChange(team.id, 'logoDataUrl', '')
                        }
                        title="Remove squad logo"
                        aria-label={`Remove logo for ${team.name}`}
                        className="rounded-md border border-white/10 bg-[#0B0E14] p-1 text-slate-500 hover:text-rose-400 shrink-0"
                      >
                        <ImageOff className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {isMultiGroup && (
                      <select
                        aria-label={`Assign group for ${team.name}`}
                        value={teamGroupMap.get(team.id) ?? ''}
                        onChange={(e) => {
                          if (e.target.value) {
                            onMoveTeamGroup?.(team.id, e.target.value);
                          }
                        }}
                        className="rounded-md border border-white/10 bg-[#0B0E14] px-1.5 py-1 text-[11px] text-amber-300 focus:border-amber-500 focus:outline-none"
                      >
                        {!teamGroupMap.has(team.id) && (
                          <option value="">No Grp</option>
                        )}
                        {qualifierGroups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name.replace('Group ', 'Grp ')}
                          </option>
                        ))}
                      </select>
                    )}

                    <input
                      type="text"
                      value={team.igl ?? ''}
                      onChange={(e) =>
                        handleFieldChange(team.id, 'igl', e.target.value)
                      }
                      placeholder={isSoloDuo ? 'Player IGN' : 'IGL'}
                      className="min-w-0 flex-1 rounded-md border border-white/10 bg-[#0B0E14] px-2 py-1 text-[11px] text-slate-300 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRosterId(rosterOpen ? null : team.id)
                      }
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                        rosterOpen
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 bg-[#0B0E14] text-slate-300 hover:border-amber-500/40'
                      }`}
                    >
                      {rosterOpen
                        ? 'Hide'
                        : `Roster (${team.players.filter(Boolean).length})`}
                    </button>
                  </div>

                  {isClashSquad && (
                    <div className="font-mono-num text-[10px] text-amber-300">
                      {clashSeedPairingLabel(team.slot)}
                    </div>
                  )}

                  {rosterOpen && (
                    <div className="border-t border-white/[0.06] pt-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-slate-400">
                          Roster &amp; Character Skill Loadouts
                        </span>
                        {!isSoloDuo && (
                          <button
                            type="button"
                            onClick={() => handleAutoFillSquadLoadouts(team.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                          >
                            <Sparkles className="h-2.5 w-2.5" />
                            <span>Fill Pro Meta</span>
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {(isSoloDuo
                          ? isDuoLobby
                            ? [0, 1]
                            : [0]
                          : [0, 1, 2, 3, 4]
                        ).map((pIdx) => {
                          const slotKey = `${team.id}-${pIdx}`;
                          const isEditingSkills = editingSkillSlot === slotKey;
                          const loadout = getPlayerLoadout(team, pIdx);
                          const hasSkills = hasAnyLoadoutConfigured(loadout);
                          const skillCount =
                            (loadout.activeSkill ? 1 : 0) +
                            loadout.passiveSkills.length +
                            (loadout.pet ? 1 : 0) +
                            (loadout.loadout ? 1 : 0);

                          return (
                            <div
                              key={pIdx}
                              className="rounded-lg border border-white/[0.07] bg-[#0B0E14] p-2 space-y-1.5"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono-num text-[10px] font-bold text-slate-500 w-5 shrink-0">
                                  {pIdx === 4 ? 'SUB' : `P${pIdx + 1}`}
                                </span>
                                <input
                                  type="text"
                                  value={team.players?.[pIdx] ?? ''}
                                  onChange={(e) => {
                                    const nextPlayers = [...(team.players ?? [])];
                                    while (nextPlayers.length <= pIdx) {
                                      nextPlayers.push('');
                                    }
                                    nextPlayers[pIdx] = e.target.value;
                                    handleFieldChange(
                                      team.id,
                                      'players',
                                      nextPlayers
                                    );
                                  }}
                                  placeholder={
                                    isSoloDuo
                                      ? isDuoLobby
                                        ? `Player ${pIdx + 1}`
                                        : 'Solo Player IGN'
                                      : pIdx === 4
                                        ? 'Sub (Optional)'
                                        : `Player ${pIdx + 1}`
                                  }
                                  className="min-w-0 flex-1 rounded-md border border-white/10 bg-[#121722] px-2 py-1 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingSkillSlot(
                                      isEditingSkills ? null : slotKey
                                    )
                                  }
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                                    isEditingSkills
                                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                      : hasSkills
                                        ? 'border-purple-400/50 bg-purple-500/15 text-purple-200 hover:border-amber-400/50'
                                        : 'border-white/10 bg-[#121722] text-slate-300 hover:border-purple-400/50'
                                  }`}
                                >
                                  <Zap className="h-3 w-3 shrink-0 text-amber-400" />
                                  <span>
                                    {isEditingSkills
                                      ? 'Done'
                                      : skillCount > 0
                                        ? `Skills (${skillCount})`
                                        : 'Skills'}
                                  </span>
                                </button>
                              </div>

                              {/* Color-Coded Purple / Gold Skill Badges */}
                              {hasSkills && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {loadout.activeSkill && (() => {
                                    const actImg = getFfSkillImageUrl(loadout.activeSkill);
                                    return (
                                      <span className="inline-flex items-center gap-1 rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
                                        {actImg ? (
                                          <img
                                            src={actImg}
                                            alt={loadout.activeSkill}
                                            className="h-3.5 w-3.5 rounded-sm object-cover object-top shrink-0"
                                          />
                                        ) : (
                                          <Zap className="h-2.5 w-2.5 shrink-0" />
                                        )}
                                        <span>{loadout.activeSkill}</span>
                                      </span>
                                    );
                                  })()}
                                  {loadout.passiveSkills.map((ps) => {
                                    const psImg = getFfSkillImageUrl(ps);
                                    return (
                                      <span
                                        key={ps}
                                        className="inline-flex items-center gap-1 rounded border border-purple-400/50 bg-purple-500/18 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-200"
                                      >
                                        {psImg ? (
                                          <img
                                            src={psImg}
                                            alt={ps}
                                            className="h-3.5 w-3.5 rounded-sm object-cover object-top shrink-0"
                                          />
                                        ) : (
                                          <Shield className="h-2.5 w-2.5 shrink-0" />
                                        )}
                                        <span>{ps}</span>
                                      </span>
                                    );
                                  })}
                                  {loadout.pet && (
                                    <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                                      <Sparkles className="h-2.5 w-2.5 shrink-0" />
                                      <span>{loadout.pet}</span>
                                    </span>
                                  )}
                                  {loadout.loadout && (() => {
                                    const loadoutImg = getFfSkillImageUrl(loadout.loadout);
                                    return (
                                      <span className="inline-flex items-center gap-1 rounded border border-purple-500/35 bg-purple-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-300">
                                        {loadoutImg ? (
                                          <img
                                            src={loadoutImg}
                                            alt={loadout.loadout}
                                            className="h-3.5 w-3.5 rounded-sm object-cover shrink-0"
                                          />
                                        ) : (
                                          <Backpack className="h-2.5 w-2.5 shrink-0" />
                                        )}
                                        <span>{loadout.loadout}</span>
                                      </span>
                                    );
                                  })()}
                                </div>
                              )}

                              {/* Inline Character Skill, Pet & Loadout Selector */}
                              {isEditingSkills && (
                                <div className="mt-1.5 space-y-2.5 border-t border-white/[0.06] pt-2">
                                  {/* 1 Active Character Skill */}
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-300">
                                      <span className="inline-flex items-center gap-1">
                                        <Zap className="h-3 w-3" />
                                        Active Skill (1)
                                      </span>
                                      {loadout.activeSkill && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdatePlayerLoadout(
                                              team.id,
                                              pIdx,
                                              { activeSkill: '' }
                                            )
                                          }
                                          className="text-[9px] font-semibold text-slate-400 hover:text-white"
                                        >
                                          Clear
                                        </button>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {FF_ACTIVE_SKILLS.map((sk) => {
                                        const active =
                                          loadout.activeSkill === sk.id;
                                        return (
                                          <button
                                            key={sk.id}
                                            type="button"
                                            title={`${sk.id} — ${sk.roleTag}`}
                                            onClick={() =>
                                              handleUpdatePlayerLoadout(
                                                team.id,
                                                pIdx,
                                                {
                                                  activeSkill: active
                                                    ? ''
                                                    : sk.id,
                                                }
                                              )
                                            }
                                            className={`inline-flex items-center gap-1.5 rounded-md border py-1 pl-1 pr-2 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                                              active
                                                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                                                : 'border-white/10 bg-[#121722] text-slate-300 hover:border-amber-500/45'
                                            }`}
                                          >
                                            {sk.image ? (
                                              <img
                                                src={sk.image}
                                                alt={sk.id}
                                                loading="lazy"
                                                className="h-5 w-5 rounded object-cover object-top shrink-0 border border-amber-400/40 bg-[#090B12]"
                                              />
                                            ) : (
                                              <span className="flex h-5 w-5 items-center justify-center rounded bg-amber-500/15 border border-amber-400/35 shrink-0">
                                                <Zap className="h-3 w-3 text-amber-300" />
                                              </span>
                                            )}
                                            <span>{sk.label}</span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* 3 Passive Character Skills */}
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-purple-300">
                                      <span className="inline-flex items-center gap-1">
                                        <Shield className="h-3 w-3" />
                                        Passive Skills ({loadout.passiveSkills.length}/3)
                                      </span>
                                      {loadout.passiveSkills.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdatePlayerLoadout(
                                              team.id,
                                              pIdx,
                                              { passiveSkills: [] }
                                            )
                                          }
                                          className="text-[9px] font-semibold text-slate-400 hover:text-white"
                                        >
                                          Clear
                                        </button>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {FF_PASSIVE_SKILLS.map((sk) => {
                                        const active =
                                          loadout.passiveSkills.includes(sk.id);
                                        return (
                                          <button
                                            key={sk.id}
                                            type="button"
                                            title={`${sk.id} — ${sk.roleTag}`}
                                            onClick={() =>
                                              handleTogglePassiveSkill(
                                                team.id,
                                                pIdx,
                                                sk.id
                                              )
                                            }
                                            className={`inline-flex items-center gap-1.5 rounded-md border py-1 pl-1 pr-2 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                                              active
                                                ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                                                : 'border-white/10 bg-[#121722] text-slate-300 hover:border-purple-400/50'
                                            }`}
                                          >
                                            {sk.image ? (
                                              <img
                                                src={sk.image}
                                                alt={sk.id}
                                                loading="lazy"
                                                className="h-5 w-5 rounded object-cover object-top shrink-0 border border-purple-400/35 bg-[#090B12]"
                                              />
                                            ) : (
                                              <span className="flex h-5 w-5 items-center justify-center rounded bg-purple-500/15 border border-purple-400/30 shrink-0">
                                                <Shield className="h-3 w-3 text-purple-300" />
                                              </span>
                                            )}
                                            <span>{sk.label}</span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* 1 Pet & 1 Loadout (4 Free Fire Loadouts with Logos) */}
                                  <div className="space-y-2.5">
                                    <label className="block">
                                      <span className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                                        <Sparkles className="h-3 w-3" />
                                        Pet (1)
                                      </span>
                                      <select
                                        value={loadout.pet}
                                        onChange={(e) =>
                                          handleUpdatePlayerLoadout(
                                            team.id,
                                            pIdx,
                                            { pet: e.target.value }
                                          )
                                        }
                                        className="w-full rounded-md border border-white/10 bg-[#121722] px-2 py-1.5 text-[11px] font-semibold uppercase text-amber-200 focus:border-amber-500 focus:outline-none"
                                      >
                                        <option value="">None</option>
                                        {FF_PETS.map((pet) => (
                                          <option key={pet.id} value={pet.id}>
                                            {pet.label} ({pet.roleTag})
                                          </option>
                                        ))}
                                      </select>
                                    </label>

                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-purple-200">
                                        <span className="inline-flex items-center gap-1">
                                          <Backpack className="h-3 w-3" />
                                          Loadout (1)
                                        </span>
                                        {loadout.loadout && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleUpdatePlayerLoadout(
                                                team.id,
                                                pIdx,
                                                { loadout: '' }
                                              )
                                            }
                                            className="text-[9px] font-semibold text-slate-400 hover:text-white"
                                          >
                                            Clear
                                          </button>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap gap-1.5">
                                        {FF_LOADOUTS.map((item) => {
                                          const normalizedSel = loadout.loadout
                                            .trim()
                                            .toLowerCase();
                                          const active =
                                            normalizedSel === item.id.toLowerCase() ||
                                            normalizedSel === item.slug ||
                                            (item.slug === 'team-boost' &&
                                              normalizedSel === 'team booster');
                                          return (
                                            <button
                                              key={item.id}
                                              type="button"
                                              title={`${item.id} — ${item.roleTag}`}
                                              onClick={() =>
                                                handleUpdatePlayerLoadout(
                                                  team.id,
                                                  pIdx,
                                                  {
                                                    loadout: active ? '' : item.id,
                                                  }
                                                )
                                              }
                                              className={`inline-flex items-center gap-1.5 rounded-md border py-1 pl-1 pr-2 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                                                active
                                                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                                  : 'border-white/10 bg-[#121722] text-slate-300 hover:border-purple-400/50'
                                              }`}
                                            >
                                              {item.image ? (
                                                <img
                                                  src={item.image}
                                                  alt={item.id}
                                                  loading="lazy"
                                                  className="h-5 w-5 rounded object-cover shrink-0 border border-purple-400/40 bg-[#090B12]"
                                                />
                                              ) : (
                                                <span className="flex h-5 w-5 items-center justify-center rounded bg-purple-500/15 border border-purple-400/30 shrink-0">
                                                  <Backpack className="h-3 w-3 text-purple-300" />
                                                </span>
                                              )}
                                              <span>{item.label}</span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            </div>
          </div>
        )}

        {!readOnly && activeSubTab === 'register' && (
          <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-100">
                  Register{' '}
                  {isSoloDuo
                    ? isDuoLobby
                      ? 'Duo Team Slot'
                      : 'Solo Player Slot'
                    : isClashSquad
                      ? '4v4 CS Squad'
                      : 'Squad'}{' '}
                  &amp; Assign Logo
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Select any slot or add a new slot with custom logo.
                </p>
              </div>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 shrink-0">
                  <Check className="h-3.5 w-3.5" />
                  <span>{savedNotice}</span>
                </span>
              )}
            </div>

            {logoError && (
              <div className="text-xs text-rose-400">{logoError}</div>
            )}

            <form
              onSubmit={handleQuickRegister}
              className="grid grid-cols-2 gap-2.5 items-end"
            >
              <label className="col-span-2 block">
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  Target Slot
                </span>
                <select
                  aria-label="Target slot to edit or add"
                  value={selectedTarget}
                  onChange={(e) => loadSlotIntoForm(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-xs font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {sortedTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{String(t.slot).padStart(2, '0')} — {t.name}
                    </option>
                  ))}
                  <option value="__new__">
                    + Add New Slot (#{sortedTeams.length + 1})
                  </option>
                </select>
              </label>

              <label className="col-span-2 block">
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  {isSoloDuo ? 'Player / Duo Name' : 'Squad Name'}
                </span>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. GODLIKE ESPORTS"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                />
              </label>

              {isMultiGroup && (
                <label className="col-span-1 block">
                  <span className="block text-[11px] font-medium text-slate-400 mb-1">
                    Group
                  </span>
                  <select
                    aria-label="Group assignment for slot"
                    value={regGroupId}
                    onChange={(e) => setRegGroupId(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-2 py-2 text-xs font-semibold text-amber-300 focus:border-amber-500 focus:outline-none"
                  >
                    {qualifierGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name.replace('Group ', 'Grp ')}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label
                className={`${isMultiGroup ? 'col-span-1' : 'col-span-2'} block`}
              >
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  Tag
                </span>
                <input
                  type="text"
                  maxLength={5}
                  value={regTag}
                  onChange={(e) => setRegTag(e.target.value.toUpperCase())}
                  placeholder="TAG"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-2 font-mono-num text-xs text-amber-400 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                />
              </label>

              <div className="col-span-2 block">
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  Upload Logo (PNG/JPG)
                </span>
                <div className="flex items-center gap-2">
                  <SquadLogoBadge
                    name={regName || activeTargetTeam?.name || 'Squad'}
                    tag={regTag || activeTargetTeam?.tag}
                    slot={activeTargetTeam?.slot ?? sortedTeams.length + 1}
                    logoDataUrl={previewLogoUrl}
                    size="md"
                  />
                  <label className="flex-1 cursor-pointer truncate rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-center text-xs font-medium text-slate-200 hover:border-amber-500/50">
                    <span>
                      {isReadingLogo
                        ? 'Loading...'
                        : regCustomLogo
                          ? 'Change File'
                          : 'Choose File'}
                    </span>
                    <input
                      ref={regFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleRegFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <label className="col-span-2 block">
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  Or Built-in Emblem
                </span>
                <select
                  value={regCustomLogo ? 'custom' : regPreset}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'custom') return;
                    setRegPreset(val as PresetEmblemId);
                    setRegCustomLogo(null);
                    if (regFileRef.current) regFileRef.current.value = '';
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  {regCustomLogo && <option value="custom">Custom Uploaded</option>}
                  <option value="none">No Logo</option>
                  {PRESET_EMBLEMS.map((em) => (
                    <option key={em.id} value={em.id}>
                      {em.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="col-span-2">
                <button
                  type="submit"
                  disabled={isReadingLogo}
                  className="w-full rounded-lg bg-amber-500 px-3 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {activeTargetTeam
                    ? `Save Slot #${String(activeTargetTeam.slot).padStart(2, '0')}`
                    : 'Add New Slot'}
                </button>
              </div>
            </form>

            <div className="border-t border-white/[0.08] pt-3">
              <div className="mb-2 text-[11px] font-medium text-slate-400">
                Tap a slot to load &amp; edit
              </div>
              <div className="flex flex-wrap gap-1.5">
                {displayedTeams.map((t) => {
                  const isSelected = t.id === selectedTarget;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => loadSlotIntoForm(t.id)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/10 text-amber-200'
                          : 'border-white/[0.08] bg-[#0B0E14] text-slate-200'
                      }`}
                    >
                      <span className="font-mono-num text-[10px] text-slate-500">
                        #{String(t.slot).padStart(2, '0')}
                      </span>
                      <SquadLogoBadge
                        name={t.name}
                        tag={t.tag}
                        slot={t.slot}
                        logoDataUrl={t.logoDataUrl}
                        size="xs"
                      />
                      <span className="max-w-24 truncate font-medium">
                        {t.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {!readOnly && activeSubTab === 'bulk' && (
          <div className="rounded-xl border border-amber-500/30 bg-[#121722] p-3.5 space-y-3">
            <div className="flex items-center gap-2">
              <ClipboardPaste className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Bulk Import Lobby Slots
              </h3>
            </div>
            <p className="text-[11px] text-slate-400">
              Paste one squad per line (optional [TAG] prefix). Replaces slots cleanly.
            </p>
            {isMultiGroup && onUpdateTournament && (
              <select
                aria-label="Bulk paste target group"
                value={bulkTargetGroup}
                onChange={(e) =>
                  setBulkTargetGroup(e.target.value as typeof bulkTargetGroup)
                }
                className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-2 text-xs font-medium text-amber-300 focus:border-amber-500 focus:outline-none"
              >
                <option value="all">
                  All Slots (Auto-Split A–
                  {multiConditionMode === '4-group' ? 'D' : 'C'})
                </option>
                {qualifierGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} Only (6–12 teams)
                  </option>
                ))}
              </select>
            )}
            <textarea
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`1. [EVOS] EVOS Divine\n2. [FLC] Team Falcons\n3. [LOUD] LOUD Esports`}
              className="w-full rounded-lg border border-white/10 bg-[#0B0E14] p-3 font-mono-num text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveSubTab('squads')}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyBulkImport}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                Apply Slots
              </button>
            </div>
          </div>
        )}

        {!readOnly && !isCoAdmin && activeSubTab === 'format' && (
          <div className="space-y-3">
            {/* Tournament Identity & Format Card */}
            <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-3.5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Tournament Identity &amp; Mode
              </h2>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  Tournament Name
                </span>
                <input
                  type="text"
                  maxLength={100}
                  value={tournament.name}
                  onChange={(e) =>
                    onUpdateTournamentMeta(
                      e.target.value,
                      tournament.stage,
                      tournament.format
                    )
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-medium text-slate-400 mb-1">
                  Stage / Group Label
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={tournament.stage}
                  onChange={(e) =>
                    onUpdateTournamentMeta(
                      tournament.name,
                      e.target.value,
                      tournament.format
                    )
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </label>

              {isSoloDuo ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchSoloDuoVariant('solo_48')}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold ${
                      !isDuoLobby && sortedTeams.length === 48
                        ? 'border-amber-500 bg-amber-500 text-slate-950'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    48 Solos
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchSoloDuoVariant('duo_24')}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold ${
                      isDuoLobby && sortedTeams.length === 24
                        ? 'border-amber-500 bg-amber-500 text-slate-950'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    24 Duos
                  </button>
                </div>
              ) : (
                sortedTeams.length !== expectedFormatSlotCount && (
                  <button
                    type="button"
                    onClick={handleSyncSlotsToFormat}
                    className="w-full rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-300"
                  >
                    Adjust Lobby from {sortedTeams.length} to{' '}
                    {expectedFormatSlotCount}{' '}
                    {isClashSquad ? 'Squads' : 'Slots'}
                  </button>
                )
              )}

              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(FORMAT_META) as TournamentFormat[]).map((fmt) => {
                  const spec = FORMAT_META[fmt];
                  const isActive = tournament.format === fmt;
                  const Icon =
                    fmt === 'br_squads'
                      ? Shield
                      : fmt === 'multi_group'
                        ? Layers
                        : fmt === 'clash_squad'
                          ? Swords
                          : User;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() =>
                        onUpdateTournamentMeta(
                          tournament.name,
                          tournament.stage,
                          fmt
                        )
                      }
                      className={`rounded-lg border p-2.5 text-left ${
                        isActive
                          ? 'border-amber-500 bg-amber-500/10'
                          : 'border-white/[0.08] bg-[#0B0E14]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isActive ? 'text-amber-400' : 'text-slate-400'
                          }`}
                        />
                        <span
                          className={`text-xs font-semibold truncate ${
                            isActive ? 'text-amber-300' : 'text-slate-200'
                          }`}
                        >
                          {spec.shortLabel}
                        </span>
                      </div>
                      <div className="mt-1 text-[10px] text-slate-400">
                        {spec.slotCountLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Multi-Group Settings inside Format Tab */}
            {isMultiGroup && (
              <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-amber-400" />
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      Multi-Group Limits &amp; Lobbies
                    </h3>
                  </div>
                  {onUpdateTournament && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          applyMultiScheduleRebuild(
                            multiConditionMode,
                            multiGroupLimit,
                            multiLobbyCap,
                            {
                              preserveAssignments: false,
                              autoExpandTeams: true,
                              seedingMode: 'sequential',
                            },
                            `Auto-split ${multiGroupLimit} teams per group.`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-1 text-[11px] text-amber-300"
                      >
                        <Shuffle className="h-3 w-3" />
                        <span>Auto-Split</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyMultiScheduleRebuild(
                            multiConditionMode,
                            multiGroupLimit,
                            multiLobbyCap,
                            {
                              preserveAssignments: false,
                              autoExpandTeams: true,
                              seedingMode: 'snake',
                            },
                            `Snake-seeded ${multiGroupLimit} teams per group (1→A, 2→B, 3→C${
                              multiConditionMode === '4-group' ? ', 4→D, 5→D…' : ', 4→C…'
                            }).`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-purple-500/45 bg-purple-500/15 px-2.5 py-1 text-[11px] font-semibold text-purple-200 hover:bg-purple-500/25"
                      >
                        <Layers className="h-3 w-3 text-amber-300" />
                        <span>Snake Seed Balance</span>
                      </button>
                    </div>
                  )}
                </div>

                {multiNotice && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-300">
                    {multiNotice}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectMultiCondition('3-group')}
                    className={`rounded-lg border p-2 text-left text-[11px] font-semibold ${
                      multiConditionMode === '3-group'
                        ? 'border-amber-500 bg-amber-500/10 text-amber-300'
                        : 'border-white/[0.08] bg-[#0B0E14] text-slate-300'
                    }`}
                  >
                    3-Group (AB·BC·CA)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectMultiCondition('4-group')}
                    className={`rounded-lg border p-2 text-left text-[11px] font-semibold ${
                      multiConditionMode === '4-group'
                        ? 'border-amber-500 bg-amber-500/10 text-amber-300'
                        : 'border-white/[0.08] bg-[#0B0E14] text-slate-300'
                    }`}
                  >
                    4-Group (AB·BC·CD·DA)
                  </button>
                </div>

                <div className="rounded-lg border border-white/[0.08] bg-[#0B0E14] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Teams / Group Limit</span>
                    <span className="font-mono-num font-bold text-amber-400">
                      {multiGroupLimit} (6–12)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={12}
                    step={1}
                    value={multiGroupLimit}
                    onChange={(e) =>
                      handleChangeMultiGroupLimit(Number(e.target.value))
                    }
                    className="w-full accent-amber-500"
                  />
                </div>

                <div className="rounded-lg border border-white/[0.08] bg-[#0B0E14] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Combined Lobby Cap</span>
                    <span className="font-mono-num font-bold text-amber-400">
                      Max {multiLobbyCap}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={24}
                    step={2}
                    value={multiLobbyCap}
                    onChange={(e) =>
                      handleChangeMultiLobbyCap(Number(e.target.value))
                    }
                    className="w-full accent-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {allNonFinalsGroups.map((grp) => {
                    const isIgnored =
                      multiConditionMode === '3-group' && grp.id === 'group-d';
                    const gLimit = clampGroupTeamLimit(
                      grp.teamLimit ?? multiGroupLimit
                    );
                    return (
                      <div
                        key={grp.id}
                        className={`rounded-lg border p-2 text-[11px] ${
                          isIgnored
                            ? 'border-white/[0.04] bg-[#0B0E14]/50 opacity-50'
                            : 'border-white/[0.08] bg-[#0B0E14]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-100">
                            {grp.name}
                          </span>
                          <span className="font-mono-num text-amber-400">
                            {grp.teamIds.length}/{gLimit}
                          </span>
                        </div>
                        {!isIgnored && onUpdateTournament && (
                          <select
                            aria-label={`Limit for ${grp.name}`}
                            value={gLimit}
                            onChange={(e) =>
                              handleChangePerGroupLimit(
                                grp.id,
                                Number(e.target.value)
                              )
                            }
                            className="mt-1.5 w-full rounded border border-white/10 bg-[#121722] px-1.5 py-1 text-[10px] text-slate-200"
                          >
                            {[6, 7, 8, 9, 10, 11, 12].map((n) => (
                              <option key={n} value={n}>
                                Limit {n}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>

                {isAbcMulti && matchLobbyOptions.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                    {matchLobbyOptions.map((lobby, idx) => (
                      <button
                        key={lobby.id}
                        type="button"
                        onClick={() => onNavigateMatches?.(lobby.id)}
                        className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-[#0B0E14] px-2.5 py-2 text-left text-xs hover:border-amber-500/50"
                      >
                        <span className="truncate font-medium text-slate-100">
                          M{idx + 1} · {lobby.label.replace(/^Match \d+ · /, 'Group ')}
                        </span>
                        <span className="font-mono-num text-[11px] text-amber-400 shrink-0">
                          {lobby.count} teams
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Snake-Draft Seed into 12-Team Groups (24 / 36 / 48 Squads) */}
            {!isMultiGroup && !isClashSquad && onUpdateTournament && (
              <div className="rounded-xl border border-white/[0.08] bg-[#121722] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-amber-400" />
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      Snake-Draft Seed into Groups (12/Group)
                    </h3>
                  </div>
                  <span className="font-mono-num text-[10px] font-semibold text-slate-400">
                    {sortedTeams.length} slots
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Split 24, 36, or 48 squads into 12-team groups using a fair snake draft (
                  <span className="text-amber-300 font-semibold">
                    1→A, 2→B, 3→C, 4→D, 5→D, 6→C…
                  </span>
                  ) based on standings rank or current slot seed.
                </p>

                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'auto' as const, label: 'Auto', sub: `${Math.max(2, Math.min(4, Math.ceil(sortedTeams.length / 12)))}×12` },
                    { id: 2 as const, label: '24 Teams', sub: 'Groups A–B' },
                    { id: 3 as const, label: '36 Teams', sub: 'Groups A–C' },
                    { id: 4 as const, label: '48 Teams', sub: 'Groups A–D' },
                  ].map((opt) => {
                    const active = snakeGroupCount === opt.id;
                    return (
                      <button
                        key={String(opt.id)}
                        type="button"
                        onClick={() => setSnakeGroupCount(opt.id)}
                        className={`rounded-lg border px-2 py-1.5 text-center transition-colors ${
                          active
                            ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                            : 'border-white/[0.08] bg-[#0B0E14] text-slate-300'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{opt.label}</div>
                        <div className="text-[9px] text-slate-400">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>

                {snakeNotice && (
                  <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-300">
                    {snakeNotice}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplySubGroupSplit('sequential')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-500/40"
                  >
                    <Shuffle className="h-3.5 w-3.5 text-slate-400" />
                    <span>Auto-Split</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplySubGroupSplit('snake')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-purple-500/45 bg-gradient-to-r from-purple-600/25 to-amber-500/20 px-3 py-2 text-xs font-bold text-amber-200 hover:border-amber-400"
                  >
                    <Layers className="h-3.5 w-3.5 text-amber-300" />
                    <span>Snake Seed Balance</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

