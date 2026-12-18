import {
  Canvas,
  Canvas2dFilterBackend,
  FabricImage,
  FabricObject,
  FabricText,
  filters,
  Gradient,
  Group,
  Point,
  Polygon,
  Rect,
  Shadow,
  setFilterBackend,
} from 'fabric';
import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  findBackdropPresetById,
  getBackdropDataUrl,
  resolveImageSrcForExport,
} from '../data/posterPresets';
import {
  CustomPosterStudioDoc,
  PlayerMvpStanding,
  PosterCanvasBlock,
  PosterImageFilters,
  PosterStandingRow,
  PosterTextEffect,
  Tournament,
} from '../types/tournament';
import { resolvePosterLogoSrc } from '../utils/imageUtils';
import {
  collectSpotlightSkillUrls,
  loadStudioImage,
  preloadBlockFonts,
  renderDataBlockToOffscreenCanvas,
} from '../utils/posterStudioExport';
import {
  findBuiltInStudioBackdrop,
  hexToRgba,
  normalizeImageFilters,
  normalizeStudioDoc,
  STUDIO_CANVAS_DIMS,
} from '../utils/posterStudioTemplates';

export const BACKDROP_LAYER_ID = '__backdrop__';

export interface PosterCanvasStageHandle {
  exportPng: () => Promise<string>;
}

interface PosterCanvasStageProps {
  doc: CustomPosterStudioDoc;
  tournament: Tournament;
  posterRows: PosterStandingRow[];
  mvpRows: PlayerMvpStanding[];
  selectedBlockId: string | null;
  previewMode: 'edit' | 'live';
  onSelectBlock: (id: string | null) => void;
  onCommitBlocks: (blocks: PosterCanvasBlock[], recordHistory?: boolean) => void;
}

interface TaggedFabricObject extends FabricObject {
  __tournyId?: string;
  __tournyMeta?: {
    kind: 'backdrop' | 'image_layer' | 'text_group' | 'data_bitmap';
    origW: number;
    origH: number;
    bitmapScale?: number;
    padPx?: number;
  };
}

function applySafeFilters(img: FabricImage) {
  try {
    img.applyFilters();
  } catch {
    try {
      setFilterBackend(new Canvas2dFilterBackend());
      img.applyFilters();
    } catch {
      // Ignore unfilterable images (e.g. blocked cross-origin)
    }
  }
}

function buildFabricFilterChain(f: PosterImageFilters) {
  const chain = [];
  if (f.brightness !== 0) {
    chain.push(
      new filters.Brightness({
        brightness: Math.max(-1, Math.min(1, f.brightness / 100)),
      })
    );
  }
  if (f.contrast !== 0) {
    chain.push(
      new filters.Contrast({
        contrast: Math.max(-1, Math.min(1, f.contrast / 100)),
      })
    );
  }
  if (f.saturation !== 0) {
    chain.push(
      new filters.Saturation({
        saturation: Math.max(-1, Math.min(1, f.saturation / 100)),
      })
    );
  }
  if (f.blur > 0) {
    chain.push(
      new filters.Blur({
        blur: Math.max(0, Math.min(1, f.blur / 100)),
      })
    );
  }
  if (f.sepia) {
    chain.push(new filters.Sepia());
  }
  if (f.removeBg) {
    chain.push(
      new filters.RemoveColor({
        color: f.removeBgColor || '#ffffff',
        distance: Math.max(0.01, Math.min(0.6, f.removeBgDistance / 100)),
      })
    );
  }
  return chain;
}

function configureInteractiveChrome(
  obj: FabricObject,
  isEditMode: boolean,
  isLocked: boolean
) {
  obj.set({
    selectable: isEditMode,
    evented: isEditMode,
    hasBorders: isEditMode,
    hasControls: isEditMode && !isLocked,
    lockMovementX: !isEditMode || isLocked,
    lockMovementY: !isEditMode || isLocked,
    lockScalingX: !isEditMode || isLocked,
    lockScalingY: !isEditMode || isLocked,
    lockRotation: !isEditMode || isLocked,
    lockScalingFlip: true,
    centeredRotation: true,
    cornerStyle: 'circle',
    cornerColor: '#f59e0b',
    cornerStrokeColor: '#090512',
    transparentCorners: false,
    borderColor: isLocked ? '#94a3b8' : '#f59e0b',
    borderScaleFactor: 2,
    cornerSize: 16,
    touchCornerSize: 32,
    padding: 4,
  });
}

function createSkewedBarPolygon(
  w: number,
  h: number,
  skewDeg: number,
  fill: string,
  stroke: string,
  strokeWidth: number
): FabricObject {
  if (Math.abs(skewDeg) < 0.5) {
    return new Rect({
      left: 0,
      top: 0,
      width: w,
      height: h,
      rx: 10,
      ry: 10,
      fill,
      stroke,
      strokeWidth,
      originX: 'center',
      originY: 'center',
    });
  }
  const offset = Math.tan((-skewDeg * Math.PI) / 180) * (h * 0.5);
  const inset = Math.min(Math.abs(offset), w * 0.14);
  const dx = skewDeg < 0 ? inset : -inset;
  const hw = w / 2;
  const hh = h / 2;
  return new Polygon(
    [
      { x: -hw + dx, y: -hh },
      { x: hw, y: -hh },
      { x: hw - dx, y: hh },
      { x: -hw, y: hh },
    ],
    {
      left: 0,
      top: 0,
      fill,
      stroke,
      strokeWidth,
      originX: 'center',
      originY: 'center',
    }
  );
}

function buildStyledFabricTextNodes(
  label: string,
  options: {
    left: number;
    top: number;
    fontFamily: string;
    fontSize: number;
    fillHex: string;
    accentHex: string;
    effect: PosterTextEffect;
    maxWidth: number;
  }
): FabricObject[] {
  const {
    left,
    top,
    fontFamily,
    fontSize,
    fillHex,
    accentHex,
    effect,
    maxWidth,
  } = options;

  const baseProps = {
    left,
    top,
    originX: 'center' as const,
    originY: 'center' as const,
    fontFamily: `"${fontFamily}", "Rajdhani", sans-serif`,
    fontWeight: 700,
    fontSize,
    textAlign: 'center' as const,
  };

  const primary = new FabricText(label, {
    ...baseProps,
    fill: fillHex,
  });

  const measuredW = Math.max(1, primary.width ?? 1);
  const fitScale = measuredW > maxWidth ? Math.max(0.2, maxWidth / measuredW) : 1;

  if (effect === 'drop-shadow') {
    primary.set({
      scaleX: fitScale,
      scaleY: fitScale,
      shadow: new Shadow({
        color: 'rgba(0,0,0,0.85)',
        blur: 10,
        offsetX: 0,
        offsetY: 4,
      }),
    });
    return [primary];
  }

  if (effect === 'comic-stroke') {
    const strokePx = Math.max(2, Math.min(6, fontSize * 0.12));
    primary.set({
      scaleX: fitScale,
      scaleY: fitScale,
      paintFirst: 'stroke',
      stroke: '#000000',
      strokeWidth: strokePx,
      strokeLineJoin: 'round',
      shadow: new Shadow({
        color: '#000000',
        blur: 0,
        offsetX: 3,
        offsetY: 3,
      }),
    });
    return [primary];
  }

  if (effect === 'gold-metallic') {
    primary.set({
      scaleX: fitScale,
      scaleY: fitScale,
      fill: new Gradient({
        type: 'linear',
        gradientUnits: 'percentage',
        coords: { x1: 0, y1: 0, x2: 0, y2: 1 },
        colorStops: [
          { offset: 0, color: '#fff7cc' },
          { offset: 0.45, color: '#fbbf24' },
          { offset: 1, color: '#b45309' },
        ],
      }),
      shadow: new Shadow({
        color: 'rgba(0,0,0,0.85)',
        blur: 6,
        offsetX: 1.5,
        offsetY: 2.5,
      }),
    });
    return [primary];
  }

  if (effect === 'neon-glow') {
    primary.set({
      scaleX: fitScale,
      scaleY: fitScale,
      shadow: new Shadow({
        color: accentHex,
        blur: 18,
        offsetX: 0,
        offsetY: 0,
      }),
    });
    return [primary];
  }

  if (effect === 'extrude-3d') {
    const backCopies = [4, 3, 2, 1].map(
      (step) =>
        new FabricText(label, {
          ...baseProps,
          left: left + step * 1.2,
          top: top + step * 1.2,
          scaleX: fitScale,
          scaleY: fitScale,
          fill: '#090512',
        })
    );
    primary.set({
      scaleX: fitScale,
      scaleY: fitScale,
      shadow: new Shadow({
        color: 'rgba(0,0,0,0.8)',
        blur: 8,
        offsetX: 5,
        offsetY: 5,
      }),
    });
    return [...backCopies, primary];
  }

  primary.set({ scaleX: fitScale, scaleY: fitScale });
  return [primary];
}

export const PosterCanvasStage = forwardRef<
  PosterCanvasStageHandle,
  PosterCanvasStageProps
>(
  (
    {
      doc: rawDoc,
      tournament,
      posterRows,
      mvpRows,
      selectedBlockId,
      previewMode,
      onSelectBlock,
      onCommitBlocks,
    },
    ref
  ) => {
    const doc = useMemo(() => normalizeStudioDoc(rawDoc), [rawDoc]);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasElRef = useRef<HTMLCanvasElement | null>(null);
    const fabricRef = useRef<Canvas | null>(null);
    const imageCacheRef = useRef<Map<string, HTMLImageElement | null>>(new Map());
    const [box, setBox] = useState({ width: 340, height: 240 });
    const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({
      x: false,
      y: false,
    });

    const latestPropsRef = useRef({
      doc,
      selectedBlockId,
      previewMode,
      onSelectBlock,
      onCommitBlocks,
    });
    latestPropsRef.current = {
      doc,
      selectedBlockId,
      previewMode,
      onSelectBlock,
      onCommitBlocks,
    };

    const syncRenderVersionRef = useRef(0);
    const isSyncingRef = useRef(false);
    const suppressSelectionEventRef = useRef(false);
    const backdropTransformRef = useRef<{
      key: string;
      left: number;
      top: number;
      scaleX: number;
      scaleY: number;
      angle: number;
    } | null>(null);

    const dims = STUDIO_CANVAS_DIMS[doc.aspectRatio] ?? STUDIO_CANVAS_DIMS['1:1'];
    const scale = Math.max(
      0.14,
      Math.min(
        1,
        (box.width - 16) / dims.width,
        (box.height - 12) / dims.height
      )
    );
    const cssWidth = Math.max(120, Math.round(dims.width * scale));
    const cssHeight = Math.max(120, Math.round(dims.height * scale));

    const loadCachedImage = async (src: string): Promise<HTMLImageElement | null> => {
      if (!src) return null;
      const existing = imageCacheRef.current.get(src);
      if (existing) {
        return existing;
      }
      const loaded = await loadStudioImage(src);
      if (loaded) {
        imageCacheRef.current.set(src, loaded);
      }
      return loaded;
    };

    // Imperative 100% Offline High-Res PNG Export via native Fabric Canvas
    useImperativeHandle(
      ref,
      () => ({
        exportPng: async () => {
          const canvas = fabricRef.current;
          if (!canvas) {
            throw new Error('Canvas not initialized');
          }
          await preloadBlockFonts(latestPropsRef.current.doc.blocks);
          const prevActive = canvas.getActiveObject();
          suppressSelectionEventRef.current = true;
          canvas.discardActiveObject();
          canvas.renderAll();

          const dataUrl = canvas.toDataURL({
            format: 'png',
            multiplier: 2,
          });

          if (prevActive && latestPropsRef.current.previewMode === 'edit') {
            canvas.setActiveObject(prevActive);
            canvas.requestRenderAll();
          }
          suppressSelectionEventRef.current = false;
          if (!dataUrl || dataUrl === 'data:,') {
            throw new Error('Empty canvas PNG');
          }
          return dataUrl;
        },
      }),
      []
    );

    // Measure responsive stage container
    useEffect(() => {
      const el = containerRef.current;
      if (!el || typeof ResizeObserver === 'undefined') return;
      const measure = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (w > 0 && h > 0) setBox({ width: w, height: h });
      };
      measure();
      const obs = new ResizeObserver(measure);
      obs.observe(el);
      return () => obs.disconnect();
    }, [doc.aspectRatio]);

    // Initialize Fabric.js Canvas once + attach native gizmo & snap guide listeners
    useEffect(() => {
      const el = canvasElRef.current;
      if (!el) return;

      const canvas = new Canvas(el, {
        width: dims.width,
        height: dims.height,
        backgroundColor: '#0b0616',
        preserveObjectStacking: true,
        selection: true,
        stopContextMenu: true,
        enableRetinaScaling: true,
      });
      fabricRef.current = canvas;

      const handleSelection = (opt: { selected?: FabricObject[] }) => {
        if (suppressSelectionEventRef.current || isSyncingRef.current) return;
        const target = opt.selected?.[0] as TaggedFabricObject | undefined;
        if (target?.__tournyId) {
          latestPropsRef.current.onSelectBlock(target.__tournyId);
        }
      };

      const handleSelectionCleared = () => {
        if (suppressSelectionEventRef.current || isSyncingRef.current) return;
        latestPropsRef.current.onSelectBlock(null);
      };

      const handleObjectMoving = (opt: { target?: FabricObject }) => {
        const target = opt.target as TaggedFabricObject | undefined;
        if (!target || !target.__tournyId || target.__tournyId === BACKDROP_LAYER_ID) {
          return;
        }
        const curDims =
          STUDIO_CANVAS_DIMS[latestPropsRef.current.doc.aspectRatio] ??
          STUDIO_CANVAS_DIMS['1:1'];
        const center = target.getCenterPoint();
        let nextCx = center.x;
        let nextCy = center.y;
        let snappedX = false;
        let snappedY = false;

        if (Math.abs(center.x - curDims.width / 2) <= 10) {
          nextCx = curDims.width / 2;
          snappedX = true;
        }
        if (Math.abs(center.y - curDims.height / 2) <= 10) {
          nextCy = curDims.height / 2;
          snappedY = true;
        }
        if (snappedX || snappedY) {
          target.setPositionByOrigin(new Point(nextCx, nextCy), 'center', 'center');
        }
        setSnapGuides({ x: snappedX, y: snappedY });
      };

      const handleObjectModified = (opt: { target?: FabricObject }) => {
        setSnapGuides({ x: false, y: false });
        if (isSyncingRef.current) return;
        const target = opt.target as TaggedFabricObject | undefined;
        const blockId = target?.__tournyId;
        const meta = target?.__tournyMeta;
        if (!target || !blockId || !meta) {
          return;
        }
        if (blockId === BACKDROP_LAYER_ID) {
          if (backdropTransformRef.current) {
            backdropTransformRef.current = {
              ...backdropTransformRef.current,
              left: target.left ?? backdropTransformRef.current.left,
              top: target.top ?? backdropTransformRef.current.top,
              scaleX: target.scaleX ?? backdropTransformRef.current.scaleX,
              scaleY: target.scaleY ?? backdropTransformRef.current.scaleY,
              angle: target.angle ?? 0,
            };
          }
          return;
        }

        const curDoc = latestPropsRef.current.doc;
        const curDims =
          STUDIO_CANVAS_DIMS[curDoc.aspectRatio] ?? STUDIO_CANVAS_DIMS['1:1'];
        const center = target.getCenterPoint();

        let newW = meta.origW;
        let newH = meta.origH;
        if (meta.kind === 'data_bitmap' && meta.bitmapScale) {
          newW = Math.max(
            40,
            Math.min(
              curDims.width,
              Math.round(meta.origW * (target.scaleX ?? 1) * meta.bitmapScale)
            )
          );
          newH = Math.max(
            24,
            Math.min(
              curDims.height,
              Math.round(meta.origH * (target.scaleY ?? 1) * meta.bitmapScale)
            )
          );
        } else {
          newW = Math.max(
            36,
            Math.min(curDims.width, Math.round(target.getScaledWidth()))
          );
          newH = Math.max(
            24,
            Math.min(curDims.height, Math.round(target.getScaledHeight()))
          );
        }

        const newX = Math.max(
          -Math.round(newW * 0.4),
          Math.min(curDims.width - 24, Math.round(center.x - newW / 2))
        );
        const newY = Math.max(
          -Math.round(newH * 0.4),
          Math.min(curDims.height - 24, Math.round(center.y - newH / 2))
        );
        const rawAngle = ((target.angle ?? 0) % 360 + 360) % 360;
        const normalizedAngle = rawAngle > 180 ? rawAngle - 360 : rawAngle;
        const newRotation = Math.round(normalizedAngle);

        const nextBlocks = curDoc.blocks.map((b) =>
          b.id === blockId
            ? {
                ...b,
                x: newX,
                y: newY,
                width: newW,
                height: newH,
                rotationDeg: newRotation,
              }
            : b
        );
        latestPropsRef.current.onCommitBlocks(nextBlocks, true);
      };

      const clearGuides = () => setSnapGuides({ x: false, y: false });

      canvas.on('selection:created', handleSelection);
      canvas.on('selection:updated', handleSelection);
      canvas.on('selection:cleared', handleSelectionCleared);
      canvas.on('object:moving', handleObjectMoving);
      canvas.on('object:modified', handleObjectModified);
      canvas.on('mouse:up', clearGuides);

      return () => {
        canvas.off('selection:created', handleSelection);
        canvas.off('selection:updated', handleSelection);
        canvas.off('selection:cleared', handleSelectionCleared);
        canvas.off('object:moving', handleObjectMoving);
        canvas.off('object:modified', handleObjectModified);
        canvas.off('mouse:up', clearGuides);
        void canvas.dispose();
        fabricRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Keep internal logical dimensions & CSS scaling synchronized cleanly
    useEffect(() => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      if (canvas.width !== dims.width || canvas.height !== dims.height) {
        canvas.setDimensions({ width: dims.width, height: dims.height });
      }
      canvas.setDimensions(
        { width: `${cssWidth}px`, height: `${cssHeight}px` },
        { cssOnly: true }
      );
      canvas.calcOffset();
      canvas.requestRenderAll();
    }, [dims.width, dims.height, cssWidth, cssHeight]);

    // Sync active selection when selectedBlockId changes externally from React UI
    useEffect(() => {
      const canvas = fabricRef.current;
      if (!canvas || isSyncingRef.current) return;
      if (previewMode !== 'edit') {
        suppressSelectionEventRef.current = true;
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        suppressSelectionEventRef.current = false;
        return;
      }

      const active = canvas.getActiveObject() as TaggedFabricObject | undefined;
      if (active?.__tournyId === selectedBlockId) return;

      suppressSelectionEventRef.current = true;
      if (!selectedBlockId) {
        canvas.discardActiveObject();
      } else {
        const match = (canvas.getObjects() as TaggedFabricObject[]).find(
          (o) => o.__tournyId === selectedBlockId
        );
        if (match) {
          canvas.setActiveObject(match);
        }
      }
      canvas.requestRenderAll();
      suppressSelectionEventRef.current = false;
    }, [selectedBlockId, previewMode]);

    // Rebuild Fabric object stack cleanly whenever doc, teams, rows, or backdrops update
    useEffect(() => {
      const canvas = fabricRef.current;
      if (!canvas) return;
      const version = ++syncRenderVersionRef.current;

      const syncAllLayers = async () => {
        await preloadBlockFonts(doc.blocks);
        if (version !== syncRenderVersionRef.current || !fabricRef.current) return;

        const { poster } = tournament;
        const activeBackdropKey =
          poster.backdropId !== undefined ? poster.backdropId : poster.theme;
        const builtInBd = findBuiltInStudioBackdrop(activeBackdropKey);
        const presetBd =
          !builtInBd && activeBackdropKey
            ? findBackdropPresetById(activeBackdropKey)
            : undefined;

        const bgUrl = poster.customBgDataUrl
          ? resolveImageSrcForExport(poster.customBgDataUrl)
          : builtInBd
            ? builtInBd.dataUrl
            : presetBd
              ? getBackdropDataUrl(presetBd)
              : '';

        const crestSrc = resolvePosterLogoSrc(poster.posterLogoDataUrl) || '';

        const teamLogoMap = new Map<string, HTMLImageElement>();
        const imageLayerUrlMap = new Map<string, HTMLImageElement>();
        const skillIconMap = new Map<string, HTMLImageElement>();
        const skillUrls = collectSpotlightSkillUrls(
          doc.blocks,
          tournament,
          posterRows,
          mvpRows
        );

        const imageLayerSrcs: Array<{ id: string; src: string }> = [];
        for (const blk of doc.blocks) {
          if (blk.type === 'image_layer') {
            let src = blk.imageDataUrl || '';
            if (blk.imageSource === 'team_logo' && blk.teamId) {
              const teamMatch = tournament.teams.find((t) => t.id === blk.teamId);
              if (teamMatch?.logoDataUrl) src = teamMatch.logoDataUrl;
            }
            if (src) {
              imageLayerSrcs.push({
                id: blk.id,
                src: resolveImageSrcForExport(src),
              });
            }
          }
        }

        const [bgImg, crestImg] = await Promise.all([
          bgUrl ? loadCachedImage(bgUrl) : Promise.resolve(null),
          crestSrc ? loadCachedImage(crestSrc) : Promise.resolve(null),
          ...tournament.teams.map(async (t) => {
            if (!t.logoDataUrl) return;
            const loaded = await loadCachedImage(t.logoDataUrl);
            if (loaded) teamLogoMap.set(t.id, loaded);
          }),
          ...imageLayerSrcs.map(async (entry) => {
            const loaded = await loadCachedImage(entry.src);
            if (loaded) imageLayerUrlMap.set(entry.id, loaded);
          }),
          ...skillUrls.map(async (url) => {
            const loaded = await loadCachedImage(url);
            if (loaded) skillIconMap.set(url, loaded);
          }),
        ]);

        if (version !== syncRenderVersionRef.current || !fabricRef.current) return;

        isSyncingRef.current = true;
        suppressSelectionEventRef.current = true;
        canvas.clear();
        canvas.backgroundColor = '#0b0616';
        canvas.selection = previewMode === 'edit';

        const isEdit = previewMode === 'edit';
        const bdFilters = normalizeImageFilters(
          doc.backdropFilters,
          doc.backdropBrightness - 100
        );
        const bdLocked = doc.backdropLocked ?? true;

        // 1. Backdrop Layer (FabricImage or Fallback Gradient)
        if (bgImg) {
          const coverScale = Math.max(
            dims.width / Math.max(1, bgImg.width),
            dims.height / Math.max(1, bgImg.height)
          );
          const bdKey = `${bgUrl}|${dims.width}x${dims.height}`;
          if (backdropTransformRef.current?.key !== bdKey) {
            backdropTransformRef.current = {
              key: bdKey,
              left: dims.width / 2,
              top: dims.height / 2,
              scaleX: coverScale,
              scaleY: coverScale,
              angle: 0,
            };
          }
          const savedBd = backdropTransformRef.current;
          const bgObj = new FabricImage(bgImg, {
            left: savedBd.left,
            top: savedBd.top,
            originX: 'center',
            originY: 'center',
            scaleX: savedBd.scaleX,
            scaleY: savedBd.scaleY,
            angle: savedBd.angle,
          }) as unknown as TaggedFabricObject;

          const fImg = bgObj as unknown as FabricImage;
          fImg.filters = buildFabricFilterChain(bdFilters);
          applySafeFilters(fImg);

          bgObj.__tournyId = BACKDROP_LAYER_ID;
          bgObj.__tournyMeta = {
            kind: 'backdrop',
            origW: dims.width,
            origH: dims.height,
          };
          configureInteractiveChrome(bgObj, isEdit, bdLocked);
          canvas.add(bgObj);
        } else {
          const fallbackBg = new Rect({
            left: dims.width / 2,
            top: dims.height / 2,
            width: dims.width,
            height: dims.height,
            originX: 'center',
            originY: 'center',
            fill: new Gradient({
              type: 'linear',
              gradientUnits: 'percentage',
              coords: { x1: 0, y1: 0, x2: 1, y2: 1 },
              colorStops: [
                { offset: 0, color: '#0c0618' },
                { offset: 0.52, color: '#170d2b' },
                { offset: 1, color: '#07040c' },
              ],
            }),
          }) as unknown as TaggedFabricObject;
          fallbackBg.__tournyId = BACKDROP_LAYER_ID;
          fallbackBg.__tournyMeta = {
            kind: 'backdrop',
            origW: dims.width,
            origH: dims.height,
          };
          configureInteractiveChrome(fallbackBg, isEdit, true);
          canvas.add(fallbackBg);
        }

        // 2. Vignette Radial Overlay (Non-Interactive)
        const vAlpha = Math.max(0, Math.min(0.95, doc.backdropVignette / 100));
        if (vAlpha > 0) {
          const vignette = new Rect({
            left: dims.width / 2,
            top: dims.height / 2,
            width: dims.width,
            height: dims.height,
            originX: 'center',
            originY: 'center',
            selectable: false,
            evented: false,
            fill: new Gradient({
              type: 'radial',
              gradientUnits: 'pixels',
              coords: {
                x1: dims.width / 2,
                y1: dims.height * 0.42,
                r1: dims.width * 0.12,
                x2: dims.width / 2,
                y2: dims.height * 0.5,
                r2: Math.max(dims.width, dims.height) * 0.78,
              },
              colorStops: [
                { offset: 0, color: `rgba(6,4,14,${(vAlpha * 0.35).toFixed(2)})` },
                { offset: 0.62, color: `rgba(5,4,12,${(vAlpha * 0.68).toFixed(2)})` },
                {
                  offset: 1,
                  color: `rgba(3,2,8,${Math.min(0.96, vAlpha * 0.96).toFixed(2)})`,
                },
              ],
            }),
          });
          canvas.add(vignette);
        }

        // 3. Render Foreground Blocks in Layer Order
        for (const block of doc.blocks) {
          const centerX = block.x + block.width / 2;
          const centerY = block.y + block.height / 2;
          const angle = block.rotationDeg ?? 0;
          const locked = Boolean(block.locked);
          const accent = block.accentColor || '#f59e0b';

          if (block.type === 'image_layer') {
            const imgEl = imageLayerUrlMap.get(block.id);
            if (imgEl) {
              const scaleX = block.width / Math.max(1, imgEl.width);
              const scaleY = block.height / Math.max(1, imgEl.height);
              const fImg = new FabricImage(imgEl, {
                left: centerX,
                top: centerY,
                originX: 'center',
                originY: 'center',
                scaleX,
                scaleY,
                angle,
                opacity: Math.max(0.05, Math.min(1, block.bgOpacity / 100)),
              });
              const layerFilters = normalizeImageFilters(block.imageFilters);
              fImg.filters = buildFabricFilterChain(layerFilters);
              applySafeFilters(fImg);

              const tagged = fImg as unknown as TaggedFabricObject;
              tagged.__tournyId = block.id;
              tagged.__tournyMeta = {
                kind: 'image_layer',
                origW: block.width,
                origH: block.height,
              };
              configureInteractiveChrome(fImg, isEdit, locked);
              canvas.add(fImg);
            } else {
              const placeholder = new Rect({
                left: centerX,
                top: centerY,
                width: block.width,
                height: block.height,
                originX: 'center',
                originY: 'center',
                angle,
                fill: 'rgba(181,148,255,0.12)',
                stroke: accent,
                strokeWidth: 2,
                rx: 10,
                ry: 10,
              }) as unknown as TaggedFabricObject;
              placeholder.__tournyId = block.id;
              placeholder.__tournyMeta = {
                kind: 'image_layer',
                origW: block.width,
                origH: block.height,
              };
              configureInteractiveChrome(placeholder, isEdit, locked);
              canvas.add(placeholder);
            }
            continue;
          }

          if (
            block.type === 'event_title' ||
            block.type === 'week_subtitle' ||
            block.type === 'organizer_crest' ||
            block.type === 'custom_text'
          ) {
            const children: FabricObject[] = [];
            if (block.bgOpacity > 0) {
              children.push(
                createSkewedBarPolygon(
                  block.width,
                  block.height,
                  block.skewDeg,
                  hexToRgba(block.bgColor, block.bgOpacity),
                  hexToRgba(accent, 50),
                  1.5
                )
              );
            } else {
              // Transparent hit-area so empty transparent titles drag smoothly across full bounds
              children.push(
                new Rect({
                  left: 0,
                  top: 0,
                  width: block.width,
                  height: block.height,
                  originX: 'center',
                  originY: 'center',
                  fill: 'rgba(0,0,0,0.001)',
                })
              );
            }

            const effect: PosterTextEffect = block.textEffect ?? 'drop-shadow';
            const baseFontSz =
              block.fontSize ??
              (block.type === 'event_title'
                ? 48
                : block.type === 'custom_text'
                  ? 34
                  : 22);
            const fittedFontSz = Math.min(
              baseFontSz,
              Math.max(12, Math.floor(block.height * 0.72))
            );

            const textVal =
              block.type === 'organizer_crest'
                ? (
                    block.text?.trim() ||
                    poster.organizer?.trim() ||
                    tournament.name
                  ).toUpperCase()
                : block.type === 'event_title'
                  ? (block.text || poster.title || tournament.name).toUpperCase()
                  : block.type === 'week_subtitle'
                    ? (block.text || poster.subtitle || tournament.stage).toUpperCase()
                    : block.text || 'LIVE MATCHDAY';

            if (block.type === 'organizer_crest' && crestImg) {
              const targetCrestSz = Math.min(
                block.height * 0.88,
                block.width * 0.45,
                Math.max(16, block.logoSize ?? 32)
              );
              const imgRatio = crestImg.width / Math.max(1, crestImg.height);
              const drawW =
                block.logoFit === 'cover'
                  ? targetCrestSz
                  : imgRatio >= 1
                    ? targetCrestSz
                    : targetCrestSz * imgRatio;
              const drawH =
                block.logoFit === 'cover'
                  ? targetCrestSz
                  : imgRatio >= 1
                    ? targetCrestSz / imgRatio
                    : targetCrestSz;

              const gap = 12;
              const availTextW = Math.max(40, block.width - targetCrestSz - 36);
              const probe = new FabricText(textVal, {
                fontFamily: `"${block.fontFamily}", "Rajdhani", sans-serif`,
                fontWeight: 700,
                fontSize: fittedFontSz,
              });
              const clampedTextW = Math.min(probe.width ?? 100, availTextW);
              const totalPairW = targetCrestSz + gap + clampedTextW;
              const pairStartX = -totalPairW / 2;

              const crestFabric = new FabricImage(crestImg, {
                left: pairStartX + targetCrestSz / 2,
                top: 0,
                originX: 'center',
                originY: 'center',
                scaleX: drawW / Math.max(1, crestImg.width),
                scaleY: drawH / Math.max(1, crestImg.height),
              });
              children.push(crestFabric);

              children.push(
                ...buildStyledFabricTextNodes(textVal, {
                  left: pairStartX + targetCrestSz + gap + clampedTextW / 2,
                  top: 0,
                  fontFamily: block.fontFamily,
                  fontSize: fittedFontSz,
                  fillHex: block.textColor,
                  accentHex: accent,
                  effect,
                  maxWidth: availTextW,
                })
              );
            } else {
              children.push(
                ...buildStyledFabricTextNodes(textVal, {
                  left: 0,
                  top: 0,
                  fontFamily: block.fontFamily,
                  fontSize: fittedFontSz,
                  fillHex: block.textColor,
                  accentHex: accent,
                  effect,
                  maxWidth: Math.max(40, block.width - 28),
                })
              );
            }

            const group = new Group(children, {
              left: centerX,
              top: centerY,
              originX: 'center',
              originY: 'center',
              angle,
              subTargetCheck: false,
              interactive: false,
            }) as unknown as TaggedFabricObject;

            group.__tournyId = block.id;
            group.__tournyMeta = {
              kind: 'text_group',
              origW: block.width,
              origH: block.height,
            };
            configureInteractiveChrome(group, isEdit, locked);
            canvas.add(group);
            continue;
          }

          // Data Blocks: standings_table, slot_grid, mvp_cards -> Crisp 2x Bitmap FabricImage
          const renderScale = 2;
          const offscreenCanvas = renderDataBlockToOffscreenCanvas(
            block,
            renderScale,
            {
              tournament,
              posterRows,
              mvpRows,
              teamLogoMap,
              skillIconMap,
              crestImg,
            }
          );

          const bitmapObj = new FabricImage(offscreenCanvas, {
            left: centerX,
            top: centerY,
            originX: 'center',
            originY: 'center',
            scaleX: 1 / renderScale,
            scaleY: 1 / renderScale,
            angle,
          }) as unknown as TaggedFabricObject;

          bitmapObj.__tournyId = block.id;
          bitmapObj.__tournyMeta = {
            kind: 'data_bitmap',
            origW: block.width,
            origH: block.height,
            bitmapScale: renderScale,
          };
          configureInteractiveChrome(bitmapObj, isEdit, locked);
          canvas.add(bitmapObj);
        }

        // Restore active selection cleanly
        if (isEdit && latestPropsRef.current.selectedBlockId) {
          const targetObj = (canvas.getObjects() as TaggedFabricObject[]).find(
            (o) => o.__tournyId === latestPropsRef.current.selectedBlockId
          );
          if (targetObj) {
            canvas.setActiveObject(targetObj);
          }
        }

        canvas.renderAll();
        isSyncingRef.current = false;
        suppressSelectionEventRef.current = false;
      };

      void syncAllLayers();
    }, [doc, tournament, posterRows, mvpRows, previewMode, dims.width, dims.height]);

    // Mobile two-finger pinch-to-scale & two-finger rotate for the active Fabric object
    const pinchRef = useRef<{
      active: boolean;
      startDist: number;
      startAngle: number;
      initScaleX: number;
      initScaleY: number;
      initRotation: number;
      target: TaggedFabricObject | null;
    } | null>(null);

    const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length !== 2 || previewMode !== 'edit') return;
      const canvas = fabricRef.current;
      if (!canvas) return;
      const activeObj = canvas.getActiveObject() as TaggedFabricObject | undefined;
      if (!activeObj || activeObj.lockScalingX) return;

      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const ang =
        (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) /
        Math.PI;

      pinchRef.current = {
        active: true,
        startDist: Math.max(10, dist),
        startAngle: ang,
        initScaleX: activeObj.scaleX ?? 1,
        initScaleY: activeObj.scaleY ?? 1,
        initRotation: activeObj.angle ?? 0,
        target: activeObj,
      };
    };

    const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
      const pinch = pinchRef.current;
      const canvas = fabricRef.current;
      if (!pinch?.active || !pinch.target || !canvas || e.touches.length !== 2) {
        return;
      }
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const ang =
        (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) /
        Math.PI;

      const ratio = Math.max(0.25, Math.min(4, dist / pinch.startDist));
      const deltaAng = ang - pinch.startAngle;

      pinch.target.set({
        scaleX: pinch.initScaleX * ratio,
        scaleY: pinch.initScaleY * ratio,
        angle: pinch.initRotation + deltaAng,
      });
      pinch.target.setCoords();
      canvas.requestRenderAll();
    };

    const handleTouchEnd = () => {
      const pinch = pinchRef.current;
      const canvas = fabricRef.current;
      if (pinch?.active && pinch.target && canvas) {
        pinchRef.current = null;
        canvas.fire('object:modified', { target: pinch.target });
      }
    };

    return (
      <div
        ref={containerRef}
        data-poster-preserve="true"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="relative flex flex-1 min-h-0 w-full items-center justify-center overflow-hidden bg-[#06030b] select-none touch-none"
      >
        <div
          style={{
            width: `${cssWidth}px`,
            height: `${cssHeight}px`,
          }}
          className="relative shrink-0 shadow-[0_12px_40px_rgba(0,0,0,0.75)] ring-1 ring-white/15"
        >
          <div className="absolute inset-0">
            <canvas ref={canvasElRef} />
          </div>

          {/* Smart Center-Snap Guides Overlay (non-exporting visual cues) */}
          {previewMode === 'edit' && snapGuides.x && (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 z-30 w-[2px] -translate-x-1/2 bg-cyan-400 shadow-[0_0_12px_#22d3ee]" />
          )}
          {previewMode === 'edit' && snapGuides.y && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 h-[2px] -translate-y-1/2 bg-cyan-400 shadow-[0_0_12px_#22d3ee]" />
          )}
        </div>
      </div>
    );
  }
);

PosterCanvasStage.displayName = 'PosterCanvasStage';
