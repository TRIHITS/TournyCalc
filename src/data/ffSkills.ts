import {
  PlayerMvpStanding,
  PlayerSkillLoadout,
  PosterStandingRow,
  Team,
  Tournament,
} from '../types/tournament';

export type SkillCategory = 'active' | 'passive' | 'pet' | 'loadout';

export interface FFSkillItem {
  id: string;
  name: string;
  skillName: string;
  category: SkillCategory;
  image: string;
  accentColor: string;
}

export const FF_SKILLS_DATA: FFSkillItem[] = [
  // ==========================================
  // ACTIVE CHARACTERS (23)
  // ==========================================
  { id: 'a124', name: 'A124', skillName: 'Thrill of Battle', category: 'active', image: './skills/a124.png', accentColor: '#7C3AED' },
  { id: 'alok', name: 'Alok', skillName: 'Drop the Beat', category: 'active', image: './skills/alok.png', accentColor: '#7C3AED' },
  { id: 'chrono', name: 'Chrono', skillName: 'Time Turner', category: 'active', image: './skills/chrono.png', accentColor: '#7C3AED' },
  { id: 'clu', name: 'Clu', skillName: 'Tracing Steps', category: 'active', image: './skills/clu.png', accentColor: '#7C3AED' },
  { id: 'dimitri', name: 'Dimitri', skillName: 'Healing Heartbeat', category: 'active', image: './skills/dimitri.png', accentColor: '#7C3AED' },
  { id: 'homer', name: 'Homer', skillName: 'Senses Shockwave', category: 'active', image: './skills/homer.png', accentColor: '#7C3AED' },
  { id: 'ignis', name: 'Ignis', skillName: 'Flame Mirage', category: 'active', image: './skills/ignis.png', accentColor: '#7C3AED' },
  { id: 'iris', name: 'Iris', skillName: 'Wall Brawl', category: 'active', image: './skills/iris.png', accentColor: '#7C3AED' },
  { id: 'k', name: 'K', skillName: 'Master of All', category: 'active', image: './skills/k.png', accentColor: '#7C3AED' },
  { id: 'kassie', name: 'Kassie', skillName: 'Electro Therapy', category: 'active', image: './skills/kassie.png', accentColor: '#7C3AED' },
  { id: 'kenta', name: 'Kenta', skillName: "Swordsman's Wrath", category: 'active', image: './skills/kenta.png', accentColor: '#7C3AED' },
  { id: 'koda', name: 'Koda', skillName: 'Aurora Vision', category: 'active', image: './skills/koda.png', accentColor: '#7C3AED' },
  { id: 'morse', name: 'Morse', skillName: 'Stealth Byte', category: 'active', image: './skills/morse.png', accentColor: '#7C3AED' },
  { id: 'nero', name: 'Nero', skillName: 'Cryo Mind', category: 'active', image: './skills/nero.png', accentColor: '#7C3AED' },
  { id: 'orion', name: 'Orion', skillName: 'Crimson Crush', category: 'active', image: './skills/orion.png', accentColor: '#7C3AED' },
  { id: 'oscar', name: 'Oscar', skillName: 'Valiant Dash', category: 'active', image: './skills/oscar.png', accentColor: '#7C3AED' },
  { id: 'ray', name: 'Ray', skillName: 'Bond of Eclipse', category: 'active', image: './skills/ray.png', accentColor: '#7C3AED' },
  { id: 'ryden', name: 'Ryden', skillName: 'Spider Trap', category: 'active', image: './skills/ryden.png', accentColor: '#7C3AED' },
  { id: 'santino', name: 'Santino', skillName: 'Shape Splitter', category: 'active', image: './skills/santino.png', accentColor: '#7C3AED' },
  { id: 'skyler', name: 'Skyler', skillName: 'Riptide Rhythm', category: 'active', image: './skills/skyler.png', accentColor: '#7C3AED' },
  { id: 'steffie', name: 'Steffie', skillName: 'Painted Refuge', category: 'active', image: './skills/steffie.png', accentColor: '#7C3AED' },
  { id: 'tatsuya', name: 'Tatsuya', skillName: 'Rebel Rush', category: 'active', image: './skills/tatsuya.png', accentColor: '#7C3AED' },
  { id: 'wukong', name: 'Wukong', skillName: 'Camouflage', category: 'active', image: './skills/wukong.png', accentColor: '#7C3AED' },
  { id: 'xayne', name: 'Xayne', skillName: 'Xtreme Encounter', category: 'active', image: './skills/xayne.png', accentColor: '#7C3AED' },

  // ==========================================
  // PASSIVE CHARACTERS (39)
  // ==========================================
  { id: 'alvaro', name: 'Alvaro', skillName: 'Art of Demolition', category: 'passive', image: './skills/alvaro.png', accentColor: '#5B21B6' },
  { id: 'andrew', name: 'Andrew', skillName: 'Armor Specialist', category: 'passive', image: './skills/andrew.png', accentColor: '#5B21B6' },
  { id: 'antonio', name: 'Antonio', skillName: "Gangster's Spirit", category: 'passive', image: './skills/antonio.png', accentColor: '#5B21B6' },
  { id: 'caroline', name: 'Caroline', skillName: 'Agility', category: 'passive', image: './skills/caroline.png', accentColor: '#5B21B6' },
  { id: 'd-bee', name: 'D-Bee', skillName: 'Bullet Beats', category: 'passive', image: './skills/d-bee.png', accentColor: '#5B21B6' },
  { id: 'dasha', name: 'Dasha', skillName: 'Partying On', category: 'passive', image: './skills/dasha.png', accentColor: '#5B21B6' },
  { id: 'ford', name: 'Ford', skillName: 'Iron Will', category: 'passive', image: './skills/ford.png', accentColor: '#5B21B6' },
  { id: 'hayato', name: 'Hayato', skillName: 'Bushido', category: 'passive', image: './skills/hayato.png', accentColor: '#5B21B6' },
  { id: 'j-biebs', name: 'J.Biebs', skillName: 'Silent Sentinel', category: 'passive', image: './skills/j-biebs.png', accentColor: '#5B21B6' },
  { id: 'joseph', name: 'Joseph', skillName: 'Nutty Movement', category: 'passive', image: './skills/joseph.png', accentColor: '#5B21B6' },
  { id: 'jota', name: 'Jota', skillName: 'Sustained Raids', category: 'passive', image: './skills/jota.png', accentColor: '#5B21B6' },
  { id: 'kairos', name: 'Kairos', skillName: 'Defense Breaker', category: 'passive', image: './skills/kairos.png', accentColor: '#5B21B6' },
  { id: 'kapella', name: 'Kapella', skillName: 'Healing Song', category: 'passive', image: './skills/kapella.png', accentColor: '#5B21B6' },
  { id: 'kelly', name: 'Kelly', skillName: 'Dash', category: 'passive', image: './skills/kelly.png', accentColor: '#5B21B6' },
  { id: 'kla', name: 'Kla', skillName: 'Muay Thai', category: 'passive', image: './skills/kla.png', accentColor: '#5B21B6' },
  { id: 'laura', name: 'Laura', skillName: 'Sharp Shooter', category: 'passive', image: './skills/laura.png', accentColor: '#5B21B6' },
  { id: 'leon', name: 'Leon', skillName: 'Buzzer Beater', category: 'passive', image: './skills/leon.png', accentColor: '#5B21B6' },
  { id: 'lila', name: 'Lila', skillName: 'Gloo Strike', category: 'passive', image: './skills/lila.png', accentColor: '#5B21B6' },
  { id: 'luna', name: 'Luna', skillName: 'Fight-or-Flight', category: 'passive', image: './skills/luna.png', accentColor: '#5B21B6' },
  { id: 'luqueta', name: 'Luqueta', skillName: 'Hat Trick', category: 'passive', image: './skills/luqueta.png', accentColor: '#5B21B6' },
  { id: 'maro', name: 'Maro', skillName: 'Falcon Fervor', category: 'passive', image: './skills/maro.png', accentColor: '#5B21B6' },
  { id: 'maxim', name: 'Maxim', skillName: 'Gluttony', category: 'passive', image: './skills/maxim.png', accentColor: '#5B21B6' },
  { id: 'miguel', name: 'Miguel', skillName: 'Crazy Slayer', category: 'passive', image: './skills/miguel.png', accentColor: '#5B21B6' },
  { id: 'misha', name: 'Misha', skillName: 'Afterburner', category: 'passive', image: './skills/misha.png', accentColor: '#5B21B6' },
  { id: 'moco', name: 'Moco', skillName: "Hacker's Eye", category: 'passive', image: './skills/moco.png', accentColor: '#5B21B6' },
  { id: 'nairi', name: 'Nairi', skillName: 'Ice Iron', category: 'passive', image: './skills/nairi.png', accentColor: '#5B21B6' },
  { id: 'nikita', name: 'Nikita', skillName: 'Firearms Expert', category: 'passive', image: './skills/nikita.png', accentColor: '#5B21B6' },
  { id: 'notora', name: 'Notora', skillName: "Racer's Blessing", category: 'passive', image: './skills/notora.png', accentColor: '#5B21B6' },
  { id: 'olivia', name: 'Olivia', skillName: 'Healing Touch', category: 'passive', image: './skills/olivia.png', accentColor: '#5B21B6' },
  { id: 'otho', name: 'Otho', skillName: 'Memory Mist', category: 'passive', image: './skills/otho.png', accentColor: '#5B21B6' },
  { id: 'paloma', name: 'Paloma', skillName: 'Arms-Dealing', category: 'passive', image: './skills/paloma.png', accentColor: '#5B21B6' },
  { id: 'rafael', name: 'Rafael', skillName: 'Dead Silent', category: 'passive', image: './skills/rafael.png', accentColor: '#5B21B6' },
  { id: 'rin', name: 'Rin', skillName: 'Gale of Kunai', category: 'passive', image: './skills/rin.png', accentColor: '#5B21B6' },
  { id: 'shani', name: 'Shani', skillName: 'Gear Recycle', category: 'passive', image: './skills/shani.png', accentColor: '#5B21B6' },
  { id: 'shirou', name: 'Shirou', skillName: 'Damage Delivered', category: 'passive', image: './skills/shirou.png', accentColor: '#5B21B6' },
  { id: 'sonia', name: 'Sonia', skillName: 'Nano Lifeshield', category: 'passive', image: './skills/sonia.png', accentColor: '#5B21B6' },
  { id: 'suzy', name: 'Suzy', skillName: 'Money Mark', category: 'passive', image: './skills/suzy.png', accentColor: '#5B21B6' },
  { id: 'thiva', name: 'Thiva', skillName: 'Vital Vibes', category: 'passive', image: './skills/thiva.png', accentColor: '#5B21B6' },
  { id: 'wolfrahh', name: 'Wolfrahh', skillName: 'Limelight', category: 'passive', image: './skills/wolfrahh.png', accentColor: '#5B21B6' },

  // ==========================================
  // META PETS (9)
  // ==========================================
  { id: 'arvon', name: 'Arvon', skillName: 'Dinoculars', category: 'pet', image: './skills/arvon.png', accentColor: '#059669' },
  { id: 'beaston', name: 'Beaston', skillName: 'Helping Hand', category: 'pet', image: './skills/beaston.png', accentColor: '#059669' },
  { id: 'falco', name: 'Falco', skillName: 'Skyline Spree', category: 'pet', image: './skills/falco.png', accentColor: '#059669' },
  { id: 'ottero', name: 'Ottero', skillName: 'Double Blubber', category: 'pet', image: './skills/ottero.png', accentColor: '#059669' },
  { id: 'rockie', name: 'Rockie', skillName: 'Stay Chill', category: 'pet', image: './skills/rockie.png', accentColor: '#059669' },
  { id: 'mr-waggor', name: 'Mr. Waggor', skillName: 'Smooth Gloo', category: 'pet', image: './skills/mr-waggor.png', accentColor: '#059669' },
  { id: 'dreki', name: 'Dreki', skillName: 'Dragon Glare', category: 'pet', image: './skills/dreki.png', accentColor: '#059669' },
  { id: 'yeti', name: 'Yeti', skillName: 'Frost Fortress', category: 'pet', image: './skills/yeti.png', accentColor: '#059669' },
  { id: 'finn', name: 'Finn', skillName: 'Dash Splash', category: 'pet', image: './skills/finn.png', accentColor: '#059669' },

  // ==========================================
  // LOADOUTS (4)
  // ==========================================
  { id: 'tactical-market', name: 'Tactical Market', skillName: 'Portable Shop', category: 'loadout', image: './skills/tactical-market.png', accentColor: '#D97706' },
  { id: 'hammer', name: 'Hammer', skillName: 'Enhance Hammer', category: 'loadout', image: './skills/hammer.png', accentColor: '#D97706' },
  { id: 'team-boost', name: 'Team Boost', skillName: 'Squad Buff', category: 'loadout', image: './skills/team-boost.png', accentColor: '#D97706' },
  { id: 'supply-crate', name: 'Supply Crate', skillName: 'Loot Drop', category: 'loadout', image: './skills/supply-crate.png', accentColor: '#D97706' },
];

/** Skill portrait assets extracted under public/skills/<id>.png */
export const AVAILABLE_SKILL_IMAGE_IDS: ReadonlySet<string> = new Set<string>([
  // Active (24)
  'a124',
  'alok',
  'chrono',
  'clu',
  'dimitri',
  'homer',
  'ignis',
  'iris',
  'k',
  'kassie',
  'kenta',
  'koda',
  'morse',
  'nero',
  'orion',
  'oscar',
  'ray',
  'ryden',
  'santino',
  'skyler',
  'steffie',
  'tatsuya',
  'wukong',
  'xayne',
  // Passive (37)
  'alvaro',
  'andrew',
  'antonio',
  'caroline',
  'd-bee',
  'ford',
  'hayato',
  'j-biebs',
  'joseph',
  'jota',
  'kairos',
  'kapella',
  'kelly',
  'kla',
  'laura',
  'leon',
  'lila',
  'luna',
  'luqueta',
  'maro',
  'maxim',
  'miguel',
  'misha',
  'moco',
  'nairi',
  'nikita',
  'notora',
  'olivia',
  'otho',
  'rafael',
  'rin',
  'shani',
  'shirou',
  'sonia',
  'suzy',
  'thiva',
  'wolfrahh',
  // Loadouts (4)
  'tactical-market',
  'hammer',
  'team-boost',
  'supply-crate',
]);

export interface FfSkillCatalogItem {
  id: string;
  slug: string;
  label: string;
  roleTag: string;
  image: string | null;
  accentColor: string;
}

const SKILL_LOOKUP_MAP: Map<string, FFSkillItem> = (() => {
  const map = new Map<string, FFSkillItem>();
  for (const item of FF_SKILLS_DATA) {
    map.set(item.id.toLowerCase(), item);
    map.set(item.name.toLowerCase(), item);
    map.set(
      item.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, ''),
      item
    );
  }
  const byId = (id: string) => FF_SKILLS_DATA.find((x) => x.id === id);
  const teamBoostItem = byId('team-boost');
  if (teamBoostItem) {
    map.set('team booster', teamBoostItem);
    map.set('team-booster', teamBoostItem);
  }
  const hammerItem = byId('hammer');
  if (hammerItem) {
    map.set('enhance hammer', hammerItem);
    map.set('enhance-hammer', hammerItem);
  }
  const supplyItem = byId('supply-crate');
  if (supplyItem) {
    map.set('supply create', supplyItem);
    map.set('supply-create', supplyItem);
  }
  return map;
})();

export function findFfSkillItem(
  value: string | undefined
): FFSkillItem | undefined {
  const clean = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!clean) return undefined;
  return (
    SKILL_LOOKUP_MAP.get(clean) ??
    SKILL_LOOKUP_MAP.get(clean.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))
  );
}

export function getFfSkillImageUrl(value: string | undefined): string | null {
  const item = findFfSkillItem(value);
  if (!item) return null;
  return AVAILABLE_SKILL_IMAGE_IDS.has(item.id) ? item.image : null;
}

function toCatalogList(category: SkillCategory): FfSkillCatalogItem[] {
  return FF_SKILLS_DATA.filter((item) => item.category === category).map(
    (item) => ({
      id: item.name,
      slug: item.id,
      label: item.name.toUpperCase(),
      roleTag: item.skillName,
      image: AVAILABLE_SKILL_IMAGE_IDS.has(item.id) ? item.image : null,
      accentColor: item.accentColor,
    })
  );
}

export const FF_ACTIVE_SKILLS: FfSkillCatalogItem[] = toCatalogList('active');
export const FF_PASSIVE_SKILLS: FfSkillCatalogItem[] = toCatalogList('passive');
export const FF_PETS: FfSkillCatalogItem[] = toCatalogList('pet');
export const FF_LOADOUTS: FfSkillCatalogItem[] = toCatalogList('loadout');

export const PRO_META_PRESETS: PlayerSkillLoadout[] = [
  {
    activeSkill: 'Tatsuya',
    passiveSkills: ['Hayato', 'Kelly', 'Maxim'],
    pet: 'Falco',
    loadout: 'Team Boost',
  },
  {
    activeSkill: 'Orion',
    passiveSkills: ['Moco', 'Sonia', 'Nairi'],
    pet: 'Beaston',
    loadout: 'Tactical Market',
  },
  {
    activeSkill: 'K',
    passiveSkills: ['Thiva', 'Joseph', 'Suzy'],
    pet: 'Rockie',
    loadout: 'Hammer',
  },
  {
    activeSkill: 'Chrono',
    passiveSkills: ['Maro', 'Nikita', 'Moco'],
    pet: 'Arvon',
    loadout: 'Supply Crate',
  },
];

export function normalizePlayerLoadout(
  raw?: PlayerSkillLoadout
): Required<PlayerSkillLoadout> {
  return {
    activeSkill: typeof raw?.activeSkill === 'string' ? raw.activeSkill.trim() : '',
    passiveSkills: Array.isArray(raw?.passiveSkills)
      ? raw.passiveSkills
          .map((s) => String(s || '').trim())
          .filter(Boolean)
          .slice(0, 3)
      : [],
    pet: typeof raw?.pet === 'string' ? raw.pet.trim() : '',
    loadout: typeof raw?.loadout === 'string' ? raw.loadout.trim() : '',
  };
}

export function getPlayerLoadout(
  team: Team | undefined,
  playerIndex: number
): Required<PlayerSkillLoadout> {
  if (!team?.playerLoadouts) {
    return { activeSkill: '', passiveSkills: [], pet: '', loadout: '' };
  }
  const byKey =
    team.playerLoadouts[String(playerIndex)] ??
    (team.playerLoadouts as Record<number, PlayerSkillLoadout>)[playerIndex];
  return normalizePlayerLoadout(byKey);
}

export function hasAnyLoadoutConfigured(
  loadout: PlayerSkillLoadout | undefined
): boolean {
  if (!loadout) return false;
  return Boolean(
    loadout.activeSkill?.trim() ||
      (Array.isArray(loadout.passiveSkills) && loadout.passiveSkills.length > 0) ||
      loadout.pet?.trim() ||
      loadout.loadout?.trim()
  );
}

export function findPlayerLoadoutInTeam(
  team: Team | undefined,
  playerName: string
): Required<PlayerSkillLoadout> {
  if (!team) {
    return { activeSkill: '', passiveSkills: [], pet: '', loadout: '' };
  }
  const target = playerName.trim().toLowerCase();
  const idx = (team.players || []).findIndex(
    (p) => p.trim().toLowerCase() === target
  );
  if (idx >= 0) {
    return getPlayerLoadout(team, idx);
  }
  return getPlayerLoadout(team, 0);
}

export interface BooyahSpotlightPlayer {
  index: number;
  name: string;
  kills: number;
  matchesPlayed: number;
  isMvp: boolean;
  loadout: Required<PlayerSkillLoadout>;
}

export interface BooyahTeamSpotlight {
  team: Team | null;
  totalPoints: number;
  totalKills: number;
  booyahs: number;
  matchLabel: string;
  players: BooyahSpotlightPlayer[];
}

export function computeBooyahTeamSpotlight(
  tournament: Tournament,
  posterRows: PosterStandingRow[],
  mvpRows: PlayerMvpStanding[],
  explicitTeamId?: string
): BooyahTeamSpotlight {
  let winningTeam: Team | undefined;
  let matchLabel = tournament.stage || 'BOOYAH! CHAMPION';

  if (explicitTeamId) {
    winningTeam = tournament.teams.find((t) => t.id === explicitTeamId);
  }

  // Prefer most recent active match Booyah! (#1 placement) team unless pinned
  if (!winningTeam) {
    const sortedMatches = [...tournament.matches].sort((a, b) => b.number - a.number);
    for (const match of sortedMatches) {
      const winnerEntry = Object.values(match.entries).find(
        (e) => e.rank === 1
      );
      if (winnerEntry) {
        const found = tournament.teams.find((t) => t.id === winnerEntry.teamId);
        if (found) {
          winningTeam = found;
          matchLabel = `${match.label || `Match ${match.number}`} · BOOYAH!`;
          break;
        }
      }
    }
  }

  if (!winningTeam) {
    winningTeam = posterRows[0]?.team ?? tournament.teams[0];
  }

  if (!winningTeam) {
    return {
      team: null,
      totalPoints: 0,
      totalKills: 0,
      booyahs: 0,
      matchLabel,
      players: [],
    };
  }

  const standingRow = posterRows.find((r) => r.team.id === winningTeam!.id);
  const rawNames = [0, 1, 2, 3].map(
    (idx) => winningTeam!.players?.[idx]?.trim() || `Player ${idx + 1}`
  );

  // Sum player kills across active tournament matches
  const killsByIdx = [0, 0, 0, 0];
  const playedByIdx = [0, 0, 0, 0];
  for (const match of tournament.matches) {
    const entry = match.entries[winningTeam.id];
    if (!entry) continue;
    const pk = entry.playerKills ?? {};
    const pkNormalized = new Map<string, number>();
    for (const [name, val] of Object.entries(pk)) {
      const clean = name.trim().toLowerCase();
      if (clean && Number.isFinite(val)) {
        pkNormalized.set(clean, (pkNormalized.get(clean) ?? 0) + Math.max(0, val));
      }
    }

    let matchedAny = false;
    rawNames.forEach((pName, idx) => {
      const k = pkNormalized.get(pName.trim().toLowerCase());
      if (k !== undefined) {
        killsByIdx[idx] += k;
        playedByIdx[idx] += 1;
        matchedAny = true;
      }
    });

    if (!matchedAny && (entry.kills > 0 || entry.rank !== null)) {
      playedByIdx[0] += 1;
      if (entry.kills > 0) {
        killsByIdx[0] += entry.kills;
      }
    }
  }

  // Fallback to overall mvpRows if match entries used slightly different casing/aliases
  rawNames.forEach((pName, idx) => {
    if (killsByIdx[idx] === 0) {
      const mvpHit = mvpRows.find(
        (m) =>
          m.team.id === winningTeam!.id &&
          m.playerName.trim().toLowerCase() === pName.trim().toLowerCase()
      );
      if (mvpHit) {
        killsByIdx[idx] = mvpHit.totalKills;
        playedByIdx[idx] = Math.max(playedByIdx[idx], mvpHit.matchesPlayed);
      }
    }
  });

  // Top fragger on the winning squad receives MVP crown
  let bestIdx = 0;
  let bestKills = killsByIdx[0];
  for (let i = 1; i < 4; i++) {
    if (killsByIdx[i] > bestKills) {
      bestKills = killsByIdx[i];
      bestIdx = i;
    }
  }

  // If multiple matches had 0 individual player kills tracked, check global MVP belonging to team
  if (bestKills === 0) {
    const teamMvp = mvpRows.find((m) => m.team.id === winningTeam!.id);
    if (teamMvp) {
      const matchedIdx = rawNames.findIndex(
        (n) => n.trim().toLowerCase() === teamMvp.playerName.trim().toLowerCase()
      );
      if (matchedIdx >= 0) bestIdx = matchedIdx;
    }
  }

  const players: BooyahSpotlightPlayer[] = rawNames.map((name, idx) => ({
    index: idx,
    name,
    kills: killsByIdx[idx],
    matchesPlayed: playedByIdx[idx],
    isMvp: idx === bestIdx,
    loadout: getPlayerLoadout(winningTeam, idx),
  }));

  return {
    team: winningTeam,
    totalPoints: standingRow?.total ?? 0,
    totalKills:
      standingRow?.kills ?? killsByIdx.reduce((acc, k) => acc + k, 0),
    booyahs: standingRow?.booyah ?? 0,
    matchLabel,
    players,
  };
}
