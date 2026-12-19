import {
  FF_SKILLS_DATA,
  FFSkillItem,
  findFfSkillItem,
  normalizePlayerLoadout,
} from '../data/ffSkills';
import { PlayerSkillLoadout } from '../types/tournament';

export interface ParsedQuickPasteLoadout {
  loadout: Required<PlayerSkillLoadout>;
  matchedItems: Array<{ category: FFSkillItem['category']; name: string }>;
  unmatchedTokens: string[];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SORTED_ENTRIES = [...FF_SKILLS_DATA].sort(
  (a, b) => b.name.length - a.name.length
);

const EXTRA_ALIASES: Array<{ alias: string; target: string }> = [
  { alias: 'team booster', target: 'Team Boost' },
  { alias: 'enhance hammer', target: 'Hammer' },
  { alias: 'supply create', target: 'Supply Crate' },
  { alias: 'supply box', target: 'Supply Crate' },
  { alias: 'tactical market', target: 'Tactical Market' },
  { alias: 'tac market', target: 'Tactical Market' },
  { alias: 'mr waggor', target: 'Mr. Waggor' },
  { alias: 'waggor', target: 'Mr. Waggor' },
  { alias: 'a patroa', target: 'A-Patroa' },
  { alias: 'd bee', target: 'D-Bee' },
  { alias: 'o tho', target: 'Otho' },
  { alias: 'dr beanie', target: 'Dr. Beanie' },
  { alias: 'a124', target: 'A124' },
];

function applyMatch(
  entry: FFSkillItem,
  target: Required<PlayerSkillLoadout>,
  matchedItems: Array<{ category: FFSkillItem['category']; name: string }>,
  seenNames: Set<string>
): boolean {
  if (entry.category === 'active') {
    if (target.activeSkill) return false;
    target.activeSkill = entry.name;
  } else if (entry.category === 'passive') {
    if (target.passiveSkills.includes(entry.name)) return false;
    if (target.passiveSkills.length >= 3) return false;
    target.passiveSkills = [...target.passiveSkills, entry.name];
  } else if (entry.category === 'pet') {
    if (target.pet) return false;
    target.pet = entry.name;
  } else if (entry.category === 'loadout') {
    if (target.loadout) return false;
    target.loadout = entry.name;
  }
  const key = `${entry.category}:${entry.name}`;
  if (!seenNames.has(key)) {
    seenNames.add(key);
    matchedItems.push({ category: entry.category, name: entry.name });
  }
  return true;
}

function resolveSegment(rawSegment: string): FFSkillItem | undefined {
  const cleaned = rawSegment
    .replace(/^(active|actives|passive|passives|pet|companion|loadout|item|skill|skills)\s*[:=-]\s*/i, '')
    .replace(/^\d+[.)]\s*/, '')
    .replace(/[()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return undefined;

  const direct = findFfSkillItem(cleaned);
  if (direct) return direct;

  const lower = cleaned.toLowerCase();
  for (const extra of EXTRA_ALIASES) {
    if (lower === extra.alias || lower.includes(extra.alias)) {
      const found = findFfSkillItem(extra.target);
      if (found) return found;
    }
  }

  for (const entry of SORTED_ENTRIES) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(entry.name.toLowerCase())}([^a-z0-9]|$)`);
    if (pattern.test(lower)) return entry;
    if (
      entry.skillName.length >= 5 &&
      new RegExp(`(^|[^a-z0-9])${escapeRegExp(entry.skillName.toLowerCase())}([^a-z0-9]|$)`).test(lower)
    ) {
      return entry;
    }
  }

  return undefined;
}

/**
 * Parses quick-paste text (comma/slash/plus/pipe/newline or labeled lines like
 * "Active: Tatsuya | Passive: Kelly, Hayato, Maxim | Pet: Falco | Loadout: Hammer")
 * into a normalized PlayerSkillLoadout using the existing Free Fire skills catalog.
 */
export function parseQuickPasteLoadout(rawText: string): ParsedQuickPasteLoadout {
  const loadout = normalizePlayerLoadout();
  const matchedItems: Array<{ category: FFSkillItem['category']; name: string }> = [];
  const seenNames = new Set<string>();
  const unmatchedTokens: string[] = [];

  const text = rawText.trim();
  if (!text) {
    return { loadout, matchedItems, unmatchedTokens };
  }

  // Split labeled chunks first if labels like "Active:", "Passive:", "Pet:", "Loadout:" appear
  const rawSegments = text
    .split(/[\n\r|,;/+•]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const segment of rawSegments) {
    const stripped = segment
      .replace(/^(active|actives|passive|passives|pet|companion|loadout|item|skill|skills)\s*[:=-]\s*/i, '')
      .trim();
    if (!stripped) continue;

    // Handle space-separated multi-item chunks if no exact match
    const exact = resolveSegment(stripped);
    if (exact) {
      applyMatch(exact, loadout, matchedItems, seenNames);
      continue;
    }

    // Fallback: scan longest known aliases & names within the segment
    let remaining = ` ${stripped.toLowerCase()} `;
    let matchedInSegment = false;

    for (const extra of EXTRA_ALIASES) {
      const re = new RegExp(`([^a-z0-9])${escapeRegExp(extra.alias)}([^a-z0-9])`, 'g');
      if (re.test(remaining)) {
        const entry = findFfSkillItem(extra.target);
        if (entry) {
          applyMatch(entry, loadout, matchedItems, seenNames);
          remaining = remaining.replace(re, '$1 $2');
          matchedInSegment = true;
        }
      }
    }

    for (const entry of SORTED_ENTRIES) {
      const re = new RegExp(`([^a-z0-9])${escapeRegExp(entry.name.toLowerCase())}([^a-z0-9])`, 'g');
      if (re.test(remaining)) {
        applyMatch(entry, loadout, matchedItems, seenNames);
        remaining = remaining.replace(re, '$1 $2');
        matchedInSegment = true;
      }
    }

    if (!matchedInSegment) {
      unmatchedTokens.push(stripped.slice(0, 32));
    }
  }

  return { loadout, matchedItems, unmatchedTokens };
}

/**
 * Compacts non-empty player IGNs sequentially while keeping each player's
 * skill loadout aligned at its new index.
 */
export function compactPlayersAndLoadouts(
  players: string[],
  loadouts: Record<string, PlayerSkillLoadout>
): {
  players: string[];
  playerLoadouts: Record<string, PlayerSkillLoadout>;
} {
  const nextPlayers: string[] = [];
  const nextLoadouts: Record<string, PlayerSkillLoadout> = {};

  players.forEach((rawIgn, idx) => {
    const cleanIgn = rawIgn.trim();
    if (!cleanIgn) return;
    const newIdx = nextPlayers.length;
    nextPlayers.push(cleanIgn);
    const entry = loadouts[String(idx)];
    if (entry) {
      const normalized = normalizePlayerLoadout(entry);
      if (
        normalized.activeSkill ||
        normalized.passiveSkills.length > 0 ||
        normalized.pet ||
        normalized.loadout
      ) {
        nextLoadouts[String(newIdx)] = normalized;
      }
    }
  });

  return { players: nextPlayers, playerLoadouts: nextLoadouts };
}

/**
 * Formats a PlayerSkillLoadout into a readable quick-paste string.
 */
export function formatLoadoutAsQuickText(loadout?: PlayerSkillLoadout): string {
  if (!loadout) return '';
  const n = normalizePlayerLoadout(loadout);
  const parts: string[] = [];
  if (n.activeSkill) parts.push(`Active: ${n.activeSkill}`);
  if (n.passiveSkills.length > 0) parts.push(`Passive: ${n.passiveSkills.join(', ')}`);
  if (n.pet) parts.push(`Pet: ${n.pet}`);
  if (n.loadout) parts.push(`Loadout: ${n.loadout}`);
  return parts.join(' | ');
}

/**
 * Sanitizes a playerLoadouts map to match Firestore blueprint & rule bounds.
 */
export function sanitizePlayerLoadoutsMap(
  raw: unknown
): Record<string, PlayerSkillLoadout> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const record = raw as Record<string, unknown>;
  const out: Record<string, PlayerSkillLoadout> = {};
  for (const key of ['0', '1', '2', '3', '4', '5']) {
    const rawEntry = record[key];
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
      continue;
    }
    const e = rawEntry as Record<string, unknown>;
    const activeSkill =
      typeof e.activeSkill === 'string' ? e.activeSkill.trim().slice(0, 32) : '';
    const passiveSkills = Array.isArray(e.passiveSkills)
      ? e.passiveSkills
          .map((s) => String(s || '').trim().slice(0, 32))
          .filter(Boolean)
          .slice(0, 3)
      : [];
    const pet = typeof e.pet === 'string' ? e.pet.trim().slice(0, 32) : '';
    const loadout =
      typeof e.loadout === 'string' ? e.loadout.trim().slice(0, 32) : '';
    if (activeSkill || passiveSkills.length > 0 || pet || loadout) {
      out[key] = {
        ...(activeSkill ? { activeSkill } : {}),
        ...(passiveSkills.length > 0 ? { passiveSkills } : {}),
        ...(pet ? { pet } : {}),
        ...(loadout ? { loadout } : {}),
      };
    }
  }
  return out;
}
