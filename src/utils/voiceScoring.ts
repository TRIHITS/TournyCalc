import { Team } from '../types/tournament';

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isVoiceRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  won: 1,
  two: 2,
  to: 2,
  too: 2,
  three: 3,
  four: 4,
  for: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  ate: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
};

function normalizeSpokenText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function replaceNumberWords(text: string): string {
  return text
    .split(' ')
    .map((tok) => (tok in NUMBER_WORDS ? String(NUMBER_WORDS[tok]) : tok))
    .join(' ');
}

function findTeamInTranscript(normalized: string, teams: Team[]): Team | null {
  if (!normalized || teams.length === 0) return null;

  // Check explicit "slot N" or "team N"
  const slotMatch = replaceNumberWords(normalized).match(/\b(?:slot|team)\s+(\d{1,2})\b/);
  if (slotMatch) {
    const slotNum = Number(slotMatch[1]);
    const bySlot = teams.find((t) => t.slot === slotNum);
    if (bySlot) return bySlot;
  }

  const padded = ` ${normalized} `;

  // 1. Exact full team name match (longest name first)
  const byNameLen = [...teams].sort((a, b) => b.name.length - a.name.length);
  for (const t of byNameLen) {
    const cleanName = normalizeSpokenText(t.name);
    if (cleanName.length >= 2 && padded.includes(` ${cleanName} `)) {
      return t;
    }
  }

  // 2. Exact tag match (2-5 chars)
  for (const t of teams) {
    const cleanTag = normalizeSpokenText(t.tag);
    if (cleanTag.length >= 2 && padded.includes(` ${cleanTag} `)) {
      return t;
    }
  }

  // 3. Unique distinctive token match from team name (ignores generic words like "team", "esports", "gaming", "squad")
  const genericWords = new Set(['team', 'esports', 'esport', 'gaming', 'squad', 'ff', 'clan', 'pro']);
  const tokens = normalized.split(' ').filter((tok) => tok.length >= 3 && !genericWords.has(tok));
  for (const tok of tokens) {
    const matches = teams.filter((t) =>
      normalizeSpokenText(t.name)
        .split(' ')
        .some((w) => w === tok || (tok.length >= 4 && w.startsWith(tok)))
    );
    if (matches.length === 1) {
      return matches[0];
    }
  }

  return null;
}

export type ParsedVoiceScoreCommand =
  | { type: 'add_kills'; team: Team; kills: number; raw: string }
  | { type: 'booyah'; team: Team; raw: string }
  | { type: 'wiped'; team: Team; raw: string };

export function parseVoiceScoreCommand(
  transcript: string,
  teams: Team[]
): ParsedVoiceScoreCommand | null {
  const normalized = normalizeSpokenText(transcript);
  if (!normalized) return null;

  const team = findTeamInTranscript(normalized, teams);
  if (!team) return null;

  const withNums = replaceNumberWords(normalized);

  // Check Booyah command
  if (
    /\b(?:booyah|booya|buya|first place|1st place|rank 1|winner)\b/.test(withNums)
  ) {
    return { type: 'booyah', team, raw: transcript.trim() };
  }

  // Check Wiped / Eliminated command
  if (/\b(?:wiped|wipe|eliminated|eliminate|all dead|team out)\b/.test(withNums)) {
    return { type: 'wiped', team, raw: transcript.trim() };
  }

  // Check "plus N kills" / "add N kills" / "plus N" / "N kills"
  const plusKillsMatch = withNums.match(
    /\b(?:plus|add)\s+(\d{1,2})(?:\s+kills?)?\b/
  );
  if (plusKillsMatch) {
    const kills = Math.max(1, Math.min(40, Number(plusKillsMatch[1])));
    return { type: 'add_kills', team, kills, raw: transcript.trim() };
  }

  const explicitKillsMatch = withNums.match(/\b(\d{1,2})\s+kills?\b/);
  if (explicitKillsMatch) {
    const kills = Math.max(1, Math.min(40, Number(explicitKillsMatch[1])));
    return { type: 'add_kills', team, kills, raw: transcript.trim() };
  }

  return null;
}
