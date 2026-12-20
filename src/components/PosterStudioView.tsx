import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useViewportMode } from './ViewportModeContext';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Crown,
  Download,
  Eye,
  FolderOpen,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Lock,
  MousePointerClick,
  Palette,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Swords,
  Table2,
  Trash2,
  Tv,
  Type,
  Undo2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  CustomPosterStudioDoc,
  PosterAspectRatio,
  PosterBlockFont,
  PosterBlockType,
  PosterCanvasBlock,
  PosterConfig,
  PosterImageFilters,
  PosterOverride,
  PosterSlotGridPreset,
  PosterTextEffect,
  SavedPosterTemplate,
  TeamStanding,
  Tournament,
} from '../types/tournament';
import {
  compressCharacterCutout,
  compressPosterBackground,
  compressPosterLogo,
  DAG_LOGO_SENTINEL,
  resolvePosterLogoSrc,
} from '../utils/imageUtils';
import {
  downloadDataUrl,
  getDeviceCapabilities,
  shareDataUrlFile,
} from '../utils/platform';
import { renderCustomPosterStudioPng } from '../utils/posterStudioExport';
import {
  BuiltInStudioBackdrop,
  buildStarterLayoutBlocks,
  createBlockId,
  createDefaultStudioDoc,
  createPosterBlock,
  DEFAULT_IMAGE_FILTERS,
  loadSavedStudioTemplates,
  normalizeImageFilters,
  normalizeStudioDoc,
  persistSavedStudioTemplates,
  remapBlocksForAspect,
  SLOT_GRID_PRESETS,
  StarterLayoutPresetId,
  STUDIO_BUILTIN_BACKDROPS,
  STUDIO_CANVAS_DIMS,
  STUDIO_FONTS,
  STUDIO_ILLUSTRATED_BACKDROPS,
  STUDIO_PHOTO_BACKDROPS,
  STUDIO_STARTER_LAYOUTS,
  STUDIO_SWATCH_COLORS,
  STUDIO_TEXT_EFFECTS,
  STUDIO_THEME_BACKDROPS,
} from '../utils/posterStudioTemplates';
import {
  calculateMvpLeaderboard,
  computePosterRows,
} from '../utils/scoring';
import {
  deleteBackdropFromIdb,
  extractLayoutConfig,
  formatBackdropLabel,
  loadSavedBackdropsFromIdb,
  parseSharedBackdropFile,
  saveBackdropToIdb,
  SavedBackdrop,
  shareBackdropPack,
} from '../utils/backdropStorage';
import {
  CustomFontRecord,
  deleteCustomFontFromIdb,
  importCustomFontFile,
  loadCustomFontsFromIdb,
} from '../utils/customFontStorage';
import {
  BACKDROP_LAYER_ID,
  PosterCanvasStage,
  PosterCanvasStageHandle,
} from './PosterCanvasStage';

interface PosterStudioViewProps {
  tournament: Tournament;
  standings: TeamStanding[];
  onUpdatePoster: (poster: PosterConfig) => void;
  onUpdatePosterOverrides: (overrides: Record<string, PosterOverride>) => void;
  onUpdateTeamLogo: (teamId: string, logoDataUrl: string) => void;
  onResetScoresOnly: () => void;
  onOpenLiveOverlay?: () => void;
}

type StudioDockTab = 'add' | 'style' | 'backdrop';
type FontTargetMode = 'selected' | 'headline' | 'body';

const ASPECT_OPTIONS: PosterAspectRatio[] = ['1:1', '9:16', '16:9'];

const HEADLINE_TYPES = new Set<PosterBlockType>([
  'event_title',
  'week_subtitle',
  'organizer_crest',
  'custom_text',
]);

const BODY_DATA_TYPES = new Set<PosterBlockType>([
  'standings_table',
  'slot_grid',
  'mvp_cards',
  'booyah_spotlight',
  'head_to_head',
  'mvp_showcase',
]);

export const PosterStudioView: React.FC<PosterStudioViewProps> = ({
  tournament,
  standings,
  onUpdatePoster,
  onOpenLiveOverlay,
}) => {
  const { isMobileMode } = useViewportMode();
  const { poster } = tournament;

  const currentDoc: CustomPosterStudioDoc = useMemo(() => {
    if (poster.customStudio && Array.isArray(poster.customStudio.blocks)) {
      return normalizeStudioDoc(poster.customStudio);
    }
    return createDefaultStudioDoc(poster, tournament);
  }, [poster, tournament]);

  const [dockTab, setDockTab] = useState<StudioDockTab>('add');
  const [previewMode, setPreviewMode] = useState<'edit' | 'live'>('edit');
  const [replaceCurrentMode, setReplaceCurrentMode] = useState(false);
  const [fontTarget, setFontTarget] = useState<FontTargetMode>('selected');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    () => currentDoc.blocks[0]?.id ?? null
  );
  const [undoStack, setUndoStack] = useState<CustomPosterStudioDoc[]>([]);
  const [redoStack, setRedoStack] = useState<CustomPosterStudioDoc[]>([]);
  const [savedTemplates, setSavedTemplates] = useState<SavedPosterTemplate[]>(() =>
    loadSavedStudioTemplates()
  );
  const [savedBackdrops, setSavedBackdrops] = useState<SavedBackdrop[]>([]);
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>([]);
  const [shareWithLayout, setShareWithLayout] = useState(true);
  const [templateName, setTemplateName] = useState('');
  const [bgFilterGroup, setBgFilterGroup] = useState<
    'all' | 'themes' | 'photo' | 'pro' | 'illustrated'
  >('all');
  const [bgSearch, setBgSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [previewPngUrl, setPreviewPngUrl] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const stageRef = useRef<PosterCanvasStageHandle | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const importBackdropInputRef = useRef<HTMLInputElement | null>(null);
  const crestInputRef = useRef<HTMLInputElement | null>(null);
  const stickerInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const latestPosterRef = useRef(poster);
  latestPosterRef.current = poster;
  const latestDocRef = useRef(currentDoc);
  latestDocRef.current = currentDoc;

  // Hydrate saved custom backdrops & custom offline fonts from IndexedDB
  useEffect(() => {
    let active = true;
    void loadSavedBackdropsFromIdb().then((list) => {
      if (active) setSavedBackdrops(list);
    });
    void loadCustomFontsFromIdb().then((list) => {
      if (active) setCustomFonts(list);
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep selectedBlockId aligned when blocks change or normalize
  useEffect(() => {
    if (
      selectedBlockId &&
      selectedBlockId !== BACKDROP_LAYER_ID &&
      !currentDoc.blocks.some((b) => b.id === selectedBlockId)
    ) {
      setSelectedBlockId(currentDoc.blocks[0]?.id ?? null);
    }
  }, [currentDoc.blocks, selectedBlockId]);

  // Preload active block fonts cleanly for instant display & export
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return;
    for (const blk of currentDoc.blocks) {
      void document.fonts.load(`400 28px "${blk.fontFamily}"`);
      void document.fonts.load(`700 28px "${blk.fontFamily}"`);
    }
  }, [currentDoc.blocks]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const posterRows = useMemo(
    () => computePosterRows(tournament, standings),
    [tournament, standings]
  );

  const mvpRows = useMemo(
    () => calculateMvpLeaderboard(tournament),
    [tournament]
  );

  const isBackdropSelected = selectedBlockId === BACKDROP_LAYER_ID;

  const selectedBlock = useMemo(
    () =>
      isBackdropSelected
        ? null
        : currentDoc.blocks.find((b) => b.id === selectedBlockId) ?? null,
    [currentDoc.blocks, selectedBlockId, isBackdropSelected]
  );

  const selectedBlockIndex = useMemo(
    () =>
      selectedBlock
        ? currentDoc.blocks.findIndex((b) => b.id === selectedBlock.id)
        : -1,
    [currentDoc.blocks, selectedBlock]
  );

  const commitDoc = (
    nextDoc: CustomPosterStudioDoc,
    recordHistory = true,
    nextPosterExtras?: Partial<PosterConfig>
  ) => {
    const normalized = normalizeStudioDoc({ ...nextDoc, coordVersion: 2 as const });
    const prevSnapshot = latestDocRef.current;
    if (recordHistory) {
      setUndoStack((prev) => [...prev.slice(-29), prevSnapshot]);
      setRedoStack([]);
    }
    latestDocRef.current = normalized;
    const nextPoster: PosterConfig = {
      ...latestPosterRef.current,
      ...(nextPosterExtras ?? {}),
      customStudio: normalized,
    };
    latestPosterRef.current = nextPoster;
    setPreviewPngUrl(null);
    onUpdatePoster(nextPoster);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prevDoc = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-29), latestDocRef.current]);
    latestDocRef.current = prevDoc;
    const nextPoster: PosterConfig = {
      ...latestPosterRef.current,
      customStudio: prevDoc,
    };
    latestPosterRef.current = nextPoster;
    onUpdatePoster(nextPoster);
    showToast('Undid last change');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextDoc = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-29), latestDocRef.current]);
    latestDocRef.current = nextDoc;
    const nextPoster: PosterConfig = {
      ...latestPosterRef.current,
      customStudio: nextDoc,
    };
    latestPosterRef.current = nextPoster;
    onUpdatePoster(nextPoster);
    showToast('Redid change');
  };

  const handleAspectSwitch = (nextAspect: PosterAspectRatio) => {
    const docNow = latestDocRef.current;
    if (nextAspect === docNow.aspectRatio) return;
    const remapped = remapBlocksForAspect(
      docNow.blocks,
      docNow.aspectRatio,
      nextAspect
    );
    const dims = STUDIO_CANVAS_DIMS[nextAspect];
    commitDoc({
      ...docNow,
      aspectRatio: nextAspect,
      blocks: remapped,
    });
    showToast(`Resized to ${nextAspect} (${dims.width}×${dims.height})`);
  };

  const handleAddOrReplaceBlock = (
    type: PosterBlockType,
    labelMsg: string,
    options?: {
      skewDeg?: number;
      slotGridPreset?: PosterSlotGridPreset;
      mvpCount?: 3 | 4;
      vsTeamAId?: string;
      vsTeamBId?: string;
    }
  ) => {
    const fresh = createPosterBlock(type, currentDoc.aspectRatio, {
      ...options,
      organizerName: poster.organizer || tournament.name || 'ESPORTS',
      eventTitle: poster.title || tournament.name,
      subtitle: poster.subtitle || tournament.stage,
      accentColor: poster.customColors?.primaryAccent || '#f59e0b',
      offsetIndex: currentDoc.blocks.filter((b) => b.type === type).length,
    });

    if (replaceCurrentMode) {
      const targetBlock =
        (selectedBlock &&
        (BODY_DATA_TYPES.has(selectedBlock.type) ||
          !BODY_DATA_TYPES.has(type))
          ? selectedBlock
          : currentDoc.blocks.find((b) => BODY_DATA_TYPES.has(b.type))) ??
        selectedBlock;

      if (targetBlock) {
        const swapped: PosterCanvasBlock = {
          ...fresh,
          id: createBlockId(type.split('_')[0]),
          x: targetBlock.x,
          y: targetBlock.y,
          width: targetBlock.width,
          height: targetBlock.height,
        };
        const nextBlocks = currentDoc.blocks.map((b) =>
          b.id === targetBlock.id ? swapped : b
        );
        commitDoc({ ...currentDoc, blocks: nextBlocks });
        setSelectedBlockId(swapped.id);
        setPreviewMode('edit');
        showToast(`Replaced with ${labelMsg}`);
        return;
      }
    }

    commitDoc({
      ...currentDoc,
      blocks: [...currentDoc.blocks, fresh],
    });
    setSelectedBlockId(fresh.id);
    setPreviewMode('edit');
    showToast(`Added ${labelMsg}`);
  };

  const updateSelectedBlock = (
    patch: Partial<PosterCanvasBlock>,
    recordHistory = true
  ) => {
    const docNow = latestDocRef.current;
    const targetBlock =
      docNow.blocks.find((b) => b.id === selectedBlockId) ?? docNow.blocks[0];
    if (!targetBlock) return;
    if (targetBlock.id !== selectedBlockId) {
      setSelectedBlockId(targetBlock.id);
    }
    const dims = STUDIO_CANVAS_DIMS[docNow.aspectRatio];
    const applyPatchWithAutoGrow = (b: PosterCanvasBlock): PosterCanvasBlock => {
      const merged = { ...b, ...patch };
      if (
        patch.logoSize !== undefined &&
        (b.type === 'organizer_crest' || b.type === 'mvp_cards')
      ) {
        const neededH =
          b.type === 'mvp_cards'
            ? patch.logoSize + 92
            : patch.logoSize + 18;
        if (merged.height < neededH) {
          merged.height = Math.min(dims.height, Math.round(neededH));
        }
      }
      return {
        ...merged,
        x: Math.max(0, Math.min(dims.width - merged.width, merged.x)),
        y: Math.max(0, Math.min(dims.height - merged.height, merged.y)),
      };
    };

    const nextBlocks = docNow.blocks.map((b) =>
      b.id !== targetBlock.id ? b : applyPatchWithAutoGrow(b)
    );
    commitDoc({ ...docNow, blocks: nextBlocks }, recordHistory);
  };

  const applyPatchByFontTarget = (
    patch: Partial<PosterCanvasBlock>,
    recordHistory = true
  ) => {
    const docNow = latestDocRef.current;
    const dims = STUDIO_CANVAS_DIMS[docNow.aspectRatio];
    if (patch.fontFamily && typeof document !== 'undefined' && document.fonts) {
      void document.fonts.load(`400 28px "${patch.fontFamily}"`);
      void document.fonts.load(`700 28px "${patch.fontFamily}"`);
    }

    const patchBlock = (b: PosterCanvasBlock): PosterCanvasBlock => {
      const merged = { ...b, ...patch };
      if (
        patch.logoSize !== undefined &&
        (b.type === 'organizer_crest' || b.type === 'mvp_cards')
      ) {
        const neededH =
          b.type === 'mvp_cards'
            ? patch.logoSize + 92
            : patch.logoSize + 18;
        if (merged.height < neededH) {
          merged.height = Math.min(dims.height, Math.round(neededH));
        }
      }
      return {
        ...merged,
        x: Math.max(0, Math.min(dims.width - merged.width, merged.x)),
        y: Math.max(0, Math.min(dims.height - merged.height, merged.y)),
      };
    };

    if (fontTarget === 'headline') {
      const hasHeadline = docNow.blocks.some((b) =>
        HEADLINE_TYPES.has(b.type)
      );
      if (!hasHeadline) {
        updateSelectedBlock(patch, recordHistory);
        return;
      }
      const nextBlocks = docNow.blocks.map((b) =>
        HEADLINE_TYPES.has(b.type) ? patchBlock(b) : b
      );
      commitDoc({ ...docNow, blocks: nextBlocks }, recordHistory);
      return;
    }

    if (fontTarget === 'body') {
      const hasBody = docNow.blocks.some((b) => BODY_DATA_TYPES.has(b.type));
      if (!hasBody) {
        updateSelectedBlock(patch, recordHistory);
        return;
      }
      const nextBlocks = docNow.blocks.map((b) =>
        BODY_DATA_TYPES.has(b.type) ? patchBlock(b) : b
      );
      commitDoc({ ...docNow, blocks: nextBlocks }, recordHistory);
      return;
    }

    updateSelectedBlock(patch, recordHistory);
  };

  const activeFontTargetValue = useMemo(() => {
    if (fontTarget === 'headline') {
      return (
        currentDoc.blocks.find((b) => HEADLINE_TYPES.has(b.type)) ??
        selectedBlock ??
        currentDoc.blocks[0] ??
        null
      );
    }
    if (fontTarget === 'body') {
      return (
        currentDoc.blocks.find((b) => BODY_DATA_TYPES.has(b.type)) ??
        selectedBlock ??
        currentDoc.blocks[0] ??
        null
      );
    }
    return selectedBlock ?? currentDoc.blocks[0] ?? null;
  }, [fontTarget, currentDoc.blocks, selectedBlock]);

  const handleDeleteSelected = () => {
    if (!selectedBlock) return;
    const remaining = currentDoc.blocks.filter((b) => b.id !== selectedBlock.id);
    commitDoc({ ...currentDoc, blocks: remaining });
    setSelectedBlockId(remaining[remaining.length - 1]?.id ?? null);
    showToast(`Deleted ${selectedBlock.label}`);
  };

  const handleMoveLayer = (direction: 'forward' | 'backward') => {
    if (!selectedBlock) return;
    const idx = currentDoc.blocks.findIndex((b) => b.id === selectedBlock.id);
    if (idx === -1) return;
    const targetIdx = direction === 'forward' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= currentDoc.blocks.length) return;
    const reordered = [...currentDoc.blocks];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    commitDoc({ ...currentDoc, blocks: reordered }, true);
    showToast(
      direction === 'forward'
        ? `Brought ${selectedBlock.label} forward`
        : `Sent ${selectedBlock.label} backward`
    );
  };

  const handleToggleLayerLock = () => {
    if (isBackdropSelected) {
      const nextLocked = !(currentDoc.backdropLocked ?? true);
      commitDoc({ ...currentDoc, backdropLocked: nextLocked }, true);
      showToast(nextLocked ? 'Backdrop locked' : 'Backdrop unlocked for drag/zoom');
      return;
    }
    if (!selectedBlock) return;
    const nextLocked = !selectedBlock.locked;
    updateSelectedBlock({ locked: nextLocked }, true);
    showToast(nextLocked ? `Locked ${selectedBlock.label}` : `Unlocked ${selectedBlock.label}`);
  };

  const activeLayerFilters: PosterImageFilters | null = useMemo(() => {
    if (isBackdropSelected) {
      return normalizeImageFilters(
        currentDoc.backdropFilters,
        currentDoc.backdropBrightness - 100
      );
    }
    if (selectedBlock?.type === 'image_layer') {
      return normalizeImageFilters(selectedBlock.imageFilters);
    }
    return null;
  }, [
    isBackdropSelected,
    currentDoc.backdropFilters,
    currentDoc.backdropBrightness,
    selectedBlock,
  ]);

  const updateActiveImageFilters = (
    patch: Partial<PosterImageFilters>,
    recordHistory = false
  ) => {
    if (isBackdropSelected) {
      const currentF = normalizeImageFilters(
        latestDocRef.current.backdropFilters,
        latestDocRef.current.backdropBrightness - 100
      );
      const nextF = normalizeImageFilters({ ...currentF, ...patch });
      commitDoc(
        {
          ...latestDocRef.current,
          backdropBrightness: Math.max(25, Math.min(175, 100 + nextF.brightness)),
          backdropFilters: nextF,
        },
        recordHistory
      );
      return;
    }
    if (selectedBlock?.type === 'image_layer') {
      const currentF = normalizeImageFilters(selectedBlock.imageFilters);
      const nextF = normalizeImageFilters({ ...currentF, ...patch });
      updateSelectedBlock({ imageFilters: nextF }, recordHistory);
    }
  };

  const handleUploadStickerOrCutout = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressCharacterCutout(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 24) || 'Cutout';
      const layer = createPosterBlock('image_layer', currentDoc.aspectRatio, {
        imageSource: 'cutout',
        imageDataUrl: dataUrl,
        label: cleanName,
        accentColor: poster.customColors?.primaryAccent || '#f59e0b',
        offsetIndex: currentDoc.blocks.filter((b) => b.type === 'image_layer').length,
      });
      commitDoc({
        ...currentDoc,
        blocks: [...currentDoc.blocks, layer],
      });
      setSelectedBlockId(layer.id);
      setPreviewMode('edit');
      setDockTab('style');
      showToast(`Added ${cleanName} layer`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not load image cutout.'
      );
    }
  };

  const handleAddTeamLogoSticker = (team: Tournament['teams'][number]) => {
    if (!team.logoDataUrl) return;
    const layer = createPosterBlock('image_layer', currentDoc.aspectRatio, {
      imageSource: 'team_logo',
      teamId: team.id,
      label: `${team.tag || team.name} Logo`,
      accentColor: poster.customColors?.primaryAccent || '#f59e0b',
      offsetIndex: currentDoc.blocks.filter((b) => b.type === 'image_layer').length,
    });
    commitDoc({
      ...currentDoc,
      blocks: [...currentDoc.blocks, layer],
    });
    setSelectedBlockId(layer.id);
    setPreviewMode('edit');
    showToast(`Added ${team.tag || team.name} logo sticker`);
  };

  const handleUploadCustomFont = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { record, list } = await importCustomFontFile(file);
      setCustomFonts(list);
      applyPatchByFontTarget({ fontFamily: record.family as PosterBlockFont });
      showToast(`Font loaded offline: ${record.family}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not import font file.'
      );
    }
  };

  const handleDeleteCustomFont = async (id: string, family: string) => {
    const list = await deleteCustomFontFromIdb(id);
    setCustomFonts(list);
    showToast(`Removed font "${family}"`);
  };

  const handleSelectBuiltInBackdrop = (bd: BuiltInStudioBackdrop) => {
    const nextBlocks = currentDoc.blocks.map((b) => ({
      ...b,
      accentColor: bd.accent,
    }));
    commitDoc({ ...currentDoc, blocks: nextBlocks }, true, {
      backdropId: bd.id,
      customBgDataUrl: '',
      customColors: poster.customColors
        ? { ...poster.customColors, primaryAccent: bd.accent }
        : undefined,
    });
    showToast(`Backdrop: ${bd.label}`);
  };

  const handleApplyStarterLayout = (
    presetId: StarterLayoutPresetId,
    label: string
  ) => {
    const defaultTeamAId = posterRows[0]?.team.id ?? tournament.teams[0]?.id;
    const defaultTeamBId =
      posterRows[1]?.team.id ??
      tournament.teams.find((t) => t.id !== defaultTeamAId)?.id ??
      defaultTeamAId;
    const nextBlocks = buildStarterLayoutBlocks(
      presetId,
      currentDoc.aspectRatio,
      poster,
      tournament
    ).map((b) =>
      b.type === 'head_to_head'
        ? {
            ...b,
            vsTeamAId: defaultTeamAId,
            vsTeamBId: defaultTeamBId,
          }
        : b
    );
    commitDoc({ ...currentDoc, blocks: nextBlocks }, true);
    setSelectedBlockId(nextBlocks[nextBlocks.length - 1]?.id ?? null);
    setPreviewMode('edit');
    showToast(`Applied ${label}`);
  };

  const handleUploadBackdrop = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressPosterBackground(file);
      const label = formatBackdropLabel(file.name, savedBackdrops.length + 1);
      const entry: SavedBackdrop = {
        id: `bg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: label,
        label,
        dataUrl,
        createdAt: new Date().toISOString(),
      };
      const updated = await saveBackdropToIdb(entry);
      setSavedBackdrops(updated);
      commitDoc(latestDocRef.current, false, {
        customBgDataUrl: dataUrl,
        backdropId: '',
      });
      showToast(`Saved & Applied: ${label}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not load backdrop image.'
      );
    }
  };

  const handleImportSharedBackdrop = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const pack = await parseSharedBackdropFile(file);
      const entry: SavedBackdrop = {
        id: `bg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: pack.name,
        label: pack.name,
        dataUrl: pack.dataUrl,
        createdAt: new Date().toISOString(),
      };
      const updated = await saveBackdropToIdb(entry);
      setSavedBackdrops(updated);

      if (pack.layoutConfig) {
        const nextDoc = normalizeStudioDoc({
          ...pack.layoutConfig,
          coordVersion: 2 as const,
          blocks: pack.layoutConfig.blocks.map((b) => ({
            ...b,
            id: `${b.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          })),
        });
        commitDoc(nextDoc, true, {
          customBgDataUrl: pack.dataUrl,
          backdropId: '',
        });
        setSelectedBlockId(nextDoc.blocks[0]?.id ?? null);
      } else {
        commitDoc(latestDocRef.current, false, {
          customBgDataUrl: pack.dataUrl,
          backdropId: '',
        });
      }
      showToast(`Imported & Applied: ${pack.name}`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Could not import shared backdrop.'
      );
    }
  };

  const handleSelectSavedBackdrop = (item: SavedBackdrop) => {
    commitDoc(latestDocRef.current, false, {
      customBgDataUrl: item.dataUrl,
      backdropId: '',
    });
    showToast(`Applied: ${item.name || item.label}`);
  };

  const handleShareSavedBackdrop = async (item: SavedBackdrop) => {
    const name = item.name || item.label || 'Backdrop';
    try {
      const result = await shareBackdropPack(
        item,
        shareWithLayout ? extractLayoutConfig(latestDocRef.current) : undefined
      );
      if (result === 'shared') {
        showToast(`Shared "${name}"`);
      } else if (result === 'downloaded') {
        showToast(`Saved ${name}.tourny.json`);
      }
    } catch {
      showToast('Could not share backdrop package.');
    }
  };

  const handleDeleteSavedBackdrop = async (id: string, name: string) => {
    const updated = await deleteBackdropFromIdb(id);
    setSavedBackdrops(updated);
    showToast(`Deleted "${name}"`);
  };

  const handleSaveCurrentCustomBackdrop = async () => {
    if (!poster.customBgDataUrl) return;
    const label = `${poster.organizer || tournament.name || 'Custom'} BG`.slice(
      0,
      32
    );
    const entry: SavedBackdrop = {
      id: `bg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: label,
      label,
      dataUrl: poster.customBgDataUrl,
      createdAt: new Date().toISOString(),
    };
    const updated = await saveBackdropToIdb(entry);
    setSavedBackdrops(updated);
    showToast(`Saved "${label}" to gallery`);
  };

  const crestLogoSrc = useMemo(
    () => resolvePosterLogoSrc(poster.posterLogoDataUrl),
    [poster.posterLogoDataUrl]
  );

  const effectiveStudioBackdropId = !poster.customBgDataUrl
    ? poster.backdropId !== undefined
      ? poster.backdropId
      : poster.theme
    : '';

  const allStudioBackdrops = useMemo(
    () => [
      ...STUDIO_PHOTO_BACKDROPS,
      ...STUDIO_THEME_BACKDROPS,
      ...STUDIO_BUILTIN_BACKDROPS,
      ...STUDIO_ILLUSTRATED_BACKDROPS,
    ],
    []
  );

  const filteredStudioBackdrops = useMemo(() => {
    const q = bgSearch.trim().toLowerCase();
    return allStudioBackdrops.filter((bd) => {
      if (bgFilterGroup === 'themes' && bd.group !== 'theme') return false;
      if (bgFilterGroup === 'photo' && bd.group !== 'photo') return false;
      if (bgFilterGroup === 'pro' && bd.group !== 'pro') return false;
      if (bgFilterGroup === 'illustrated' && bd.group !== 'illustrated') {
        return false;
      }
      if (!q) return true;
      return (
        bd.label.toLowerCase().includes(q) ||
        bd.id.toLowerCase().includes(q) ||
        (bd.signatureFrameLabel?.toLowerCase().includes(q) ?? false) ||
        (bd.category?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allStudioBackdrops, bgFilterGroup, bgSearch]);

  const handleUploadCrest = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressPosterLogo(file);
      commitDoc(latestDocRef.current, false, { posterLogoDataUrl: dataUrl });
      showToast('Organizer crest updated');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not load crest image.'
      );
    }
  };

  const handleRemoveCrestLogo = () => {
    commitDoc(latestDocRef.current, false, { posterLogoDataUrl: '' });
    showToast('Organizer crest logo removed');
  };

  const handleUseDagCrestLogo = () => {
    commitDoc(latestDocRef.current, false, {
      posterLogoDataUrl: DAG_LOGO_SENTINEL,
    });
    showToast('D.A.G crest logo applied');
  };

  const handleSaveTemplate = () => {
    const cleanName =
      templateName.trim() ||
      `${poster.organizer || tournament.name} (${currentDoc.aspectRatio})`;
    const entry: SavedPosterTemplate = {
      id: `tpl-${Date.now().toString(36)}`,
      name: cleanName.slice(0, 48),
      aspectRatio: currentDoc.aspectRatio,
      blocks: currentDoc.blocks,
      backdropBrightness: currentDoc.backdropBrightness,
      backdropVignette: currentDoc.backdropVignette,
      customBgDataUrl: poster.customBgDataUrl || undefined,
      backdropId: poster.backdropId || undefined,
      savedAt: new Date().toISOString(),
    };
    const next = [entry, ...savedTemplates];
    const res = persistSavedStudioTemplates(next);
    if (!res.ok) {
      showToast(res.error ?? 'Could not save template.');
      return;
    }
    setSavedTemplates(next);
    setTemplateName('');
    showToast(`Saved "${entry.name}"`);
  };

  const handleLoadTemplate = (tpl: SavedPosterTemplate) => {
    const loadedDoc = normalizeStudioDoc({
      aspectRatio: tpl.aspectRatio,
      blocks: tpl.blocks.map((b) => ({
        ...b,
        id: `${b.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      })),
      backdropBrightness: tpl.backdropBrightness,
      backdropVignette: tpl.backdropVignette,
    });
    commitDoc(loadedDoc, true, {
      customBgDataUrl:
        tpl.customBgDataUrl !== undefined
          ? tpl.customBgDataUrl
          : tpl.backdropId
            ? ''
            : poster.customBgDataUrl,
      backdropId: tpl.backdropId ?? poster.backdropId,
    });
    setSelectedBlockId(loadedDoc.blocks[0]?.id ?? null);
    showToast(`Loaded "${tpl.name}"`);
  };

  const handleDeleteTemplate = (id: string) => {
    const next = savedTemplates.filter((t) => t.id !== id);
    persistSavedStudioTemplates(next);
    setSavedTemplates(next);
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      let url = '';
      if (stageRef.current) {
        try {
          url = await stageRef.current.exportPng();
        } catch {
          url = '';
        }
      }
      if (!url || url === 'data:,') {
        url = await renderCustomPosterStudioPng(
          currentDoc,
          tournament,
          posterRows,
          mvpRows
        );
      }
      if (!url || url === 'data:,') {
        throw new Error('Empty PNG output');
      }
      setPreviewPngUrl(url);
    } catch {
      showToast('PNG export failed. Try a smaller custom backdrop.');
    } finally {
      setExporting(false);
    }
  };

  const safeSlug = (poster.organizer || tournament.name || 'tournament')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  const downloadFilename = `${safeSlug}-poster.png`;

  return (
    <div
      className={`flex flex-1 h-full min-h-0 max-h-[100dvh] w-full flex-col overflow-hidden bg-[#07040c] ${
        isMobileMode ? '' : 'lg:flex-row'
      }`}
    >
      <input
        ref={bgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadBackdrop}
      />
      <input
        ref={importBackdropInputRef}
        type="file"
        accept=".json,.tourny"
        className="hidden"
        onChange={handleImportSharedBackdrop}
      />
      <input
        ref={crestInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadCrest}
      />
      <input
        ref={stickerInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadStickerOrCutout}
      />
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        className="hidden"
        onChange={handleUploadCustomFont}
      />

      {/* TOP HALF (50% mobile) / LEFT STAGE (desktop): Interactive Drag-and-Drop Canvas */}
      <section
        className={`relative flex h-1/2 min-h-0 w-full flex-col overflow-hidden border-b border-[#2d1b4e] ${
          isMobileMode
            ? ''
            : 'lg:h-full lg:flex-1 lg:w-auto lg:border-b-0 lg:border-r'
        }`}
      >
        {/* Top Toolbar */}
        <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-white/[0.08] bg-[#120b20] px-2 py-1.5">
          {/* Aspect Ratio Switcher */}
          <div className="inline-flex shrink-0 items-center rounded-lg border border-white/10 bg-[#07040c] p-0.5">
            {ASPECT_OPTIONS.map((ar) => {
              const active = currentDoc.aspectRatio === ar;
              return (
                <button
                  key={ar}
                  type="button"
                  onClick={() => handleAspectSwitch(ar)}
                  className={`rounded-md px-1.5 py-1 font-mono-num text-[10px] font-bold transition-colors ${
                    active
                      ? 'bg-[#f59e0b] text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {ar}
                </button>
              );
            })}
          </div>

          {/* Undo / Redo */}
          <div className="inline-flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              aria-label="Undo"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#170d26] text-slate-200 hover:border-purple-400/50 disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              aria-label="Redo"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#170d26] text-slate-200 hover:border-purple-400/50 disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Edit Boxes vs Live Scores Toggle */}
          <button
            type="button"
            onClick={() =>
              setPreviewMode((m) => (m === 'edit' ? 'live' : 'edit'))
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${
              previewMode === 'live'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                : 'border-[#b594ff]/40 bg-[#170d26] text-[#d6c2ff]'
            }`}
          >
            {previewMode === 'live' ? (
              <>
                <Eye className="h-3 w-3" />
                <span>Live Scores</span>
              </>
            ) : (
              <>
                <MousePointerClick className="h-3 w-3" />
                <span>Edit Boxes</span>
              </>
            )}
          </button>

          {/* Live Stream Overlay HUD Button */}
          {onOpenLiveOverlay && (
            <button
              type="button"
              onClick={onOpenLiveOverlay}
              title="Open Live Stream Chroma-Key Overlay"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-purple-400/45 bg-purple-500/15 px-2 py-1 text-[10px] font-bold text-purple-200 hover:bg-purple-500/25 transition-colors whitespace-nowrap"
            >
              <Tv className="h-3 w-3" />
              <span>Overlay</span>
            </button>
          )}

          {/* Download PNG */}
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPng}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#f59e0b] px-2.5 py-1.5 text-[10px] font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            <Download className="h-3 w-3" />
            <span>{exporting ? '...' : 'PNG'}</span>
          </button>
        </div>

        {/* Scaled Centered Fabric.js Poster Stage */}
        <PosterCanvasStage
          ref={stageRef}
          doc={currentDoc}
          tournament={tournament}
          posterRows={posterRows}
          mvpRows={mvpRows}
          selectedBlockId={selectedBlockId}
          previewMode={previewMode}
          onSelectBlock={setSelectedBlockId}
          onCommitBlocks={(nextBlocks, record) =>
            commitDoc({ ...latestDocRef.current, blocks: nextBlocks }, record)
          }
        />

        {/* Floating Confirmation Toast */}
        {toastMessage && (
          <div className="pointer-events-none absolute bottom-2 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-lg border border-amber-500/50 bg-[#120b20]/95 px-3 py-1 text-[11px] font-bold text-amber-300 shadow-lg backdrop-blur-sm">
            {toastMessage}
          </div>
        )}
      </section>

      {/* BOTTOM HALF (50% mobile) / RIGHT DOCK (desktop): Compact 3-Tab Control Dock */}
      <section
        className={`flex h-1/2 min-h-0 w-full flex-col overflow-hidden bg-[#0f111a] ${
          isMobileMode ? '' : 'lg:h-full lg:w-[400px] xl:w-[460px] lg:shrink-0'
        }`}
      >
        {/* 3 Compact Dock Tabs */}
        <div className="grid shrink-0 grid-cols-3 border-b border-white/[0.08] bg-[#130c22]">
          {(
            [
              { id: 'add', label: '+ Add Blocks', icon: Plus },
              { id: 'style', label: 'Style', icon: Palette },
              { id: 'backdrop', label: 'Backdrop & Save', icon: Layers },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = dockTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDockTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-[11px] font-bold transition-colors ${
                  active
                    ? 'border-[#f59e0b] bg-[#f59e0b]/12 text-amber-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Internal Scroll Body for Active Dock Tab */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2.5 space-y-2.5">
          {/* TAB 1: + ADD BLOCKS */}
          {dockTab === 'add' && (
            <>
              {/* Replace Current Block Mode Toggle */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#161924] px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#b594ff]" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-100">
                      Replace Current Block
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
                      {replaceCurrentMode
                        ? 'Swaps active table/grid/MVP in-place'
                        : 'Appends new block layer onto canvas'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={replaceCurrentMode}
                  onClick={() => setReplaceCurrentMode((v) => !v)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition-colors ${
                    replaceCurrentMode
                      ? 'bg-[#b594ff] text-[#120822]'
                      : 'border border-white/15 bg-[#0b0e14] text-slate-400'
                  }`}
                >
                  {replaceCurrentMode ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  Live Tournament Data Blocks
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddOrReplaceBlock('standings_table', 'Straight Standings (0°)', {
                        skewDeg: 0,
                      })
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#161924] p-2 text-left hover:border-amber-500/50 transition-colors"
                  >
                    <Table2 className="h-4 w-4 shrink-0 text-amber-400" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-100">
                        Standings (0°)
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        Straight pro rows
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleAddOrReplaceBlock('standings_table', 'Slanted Standings (-14°)', {
                        skewDeg: -14,
                      })
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#161924] p-2 text-left hover:border-amber-500/50 transition-colors"
                  >
                    <Table2 className="h-4 w-4 shrink-0 text-[#b594ff]" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-100">
                        Standings (-14°)
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        Slanted esports bars
                      </div>
                    </div>
                  </button>
                </div>

                {/* Slot List Grid Presets */}
                <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
                    <Grid3X3 className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Slot List Grid (Entered Squads)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SLOT_GRID_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          handleAddOrReplaceBlock('slot_grid', preset.label, {
                            slotGridPreset: preset.id,
                          })
                        }
                        className="min-h-[38px] rounded-lg border border-white/10 bg-[#0d1018] px-2 py-1.5 font-mono-num text-[11px] font-bold text-slate-200 hover:border-cyan-400/60 hover:text-cyan-300 truncate whitespace-nowrap"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Top Fraggers / MVP Presets */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddOrReplaceBlock('mvp_cards', 'Top 3 MVP', {
                        mvpCount: 3,
                      })
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#161924] p-2 text-left hover:border-amber-500/50"
                  >
                    <Crown className="h-4 w-4 shrink-0 text-amber-400" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-100">
                        Top 3 MVP
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        Top 3 kill leaders
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleAddOrReplaceBlock('mvp_cards', 'Top 4 MVP', {
                        mvpCount: 4,
                      })
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#161924] p-2 text-left hover:border-amber-500/50"
                  >
                    <Crown className="h-4 w-4 shrink-0 text-[#b594ff]" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-100">
                        Top 4 MVP
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        Top 4 kill leaders
                      </div>
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleAddOrReplaceBlock(
                      'booyah_spotlight',
                      'Booyah! Team Stats & Skills'
                    )
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-500/45 bg-gradient-to-r from-amber-500/15 via-purple-500/12 to-[#161924] p-2.5 text-left hover:border-amber-400 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-amber-200">
                        Booyah! Team Stats &amp; Skills
                      </div>
                      <div className="truncate text-[10px] text-slate-300">
                        FFMIC 4-player Active, 3 Passives, Pet, Loadout &amp; MVP badge
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
                    NEW
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const teamA = posterRows[0]?.team.id ?? tournament.teams[0]?.id;
                    const teamB =
                      posterRows[1]?.team.id ??
                      tournament.teams.find((t) => t.id !== teamA)?.id ??
                      teamA;
                    handleAddOrReplaceBlock(
                      'head_to_head',
                      'Head-to-Head Squad VS',
                      { vsTeamAId: teamA, vsTeamBId: teamB }
                    );
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-purple-500/45 bg-gradient-to-r from-[#4c1d95]/30 via-[#f59e0b]/15 to-[#ea580c]/20 p-2.5 text-left hover:border-amber-400 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Swords className="h-4 w-4 shrink-0 text-amber-300" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-amber-200">
                        Head-to-Head Squad VS
                      </div>
                      <div className="truncate text-[10px] text-slate-300">
                        FFMIC Royal Violet &amp; Gold split-screen Squad A vs Squad B
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-orange-400/50 bg-orange-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-orange-300">
                    VS
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleAddOrReplaceBlock(
                      'mvp_showcase',
                      'Tournament MVP Showcase'
                    )
                  }
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-gradient-to-r from-[#4c1d95]/30 via-[#f59e0b]/20 to-[#161924] p-2.5 text-left hover:border-amber-400 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Crown className="h-4 w-4 shrink-0 text-amber-300" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-amber-200">
                        Tournament MVP Showcase
                      </div>
                      <div className="truncate text-[10px] text-slate-300">
                        #1 MVP IGN, role badge, KPM, kill share &amp; character skill combo
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
                    MVP
                  </span>
                </button>
              </div>

              {/* Text & Branding Blocks */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                  Titles &amp; Branding
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddOrReplaceBlock('event_title', 'Event Title')
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#161924] p-2 text-left hover:border-purple-400/50"
                  >
                    <Type className="h-4 w-4 shrink-0 text-amber-400" />
                    <span className="truncate text-xs font-semibold text-slate-100">
                      Event Title
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleAddOrReplaceBlock('week_subtitle', 'Week/Day Subtitle')
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#161924] p-2 text-left hover:border-purple-400/50"
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-cyan-400" />
                    <span className="truncate text-xs font-semibold text-slate-100">
                      Week/Day Subtitle
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleAddOrReplaceBlock('organizer_crest', 'Organizer Crest')
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#161924] p-2 text-left hover:border-purple-400/50"
                  >
                    <Shield className="h-4 w-4 shrink-0 text-[#b594ff]" />
                    <span className="truncate text-xs font-semibold text-slate-100">
                      Organizer Crest
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleAddOrReplaceBlock('custom_text', 'Custom Text')
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#161924] p-2 text-left hover:border-purple-400/50"
                  >
                    <Plus className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span className="truncate text-xs font-semibold text-slate-100">
                      Custom Text
                    </span>
                  </button>
                </div>
              </div>

              {/* Cutouts, Stickers, Custom Fonts & Team Logo Stickers */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  Cutouts, Stickers &amp; Custom Fonts
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => stickerInputRef.current?.click()}
                    className="flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-[#0d1824] p-2 text-left hover:border-cyan-400/70"
                  >
                    <Sticker className="h-4 w-4 shrink-0 text-cyan-400" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-cyan-200">
                        Cutout / Sticker
                      </div>
                      <div className="truncate text-[9px] text-slate-400">
                        PNG with alpha &amp; filters
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => fontInputRef.current?.click()}
                    className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-[#1b140d] p-2 text-left hover:border-amber-400/70"
                  >
                    <Upload className="h-4 w-4 shrink-0 text-amber-400" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-amber-200">
                        Upload .ttf / .otf
                      </div>
                      <div className="truncate text-[9px] text-slate-400">
                        Offline canvas font
                      </div>
                    </div>
                  </button>
                </div>

                {tournament.teams.some((t) => Boolean(t.logoDataUrl)) && (
                  <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                    <div className="text-[10px] font-semibold text-slate-300">
                      Drop Rotatable Team Logo Stickers:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tournament.teams
                        .filter((t) => Boolean(t.logoDataUrl))
                        .slice(0, 12)
                        .map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleAddTeamLogoSticker(t)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0b0e14] px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-amber-500/50"
                          >
                            <img
                              src={t.logoDataUrl}
                              alt=""
                              className="h-4 w-4 rounded object-contain"
                            />
                            <span>{t.tag || t.name.slice(0, 4)}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: STYLE */}
          {dockTab === 'style' && (
            <>
              {!isBackdropSelected && !selectedBlock && currentDoc.blocks.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#161924] p-3 text-center text-xs text-slate-400">
                  Add a block from the + Add Blocks tab first to style it.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {/* Layer Strip (Quickly Select Backdrop or Any Canvas Layer) */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setSelectedBlockId(BACKDROP_LAYER_ID)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                        isBackdropSelected
                          ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-amber-300'
                          : 'border-white/10 bg-[#161924] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <ImageIcon className="h-3 w-3" />
                      <span>Backdrop</span>
                      {(currentDoc.backdropLocked ?? true) && (
                        <Lock className="h-2.5 w-2.5 text-slate-400" />
                      )}
                    </button>

                    {[...currentDoc.blocks].reverse().map((blk) => {
                      const active = selectedBlock?.id === blk.id;
                      return (
                        <button
                          key={blk.id}
                          type="button"
                          onClick={() => setSelectedBlockId(blk.id)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${
                            active
                              ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-amber-300'
                              : 'border-white/10 bg-[#161924] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <span className="max-w-[96px] truncate">{blk.label}</span>
                          {blk.locked && <Lock className="h-2.5 w-2.5 text-slate-400" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Layer Header + One-Tap Layer Controls */}
                  {isBackdropSelected ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-[#161924] px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-amber-300">
                          Backdrop Image Layer
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {(currentDoc.backdropLocked ?? true)
                            ? 'Locked · Tap Unlock to pan/scale/rotate'
                            : 'Unlocked · Drag or pinch backdrop on canvas'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleLayerLock}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          currentDoc.backdropLocked ?? true
                            ? 'border-white/15 bg-[#0b0e14] text-slate-200 hover:border-amber-500/50'
                            : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {(currentDoc.backdropLocked ?? true) ? (
                          <>
                            <Unlock className="h-3.5 w-3.5" />
                            <span>Unlock</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            <span>Lock Layer</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : selectedBlock ? (
                    <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-amber-300">
                            {selectedBlock.label}
                          </div>
                          <div className="font-mono-num text-[10px] text-slate-400">
                            X:{selectedBlock.x} Y:{selectedBlock.y} ·{' '}
                            {selectedBlock.width}×{selectedBlock.height} ·{' '}
                            {selectedBlock.rotationDeg ?? 0}°
                          </div>
                        </div>
                        {(selectedBlock.rotationDeg ?? 0) !== 0 && (
                          <button
                            type="button"
                            onClick={() => updateSelectedBlock({ rotationDeg: 0 })}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-[#0b0e14] px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:text-white"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>0°</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          disabled={
                            selectedBlockIndex === -1 ||
                            selectedBlockIndex >= currentDoc.blocks.length - 1
                          }
                          onClick={() => handleMoveLayer('forward')}
                          className="flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#0b0e14] px-1.5 py-1.5 text-[10px] font-bold text-slate-200 hover:border-amber-500/50 disabled:opacity-35"
                        >
                          <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">Forward</span>
                        </button>
                        <button
                          type="button"
                          disabled={selectedBlockIndex <= 0}
                          onClick={() => handleMoveLayer('backward')}
                          className="flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#0b0e14] px-1.5 py-1.5 text-[10px] font-bold text-slate-200 hover:border-amber-500/50 disabled:opacity-35"
                        >
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">Backward</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleLayerLock}
                          className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 text-[10px] font-bold ${
                            selectedBlock.locked
                              ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                              : 'border-white/10 bg-[#0b0e14] text-slate-200 hover:border-amber-500/50'
                          }`}
                        >
                          {selectedBlock.locked ? (
                            <Unlock className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span className="truncate">
                            {selectedBlock.locked ? 'Unlock' : 'Lock Layer'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteSelected}
                          className="flex items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-1.5 py-1.5 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">Delete</span>
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* Offline Fabric.js Image Filters (Active for Backdrop OR Cutout/Sticker Image Layer) */}
                  {activeLayerFilters && (
                    <div className="rounded-xl border border-cyan-500/30 bg-[#101826] p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          <span>
                            {isBackdropSelected
                              ? 'Backdrop Canvas Filters'
                              : 'Image Layer Canvas Filters'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveImageFilters(DEFAULT_IMAGE_FILTERS, true)
                          }
                          className="text-[10px] font-semibold text-slate-400 hover:text-white"
                        >
                          Reset Filters
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                          <div className="flex justify-between text-[10px] text-slate-300 mb-0.5">
                            <span>Brightness</span>
                            <span className="font-mono-num text-cyan-300">
                              {activeLayerFilters.brightness > 0
                                ? `+${activeLayerFilters.brightness}`
                                : activeLayerFilters.brightness}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-75}
                            max={75}
                            value={activeLayerFilters.brightness}
                            onChange={(e) =>
                              updateActiveImageFilters(
                                { brightness: Number(e.target.value) },
                                false
                              )
                            }
                            className="w-full accent-cyan-400"
                          />
                        </label>

                        <label className="block">
                          <div className="flex justify-between text-[10px] text-slate-300 mb-0.5">
                            <span>Contrast</span>
                            <span className="font-mono-num text-cyan-300">
                              {activeLayerFilters.contrast > 0
                                ? `+${activeLayerFilters.contrast}`
                                : activeLayerFilters.contrast}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-80}
                            max={80}
                            value={activeLayerFilters.contrast}
                            onChange={(e) =>
                              updateActiveImageFilters(
                                { contrast: Number(e.target.value) },
                                false
                              )
                            }
                            className="w-full accent-cyan-400"
                          />
                        </label>

                        <label className="block">
                          <div className="flex justify-between text-[10px] text-slate-300 mb-0.5">
                            <span>Saturation</span>
                            <span className="font-mono-num text-cyan-300">
                              {activeLayerFilters.saturation > 0
                                ? `+${activeLayerFilters.saturation}`
                                : activeLayerFilters.saturation}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-100}
                            max={100}
                            value={activeLayerFilters.saturation}
                            onChange={(e) =>
                              updateActiveImageFilters(
                                { saturation: Number(e.target.value) },
                                false
                              )
                            }
                            className="w-full accent-cyan-400"
                          />
                        </label>

                        <label className="block">
                          <div className="flex justify-between text-[10px] text-slate-300 mb-0.5">
                            <span>Blur</span>
                            <span className="font-mono-num text-cyan-300">
                              {activeLayerFilters.blur}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={80}
                            value={activeLayerFilters.blur}
                            onChange={(e) =>
                              updateActiveImageFilters(
                                { blur: Number(e.target.value) },
                                false
                              )
                            }
                            className="w-full accent-cyan-400"
                          />
                        </label>
                      </div>

                      {/* Sepia (Marble Trophy) + Remove Solid Background */}
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveImageFilters(
                              { sepia: !activeLayerFilters.sepia },
                              true
                            )
                          }
                          className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 px-2 text-[10px] font-bold transition-colors ${
                            activeLayerFilters.sepia
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-white/10 bg-[#0b0e14] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <Sparkles className="h-3 w-3 shrink-0" />
                          <span>Sepia Watermark</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            updateActiveImageFilters(
                              { removeBg: !activeLayerFilters.removeBg },
                              true
                            )
                          }
                          className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 px-2 text-[10px] font-bold transition-colors ${
                            activeLayerFilters.removeBg
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/10 bg-[#0b0e14] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <Scissors className="h-3 w-3 shrink-0" />
                          <span>Remove Solid BG</span>
                        </button>
                      </div>

                      {activeLayerFilters.removeBg && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-[#0b0e14] p-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-slate-300">Key:</span>
                            {(['#ffffff', '#000000', '#00ff00'] as const).map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() =>
                                  updateActiveImageFilters(
                                    { removeBgColor: hex },
                                    true
                                  )
                                }
                                style={{ backgroundColor: hex }}
                                aria-label={`Key out ${hex}`}
                                className={`h-4 w-4 rounded-full border ${
                                  activeLayerFilters.removeBgColor.toLowerCase() === hex
                                    ? 'border-emerald-300 ring-1 ring-emerald-400'
                                    : 'border-white/30'
                                }`}
                              />
                            ))}
                            <input
                              type="color"
                              value={activeLayerFilters.removeBgColor}
                              onChange={(e) =>
                                updateActiveImageFilters(
                                  { removeBgColor: e.target.value },
                                  false
                                )
                              }
                              className="h-5 w-6 cursor-pointer rounded border border-white/20 bg-transparent"
                            />
                          </div>
                          <label className="flex items-center gap-2 min-w-[130px] flex-1">
                            <span className="text-[10px] text-slate-300 shrink-0">
                              Tolerance {activeLayerFilters.removeBgDistance}%
                            </span>
                            <input
                              type="range"
                              min={2}
                              max={55}
                              value={activeLayerFilters.removeBgDistance}
                              onChange={(e) =>
                                updateActiveImageFilters(
                                  { removeBgDistance: Number(e.target.value) },
                                  false
                                )
                              }
                              className="w-full accent-emerald-400"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Text Input for Editable Text Blocks */}
                  {selectedBlock &&
                    (selectedBlock.type === 'event_title' ||
                      selectedBlock.type === 'week_subtitle' ||
                      selectedBlock.type === 'organizer_crest' ||
                      selectedBlock.type === 'custom_text') && (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          maxLength={120}
                          value={selectedBlock.text ?? ''}
                          onChange={(e) =>
                            updateSelectedBlock({ text: e.target.value }, false)
                          }
                          placeholder="Enter text..."
                          className="w-full rounded-lg border border-white/10 bg-[#161924] px-2.5 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                        />
                        {selectedBlock.type === 'organizer_crest' && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-500/30 bg-[#161924] px-2.5 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {crestLogoSrc ? (
                                <img
                                  src={crestLogoSrc}
                                  alt="Organizer crest"
                                  className="h-7 w-7 shrink-0 rounded-md border border-white/15 bg-[#0b0e14] object-contain p-0.5"
                                />
                              ) : (
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-dashed border-white/25 bg-[#0b0e14] text-[9px] font-bold text-slate-400">
                                  OFF
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-[11px] font-bold text-slate-100">
                                  Organizer Crest Logo
                                </div>
                                <div className="truncate text-[9px] text-slate-400">
                                  {crestLogoSrc
                                    ? 'Visible beside organizer name'
                                    : 'No logo · text only'}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => crestInputRef.current?.click()}
                                className="inline-flex items-center gap-1 rounded-lg border border-purple-400/40 bg-[#170d26] px-2 py-1 text-[10px] font-bold text-[#d6c2ff] hover:bg-purple-500/20"
                              >
                                <Upload className="h-3 w-3 shrink-0" />
                                <span>{crestLogoSrc ? 'Change' : 'Upload Logo'}</span>
                              </button>
                              {crestLogoSrc && (
                                <button
                                  type="button"
                                  onClick={handleRemoveCrestLogo}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/45 bg-rose-500/15 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25"
                                >
                                  <Trash2 className="h-3 w-3 shrink-0" />
                                  <span>Remove Logo</span>
                                </button>
                              )}
                              {poster.posterLogoDataUrl !== DAG_LOGO_SENTINEL && (
                                <button
                                  type="button"
                                  onClick={handleUseDagCrestLogo}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-300 hover:bg-amber-500/25"
                                >
                                  <span>Use D.A.G Logo</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  {/* Quick Variant Switchers */}
                  {selectedBlock?.type === 'slot_grid' && (
                    <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                          Grid Layout Preset
                        </span>
                        <span className="font-mono-num text-[10px] text-slate-400">
                          {SLOT_GRID_PRESETS.find(
                            (p) => p.id === (selectedBlock.slotGridPreset ?? '3x4')
                          )?.label ?? '3x4 Grid (12 Teams)'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {SLOT_GRID_PRESETS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              updateSelectedBlock({
                                slotGridPreset: p.id,
                                label: `Slot Grid (${p.id})`,
                              })
                            }
                            className={`rounded-lg border py-1.5 px-1.5 font-mono-num text-[10px] font-bold transition-colors whitespace-nowrap truncate ${
                              (selectedBlock.slotGridPreset ?? '3x4') === p.id
                                ? 'border-[#f59e0b] bg-[#f59e0b] text-slate-950'
                                : 'border-white/10 bg-[#0b0e14] text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {p.id} ({p.maxSlots})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedBlock?.type === 'mvp_cards' && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#161924] px-2.5 py-1.5">
                      <span className="text-[11px] font-medium text-slate-300">
                        Kill Leaders Count
                      </span>
                      <div className="flex gap-1">
                        {([3, 4] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() =>
                              updateSelectedBlock({
                                mvpCount: cnt,
                                label: `Top ${cnt} MVP`,
                              })
                            }
                            className={`rounded px-2.5 py-0.5 font-mono-num text-[10px] font-bold ${
                              (selectedBlock.mvpCount ?? 3) === cnt
                                ? 'bg-[#f59e0b] text-slate-950'
                                : 'bg-[#0b0e14] text-slate-400'
                            }`}
                          >
                            Top {cnt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(selectedBlock?.type === 'booyah_spotlight' ||
                    selectedBlock?.type === 'mvp_showcase') && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-[#161924] px-2.5 py-1.5">
                      <span className="shrink-0 text-[11px] font-medium text-amber-200">
                        {selectedBlock.type === 'mvp_showcase'
                          ? 'MVP Source'
                          : 'Spotlight Squad'}
                      </span>
                      <select
                        value={selectedBlock.teamId ?? ''}
                        onChange={(e) =>
                          updateSelectedBlock({
                            teamId: e.target.value || undefined,
                          })
                        }
                        aria-label={
                          selectedBlock.type === 'mvp_showcase'
                            ? 'MVP Source'
                            : 'Spotlight Squad'
                        }
                        className="min-w-0 max-w-[190px] rounded-md border border-white/15 bg-[#0b0e14] px-2 py-1 text-[11px] font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
                      >
                        <option value="">
                          {selectedBlock.type === 'mvp_showcase'
                            ? 'Auto: #1 Tournament MVP'
                            : 'Auto: Latest Booyah! / #1 Team'}
                        </option>
                        {tournament.teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            #{String(t.slot).padStart(2, '0')} {t.tag ? `[${t.tag}] ` : ''}
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {selectedBlock?.type === 'head_to_head' && (
                    <div className="rounded-xl border border-purple-500/40 bg-[#161924] p-2.5 space-y-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        <Swords className="h-3.5 w-3.5 text-amber-400" />
                        <span>Head-to-Head Squad Comparison</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block space-y-1">
                          <span className="block text-[10px] font-bold text-purple-300">
                            Squad A (Violet/Gold)
                          </span>
                          <select
                            aria-label="Squad A"
                            value={
                              selectedBlock.vsTeamAId ??
                              posterRows[0]?.team.id ??
                              tournament.teams[0]?.id ??
                              ''
                            }
                            onChange={(e) =>
                              updateSelectedBlock({
                                vsTeamAId: e.target.value || undefined,
                              })
                            }
                            className="w-full rounded-md border border-purple-400/35 bg-[#0b0e14] px-2 py-1.5 text-[11px] font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
                          >
                            {tournament.teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                #{String(t.slot).padStart(2, '0')} {t.tag ? `[${t.tag}] ` : ''}
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="block text-[10px] font-bold text-orange-300">
                            Squad B (Saffron/Gold)
                          </span>
                          <select
                            aria-label="Squad B"
                            value={
                              selectedBlock.vsTeamBId ??
                              posterRows[1]?.team.id ??
                              tournament.teams[1]?.id ??
                              tournament.teams[0]?.id ??
                              ''
                            }
                            onChange={(e) =>
                              updateSelectedBlock({
                                vsTeamBId: e.target.value || undefined,
                              })
                            }
                            className="w-full rounded-md border border-orange-400/35 bg-[#0b0e14] px-2 py-1.5 text-[11px] font-semibold text-slate-100 focus:border-orange-500 focus:outline-none"
                          >
                            {tournament.teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                #{String(t.slot).padStart(2, '0')} {t.tag ? `[${t.tag}] ` : ''}
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Font Target Switcher (Selected Block / Headline Font / Team & Score Font) */}
                  <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        Font &amp; Size Target
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'selected', label: 'Selected Block' },
                          { id: 'headline', label: 'Event Headline' },
                          { id: 'body', label: 'Team & Scores' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setFontTarget(t.id)}
                          className={`truncate rounded-lg py-1 px-1.5 text-[10px] font-bold transition-colors ${
                            fontTarget === t.id
                              ? 'bg-[#b594ff] text-[#120822]'
                              : 'bg-[#0b0e14] text-slate-400 hover:text-white'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    {/* Logo Size (16px-270px) & Name/Text Font Size (10px-72px) Sliders */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="block">
                        <div className="flex justify-between text-[10px] text-slate-300 mb-0.5">
                          <span>Logo Size</span>
                          <span className="font-mono-num text-amber-400">
                            {activeFontTargetValue?.logoSize ?? 28}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={16}
                          max={270}
                          value={activeFontTargetValue?.logoSize ?? 28}
                          onChange={(e) =>
                            applyPatchByFontTarget(
                              { logoSize: Number(e.target.value) },
                              false
                            )
                          }
                          className="w-full accent-amber-500"
                        />
                        <div className="mt-1 grid grid-cols-4 gap-1">
                          {[48, 120, 180, 270].map((px) => (
                            <button
                              key={px}
                              type="button"
                              onClick={() =>
                                applyPatchByFontTarget({ logoSize: px })
                              }
                              className={`rounded border py-0.5 font-mono-num text-[9px] font-bold transition-colors ${
                                (activeFontTargetValue?.logoSize ?? 28) === px
                                  ? 'border-[#f59e0b] bg-[#f59e0b]/25 text-amber-300'
                                  : 'border-white/10 bg-[#0b0e14] text-slate-400 hover:text-white'
                              }`}
                            >
                              {px}px
                            </button>
                          ))}
                        </div>
                      </label>

                      <label className="block">
                        <div className="flex justify-between text-[10px] text-slate-300 mb-0.5">
                          <span>Text Font Size</span>
                          <span className="font-mono-num text-amber-400">
                            {activeFontTargetValue?.fontSize ?? 22}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={72}
                          value={activeFontTargetValue?.fontSize ?? 22}
                          onChange={(e) =>
                            applyPatchByFontTarget(
                              { fontSize: Number(e.target.value) },
                              false
                            )
                          }
                          className="w-full accent-amber-500"
                        />
                      </label>
                    </div>

                    {/* Automatic Logo Fit Mode Toggle */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                      <span className="text-[10px] font-semibold text-slate-300 shrink-0">
                        Logo Fit Mode
                      </span>
                      <div className="grid grid-cols-2 gap-1 flex-1 max-w-[230px]">
                        {(
                          [
                            { id: 'contain', label: 'Auto-Fit (Contain)' },
                            { id: 'cover', label: 'Full Fill (Cover)' },
                          ] as const
                        ).map((mode) => {
                          const active =
                            (activeFontTargetValue?.logoFit ?? 'contain') ===
                            mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() =>
                                applyPatchByFontTarget({ logoFit: mode.id })
                              }
                              className={`truncate rounded-md border px-2 py-1 text-[10px] font-bold transition-colors ${
                                active
                                  ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-amber-300'
                                  : 'border-white/10 bg-[#0b0e14] text-slate-400 hover:text-white'
                              }`}
                            >
                              {mode.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 20-Font Esports Library + Custom Offline Fonts (.ttf/.otf) */}
                  <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                        Esports &amp; Custom Offline Fonts
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="max-w-[110px] truncate font-mono-num text-[10px] text-amber-400">
                          {activeFontTargetValue?.fontFamily ?? 'Rajdhani'}
                        </span>
                        <button
                          type="button"
                          onClick={() => fontInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 hover:bg-amber-500/25"
                        >
                          <Upload className="h-2.5 w-2.5" />
                          <span>.TTF/.OTF</span>
                        </button>
                      </div>
                    </div>

                    {customFonts.length > 0 && (
                      <div className="flex flex-wrap gap-1 pb-1 border-b border-white/[0.06]">
                        {customFonts.map((cf) => {
                          const active =
                            activeFontTargetValue?.fontFamily === cf.family;
                          return (
                            <div
                              key={cf.id}
                              className={`inline-flex items-center gap-1 rounded-lg border pl-2 pr-1 py-0.5 text-[11px] ${
                                active
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                  : 'border-cyan-500/35 bg-[#0b0e14] text-cyan-200'
                              }`}
                            >
                              <button
                                type="button"
                                style={{ fontFamily: `"${cf.family}", sans-serif` }}
                                onClick={() =>
                                  applyPatchByFontTarget({
                                    fontFamily: cf.family as PosterBlockFont,
                                  })
                                }
                                className="max-w-[120px] truncate font-bold"
                              >
                                {cf.family}
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove font ${cf.family}`}
                                onClick={() =>
                                  void handleDeleteCustomFont(cf.id, cf.family)
                                }
                                className="rounded p-0.5 text-slate-400 hover:text-rose-400"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                      {STUDIO_FONTS.map((f) => {
                        const active =
                          activeFontTargetValue?.fontFamily === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() =>
                              applyPatchByFontTarget({
                                fontFamily: f.id as PosterBlockFont,
                              })
                            }
                            style={{ fontFamily: `"${f.id}", sans-serif` }}
                            className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-left text-xs transition-colors ${
                              active
                                ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-amber-200'
                                : 'border-white/10 bg-[#0b0e14] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="truncate">{f.label}</span>
                            <span className="shrink-0 font-sans text-[8px] uppercase text-slate-500">
                              {f.group}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Text Outline & 3D Effect Presets (6 One-Tap Pills) */}
                  <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                      Text Outline &amp; 3D Effects
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {STUDIO_TEXT_EFFECTS.map((fx) => {
                        const active =
                          (activeFontTargetValue?.textEffect ?? 'drop-shadow') ===
                          fx.id;
                        return (
                          <button
                            key={fx.id}
                            type="button"
                            onClick={() =>
                              applyPatchByFontTarget({
                                textEffect: fx.id as PosterTextEffect,
                              })
                            }
                            className={`truncate rounded-lg border px-2 py-1.5 text-[10px] font-bold transition-colors ${
                              active
                                ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-amber-200'
                                : 'border-white/10 bg-[#0b0e14] text-slate-300 hover:border-white/25'
                            }`}
                          >
                            {fx.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedBlock && (
                    <>
                      {/* Colors: Text & Box Background */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-300">
                            <span>Text Color</span>
                            <input
                              type="color"
                              value={selectedBlock.textColor}
                              onChange={(e) =>
                                updateSelectedBlock({ textColor: e.target.value })
                              }
                              className="h-5 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                            />
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {STUDIO_SWATCH_COLORS.slice(0, 6).map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() =>
                                  updateSelectedBlock({ textColor: hex })
                                }
                                style={{ backgroundColor: hex }}
                                aria-label={`Text color ${hex}`}
                                className={`h-4 w-4 rounded-full border ${
                                  selectedBlock.textColor.toLowerCase() === hex
                                    ? 'border-white ring-1 ring-amber-400'
                                    : 'border-white/20'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-300">
                            <span>Box Color</span>
                            <input
                              type="color"
                              value={selectedBlock.bgColor}
                              onChange={(e) =>
                                updateSelectedBlock({ bgColor: e.target.value })
                              }
                              className="h-5 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                            />
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {STUDIO_SWATCH_COLORS.slice(3, 9).map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() =>
                                  updateSelectedBlock({ bgColor: hex })
                                }
                                style={{ backgroundColor: hex }}
                                aria-label={`Background color ${hex}`}
                                className={`h-4 w-4 rounded-full border ${
                                  selectedBlock.bgColor.toLowerCase() === hex
                                    ? 'border-white ring-1 ring-amber-400'
                                    : 'border-white/20'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Opacity & Skew Angle (-15° to 0°) */}
                      <div className="grid grid-cols-2 gap-2">
                        <label className="rounded-xl border border-white/10 bg-[#161924] p-2">
                          <div className="flex justify-between text-[10px] text-slate-300 mb-1">
                            <span>Box Opacity</span>
                            <span className="font-mono-num text-amber-400">
                              {selectedBlock.bgOpacity}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={selectedBlock.bgOpacity}
                            onChange={(e) =>
                              updateSelectedBlock(
                                { bgOpacity: Number(e.target.value) },
                                false
                              )
                            }
                            className="w-full accent-amber-500"
                          />
                        </label>

                        <label className="rounded-xl border border-white/10 bg-[#161924] p-2">
                          <div className="flex justify-between text-[10px] text-slate-300 mb-1">
                            <span>Skew Angle</span>
                            <span className="font-mono-num text-amber-400">
                              {selectedBlock.skewDeg}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-15}
                            max={0}
                            value={selectedBlock.skewDeg}
                            onChange={(e) =>
                              updateSelectedBlock(
                                { skewDeg: Number(e.target.value) },
                                false
                              )
                            }
                            className="w-full accent-amber-500"
                          />
                        </label>
                      </div>

                      {/* 1px Nudge Arrows */}
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#161924] px-2.5 py-2">
                        <span className="text-[10px] font-semibold text-slate-400">
                          1px Nudge Position:
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Nudge left 1px"
                            onClick={() =>
                              updateSelectedBlock({ x: selectedBlock.x - 1 })
                            }
                            className="flex h-7 w-8 items-center justify-center rounded-md border border-white/10 bg-[#0b0e14] text-slate-200 hover:border-amber-500/60"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Nudge up 1px"
                            onClick={() =>
                              updateSelectedBlock({ y: selectedBlock.y - 1 })
                            }
                            className="flex h-7 w-8 items-center justify-center rounded-md border border-white/10 bg-[#0b0e14] text-slate-200 hover:border-amber-500/60"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Nudge down 1px"
                            onClick={() =>
                              updateSelectedBlock({ y: selectedBlock.y + 1 })
                            }
                            className="flex h-7 w-8 items-center justify-center rounded-md border border-white/10 bg-[#0b0e14] text-slate-200 hover:border-amber-500/60"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Nudge right 1px"
                            onClick={() =>
                              updateSelectedBlock({ x: selectedBlock.x + 1 })
                            }
                            className="flex h-7 w-8 items-center justify-center rounded-md border border-white/10 bg-[#0b0e14] text-slate-200 hover:border-amber-500/60"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {/* TAB 3: BACKDROP & SAVE */}
          {dockTab === 'backdrop' && (
            <div className="space-y-2.5">
              {/* Upload Backdrop + Import Shared Backdrop (.json) */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => bgInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#f59e0b]/50 bg-[#161924] py-2 px-2 text-[11px] font-bold text-amber-300 hover:bg-[#f59e0b]/15"
                >
                  <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Select Background</span>
                </button>

                <button
                  type="button"
                  onClick={() => importBackdropInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/45 bg-[#0c1d18] py-2 px-2 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/15"
                >
                  <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Import Shared Backdrop (.json)</span>
                </button>
              </div>

              {/* Organizer Crest + Remove Logo + Clear Custom Backdrop */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => crestInputRef.current?.click()}
                  className="flex min-w-[130px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-purple-500/45 bg-[#170d26] py-1.5 px-2 text-[11px] font-bold text-[#d6c2ff] hover:bg-purple-500/20"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {crestLogoSrc ? 'Change Crest Logo' : 'Upload Crest Logo'}
                  </span>
                </button>
                {crestLogoSrc && (
                  <button
                    type="button"
                    onClick={handleRemoveCrestLogo}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-500/45 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3 w-3 shrink-0" />
                    <span>Remove Logo</span>
                  </button>
                )}
                {poster.posterLogoDataUrl !== DAG_LOGO_SENTINEL && (
                  <button
                    type="button"
                    onClick={handleUseDagCrestLogo}
                    className="shrink-0 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25"
                  >
                    Use D.A.G
                  </button>
                )}
                {poster.customBgDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      commitDoc(currentDoc, false, { customBgDataUrl: '' })
                    }
                    className="shrink-0 rounded-xl border border-white/10 bg-[#161924] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:text-rose-300"
                  >
                    Clear Backdrop
                  </button>
                )}
              </div>

              {/* My Saved Backdrops (IndexedDB + 1-Tap Share) */}
              <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      My Saved Backdrops
                    </span>
                    <span className="font-mono-num text-[10px] text-slate-400">
                      ({savedBackdrops.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {poster.customBgDataUrl &&
                      !savedBackdrops.some(
                        (item) => item.dataUrl === poster.customBgDataUrl
                      ) && (
                        <button
                          type="button"
                          onClick={() => void handleSaveCurrentCustomBackdrop()}
                          className="rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/25"
                        >
                          Save Current
                        </button>
                      )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={shareWithLayout}
                      onClick={() => setShareWithLayout((v) => !v)}
                      title="Include current block positions & fonts when sharing a backdrop"
                      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                        shareWithLayout
                          ? 'border-[#b594ff]/60 bg-[#b594ff]/15 text-[#d6c2ff]'
                          : 'border-white/10 bg-[#0b0e14] text-slate-400'
                      }`}
                    >
                      <span>{shareWithLayout ? 'Share + Layout' : 'Image Only'}</span>
                    </button>
                  </div>
                </div>

                {savedBackdrops.length > 0 ? (
                  <div className="grid max-h-32 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                    {savedBackdrops.map((item) => {
                      const active = poster.customBgDataUrl === item.dataUrl;
                      const displayName = item.name || item.label;
                      return (
                        <div
                          key={item.id}
                          className={`flex min-w-0 items-center gap-1 rounded-lg border pr-1 transition-colors ${
                            active
                              ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-amber-200'
                              : 'border-white/10 bg-[#0b0e14] text-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectSavedBackdrop(item)}
                            className="flex min-w-0 flex-1 items-center gap-1.5 p-1.5 text-left"
                          >
                            <img
                              src={item.dataUrl}
                              alt=""
                              className="h-7 w-7 shrink-0 rounded object-cover border border-white/15"
                            />
                            <span className="truncate text-[10px] font-semibold">
                              {displayName}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleShareSavedBackdrop(item)}
                            title="Share backdrop pack (.tourny.json)"
                            aria-label={`Share ${displayName}`}
                            className="shrink-0 rounded p-1 text-slate-400 hover:bg-amber-500/15 hover:text-amber-300"
                          >
                            <Share2 className="h-3 w-3" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleDeleteSavedBackdrop(item.id, displayName)
                            }
                            title="Delete saved backdrop"
                            aria-label={`Delete ${displayName}`}
                            className="shrink-0 rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[10px] text-slate-400">
                    Upload a backdrop or import a shared <code className="text-slate-300">.tourny.json</code> file to save and share it offline.
                  </div>
                )}
              </div>

              {/* Complete Studio Backgrounds Catalog (150 Scenes & Themes) */}
              <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    All Studio Backgrounds ({allStudioBackdrops.length})
                  </span>
                  <span className="font-mono-num text-[9px] text-slate-400">
                    {filteredStudioBackdrops.length} shown
                  </span>
                </div>

                {/* Search Box */}
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={bgSearch}
                    onChange={(e) => setBgSearch(e.target.value)}
                    placeholder="Search Inferno, Alpine, Trophy, Samurai, Cyber, Photo..."
                    className="w-full rounded-lg border border-white/10 bg-[#0b0e14] py-1.5 pr-7 pl-8 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                  {bgSearch && (
                    <button
                      type="button"
                      onClick={() => setBgSearch('')}
                      aria-label="Clear background search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Group Filter Strip */}
                <div className="flex gap-1 overflow-x-auto pb-0.5 no-scrollbar">
                  {(
                    [
                      { id: 'all', label: `All (${allStudioBackdrops.length})` },
                      {
                        id: 'themes',
                        label: `Themes (${STUDIO_THEME_BACKDROPS.length})`,
                      },
                      {
                        id: 'photo',
                        label: `Photo (${STUDIO_PHOTO_BACKDROPS.length})`,
                      },
                      {
                        id: 'pro',
                        label: `Pro SVG (${STUDIO_BUILTIN_BACKDROPS.length})`,
                      },
                      {
                        id: 'illustrated',
                        label: `3D & Art (${STUDIO_ILLUSTRATED_BACKDROPS.length})`,
                      },
                    ] as const
                  ).map((tab) => {
                    const active = bgFilterGroup === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setBgFilterGroup(tab.id)}
                        className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold whitespace-nowrap transition-colors ${
                          active
                            ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-amber-300'
                            : 'border-white/10 bg-[#0b0e14] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {filteredStudioBackdrops.length === 0 ? (
                  <div className="rounded-lg border border-white/[0.06] bg-[#0b0e14] py-4 text-center text-[11px] text-slate-400">
                    No backgrounds matched "{bgSearch}".
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                    {filteredStudioBackdrops.map((bd) => {
                      const active = effectiveStudioBackdropId === bd.id;
                      const badge =
                        bd.group === 'photo'
                          ? 'PHOTO'
                          : bd.group === 'pro'
                            ? 'PRO'
                            : bd.is3D
                              ? '3D'
                              : bd.group === 'illustrated'
                                ? 'ART'
                                : bd.category === 'classic'
                                  ? 'CLASSIC'
                                  : 'THEME';
                      return (
                        <button
                          key={bd.id}
                          type="button"
                          onClick={() => handleSelectBuiltInBackdrop(bd)}
                          className={`group relative overflow-hidden rounded-lg border text-left transition-all ${
                            active
                              ? 'border-[#f59e0b] ring-1 ring-[#f59e0b]/60'
                              : 'border-white/10 bg-[#0b0e14] hover:border-white/30'
                          }`}
                        >
                          <div className="relative h-12 w-full overflow-hidden">
                            <img
                              src={bd.dataUrl}
                              alt={bd.label}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform group-hover:scale-105"
                            />
                            <span className="absolute top-1 right-1 rounded bg-black/70 px-1 py-0.5 font-mono-num text-[7px] font-bold tracking-wide text-slate-200">
                              {badge}
                            </span>
                          </div>
                          <div className="bg-gradient-to-t from-black/95 via-black/75 to-black/40 px-1.5 py-1">
                            <span
                              className={`block truncate text-[9px] font-bold leading-tight ${
                                active ? 'text-amber-300' : 'text-slate-100'
                              }`}
                            >
                              {bd.label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* One-Tap Starter Layouts */}
              <div className="rounded-xl border border-white/10 bg-[#161924] p-2 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#b594ff]">
                  One-Tap Starter Layouts ({STUDIO_STARTER_LAYOUTS.length} Presets)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {STUDIO_STARTER_LAYOUTS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        handleApplyStarterLayout(preset.id, preset.label)
                      }
                      className="rounded-lg border border-white/10 bg-[#0b0e14] p-2 text-left hover:border-[#b594ff]/60 transition-colors"
                    >
                      <div className="truncate text-[11px] font-bold text-slate-100">
                        {preset.label}
                      </div>
                      <div className="truncate text-[9px] text-slate-400">
                        {preset.desc}
                      </div>
                    </button>
                  ))}
                </div>

                {(() => {
                  const vsBlock = currentDoc.blocks.find(
                    (b) => b.type === 'head_to_head'
                  );
                  if (!vsBlock) return null;
                  const updateVsBlock = (patch: Partial<PosterCanvasBlock>) => {
                    const nextBlocks = currentDoc.blocks.map((b) =>
                      b.id === vsBlock.id ? { ...b, ...patch } : b
                    );
                    commitDoc({ ...currentDoc, blocks: nextBlocks }, true);
                    setSelectedBlockId(vsBlock.id);
                  };
                  return (
                    <div className="mt-2 rounded-lg border border-amber-500/35 bg-[#0b0e14] p-2 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        <Swords className="h-3 w-3 text-amber-400" />
                        <span>Active Head-to-Head Matchup</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label="Head-to-Head Squad A"
                          value={
                            vsBlock.vsTeamAId ??
                            posterRows[0]?.team.id ??
                            tournament.teams[0]?.id ??
                            ''
                          }
                          onChange={(e) =>
                            updateVsBlock({
                              vsTeamAId: e.target.value || undefined,
                            })
                          }
                          className="w-full rounded border border-purple-400/35 bg-[#161924] px-2 py-1 text-[11px] font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
                        >
                          {tournament.teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              A: #{String(t.slot).padStart(2, '0')} {t.tag ? `[${t.tag}] ` : ''}
                              {t.name}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Head-to-Head Squad B"
                          value={
                            vsBlock.vsTeamBId ??
                            posterRows[1]?.team.id ??
                            tournament.teams[1]?.id ??
                            tournament.teams[0]?.id ??
                            ''
                          }
                          onChange={(e) =>
                            updateVsBlock({
                              vsTeamBId: e.target.value || undefined,
                            })
                          }
                          className="w-full rounded border border-orange-400/35 bg-[#161924] px-2 py-1 text-[11px] font-semibold text-slate-100 focus:border-orange-500 focus:outline-none"
                        >
                          {tournament.teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              B: #{String(t.slot).padStart(2, '0')} {t.tag ? `[${t.tag}] ` : ''}
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Brightness & Dark Vignette Sliders */}
              <div className="grid grid-cols-2 gap-2">
                <label className="rounded-xl border border-white/10 bg-[#161924] p-2">
                  <div className="flex justify-between text-[10px] text-slate-300 mb-1">
                    <span>Brightness</span>
                    <span className="font-mono-num text-amber-400">
                      {currentDoc.backdropBrightness}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={175}
                    value={currentDoc.backdropBrightness}
                    onChange={(e) => {
                      const pct = Number(e.target.value);
                      const prevFilters = normalizeImageFilters(
                        currentDoc.backdropFilters,
                        currentDoc.backdropBrightness - 100
                      );
                      commitDoc(
                        {
                          ...currentDoc,
                          backdropBrightness: pct,
                          backdropFilters: {
                            ...prevFilters,
                            brightness: Math.max(-75, Math.min(75, pct - 100)),
                          },
                        },
                        false
                      );
                    }}
                    className="w-full accent-amber-500"
                  />
                </label>

                <label className="rounded-xl border border-white/10 bg-[#161924] p-2">
                  <div className="flex justify-between text-[10px] text-slate-300 mb-1">
                    <span>Dark Vignette</span>
                    <span className="font-mono-num text-amber-400">
                      {currentDoc.backdropVignette}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={95}
                    value={currentDoc.backdropVignette}
                    onChange={(e) =>
                      commitDoc(
                        {
                          ...currentDoc,
                          backdropVignette: Number(e.target.value),
                        },
                        false
                      )
                    }
                    className="w-full accent-amber-500"
                  />
                </label>
              </div>

              {/* Save & Load Templates (localStorage) */}
              <div className="rounded-xl border border-white/10 bg-[#161924] p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Save &amp; Load Custom Templates
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const def = createDefaultStudioDoc(poster, tournament);
                      commitDoc(def, true);
                      setSelectedBlockId(def.blocks[0]?.id ?? null);
                      showToast('Reset to default layout');
                    }}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Layout</span>
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={48}
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Template name (e.g. Finals Pro)"
                    className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveTemplate}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#b594ff] px-3 py-1.5 text-xs font-bold text-[#120822] hover:bg-[#c8aeff]"
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>Save</span>
                  </button>
                </div>

                {savedTemplates.length > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    {savedTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0b0e14] px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-100">
                            {tpl.name}
                          </div>
                          <div className="font-mono-num text-[10px] text-slate-500">
                            {tpl.aspectRatio} · {tpl.blocks.length} blocks
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadTemplate(tpl)}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-300 hover:bg-amber-500/25"
                          >
                            <FolderOpen className="h-3 w-3" />
                            <span>Load</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${tpl.name}`}
                            onClick={() => handleDeleteTemplate(tpl.id)}
                            className="rounded-md p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500">
                    Save your layout once to auto-fill live scores after every match.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* HD PNG Export Preview Modal */}
      {previewPngUrl && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center gap-4 overflow-auto bg-black/90 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          onClick={() => setPreviewPngUrl(null)}
        >
          <div
            className="flex flex-wrap items-center justify-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => downloadDataUrl(previewPngUrl, downloadFilename)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Download className="h-4 w-4" />
              <span>Save Image</span>
            </button>
            {getDeviceCapabilities().supportsNativeShare && (
              <button
                type="button"
                onClick={() =>
                  void shareDataUrlFile(
                    previewPngUrl,
                    downloadFilename,
                    poster.title || tournament.name
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <Share2 className="h-4 w-4" />
                <span>Share</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPreviewPngUrl(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121722] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
              <span>Close</span>
            </button>
          </div>

          <img
            data-poster-preserve="true"
            src={previewPngUrl}
            alt="Generated poster PNG preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[75vh] max-w-full rounded-xl border border-white/15 shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
