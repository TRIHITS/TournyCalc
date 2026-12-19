export type TournamentFormat =
  | 'br_squads'
  | 'multi_group'
  | 'clash_squad'
  | 'solo_duo';

export type WorkspaceTab =
  | 'standings'
  | 'matches'
  | 'groups'
  | 'bracket'
  | 'mvp'
  | 'teams'
  | 'rules'
  | 'poster';

export type ScoringPresetId = 'ffws' | 'classic15' | 'highkill' | 'custom';

export interface ScoringRules {
  presetId: ScoringPresetId;
  killPoints: number;
  booyahBonus: number;
  placementPoints: Record<number, number>;
  qualificationCutoff: number;
  firstBloodEnabled?: boolean;
}

export interface PlayerSkillLoadout {
  activeSkill?: string;
  passiveSkills?: string[];
  pet?: string;
  loadout?: string;
}

export type PlayerEsportsRole =
  | 'Rusher'
  | 'Sniper'
  | 'IGL'
  | 'Bomber'
  | 'Support';

export interface Team {
  id: string;
  slot: number;
  name: string;
  tag: string;
  igl?: string;
  logoDataUrl?: string;
  players: string[];
  playerLoadouts?: Record<string, PlayerSkillLoadout>;
  playerRoles?: Record<string, PlayerEsportsRole>;
  selfRegistered?: boolean;
}

export type MultiGroupConditionMode = '3-group' | '4-group';

export interface StageGroup {
  id: string;
  name: string;
  teamIds: string[];
  advanceCount: number;
  isFinals: boolean;
  championRushTarget?: number;
  conditionMode?: MultiGroupConditionMode;
  teamLimit?: number;
  lobbyCap?: number;
}

export interface MatchEntry {
  teamId: string;
  rank: number | null;
  kills: number;
  firstBlood?: boolean;
  penaltyPts?: number;
  penaltyNote?: string;
  playerKills?: Record<string, number>;
}

export interface EliminationBroadcastAlert {
  id: string;
  rank: number | null;
  teamName: string;
  teamTag: string;
  teamSlot: number;
  logoDataUrl?: string;
  matchPts: number;
  kills: number;
}

export interface MatchRecord {
  id: string;
  groupId: string;
  number: number;
  map: string;
  label: string;
  entries: Record<string, MatchEntry>;
}

export interface BracketMatch {
  id: string;
  roundIndex: number; // 0 = Quarterfinals, 1 = Semifinals, 2 = Grand Final
  roundLabel: string;
  matchIndex: number;
  teamAId: string | null;
  teamBId: string | null;
  scoreA: number;
  scoreB: number;
  bestOf: 3 | 5;
  map: string;
  mvpPlayer?: string;
  winnerId: string | null;
}

export interface PosterOverride {
  name?: string;
  matches?: number;
  booyah?: number;
  place?: number;
  kills?: number;
  total?: number;
}

export type PosterColorPresetId =
  | 'auto'
  | 'gold'
  | 'crimson'
  | 'cyan'
  | 'venom'
  | 'purple'
  | 'ice'
  | 'sunset'
  | 'pink'
  | 'obsidian';

export interface PosterCustomColors {
  presetId: PosterColorPresetId;
  primaryAccent: string;
  secondaryGlow: string;
  cardSurfaceTint: string;
  cardOpacity: number;
}

export type PosterMode = 'standings' | 'slots' | 'mvp' | 'champions';

export type PosterAspectRatio = '1:1' | '9:16' | '16:9';

export type BuiltInPosterBlockFont =
  | 'Anton'
  | 'Bebas Neue'
  | 'Oswald'
  | 'Teko'
  | 'Barlow Condensed'
  | 'Russo One'
  | 'Chakra Petch'
  | 'Orbitron'
  | 'Rajdhani'
  | 'Exo 2'
  | 'Audiowide'
  | 'Share Tech Mono'
  | 'Cinzel'
  | 'Playfair Display'
  | 'Metal Mania'
  | 'Creepster'
  | 'Yuji Syuku'
  | 'Bangers'
  | 'Permanent Marker'
  | 'Montserrat';

export type PosterBlockFont = BuiltInPosterBlockFont | (string & {});

export type PosterTextEffect =
  | 'flat'
  | 'drop-shadow'
  | 'comic-stroke'
  | 'gold-metallic'
  | 'neon-glow'
  | 'extrude-3d';

export type PosterBlockType =
  | 'standings_table'
  | 'slot_grid'
  | 'mvp_cards'
  | 'mvp_showcase'
  | 'booyah_spotlight'
  | 'head_to_head'
  | 'event_title'
  | 'week_subtitle'
  | 'organizer_crest'
  | 'custom_text'
  | 'image_layer';

export type PosterSlotGridPreset = '3x4' | '4x3' | '4x4' | '6x2' | '6x3' | '6x4';
export type PosterLogoFit = 'contain' | 'cover';

export interface PosterImageFilters {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  blur: number; // 0..100
  sepia: boolean;
  removeBg: boolean;
  removeBgColor: string;
  removeBgDistance: number; // 1..60 (%)
}

export interface PosterCanvasBlock {
  id: string;
  type: PosterBlockType;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotationDeg?: number;
  locked?: boolean;
  fontFamily: PosterBlockFont;
  fontSize?: number;
  logoSize?: number; // 16..270
  logoFit?: PosterLogoFit;
  textEffect?: PosterTextEffect;
  textColor: string;
  bgColor: string;
  bgOpacity: number; // 0..100
  skewDeg: number; // -15..0
  accentColor?: string;
  text?: string;
  slotGridPreset?: PosterSlotGridPreset;
  mvpCount?: 3 | 4;
  maxRows?: number;
  imageSource?: 'cutout' | 'sticker' | 'team_logo';
  imageDataUrl?: string;
  teamId?: string;
  vsTeamAId?: string;
  vsTeamBId?: string;
  imageFilters?: PosterImageFilters;
}

export interface CustomPosterStudioDoc {
  coordVersion?: 2;
  aspectRatio: PosterAspectRatio;
  blocks: PosterCanvasBlock[];
  backdropBrightness: number; // 25..175
  backdropVignette: number; // 0..95
  backdropLocked?: boolean;
  backdropFilters?: PosterImageFilters;
}

export interface SavedPosterTemplate {
  id: string;
  name: string;
  aspectRatio: PosterAspectRatio;
  blocks: PosterCanvasBlock[];
  backdropBrightness: number;
  backdropVignette: number;
  customBgDataUrl?: string;
  backdropId?: string;
  savedAt: string;
}

export interface PosterConfig {
  title: string;
  subtitle: string;
  organizer: string;
  theme: string;
  posterMode?: PosterMode;
  backdropId?: string;
  layoutId?: string;
  autoMatchDesign?: boolean;
  autoContrastDarkText?: boolean;
  customColors?: PosterCustomColors;
  customBgDataUrl?: string;
  characterCutoutDataUrl?: string;
  customGlbUrl?: string;
  customBgScrim: number;
  posterLogoDataUrl?: string;
  showBooyah: boolean;
  showBreakdown: boolean;
  showMatches: boolean;
  showCutoffLine: boolean;
  showLogos: boolean;
  customStudio?: CustomPosterStudioDoc;
}

export interface Tournament {
  id: string;
  ownerId: string;
  name: string;
  stage: string;
  format: TournamentFormat;
  activeGroupId: string;
  groups: StageGroup[];
  teams: Team[];
  matches: MatchRecord[];
  bracket: BracketMatch[];
  rules: ScoringRules;
  poster: PosterConfig;
  posterOverrides: Record<string, PosterOverride>;
  registrationOpen?: boolean;
  registrationEditsLocked?: boolean;
  maxSlots?: number;
  claimedSlots?: number[];
  shareId?: string;
  operatorKey?: string;
  operatorKeyEpoch?: number;
  createdAt: string;
  updatedAt: string;
}

export type ShareLinkMode = 'admin' | 'operator' | 'register' | 'view' | 'overlay';

export type BroadcastOverlayLayout = 1 | 2 | 3;
export type BroadcastOverlayBgMode = 'transparent' | 'green';
export type BroadcastAliveShape = 'heart' | 'diamond' | 'shield' | 'helmet';
export type BroadcastPlayerAliveState = 'alive' | 'knocked' | 'eliminated';
export type BroadcastPlayerSlots = [
  BroadcastPlayerAliveState,
  BroadcastPlayerAliveState,
  BroadcastPlayerAliveState,
  BroadcastPlayerAliveState,
];

export interface BroadcastOverlayState {
  layout: BroadcastOverlayLayout;
  aliveShape: BroadcastAliveShape;
  activeMatchId: string;
  aliveByTeam: Record<string, BroadcastPlayerSlots>;
  fxVines: boolean;
  fxDragon: boolean;
  fxCyber: boolean;
  fxRetro: boolean;
  auraColor: string;
  petalTint: string;
  casterName: string;
  socialText: string;
  bgMode: BroadcastOverlayBgMode;
}

export interface SquadRegistrationRecord {
  id: string;
  shareId: string;
  assignedSlot: number;
  name: string;
  tag: string;
  igl?: string;
  logoDataUrl?: string;
  players: string[];
  playerLoadouts?: Record<string, PlayerSkillLoadout>;
  deviceKey: string;
  createdAt: string;
  updatedAt?: string;
}

export interface MatchBreakdown {
  matchId: string;
  matchNumber: number;
  map: string;
  rank: number | null;
  kills: number;
  placementPts: number;
  killPts: number;
  booyahBonus: number;
  firstBloodBonus?: number;
  penaltyPts: number;
  totalPts: number;
}

export interface TeamStanding {
  rank: number;
  rankDelta: number | null;
  team: Team;
  matchesPlayed: number;
  booyahs: number;
  totalKills: number;
  placementPts: number;
  killPts: number;
  booyahBonusPts: number;
  firstBloodPts?: number;
  penaltyPts: number;
  totalPts: number;
  bestRank: number | null;
  latestRank: number | null;
  championRushEligible: boolean;
  championRushWinner: boolean;
  breakdowns: MatchBreakdown[];
}

export interface PosterStandingRow {
  rank: number;
  team: Team;
  displayName: string;
  matches: number;
  booyah: number;
  place: number;
  kills: number;
  total: number;
  hasOverride: boolean;
  championRushEligible?: boolean;
  championRushWinner?: boolean;
}

export interface PlayerMvpStanding {
  rank: number;
  playerName: string;
  team: Team;
  role?: PlayerEsportsRole;
  matchesPlayed: number;
  totalKills: number;
  avgKills: number;
  teamKillSharePct: number;
  bestMatchKills: number;
  booyahs: number;
  csMvps: number;
  mvpScore: number;
}

export interface MatchValidation {
  enteredCount: number;
  totalTeams: number;
  duplicateRanks: number[];
  missingRanks: number[];
  hasBooyah: boolean;
  totalKills: number;
}

export interface GmailLinkedAccount {
  uid: string;
  organizerId: string;
  displayName: string;
  email: string;
  provider: 'gmail_link';
  linkedAt: string;
}

export interface DataSetupInput {
  organizerName: string;
  tournamentName: string;
  stage: string;
  format: TournamentFormat;
  soloDuoVariant?: 'solo_48' | 'duo_24';
  multiGroupCondition?: MultiGroupConditionMode;
  multiGroupLimit?: number;
  presetId: Exclude<ScoringPresetId, 'custom'>;
  action: 'create_blank' | 'load_sample';
}
