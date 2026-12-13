export interface ParsedTeamEntry {
  teamName: string;
  tag: string;
  players: string[];
  slotHint?: number;
  rawLine: string;
}

export interface ParsedTeamEntriesResult {
  entries: ParsedTeamEntry[];
  duplicatesSkipped: number;
  totalCandidateCount: number;
}

const METADATA_LINE_RE =
  /^(?:\*\*|__|\*)?\s*(?:players?|roster|members?|lineup|squad\s*members?|igl|captain|leader|sub|substitute|discord(?:\s*id|\s*tag)?|contact|tag|group|lobby|status|verified|confirmed(?:\s+teams?)?|slot\s*list|registered\s*teams?)\s*(?:\*\*|__|\*)?\s*(?:[:=\-–—>|].*)?$/i;

const LABELED_TEAM_RE =
  /^(?:(?:slot|team|#)\s*\d+\s*[:).\-–—]*\s*|[-*•>\d.)]+\s*)?(?:\*\*|__|\*)?\s*(?:team\s*name|squad\s*name|clan\s*name|team|squad|clan|org)\s*(?:\*\*|__|\*)?\s*(?:[:=\-–—>|]+|\s{2,})\s*(.+)$/i;

const NUMBERED_SLOT_RE =
  /^(?:slot\s*#?\s*(\d{1,3})\s*[:).\-–—>|]+\s*|#\s*(\d{1,3})\s*[:).\-–—>\s]+\s*|\[(\d{1,3})\]\s*[:).\-–—>\s]*|(\d{1,3})\s*[.):\-–—]+\s+)(.+)$/i;

const BULLET_LINE_RE = /^(?:[-*•>]+)\s+(.+)$/;

const MENTION_TOKEN_RE = /@[\w.\-]{2,32}|<@!?\d{15,22}>/g;

function stripDiscordMarkdownAndEmojis(raw: string): string {
  return raw
    .replace(/(?:\*\*|__|`|~~|\*)/g, '')
    .replace(/<a?:[a-zA-Z0-9_]+:\d+>/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}]/gu, ' ')
    .replace(/[✅☑️❌🔥⚡🏆🎯👑🛡️⚔️🎮💀🚀✨💎]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMentionsFromText(raw: string): string[] {
  const matches = raw.match(MENTION_TOKEN_RE) ?? [];
  const seen = new Set<string>();
  const players: string[] = [];
  for (const m of matches) {
    const clean = m.startsWith('<@')
      ? `@player_${m.replace(/\D/g, '').slice(-4)}`
      : m.trim();
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      players.push(clean);
    }
    if (players.length >= 5) break;
  }
  return players;
}

function deriveTeamTag(teamName: string, fallbackIndex: number): string {
  const bracket = teamName.match(/^\[([A-Za-z0-9_-]{2,6})\]\s*(.+)$/);
  const base = bracket ? bracket[2] : teamName;
  const raw =
    bracket?.[1] ||
    base
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join('');
  const alnum = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const fallback = base.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
  return (alnum.length >= 2 ? alnum : fallback).slice(0, 5) || `S${String(fallbackIndex + 1).padStart(2, '0')}`;
}

function cleanExtractedTeamName(rawCandidate: string): { teamName: string; inlinePlayers: string[] } {
  const inlinePlayers = extractMentionsFromText(rawCandidate);
  let cleaned = rawCandidate
    .replace(MENTION_TOKEN_RE, ' ')
    .replace(/\(?\s*(?:verified|confirmed)\s*\)?/gi, ' ')
    .split(/\s+\|\s+/)[0];

  cleaned = stripDiscordMarkdownAndEmojis(cleaned)
    .replace(/^[:=\-–—>|.,;•*\s]+/, '')
    .replace(/[:=\-–—>|.,;•*\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  return { teamName: cleaned, inlinePlayers };
}

function flattenPossibleDiscordEmbedJson(rawInput: string): string[] {
  const trimmed = rawInput.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return rawInput.replace(/\r\n/g, '\n').split('\n');
  }

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    const embeds: Array<Record<string, unknown>> = [];
    const collectEmbeds = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(collectEmbeds);
        return;
      }
      const obj = node as Record<string, unknown>;
      if (Array.isArray(obj.embeds)) {
        collectEmbeds(obj.embeds);
      }
      if ('description' in obj || 'fields' in obj || 'title' in obj) {
        embeds.push(obj);
      }
    };
    collectEmbeds(parsed);

    if (embeds.length === 0) {
      return rawInput.replace(/\r\n/g, '\n').split('\n');
    }

    const lines: string[] = [];
    for (const embed of embeds) {
      if (typeof embed.title === 'string' && embed.title.trim()) {
        lines.push(...embed.title.split('\n'));
      }
      if (typeof embed.description === 'string' && embed.description.trim()) {
        lines.push(...embed.description.split('\n'));
      }
      if (Array.isArray(embed.fields)) {
        for (const field of embed.fields) {
          if (!field || typeof field !== 'object') continue;
          const f = field as { name?: unknown; value?: unknown };
          const fname = typeof f.name === 'string' ? f.name.trim() : '';
          const fval = typeof f.value === 'string' ? f.value.trim() : '';
          if (fname && fval) {
            if (/^(?:team|squad|clan|slot)/i.test(fname) && !fval.includes('\n')) {
              lines.push(`${fname}: ${fval}`);
            } else {
              lines.push(...fval.split('\n'));
            }
          } else if (fval) {
            lines.push(...fval.split('\n'));
          }
        }
      }
    }
    return lines;
  } catch {
    return rawInput.replace(/\r\n/g, '\n').split('\n');
  }
}

function isPureNoiseOrHeaderLine(stripped: string): boolean {
  if (!stripped || stripped.length < 2) return true;
  if (/^[-=_~#*•.\s]{2,}$/.test(stripped)) return true;
  if (/^https?:\/\/\S+$/i.test(stripped)) return true;
  if (METADATA_LINE_RE.test(stripped)) return true;
  // Pure mention line (players list without team name)
  if (stripped.replace(MENTION_TOKEN_RE, '').replace(/[,/|&\s]+/g, '').length === 0) {
    return true;
  }
  return false;
}

/**
 * Reusable universal team parser for TournyCalc.
 * Extracts clean team names + @player tags from:
 * - Labeled lines (Team:, Team Name:, Squad:, Clan:)
 * - Numbered slot lines (Slot 01 - Team Soul, 1. GodLike, #2 Blind Esports)
 * - Discord Embed JSON/fields/descriptions and standard text lines
 * Strips markdown bolding (**), emojis, and extra whitespace, and prevents
 * case-insensitive duplicates (`teamName.trim().toLowerCase()`).
 */
export function parseTeamEntriesWithStats(rawInput: string): ParsedTeamEntriesResult {
  if (!rawInput || typeof rawInput !== 'string') {
    return { entries: [], duplicatesSkipped: 0, totalCandidateCount: 0 };
  }

  const lines = flattenPossibleDiscordEmbedJson(rawInput);
  const entries: ParsedTeamEntry[] = [];
  const seenKeys = new Set<string>();
  let duplicatesSkipped = 0;
  let totalCandidateCount = 0;

  let lastEntryIndex = -1;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i].trim();
    if (!rawLine) {
      lastEntryIndex = -1;
      continue;
    }

    const noMarkdownLine = stripDiscordMarkdownAndEmojis(rawLine);
    if (!noMarkdownLine) continue;

    // Attach trailing @mentions or player metadata lines to the preceding team in the same block
    const lineMentions = extractMentionsFromText(rawLine);
    if (
      lastEntryIndex >= 0 &&
      (METADATA_LINE_RE.test(noMarkdownLine) ||
        noMarkdownLine.replace(MENTION_TOKEN_RE, '').replace(/[,/|&\s]+/g, '').length === 0)
    ) {
      if (lineMentions.length > 0) {
        const prev = entries[lastEntryIndex];
        const merged = [...prev.players];
        for (const p of lineMentions) {
          if (!merged.some((e) => e.toLowerCase() === p.toLowerCase()) && merged.length < 5) {
            merged.push(p);
          }
        }
        prev.players = merged;
      }
      continue;
    }

    let candidateRaw: string | null = null;
    let slotHint: number | undefined;

    const labeled = noMarkdownLine.match(LABELED_TEAM_RE);
    if (labeled && labeled[1]) {
      candidateRaw = labeled[1];
    } else {
      const numbered = noMarkdownLine.match(NUMBERED_SLOT_RE);
      if (numbered && numbered[5]) {
        const numStr = numbered[1] || numbered[2] || numbered[3] || numbered[4];
        const parsedSlot = numStr ? Number(numStr) : NaN;
        if (Number.isFinite(parsedSlot) && parsedSlot >= 1 && parsedSlot <= 500) {
          slotHint = parsedSlot;
        }
        candidateRaw = numbered[5];
      } else {
        const bulleted = noMarkdownLine.match(BULLET_LINE_RE);
        if (bulleted && bulleted[1]) {
          candidateRaw = bulleted[1];
        } else if (!isPureNoiseOrHeaderLine(noMarkdownLine)) {
          // Handle Discord Embed split line pattern where label is on its own line (`Team Name` -> next line `Team Soul`)
          if (
            /^(?:team\s*name|squad\s*name|clan\s*name|team|squad|clan)$/i.test(noMarkdownLine) &&
            i + 1 < lines.length
          ) {
            continue;
          }
          candidateRaw = noMarkdownLine;
        }
      }
    }

    if (!candidateRaw) continue;

    // Re-run labeled extraction in case numbered prefix wrapped a labeled line ("1. Team Name: XYZ")
    const nestedLabeled = candidateRaw.match(LABELED_TEAM_RE);
    if (nestedLabeled && nestedLabeled[1]) {
      candidateRaw = nestedLabeled[1];
    }

    const { teamName, inlinePlayers } = cleanExtractedTeamName(candidateRaw);
    if (!teamName || isPureNoiseOrHeaderLine(teamName)) continue;

    totalCandidateCount += 1;
    const dedupKey = teamName.trim().toLowerCase();
    if (seenKeys.has(dedupKey)) {
      duplicatesSkipped += 1;
      lastEntryIndex = -1;
      continue;
    }

    seenKeys.add(dedupKey);
    const mergedPlayers =
      inlinePlayers.length > 0 ? inlinePlayers : lineMentions;

    entries.push({
      teamName,
      tag: deriveTeamTag(teamName, entries.length),
      players: mergedPlayers.slice(0, 5),
      ...(slotHint !== undefined ? { slotHint } : {}),
      rawLine,
    });
    lastEntryIndex = entries.length - 1;
  }

  return {
    entries,
    duplicatesSkipped,
    totalCandidateCount,
  };
}

export function parseTeamEntries(rawInput: string): ParsedTeamEntry[] {
  return parseTeamEntriesWithStats(rawInput).entries;
}
