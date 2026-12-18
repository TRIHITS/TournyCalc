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
import { resolvePosterLogoSrc } from './imageUtils';
import {
  computeBooyahTeamSpotlight,
  findPlayerLoadoutInTeam,
  getFfSkillImageUrl,
} from '../data/ffSkills';
import { calculateStandings } from './scoring';
import {
  findBuiltInStudioBackdrop,
  getSlotGridConfig,
  hexToRgba,
  normalizeImageFilters,
  normalizeStudioDoc,
  STUDIO_CANVAS_DIMS,
} from './posterStudioTemplates';

function loadRawImage(
  src: string,
  useCors: boolean
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';
    img.onload = () => (img.naturalWidth > 0 ? resolve(img) : resolve(null));
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function loadStudioImage(
  src: string
): Promise<HTMLImageElement | null> {
  if (!src) return null;
  if (
    src.startsWith('data:') ||
    src.startsWith('blob:') ||
    src.startsWith('/') ||
    src.startsWith('./') ||
    src.startsWith('../')
  ) {
    return loadRawImage(src, false);
  }
  const direct = await loadRawImage(src, true);
  if (direct) return direct;
  const proxied = resolveImageSrcForExport(src);
  if (proxied && proxied !== src) {
    return loadRawImage(proxied, false);
  }
  return null;
}

function buildCanvasFilterCss(
  filters: PosterImageFilters,
  exportScale = 1
): string {
  const parts: string[] = [];
  if (filters.brightness !== 0) {
    parts.push(`brightness(${Math.max(0, 100 + filters.brightness)}%)`);
  }
  if (filters.contrast !== 0) {
    parts.push(`contrast(${Math.max(0, 100 + filters.contrast)}%)`);
  }
  if (filters.saturation !== 0) {
    parts.push(`saturate(${Math.max(0, 100 + filters.saturation)}%)`);
  }
  if (filters.blur > 0) {
    const blurPx = ((filters.blur / 100) * 18 * exportScale).toFixed(1);
    parts.push(`blur(${blurPx}px)`);
  }
  if (filters.sepia) {
    parts.push('sepia(80%)');
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function parseHexColorRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return [255, 255, 255];
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 255,
    Number.isFinite(g) ? g : 255,
    Number.isFinite(b) ? b : 255,
  ];
}

function createColorKeyedCanvas(
  img: HTMLImageElement,
  w: number,
  h: number,
  keyHex: string,
  distancePct: number
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(w));
  off.height = Math.max(1, Math.round(h));
  const octx = off.getContext('2d');
  if (!octx) return off;
  octx.drawImage(img, 0, 0, off.width, off.height);
  try {
    const imgData = octx.getImageData(0, 0, off.width, off.height);
    const d = imgData.data;
    const [kr, kg, kb] = parseHexColorRgb(keyHex);
    const maxDist = (Math.max(1, Math.min(60, distancePct)) / 100) * 442;
    for (let i = 0; i < d.length; i += 4) {
      const dr = d[i] - kr;
      const dg = d[i + 1] - kg;
      const db = d[i + 2] - kb;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist <= maxDist) {
        d[i + 3] = 0;
      }
    }
    octx.putImageData(imgData, 0, 0);
  } catch {
    // Ignore tainted canvas getImageData errors
  }
  return off;
}

const loadImage = loadStudioImage;

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number
) {
  const imgRatio = img.width / Math.max(1, img.height);
  const canvasRatio = width / Math.max(1, height);
  let drawW = width;
  let drawH = height;
  let offsetX = 0;
  let offsetY = 0;
  if (imgRatio > canvasRatio) {
    drawH = height;
    drawW = height * imgRatio;
    offsetX = (width - drawW) / 2;
  } else {
    drawW = width;
    drawH = width / imgRatio;
    offsetY = (height - drawH) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawCoverImageInBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = boxW / Math.max(1, boxH);
  let drawW = boxW;
  let drawH = boxH;
  if (imgRatio > boxRatio) {
    drawH = boxH;
    drawW = boxH * imgRatio;
  } else {
    drawW = boxW;
    drawH = boxW / imgRatio;
  }
  ctx.drawImage(
    img,
    boxX + (boxW - drawW) / 2,
    boxY + (boxH - drawH) / 2,
    drawW,
    drawH
  );
}

function drawContainImageInBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const scale = Math.min(
    boxW / Math.max(1, img.width),
    boxH / Math.max(1, img.height)
  );
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  ctx.drawImage(
    img,
    boxX + (boxW - drawW) / 2,
    boxY + (boxH - drawH) / 2,
    drawW,
    drawH
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawSkewedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skewDeg: number,
  radius = 6
) {
  if (Math.abs(skewDeg) < 0.5) {
    drawRoundedRect(ctx, x, y, w, h, radius);
    return;
  }
  const offset = Math.tan((-skewDeg * Math.PI) / 180) * (h * 0.5);
  const inset = Math.min(Math.abs(offset), w * 0.14);
  const dx = skewDeg < 0 ? inset : -inset;
  ctx.beginPath();
  ctx.moveTo(x + dx, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - dx, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function fontSpec(
  fontFamily: string,
  sizePx: number,
  weight = 700
): string {
  return `${weight} ${Math.round(sizePx)}px "${fontFamily}", "Rajdhani", sans-serif`;
}

function drawStyledText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number | undefined,
  fontSizePx: number,
  fillHex: string,
  effect: PosterTextEffect = 'drop-shadow',
  accentHex = '#f59e0b',
  s = 1
) {
  ctx.save();
  if (effect === 'drop-shadow') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 10 * s;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4 * s;
    ctx.fillStyle = fillHex;
    ctx.fillText(text, x, y, maxWidth);
    ctx.restore();
    return;
  }

  if (effect === 'comic-stroke') {
    const strokePx = Math.max(1.5, Math.min(4.5 * s, fontSizePx * 0.085));
    // Hard offset shadow first
    ctx.fillStyle = '#000000';
    ctx.fillText(text, x + 2.5 * s, y + 2.5 * s, maxWidth);
    // Stroke outline
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = strokePx;
    ctx.strokeText(text, x, y, maxWidth);
    ctx.fillStyle = fillHex;
    ctx.fillText(text, x, y, maxWidth);
    ctx.restore();
    return;
  }

  if (effect === 'gold-metallic') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 6 * s;
    ctx.shadowOffsetX = 1.5 * s;
    ctx.shadowOffsetY = 2.5 * s;
    const grad = ctx.createLinearGradient(
      0,
      y - fontSizePx * 0.55,
      0,
      y + fontSizePx * 0.55
    );
    grad.addColorStop(0, '#fff7cc');
    grad.addColorStop(0.45, '#fbbf24');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.fillText(text, x, y, maxWidth);
    ctx.restore();
    return;
  }

  if (effect === 'neon-glow') {
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 14 * s;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = fillHex;
    ctx.fillText(text, x, y, maxWidth);
    // Double pass for punchy neon core
    ctx.shadowBlur = 6 * s;
    ctx.fillText(text, x, y, maxWidth);
    ctx.restore();
    return;
  }

  if (effect === 'extrude-3d') {
    ctx.fillStyle = '#090512';
    for (let step = 5; step >= 1; step--) {
      ctx.fillText(text, x + step * 1.1 * s, y + step * 1.1 * s, maxWidth);
    }
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 8 * s;
    ctx.shadowOffsetX = 5 * s;
    ctx.shadowOffsetY = 5 * s;
    ctx.fillStyle = fillHex;
    ctx.fillText(text, x, y, maxWidth);
    ctx.restore();
    return;
  }

  // flat
  ctx.fillStyle = fillHex;
  ctx.fillText(text, x, y, maxWidth);
  ctx.restore();
}

export async function preloadBlockFonts(
  blocks: PosterCanvasBlock[]
): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const fontWaitMs =
    typeof navigator !== 'undefined' && navigator.onLine === false ? 400 : 2000;
  const families = Array.from(new Set(blocks.map((b) => b.fontFamily).filter(Boolean)));
  await Promise.race([
    (async () => {
      await Promise.allSettled(
        families.flatMap((fam) => [
          document.fonts.load(`400 28px "${fam}"`),
          document.fonts.load(`700 28px "${fam}"`),
          document.fonts.load(`800 28px "${fam}"`),
        ])
      );
      await document.fonts.ready;
    })(),
    new Promise<void>((resolve) => window.setTimeout(resolve, fontWaitMs)),
  ]);
}

export function collectSpotlightSkillUrls(
  blocks: PosterCanvasBlock[],
  tournament: Tournament,
  posterRows: PosterStandingRow[],
  mvpRows: PlayerMvpStanding[]
): string[] {
  const urls = new Set<string>();
  for (const blk of blocks) {
    if (blk.type === 'mvp_showcase') {
      const mvpTarget = blk.teamId
        ? mvpRows.find((m) => m.team.id === blk.teamId) ?? mvpRows[0]
        : mvpRows[0];
      const fallbackTeam = blk.teamId
        ? tournament.teams.find((t) => t.id === blk.teamId) ?? tournament.teams[0]
        : posterRows[0]?.team ?? tournament.teams[0];
      const team = mvpTarget?.team ?? fallbackTeam;
      const playerName =
        mvpTarget?.playerName ??
        team?.players?.find((p) => p.trim().length > 0)?.trim() ??
        'Player 1';
      const loadout = findPlayerLoadoutInTeam(team, playerName);
      const actUrl = getFfSkillImageUrl(loadout.activeSkill);
      if (actUrl) urls.add(actUrl);
      for (const ps of loadout.passiveSkills) {
        const psUrl = getFfSkillImageUrl(ps);
        if (psUrl) urls.add(psUrl);
      }
      const petUrl = getFfSkillImageUrl(loadout.pet);
      if (petUrl) urls.add(petUrl);
      const loadoutUrl = getFfSkillImageUrl(loadout.loadout);
      if (loadoutUrl) urls.add(loadoutUrl);
      continue;
    }

    if (blk.type !== 'booyah_spotlight') continue;
    const spotlight = computeBooyahTeamSpotlight(
      tournament,
      posterRows,
      mvpRows,
      blk.teamId
    );
    for (const p of spotlight.players) {
      const actUrl = getFfSkillImageUrl(p.loadout.activeSkill);
      if (actUrl) urls.add(actUrl);
      for (const ps of p.loadout.passiveSkills) {
        const psUrl = getFfSkillImageUrl(ps);
        if (psUrl) urls.add(psUrl);
      }
      const petUrl = getFfSkillImageUrl(p.loadout.pet);
      if (petUrl) urls.add(petUrl);
      const loadoutUrl = getFfSkillImageUrl(p.loadout.loadout);
      if (loadoutUrl) urls.add(loadoutUrl);
    }
  }
  return Array.from(urls);
}

export function renderDataBlockToOffscreenCanvas(
  block: PosterCanvasBlock,
  s: number,
  data: {
    tournament: Tournament;
    posterRows: PosterStandingRow[];
    mvpRows: PlayerMvpStanding[];
    teamLogoMap: Map<string, HTMLImageElement>;
    skillIconMap?: Map<string, HTMLImageElement>;
    crestImg: HTMLImageElement | null;
  }
): HTMLCanvasElement {
  const padBleed = Math.ceil(6 * s);
  const wPx = Math.max(16, Math.ceil(block.width * s)) + padBleed * 2;
  const hPx = Math.max(16, Math.ceil(block.height * s)) + padBleed * 2;
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    renderBlockOnCanvas(
      ctx,
      {
        ...block,
        x: padBleed / s,
        y: padBleed / s,
      },
      s,
      data
    );
  }
  return canvas;
}

export async function renderCustomPosterStudioPng(
  rawDoc: CustomPosterStudioDoc,
  tournament: Tournament,
  posterRows: PosterStandingRow[],
  mvpRows: PlayerMvpStanding[]
): Promise<string> {
  const doc = normalizeStudioDoc(rawDoc);
  await preloadBlockFonts(doc.blocks);

  const dims = STUDIO_CANVAS_DIMS[doc.aspectRatio];
  const s = dims.exportScale;
  const width = Math.round(dims.width * s);
  const height = Math.round(dims.height * s);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const { poster } = tournament;
  const activeBackdropKey =
    poster.backdropId !== undefined ? poster.backdropId : poster.theme;
  const builtInBd = findBuiltInStudioBackdrop(activeBackdropKey);
  const presetBd =
    !builtInBd && activeBackdropKey
      ? findBackdropPresetById(activeBackdropKey)
      : undefined;

  const bgSrc = poster.customBgDataUrl
    ? resolveImageSrcForExport(poster.customBgDataUrl)
    : builtInBd
      ? builtInBd.dataUrl
      : presetBd
        ? getBackdropDataUrl(presetBd)
        : '';

  const crestSrc = resolvePosterLogoSrc(poster.posterLogoDataUrl) || '';

  const teamLogoMap = new Map<string, HTMLImageElement>();
  const imageLayerMap = new Map<string, HTMLImageElement>();

  const imageLayerEntries: Array<{ id: string; src: string }> = [];
  for (const blk of doc.blocks) {
    if (blk.type === 'image_layer') {
      let src = blk.imageDataUrl || '';
      if (blk.imageSource === 'team_logo' && blk.teamId) {
        const teamMatch = tournament.teams.find((t) => t.id === blk.teamId);
        if (teamMatch?.logoDataUrl) src = teamMatch.logoDataUrl;
      }
      if (src) {
        imageLayerEntries.push({
          id: blk.id,
          src: resolveImageSrcForExport(src),
        });
      }
    }
  }

  const skillIconMap = new Map<string, HTMLImageElement>();
  const skillUrls = collectSpotlightSkillUrls(
    doc.blocks,
    tournament,
    posterRows,
    mvpRows
  );

  const [bgImg, crestImg] = await Promise.all([
    bgSrc ? loadImage(bgSrc) : Promise.resolve(null),
    crestSrc ? loadImage(crestSrc) : Promise.resolve(null),
    ...tournament.teams.map(async (t) => {
      if (!t.logoDataUrl) return;
      const img = await loadImage(t.logoDataUrl);
      if (img) teamLogoMap.set(t.id, img);
    }),
    ...imageLayerEntries.map(async (entry) => {
      const img = await loadImage(entry.src);
      if (img) imageLayerMap.set(entry.id, img);
    }),
    ...skillUrls.map(async (url) => {
      const img = await loadImage(url);
      if (img) skillIconMap.set(url, img);
    }),
  ]);

  // 1. Backdrop + Full Backdrop Filters + Dark Vignette
  if (bgImg) {
    ctx.save();
    const bdFilters = normalizeImageFilters(
      doc.backdropFilters,
      doc.backdropBrightness - 100
    );
    ctx.filter = buildCanvasFilterCss(bdFilters, s);
    drawCoverImage(ctx, bgImg, width, height);
    ctx.restore();
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0c0618');
    grad.addColorStop(0.5, '#170d2b');
    grad.addColorStop(1, '#07040c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (doc.backdropVignette > 0) {
    const vAlpha = Math.max(0, Math.min(0.95, doc.backdropVignette / 100));
    const rad = ctx.createRadialGradient(
      width / 2,
      height * 0.42,
      width * 0.12,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.78
    );
    rad.addColorStop(0, `rgba(6, 4, 14, ${(vAlpha * 0.35).toFixed(2)})`);
    rad.addColorStop(0.6, `rgba(5, 4, 12, ${(vAlpha * 0.68).toFixed(2)})`);
    rad.addColorStop(1, `rgba(3, 2, 8, ${Math.min(0.96, vAlpha * 0.96).toFixed(2)})`);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Render each block at exportScale
  for (const block of doc.blocks) {
    renderBlockOnCanvas(ctx, block, s, {
      tournament,
      posterRows,
      mvpRows,
      teamLogoMap,
      imageLayerMap,
      skillIconMap,
      crestImg,
    });
  }

  return canvas.toDataURL('image/png');
}

function renderBlockOnCanvas(
  ctx: CanvasRenderingContext2D,
  block: PosterCanvasBlock,
  s: number,
  data: {
    tournament: Tournament;
    posterRows: PosterStandingRow[];
    mvpRows: PlayerMvpStanding[];
    teamLogoMap: Map<string, HTMLImageElement>;
    imageLayerMap?: Map<string, HTMLImageElement>;
    skillIconMap?: Map<string, HTMLImageElement>;
    crestImg: HTMLImageElement | null;
  }
) {
  const x = block.x * s;
  const y = block.y * s;
  const w = block.width * s;
  const h = block.height * s;
  const accent = block.accentColor || '#f59e0b';
  const effect: PosterTextEffect = block.textEffect ?? 'drop-shadow';
  const organizerText =
    block.text?.trim() ||
    data.tournament.poster.organizer?.trim() ||
    data.tournament.name;

  ctx.save();
  if (block.rotationDeg && Math.abs(block.rotationDeg) > 0.05) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.translate(cx, cy);
    ctx.rotate((block.rotationDeg * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  if (block.type === 'image_layer') {
    const imgEl = data.imageLayerMap?.get(block.id);
    if (imgEl) {
      const layerFilters = normalizeImageFilters(block.imageFilters);
      ctx.globalAlpha = Math.max(0.05, Math.min(1, block.bgOpacity / 100));
      ctx.filter = buildCanvasFilterCss(layerFilters, s);
      if (layerFilters.removeBg) {
        const keyed = createColorKeyedCanvas(
          imgEl,
          w,
          h,
          layerFilters.removeBgColor || '#ffffff',
          layerFilters.removeBgDistance
        );
        ctx.drawImage(keyed, x, y, w, h);
      } else {
        ctx.drawImage(imgEl, x, y, w, h);
      }
    }
    ctx.restore();
    return;
  }

  if (
    block.type === 'event_title' ||
    block.type === 'week_subtitle' ||
    block.type === 'organizer_crest' ||
    block.type === 'custom_text'
  ) {
    if (block.bgOpacity > 0) {
      drawSkewedRect(ctx, x, y, w, h, block.skewDeg, 10 * s);
      ctx.fillStyle = hexToRgba(block.bgColor, block.bgOpacity);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, 50);
      ctx.lineWidth = 1.5 * s;
      ctx.stroke();
    }

    const baseFontSize =
      (block.fontSize ??
        (block.type === 'event_title'
          ? 48
          : block.type === 'custom_text'
            ? 34
            : 22)) * s;

    ctx.textBaseline = 'middle';

    if (block.type === 'organizer_crest') {
      const label = organizerText.toUpperCase();
      const fitted = Math.min(baseFontSize, h * 0.62);
      ctx.font = fontSpec(block.fontFamily, fitted, 700);
      if (data.crestImg) {
        const logoSize = Math.min(
          h * 0.92,
          w * 0.45,
          Math.max(16, block.logoSize ?? 32) * s
        );
        const gap = 12 * s;
        const availTextW = Math.max(40 * s, w - logoSize - 36 * s);
        const textWidth = Math.min(ctx.measureText(label).width, availTextW);
        const startX = x + (w - (logoSize + gap + textWidth)) / 2;
        ctx.save();
        drawRoundedRect(
          ctx,
          startX,
          y + (h - logoSize) / 2,
          logoSize,
          logoSize,
          6 * s
        );
        ctx.clip();
        if (block.logoFit === 'cover') {
          drawCoverImageInBox(
            ctx,
            data.crestImg,
            startX,
            y + (h - logoSize) / 2,
            logoSize,
            logoSize
          );
        } else {
          drawContainImageInBox(
            ctx,
            data.crestImg,
            startX,
            y + (h - logoSize) / 2,
            logoSize,
            logoSize
          );
        }
        ctx.restore();
        ctx.textAlign = 'left';
        drawStyledText(
          ctx,
          label,
          startX + logoSize + gap,
          y + h / 2,
          availTextW,
          fitted,
          block.textColor,
          effect,
          accent,
          s
        );
      } else {
        ctx.textAlign = 'center';
        drawStyledText(
          ctx,
          label,
          x + w / 2,
          y + h / 2,
          Math.max(40 * s, w - 24 * s),
          fitted,
          block.textColor,
          effect,
          accent,
          s
        );
      }
    } else {
      const textValue =
        block.type === 'event_title'
          ? (block.text || data.tournament.poster.title || data.tournament.name).toUpperCase()
          : block.type === 'week_subtitle'
            ? (block.text || data.tournament.poster.subtitle || data.tournament.stage).toUpperCase()
            : block.text || 'LIVE MATCHDAY';
      const fitted = Math.min(baseFontSize, h * 0.82);
      ctx.font = fontSpec(block.fontFamily, fitted, 700);
      ctx.textAlign = 'center';
      drawStyledText(
        ctx,
        textValue,
        x + w / 2,
        y + h / 2,
        w - 20 * s,
        fitted,
        block.textColor,
        effect,
        accent,
        s
      );
    }

    ctx.restore();
    return;
  }

  if (block.type === 'standings_table') {
    const rows = data.posterRows.slice(0, block.maxRows ?? 12);
    const headerH = Math.max(22 * s, Math.min(36 * s, h * 0.085));
    const gap = h < 380 * s ? 2 * s : 4 * s;
    const availH = Math.max(40 * s, h - headerH - gap);
    const rowCount = Math.max(1, rows.length);
    const rowH = Math.max(14 * s, (availH - (rowCount - 1) * gap) / rowCount);
    const fontSz = Math.min((block.fontSize ?? 21) * s, Math.max(11 * s, rowH * 0.56));
    const targetLogoSz = Math.min(rowH * 0.88, Math.max(14, block.logoSize ?? 26) * s);

    // Header strip
    drawSkewedRect(ctx, x, y, w, headerH, block.skewDeg, 8 * s);
    ctx.fillStyle = hexToRgba(accent, 92);
    ctx.fill();

    ctx.font = fontSpec(block.fontFamily, Math.max(13 * s, headerH * 0.48), 700);
    ctx.fillStyle = '#090512';
    ctx.textBaseline = 'middle';
    const hy = y + headerH / 2;
    ctx.textAlign = 'left';
    ctx.fillText('#', x + w * 0.035, hy);
    ctx.fillText('TEAM', x + w * 0.12, hy);
    ctx.textAlign = 'right';
    ctx.fillText('W', x + w * 0.67, hy);
    ctx.fillText('K', x + w * 0.8, hy);
    ctx.fillText('PTS', x + w * 0.955, hy);

    let cy = y + headerH + gap;
    rows.forEach((row, idx) => {
      const isTop1 = row.rank === 1;
      drawSkewedRect(ctx, x, cy, w, rowH, block.skewDeg, 7 * s);
      ctx.fillStyle = isTop1
        ? hexToRgba(accent, Math.max(28, Math.min(95, block.bgOpacity)))
        : hexToRgba(
            block.bgColor,
            Math.max(20, block.bgOpacity - (idx % 2 === 1 ? 8 : 0))
          );
      ctx.fill();
      ctx.strokeStyle = isTop1
        ? hexToRgba(accent, 85)
        : hexToRgba('#ffffff', 12);
      ctx.lineWidth = (isTop1 ? 2 : 1) * s;
      ctx.stroke();

      const midY = cy + rowH / 2;
      ctx.textBaseline = 'middle';
      const rowTextColor = isTop1 ? '#ffffff' : block.textColor;

      ctx.font = fontSpec(block.fontFamily, fontSz, 700);
      ctx.textAlign = 'left';
      drawStyledText(
        ctx,
        String(row.rank).padStart(2, '0'),
        x + w * 0.032,
        midY,
        undefined,
        fontSz,
        rowTextColor,
        effect,
        accent,
        s * 0.7
      );

      const logoImg = data.teamLogoMap.get(row.team.id);
      let nameStartX = x + w * 0.12;
      if (logoImg) {
        ctx.save();
        drawRoundedRect(
          ctx,
          nameStartX,
          midY - targetLogoSz / 2,
          targetLogoSz,
          targetLogoSz,
          4 * s
        );
        ctx.clip();
        if (block.logoFit === 'cover') {
          drawCoverImageInBox(
            ctx,
            logoImg,
            nameStartX,
            midY - targetLogoSz / 2,
            targetLogoSz,
            targetLogoSz
          );
        } else {
          drawContainImageInBox(
            ctx,
            logoImg,
            nameStartX,
            midY - targetLogoSz / 2,
            targetLogoSz,
            targetLogoSz
          );
        }
        ctx.restore();
        nameStartX += targetLogoSz + 8 * s;
      }

      ctx.textAlign = 'left';
      drawStyledText(
        ctx,
        row.displayName.slice(0, 18),
        nameStartX,
        midY,
        Math.max(60 * s, x + w * 0.59 - nameStartX),
        fontSz,
        rowTextColor,
        effect,
        accent,
        s * 0.7
      );

      ctx.textAlign = 'right';
      drawStyledText(
        ctx,
        String(row.booyah),
        x + w * 0.67,
        midY,
        undefined,
        fontSz,
        rowTextColor,
        effect,
        accent,
        s * 0.7
      );
      drawStyledText(
        ctx,
        String(row.kills),
        x + w * 0.8,
        midY,
        undefined,
        fontSz,
        rowTextColor,
        effect,
        accent,
        s * 0.7
      );
      drawStyledText(
        ctx,
        String(row.total),
        x + w * 0.955,
        midY,
        undefined,
        fontSz,
        isTop1 ? '#fde68a' : accent,
        effect,
        accent,
        s * 0.7
      );

      cy += rowH + gap;
    });

    ctx.restore();
    return;
  }

  if (block.type === 'slot_grid') {
    const gridCfg = getSlotGridConfig(block.slotGridPreset);
    const cols = gridCfg.cols;
    const rowsCount = gridCfg.rows;
    const maxSlots = gridCfg.maxSlots;
    const sortedTeams = [...data.tournament.teams]
      .sort((a, b) => a.slot - b.slot)
      .slice(0, maxSlots);

    const slots = Array.from({ length: maxSlots }, (_, idx) => {
      const team = sortedTeams[idx] ?? null;
      return {
        slotNum: team?.slot ?? idx + 1,
        team,
      };
    });

    const pad = Math.max(6, Math.min(12, Math.round(Math.min(block.width, block.height) * 0.02))) * s;
    const gap = (cols >= 6 || rowsCount >= 4 ? 6 : 8) * s;
    const cellW = Math.max(24 * s, (w - pad * 2 - gap * (cols - 1)) / cols);
    const cellH = Math.max(24 * s, (h - pad * 2 - gap * (rowsCount - 1)) / rowsCount);

    const nameplateH = Math.max(20 * s, Math.min(30 * s, cellH * 0.24));
    const requestedLogoPx = Math.min(270, Math.max(16, block.logoSize ?? 68));
    const isCoverFit = block.logoFit === 'cover';
    const containFraction =
      requestedLogoPx <= 68
        ? 0.52 + ((requestedLogoPx - 16) / 52) * 0.28
        : 0.8 + ((requestedLogoPx - 68) / 202) * 0.16;

    const nameSz = Math.min(
      (block.fontSize ?? (cols >= 6 ? 15 : 18)) * s,
      Math.max(9 * s, nameplateH * 0.54)
    );
    const slotBadgeSz = Math.max(8 * s, Math.min(12 * s, cellH * 0.13));

    const bgHex = block.bgColor.replace('#', '');
    const bgBrightness =
      bgHex.length === 6
        ? (parseInt(bgHex.slice(0, 2), 16) * 299 +
            parseInt(bgHex.slice(2, 4), 16) * 587 +
            parseInt(bgHex.slice(4, 6), 16) * 114) /
          1000
        : 20;
    const isLightSurface = bgBrightness > 175 && block.bgOpacity > 50;

    // Outer HUD Frame
    drawRoundedRect(ctx, x, y, w, h, 12 * s);
    ctx.fillStyle =
      block.bgOpacity > 0
        ? hexToRgba(block.bgColor, Math.max(14, block.bgOpacity * 0.36))
        : 'rgba(6, 4, 14, 0.32)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(accent, 78);
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    // Outer Glowing Corner Anchor Squares
    const outerAnchor = 8 * s;
    ctx.save();
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8 * s;
    ctx.fillRect(x, y, outerAnchor, outerAnchor);
    ctx.fillRect(x + w - outerAnchor, y, outerAnchor, outerAnchor);
    ctx.fillRect(x, y + h - outerAnchor, outerAnchor, outerAnchor);
    ctx.fillRect(x + w - outerAnchor, y + h - outerAnchor, outerAnchor, outerAnchor);
    ctx.restore();

    slots.forEach(({ slotNum, team }, idx) => {
      const col = idx % cols;
      const rowIdx = Math.floor(idx / cols);
      const cx = x + pad + col * (cellW + gap);
      const cy = y + pad + rowIdx * (cellH + gap);

      ctx.save();
      // Cell outer shell
      drawSkewedRect(ctx, cx, cy, cellW, cellH, block.skewDeg * 0.45, 6 * s);
      ctx.fillStyle = team
        ? hexToRgba(block.bgColor, Math.max(36, block.bgOpacity))
        : hexToRgba(block.bgColor, Math.max(18, block.bgOpacity * 0.55));
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, team ? 68 : 34);
      ctx.lineWidth = 1.5 * s;
      ctx.stroke();

      // Clip interior effects inside cell
      ctx.save();
      drawSkewedRect(ctx, cx, cy, cellW, cellH, block.skewDeg * 0.45, 6 * s);
      ctx.clip();

      // Diagonal glass sheen
      const sheen = ctx.createLinearGradient(cx, cy, cx + cellW, cy + cellH);
      sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
      sheen.addColorStop(0.34, 'rgba(255,255,255,0.03)');
      sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.62, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.63, 'rgba(255,255,255,0.05)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(cx, cy, cellW, cellH);

      // Subtle 1px inner inset frame line
      const insetPad = 3 * s;
      drawSkewedRect(
        ctx,
        cx + insetPad,
        cy + insetPad,
        Math.max(4, cellW - insetPad * 2),
        Math.max(4, cellH - insetPad * 2),
        block.skewDeg * 0.45,
        4 * s
      );
      ctx.strokeStyle = hexToRgba(accent, team ? 24 : 14);
      ctx.lineWidth = 1 * s;
      ctx.stroke();

      // Top Logo Zone spotlight area
      const logoZoneH = Math.max(12 * s, cellH - nameplateH);
      const logoCenterX = cx + cellW / 2;
      const logoCenterY = cy + logoZoneH / 2;
      const glowRadius = Math.min(cellW, logoZoneH) * 0.54;

      const spot = ctx.createRadialGradient(
        logoCenterX,
        logoCenterY,
        0,
        logoCenterX,
        logoCenterY,
        glowRadius
      );
      spot.addColorStop(0, hexToRgba(accent, team ? 34 : 14));
      spot.addColorStop(0.46, hexToRgba(accent, 10));
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(cx, cy, cellW, logoZoneH);

      const logoImg = team ? data.teamLogoMap.get(team.id) : undefined;
      if (logoImg) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx, cy, cellW, logoZoneH);
        ctx.clip();
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 8 * s;
        ctx.shadowOffsetY = 3 * s;

        if (isCoverFit) {
          drawCoverImageInBox(ctx, logoImg, cx, cy, cellW, logoZoneH);
        } else {
          const padZone = 8 * s;
          const innerW = Math.max(10 * s, cellW - padZone * 2);
          const innerH = Math.max(10 * s, logoZoneH - padZone * 2);
          const maxBoxW = innerW * containFraction;
          const maxBoxH = innerH * containFraction;
          drawContainImageInBox(
            ctx,
            logoImg,
            logoCenterX - maxBoxW / 2,
            logoCenterY - maxBoxH / 2,
            maxBoxW,
            maxBoxH
          );
        }
        ctx.restore();
      } else {
        const fallbackBox = Math.max(
          22 * s,
          Math.min(cellW - 16 * s, logoZoneH - 16 * s) * 0.68
        );
        drawRoundedRect(
          ctx,
          logoCenterX - fallbackBox / 2,
          logoCenterY - fallbackBox / 2,
          fallbackBox,
          fallbackBox,
          6 * s
        );
        ctx.fillStyle = hexToRgba(accent, team ? 16 : 8);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(accent, team ? 55 : 28);
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = fontSpec(
          block.fontFamily,
          Math.max(10 * s, fallbackBox * 0.36),
          800
        );
        ctx.fillStyle = team ? block.textColor : hexToRgba(block.textColor, 45);
        ctx.fillText(
          team ? (team.tag || team.name).slice(0, 3).toUpperCase() : 'TBD',
          logoCenterX,
          logoCenterY,
          fallbackBox - 6 * s
        );
      }

      // Full-Width Bottom Nameplate Bar
      const barY = cy + cellH - nameplateH;
      ctx.fillStyle = isLightSurface
        ? 'rgba(15, 23, 42, 0.12)'
        : 'rgba(6, 4, 14, 0.86)';
      ctx.fillRect(cx, barY, cellW, nameplateH);
      ctx.beginPath();
      ctx.moveTo(cx, barY);
      ctx.lineTo(cx + cellW, barY);
      ctx.strokeStyle = hexToRgba(accent, 52);
      ctx.lineWidth = 1 * s;
      ctx.stroke();

      const displayLabel = team
        ? (team.tag?.trim() || team.name).toUpperCase()
        : 'OPEN SLOT';
      ctx.font = fontSpec(block.fontFamily, nameSz, 800);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawStyledText(
        ctx,
        displayLabel,
        cx + cellW / 2,
        barY + nameplateH / 2,
        Math.max(20 * s, cellW - 10 * s),
        nameSz,
        team ? block.textColor : hexToRgba(block.textColor, 45),
        effect,
        accent,
        s * 0.7
      );

      // Top-Left Corner Slot Badge
      const badgeLabel = `#${String(slotNum).padStart(2, '0')}`;
      ctx.font = fontSpec(block.fontFamily, slotBadgeSz, 700);
      const badgeTextW = ctx.measureText(badgeLabel).width;
      const badgeW = badgeTextW + 8 * s;
      const badgeH = slotBadgeSz + 4 * s;
      const badgeX = cx + 6 * s;
      const badgeY = cy + 4 * s;
      drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 3 * s);
      ctx.fillStyle = isLightSurface
        ? 'rgba(255,255,255,0.84)'
        : 'rgba(6,4,14,0.80)';
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, 42);
      ctx.lineWidth = 1 * s;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accent;
      ctx.fillText(badgeLabel, badgeX + badgeW / 2, badgeY + badgeH / 2);

      ctx.restore();

      // Glowing Cell Corner Anchor Squares
      const cellAnchor = 4 * s;
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 5 * s;
      ctx.fillRect(cx, cy, cellAnchor, cellAnchor);
      ctx.fillRect(cx + cellW - cellAnchor, cy, cellAnchor, cellAnchor);
      ctx.fillRect(cx, cy + cellH - cellAnchor, cellAnchor, cellAnchor);
      ctx.fillRect(cx + cellW - cellAnchor, cy + cellH - cellAnchor, cellAnchor, cellAnchor);

      ctx.restore();
    });

    // Grid Intersection Crosshair Ticks
    if (rowsCount > 1 && cols > 1) {
      const arm = 5 * s;
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1 * s;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 6 * s;
      for (let r = 0; r < rowsCount - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const ix = x + pad + (c + 1) * cellW + c * gap + gap / 2;
          const iy = y + pad + (r + 1) * cellH + r * gap + gap / 2;
          ctx.beginPath();
          ctx.moveTo(ix - arm, iy);
          ctx.lineTo(ix + arm, iy);
          ctx.moveTo(ix, iy - arm);
          ctx.lineTo(ix, iy + arm);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  if (block.type === 'mvp_cards') {
    const count = block.mvpCount ?? 3;
    const leaders = data.mvpRows.slice(0, count);
    const pad = 8 * s;
    const gap = 10 * s;
    const cardW = (w - pad * 2 - gap * (count - 1)) / count;
    const cardH = h - pad * 2;

    if (block.bgOpacity > 0) {
      drawRoundedRect(ctx, x, y, w, h, 14 * s);
      ctx.fillStyle = hexToRgba(block.bgColor, Math.max(10, block.bgOpacity * 0.35));
      ctx.fill();
    }

    const fittedMvpLogo = Math.min(
      Math.max(18, block.logoSize ?? 36) * s,
      Math.max(18 * s, cardH * 0.48),
      270 * s
    );

    for (let i = 0; i < count; i++) {
      const mvp = leaders[i];
      const cx = x + pad + i * (cardW + gap);
      const cy = y + pad;
      const isTop1 = i === 0;

      drawSkewedRect(ctx, cx, cy, cardW, cardH, block.skewDeg, 12 * s);
      ctx.fillStyle = isTop1
        ? hexToRgba(accent, Math.max(32, Math.min(92, block.bgOpacity)))
        : hexToRgba(block.bgColor, Math.max(30, block.bgOpacity));
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, isTop1 ? 95 : 45);
      ctx.lineWidth = (isTop1 ? 2.5 : 1.5) * s;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const mvpLogoImg = mvp ? data.teamLogoMap.get(mvp.team.id) : undefined;
      const badgeY = mvpLogoImg ? cy + cardH * 0.14 : cy + cardH * 0.18;

      ctx.fillStyle = isTop1 ? '#ffffff' : accent;
      ctx.font = fontSpec(block.fontFamily, Math.max(14 * s, cardH * 0.13), 700);
      ctx.fillText(`#${i + 1} MVP`, cx + cardW / 2, badgeY, cardW - 14 * s);

      if (mvpLogoImg) {
        const maxDrawBox = Math.min(fittedMvpLogo, cardW - 18 * s, cardH * 0.42);
        const logoCenterY = cy + cardH * 0.38;
        ctx.save();
        drawRoundedRect(
          ctx,
          cx + cardW / 2 - maxDrawBox / 2,
          logoCenterY - maxDrawBox / 2,
          maxDrawBox,
          maxDrawBox,
          6 * s
        );
        ctx.clip();
        if (block.logoFit === 'cover') {
          drawCoverImageInBox(
            ctx,
            mvpLogoImg,
            cx + cardW / 2 - maxDrawBox / 2,
            logoCenterY - maxDrawBox / 2,
            maxDrawBox,
            maxDrawBox
          );
        } else {
          drawContainImageInBox(
            ctx,
            mvpLogoImg,
            cx + cardW / 2 - maxDrawBox / 2,
            logoCenterY - maxDrawBox / 2,
            maxDrawBox,
            maxDrawBox
          );
        }
        ctx.restore();
      }

      const nameSz = Math.min((block.fontSize ?? 22) * s, cardH * 0.22);
      ctx.font = fontSpec(block.fontFamily, nameSz, 700);
      drawStyledText(
        ctx,
        mvp ? mvp.playerName : 'TBD',
        cx + cardW / 2,
        mvpLogoImg ? cy + cardH * 0.61 : cy + cardH * 0.45,
        cardW - 14 * s,
        nameSz,
        block.textColor,
        effect,
        accent,
        s * 0.8
      );

      ctx.fillStyle = hexToRgba(block.textColor, 80);
      ctx.font = fontSpec('Rajdhani', Math.max(13 * s, cardH * 0.12), 600);
      ctx.fillText(
        mvp ? mvp.team.tag || mvp.team.name : 'SQUAD',
        cx + cardW / 2,
        mvpLogoImg ? cy + cardH * 0.74 : cy + cardH * 0.66,
        cardW - 14 * s
      );

      ctx.fillStyle = isTop1 ? '#fef08a' : accent;
      ctx.font = fontSpec(block.fontFamily, Math.max(16 * s, cardH * 0.16), 800);
      ctx.fillText(
        mvp ? `${mvp.totalKills} KILLS` : '0 KILLS',
        cx + cardW / 2,
        mvpLogoImg ? cy + cardH * 0.88 : cy + cardH * 0.85,
        cardW - 14 * s
      );
    }
  }

  if (block.type === 'booyah_spotlight') {
    const spotlight = computeBooyahTeamSpotlight(
      data.tournament,
      data.posterRows,
      data.mvpRows,
      block.teamId
    );
    const team = spotlight.team;
    const outerPad = 10 * s;

    // Outer FFMIC-style dark broadcast panel
    drawRoundedRect(ctx, x, y, w, h, 14 * s);
    ctx.fillStyle = hexToRgba(block.bgColor || '#0e0b1a', Math.max(36, block.bgOpacity));
    ctx.fill();
    ctx.strokeStyle = hexToRgba(accent, 84);
    ctx.lineWidth = 2 * s;
    ctx.stroke();

    // Header bar
    const headerH = Math.max(50 * s, Math.min(76 * s, h * 0.19));
    const hx = x + outerPad;
    const hy = y + outerPad;
    const hw = w - outerPad * 2;

    drawSkewedRect(ctx, hx, hy, hw, headerH, block.skewDeg * 0.5, 10 * s);
    const headerGrad = ctx.createLinearGradient(hx, hy, hx + hw, hy + headerH);
    headerGrad.addColorStop(0, hexToRgba(accent, 34));
    headerGrad.addColorStop(0.55, 'rgba(22, 13, 42, 0.92)');
    headerGrad.addColorStop(1, 'rgba(13, 15, 29, 0.96)');
    ctx.fillStyle = headerGrad;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(accent, 70);
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    // Team logo in header
    const logoBox = Math.min(headerH - 12 * s, Math.max(24 * s, (block.logoSize ?? 44) * s));
    const teamLogo = team ? data.teamLogoMap.get(team.id) : undefined;
    let titleLeftX = hx + 14 * s;
    if (teamLogo) {
      const ly = hy + (headerH - logoBox) / 2;
      ctx.save();
      drawRoundedRect(ctx, titleLeftX, ly, logoBox, logoBox, 7 * s);
      ctx.clip();
      if (block.logoFit === 'cover') {
        drawCoverImageInBox(ctx, teamLogo, titleLeftX, ly, logoBox, logoBox);
      } else {
        drawContainImageInBox(ctx, teamLogo, titleLeftX, ly, logoBox, logoBox);
      }
      ctx.restore();
      titleLeftX += logoBox + 12 * s;
    }

    // Header team title & match label
    const teamTitleText = team
      ? `${team.tag ? `[${team.tag}] ` : ''}${team.name}`.toUpperCase()
      : 'BOOYAH! WINNING SQUAD';
    const titleSz = Math.max(13 * s, Math.min(24 * s, headerH * 0.38));
    const statsReserveW = Math.min(hw * 0.42, 230 * s);
    const titleMaxW = Math.max(80 * s, hx + hw - statsReserveW - titleLeftX - 10 * s);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec(block.fontFamily, titleSz, 800);
    drawStyledText(
      ctx,
      teamTitleText,
      titleLeftX,
      hy + headerH * 0.38,
      titleMaxW,
      titleSz,
      '#ffffff',
      effect,
      accent,
      s * 0.75
    );

    ctx.fillStyle = '#fde68a';
    ctx.font = fontSpec('Rajdhani', Math.max(10 * s, headerH * 0.2), 700);
    ctx.fillText(
      spotlight.matchLabel.toUpperCase(),
      titleLeftX,
      hy + headerH * 0.73,
      titleMaxW
    );

    // Right header stat capsules (BOOYAH / KILLS / PTS)
    const statItems = [
      ...(spotlight.booyahs > 0
        ? [{ label: 'BOOYAH', val: String(spotlight.booyahs), gold: true }]
        : []),
      { label: 'KILLS', val: String(spotlight.totalKills), gold: false },
      { label: 'PTS', val: String(spotlight.totalPoints), gold: true },
    ];
    const pillW = Math.min(68 * s, (statsReserveW - (statItems.length - 1) * 6 * s) / statItems.length);
    const pillH = headerH - 14 * s;
    let pillX = hx + hw - 10 * s - statItems.length * pillW - (statItems.length - 1) * 6 * s;
    const pillY = hy + 7 * s;

    for (const st of statItems) {
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 7 * s);
      ctx.fillStyle = st.gold ? hexToRgba(accent, 28) : 'rgba(139, 92, 246, 0.22)';
      ctx.fill();
      ctx.strokeStyle = st.gold ? hexToRgba(accent, 78) : 'rgba(192, 132, 252, 0.55)';
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = st.gold ? '#fde68a' : '#e9d5ff';
      ctx.font = fontSpec('Rajdhani', Math.max(8 * s, pillH * 0.24), 700);
      ctx.fillText(st.label, pillX + pillW / 2, pillY + pillH * 0.28, pillW - 6 * s);

      ctx.fillStyle = '#ffffff';
      ctx.font = fontSpec(block.fontFamily, Math.max(12 * s, pillH * 0.42), 800);
      ctx.fillText(st.val, pillX + pillW / 2, pillY + pillH * 0.68, pillW - 6 * s);

      pillX += pillW + 6 * s;
    }

    // Player Cards Area (4 columns on square/landscape, 2x2 grid on narrow portrait)
    const bodyX = x + outerPad;
    const bodyY = hy + headerH + 10 * s;
    const bodyW = w - outerPad * 2;
    const bodyH = Math.max(80 * s, y + h - outerPad - bodyY);
    const useTwoByTwo = w < 560 * s || bodyH > bodyW * 0.72;
    const cols = useTwoByTwo ? 2 : 4;
    const rows = useTwoByTwo ? 2 : 1;
    const gap = 9 * s;
    const cardW = (bodyW - gap * (cols - 1)) / cols;
    const cardH = (bodyH - gap * (rows - 1)) / rows;

    const players = spotlight.players.slice(0, 4);
    for (let idx = 0; idx < players.length; idx++) {
      const p = players[idx];
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = bodyX + col * (cardW + gap);
      const cy = bodyY + row * (cardH + gap);

      ctx.save();
      drawSkewedRect(ctx, cx, cy, cardW, cardH, block.skewDeg * 0.3, 10 * s);
      if (p.isMvp) {
        const mvpBg = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
        mvpBg.addColorStop(0, hexToRgba(accent, 32));
        mvpBg.addColorStop(0.42, 'rgba(28, 17, 12, 0.94)');
        mvpBg.addColorStop(1, 'rgba(13, 12, 24, 0.96)');
        ctx.fillStyle = mvpBg;
      } else {
        ctx.fillStyle = 'rgba(16, 15, 34, 0.92)';
      }
      ctx.fill();

      ctx.strokeStyle = p.isMvp
        ? '#fbbf24'
        : 'rgba(168, 85, 247, 0.45)';
      ctx.lineWidth = (p.isMvp ? 2.2 : 1.3) * s;
      ctx.stroke();

      const cPad = Math.max(7 * s, Math.min(12 * s, cardW * 0.065));
      const innerW = Math.max(20 * s, cardW - cPad * 2);

      // Top bar inside player card: P# + MVP crown OR Kills pill
      const topRowY = cy + cPad;
      const topRowH = Math.max(16 * s, Math.min(24 * s, cardH * 0.11));
      ctx.textBaseline = 'middle';

      if (p.isMvp) {
        const mvpBadgeW = Math.min(innerW * 0.52, 66 * s);
        drawRoundedRect(ctx, cx + cPad, topRowY, mvpBadgeW, topRowH, 5 * s);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090512';
        ctx.font = fontSpec('Rajdhani', Math.max(9 * s, topRowH * 0.56), 800);
        ctx.fillText('★ MVP', cx + cPad + mvpBadgeW / 2, topRowY + topRowH / 2, mvpBadgeW - 4 * s);
      } else {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#a78bfa';
        ctx.font = fontSpec('Rajdhani', Math.max(9 * s, topRowH * 0.55), 700);
        ctx.fillText(`PLAYER 0${idx + 1}`, cx + cPad, topRowY + topRowH / 2, innerW * 0.55);
      }

      // Kills Pill on top-right
      const killsLabel = `${p.kills} KILLS`;
      const killsW = Math.min(innerW * 0.46, 70 * s);
      drawRoundedRect(ctx, cx + cardW - cPad - killsW, topRowY, killsW, topRowH, 5 * s);
      ctx.fillStyle = p.isMvp ? 'rgba(245, 158, 11, 0.24)' : 'rgba(139, 92, 246, 0.22)';
      ctx.fill();
      ctx.strokeStyle = p.isMvp ? 'rgba(251, 191, 36, 0.65)' : 'rgba(167, 139, 250, 0.5)';
      ctx.lineWidth = 1 * s;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = p.isMvp ? '#fef08a' : '#f8fafc';
      ctx.font = fontSpec('Rajdhani', Math.max(9 * s, topRowH * 0.54), 800);
      ctx.fillText(killsLabel, cx + cardW - cPad - killsW / 2, topRowY + topRowH / 2, killsW - 6 * s);

      // Player IGN
      const ignY = topRowY + topRowH + Math.max(11 * s, cardH * 0.08);
      const ignFontSz = Math.min((block.fontSize ?? 18) * s, Math.max(12 * s, cardH * 0.1));
      ctx.textAlign = 'left';
      ctx.font = fontSpec(block.fontFamily, ignFontSz, 800);
      drawStyledText(
        ctx,
        p.name.toUpperCase(),
        cx + cPad,
        ignY,
        innerW,
        ignFontSz,
        p.isMvp ? '#fef08a' : block.textColor || '#ffffff',
        effect,
        accent,
        s * 0.65
      );

      // Compute layout zones for Active (1) + Passives (3) + Footer (Pet & Loadout)
      const skillsStartY = ignY + Math.max(13 * s, cardH * 0.075);
      const footerH = Math.max(22 * s, Math.min(34 * s, cardH * 0.16));
      const footerY = cy + cardH - cPad - footerH;
      const skillsAvailH = Math.max(54 * s, footerY - skillsStartY - 6 * s);
      const activeBarH = Math.max(18 * s, Math.min(28 * s, skillsAvailH * 0.27));
      const passiveGap = 4 * s;
      const passiveStartY = skillsStartY + activeBarH + 5 * s;
      const passiveZoneH = Math.max(30 * s, footerY - passiveStartY - 5 * s);
      const passiveBarH = Math.max(12 * s, (passiveZoneH - passiveGap * 2) / 3);

      // Active Skill Bar (Gold + Character Portrait Logo)
      const actUrl = getFfSkillImageUrl(p.loadout.activeSkill);
      const actImg = actUrl ? data.skillIconMap?.get(actUrl) : undefined;
      drawRoundedRect(ctx, cx + cPad, skillsStartY, innerW, activeBarH, 6 * s);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();

      let actTextStartX = cx + cPad;
      if (actImg) {
        const iconSize = Math.max(13 * s, activeBarH - 4 * s);
        const ix = cx + cPad + 2 * s;
        const iy = skillsStartY + (activeBarH - iconSize) / 2;
        ctx.save();
        drawRoundedRect(ctx, ix, iy, iconSize, iconSize, 4 * s);
        ctx.clip();
        const imgRatio = actImg.width / Math.max(1, actImg.height);
        const dW = imgRatio >= 1 ? iconSize * imgRatio : iconSize;
        const dH = imgRatio >= 1 ? iconSize : iconSize / imgRatio;
        ctx.drawImage(actImg, ix - (dW - iconSize) / 2, iy, dW, dH);
        ctx.restore();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 1 * s;
        drawRoundedRect(ctx, ix, iy, iconSize, iconSize, 4 * s);
        ctx.stroke();
        actTextStartX = ix + iconSize + 6 * s;
      } else {
        const tagW = Math.min(innerW * 0.34, 46 * s);
        drawRoundedRect(ctx, cx + cPad + 2 * s, skillsStartY + 2 * s, tagW, activeBarH - 4 * s, 4 * s);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090512';
        ctx.font = fontSpec('Rajdhani', Math.max(7.5 * s, activeBarH * 0.44), 800);
        ctx.fillText('ACT', cx + cPad + 2 * s + tagW / 2, skillsStartY + activeBarH / 2, tagW - 2 * s);
        actTextStartX = cx + cPad + tagW + 7 * s;
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#fef3c7';
      ctx.font = fontSpec('Rajdhani', Math.max(9.5 * s, activeBarH * 0.54), 800);
      ctx.fillText(
        (p.loadout.activeSkill || 'UNSET').toUpperCase(),
        actTextStartX,
        skillsStartY + activeBarH / 2,
        Math.max(20 * s, cx + cPad + innerW - actTextStartX - 4 * s)
      );

      // 3 Passive Skills (Purple Badges + Character Portrait Logos)
      for (let pi = 0; pi < 3; pi++) {
        const py = passiveStartY + pi * (passiveBarH + passiveGap);
        const pSkill = p.loadout.passiveSkills[pi];
        const skillUrl = getFfSkillImageUrl(pSkill);
        const skillImg = skillUrl ? data.skillIconMap?.get(skillUrl) : undefined;
        drawRoundedRect(ctx, cx + cPad, py, innerW, passiveBarH, 5 * s);
        ctx.fillStyle = pSkill ? 'rgba(139, 92, 246, 0.22)' : 'rgba(255, 255, 255, 0.04)';
        ctx.fill();
        ctx.strokeStyle = pSkill ? 'rgba(192, 132, 252, 0.65)' : 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1 * s;
        ctx.stroke();

        ctx.textAlign = 'left';
        let labelX = cx + cPad + 24 * s;
        if (skillImg) {
          const iconSize = Math.max(10 * s, passiveBarH - 3 * s);
          const ix = cx + cPad + 2 * s;
          const iy = py + (passiveBarH - iconSize) / 2;
          ctx.save();
          drawRoundedRect(ctx, ix, iy, iconSize, iconSize, 3.5 * s);
          ctx.clip();
          const imgRatio = skillImg.width / Math.max(1, skillImg.height);
          const dW = imgRatio >= 1 ? iconSize * imgRatio : iconSize;
          const dH = imgRatio >= 1 ? iconSize : iconSize / imgRatio;
          ctx.drawImage(skillImg, ix - (dW - iconSize) / 2, iy, dW, dH);
          ctx.restore();
          ctx.strokeStyle = 'rgba(216, 180, 254, 0.55)';
          ctx.lineWidth = 0.8 * s;
          drawRoundedRect(ctx, ix, iy, iconSize, iconSize, 3.5 * s);
          ctx.stroke();
          labelX = ix + iconSize + 6 * s;
        } else {
          ctx.fillStyle = pSkill ? '#c4b5fd' : '#64748b';
          ctx.font = fontSpec('Rajdhani', Math.max(7.5 * s, passiveBarH * 0.48), 700);
          ctx.fillText(`P${pi + 1}`, cx + cPad + 6 * s, py + passiveBarH / 2);
        }

        ctx.fillStyle = pSkill ? '#f3e8ff' : '#64748b';
        ctx.font = fontSpec('Rajdhani', Math.max(9 * s, passiveBarH * 0.56), 700);
        ctx.fillText(
          (pSkill || '—').toUpperCase(),
          labelX,
          py + passiveBarH / 2,
          Math.max(20 * s, cx + cPad + innerW - labelX - 4 * s)
        );
      }

      // Footer Row: PET + LOADOUT
      const halfW = (innerW - 5 * s) / 2;
      // Pet chip
      drawRoundedRect(ctx, cx + cPad, footerY, halfW, footerH, 5 * s);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 1 * s;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fbbf24';
      ctx.font = fontSpec('Rajdhani', Math.max(7 * s, footerH * 0.28), 700);
      ctx.fillText('PET', cx + cPad + 5 * s, footerY + footerH * 0.3, halfW - 8 * s);
      ctx.fillStyle = '#fef3c7';
      ctx.font = fontSpec('Rajdhani', Math.max(8.5 * s, footerH * 0.36), 800);
      ctx.fillText(
        (p.loadout.pet || '—').toUpperCase(),
        cx + cPad + 5 * s,
        footerY + footerH * 0.72,
        halfW - 8 * s
      );

      // Loadout chip
      const lx = cx + cPad + halfW + 5 * s;
      const loadoutUrl = getFfSkillImageUrl(p.loadout.loadout);
      const loadoutImg = loadoutUrl ? data.skillIconMap?.get(loadoutUrl) : undefined;
      drawRoundedRect(ctx, lx, footerY, halfW, footerH, 5 * s);
      ctx.fillStyle = 'rgba(139, 92, 246, 0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(181, 148, 255, 0.5)';
      ctx.lineWidth = 1 * s;
      ctx.stroke();

      let loadoutTextX = lx + 5 * s;
      if (loadoutImg) {
        const iconSize = Math.max(12 * s, footerH - 6 * s);
        const ix = lx + 3 * s;
        const iy = footerY + (footerH - iconSize) / 2;
        ctx.save();
        drawRoundedRect(ctx, ix, iy, iconSize, iconSize, 3.5 * s);
        ctx.clip();
        drawCoverImageInBox(ctx, loadoutImg, ix, iy, iconSize, iconSize);
        ctx.restore();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = 0.8 * s;
        drawRoundedRect(ctx, ix, iy, iconSize, iconSize, 3.5 * s);
        ctx.stroke();
        loadoutTextX = ix + iconSize + 5 * s;
      }

      const loadoutMaxTextW = Math.max(16 * s, lx + halfW - loadoutTextX - 4 * s);
      ctx.fillStyle = '#c4b5fd';
      ctx.font = fontSpec('Rajdhani', Math.max(7 * s, footerH * 0.28), 700);
      ctx.fillText('LOADOUT', loadoutTextX, footerY + footerH * 0.3, loadoutMaxTextW);
      ctx.fillStyle = '#f3e8ff';
      ctx.font = fontSpec('Rajdhani', Math.max(8.5 * s, footerH * 0.36), 800);
      ctx.fillText(
        (p.loadout.loadout || '—').toUpperCase(),
        loadoutTextX,
        footerY + footerH * 0.72,
        loadoutMaxTextW
      );

      ctx.restore();
    }
  }

  if (block.type === 'head_to_head') {
    const standings = calculateStandings(data.tournament);
    const teams = data.tournament.teams;
    const rowByTeamId = new Map(data.posterRows.map((r) => [r.team.id, r]));
    const stByTeamId = new Map(standings.map((st) => [st.team.id, st]));

    const fallbackTeamA =
      data.posterRows[0]?.team ?? standings[0]?.team ?? teams[0];
    const teamA =
      (block.vsTeamAId
        ? teams.find((t) => t.id === block.vsTeamAId)
        : undefined) ?? fallbackTeamA;

    const fallbackTeamB =
      data.posterRows.find((r) => r.team.id !== teamA?.id)?.team ??
      teams.find((t) => t.id !== teamA?.id) ??
      teams[1] ??
      teamA;
    const teamB =
      (block.vsTeamBId
        ? teams.find((t) => t.id === block.vsTeamBId)
        : undefined) ?? fallbackTeamB;

    const buildMetrics = (team: typeof teamA) => {
      if (!team) {
        return {
          rank: 0,
          totalPts: 0,
          booyahs: 0,
          totalKills: 0,
          avgKills: 0,
          bestMapLabel: '—',
          bestMapScore: -1,
          mvpLabel: '—',
          mvpKills: -1,
        };
      }
      const st = stByTeamId.get(team.id);
      const pr = rowByTeamId.get(team.id);
      const matchesPlayed = pr?.matches ?? st?.matchesPlayed ?? 0;
      const totalKills = st?.totalKills ?? 0;
      const totalPts = pr?.total ?? st?.totalPts ?? 0;
      const booyahs = pr?.booyah ?? st?.booyahs ?? 0;
      const avgKills =
        matchesPlayed > 0
          ? Number((totalKills / matchesPlayed).toFixed(1))
          : 0;

      const playedBreakdowns = (st?.breakdowns ?? []).filter(
        (b) => b.rank !== null || b.kills > 0 || b.totalPts > 0
      );
      let bestMapLabel = 'NO MATCHES';
      let bestMapScore = -1;
      if (playedBreakdowns.length > 0) {
        const best = [...playedBreakdowns].sort(
          (a, b) =>
            b.totalPts - a.totalPts ||
            (a.rank ?? 99) - (b.rank ?? 99) ||
            b.kills - a.kills
        )[0];
        bestMapLabel = `${best.map.toUpperCase()} (${best.totalPts}P${best.rank ? ` · #${best.rank}` : ''})`;
        bestMapScore = best.totalPts;
      }

      const teamMvp = data.mvpRows.find((m) => m.team.id === team.id);
      const fallbackPlayer =
        team.players?.find((p) => p.trim().length > 0)?.trim() ||
        team.igl?.trim() ||
        '—';
      const mvpLabel = teamMvp
        ? `${teamMvp.playerName.toUpperCase()} (${teamMvp.totalKills}K)`
        : fallbackPlayer.toUpperCase();
      const mvpKills = teamMvp ? teamMvp.totalKills : 0;

      return {
        rank: pr?.rank ?? st?.rank ?? 0,
        totalPts,
        booyahs,
        totalKills,
        avgKills,
        bestMapLabel,
        bestMapScore,
        mvpLabel,
        mvpKills,
      };
    };

    const mA = buildMetrics(teamA);
    const mB = buildMetrics(teamB);

    const outerPad = 10 * s;
    const violetDeep = '#130824';
    const violetMid = '#4c1d95';
    const violetBright = '#7c3aed';
    const imperialGold = '#f59e0b';
    const goldBright = '#fde047';
    const saffronOrange = '#ea580c';
    const saffronBright = '#fb923c';

    // Outer Split-Screen Chassis (Royal Violet & Dark Obsidian Base)
    drawRoundedRect(ctx, x, y, w, h, 14 * s);
    const chassisGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    chassisGrad.addColorStop(0, hexToRgba('#1b0b36', Math.max(48, block.bgOpacity)));
    chassisGrad.addColorStop(0.5, hexToRgba(block.bgColor || violetDeep, Math.max(52, block.bgOpacity)));
    chassisGrad.addColorStop(1, hexToRgba('#23100b', Math.max(48, block.bgOpacity)));
    ctx.fillStyle = chassisGrad;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(imperialGold, 88);
    ctx.lineWidth = 2.2 * s;
    ctx.stroke();

    // Inner clip for diagonal split background wings
    ctx.save();
    drawRoundedRect(ctx, x + 2 * s, y + 2 * s, w - 4 * s, h - 4 * s, 12 * s);
    ctx.clip();

    const midX = x + w / 2;
    const slashOffset = Math.min(28 * s, w * 0.045);

    // Left Half: FFMIC Royal Violet Wing
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(midX + slashOffset, y);
    ctx.lineTo(midX - slashOffset, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    const leftWingGrad = ctx.createLinearGradient(x, y, midX, y + h);
    leftWingGrad.addColorStop(0, 'rgba(109, 40, 217, 0.34)');
    leftWingGrad.addColorStop(1, 'rgba(76, 29, 149, 0.10)');
    ctx.fillStyle = leftWingGrad;
    ctx.fill();

    // Right Half: Saffron Orange Wing
    ctx.beginPath();
    ctx.moveTo(midX + slashOffset, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(midX - slashOffset, y + h);
    ctx.closePath();
    const rightWingGrad = ctx.createLinearGradient(midX, y, x + w, y + h);
    rightWingGrad.addColorStop(0, 'rgba(234, 88, 12, 0.28)');
    rightWingGrad.addColorStop(1, 'rgba(245, 158, 11, 0.10)');
    ctx.fillStyle = rightWingGrad;
    ctx.fill();

    // Diagonal Imperial Gold Center Slash
    ctx.beginPath();
    ctx.moveTo(midX + slashOffset, y);
    ctx.lineTo(midX - slashOffset, y + h);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.26)';
    ctx.lineWidth = 2 * s;
    ctx.stroke();

    ctx.restore();

    // =========================================================================
    // HEADER SPLIT: SQUAD A (LEFT) vs VS EMBLEM (CENTER) vs SQUAD B (RIGHT)
    // =========================================================================
    const headerH = Math.max(70 * s, Math.min(104 * s, h * 0.24));
    const hx = x + outerPad;
    const hy = y + outerPad;
    const hw = w - outerPad * 2;
    const vsBadgeSize = Math.max(42 * s, Math.min(58 * s, headerH * 0.68));
    const sideCardW = Math.max(80 * s, (hw - vsBadgeSize * 0.68) / 2);

    const drawTeamSideHeader = (
      side: 'left' | 'right',
      team: typeof teamA,
      rankNum: number
    ) => {
      const sx = side === 'left' ? hx : hx + hw - sideCardW;
      ctx.save();
      drawSkewedRect(ctx, sx, hy, sideCardW, headerH, block.skewDeg * 0.45, 10 * s);
      const cardGrad = ctx.createLinearGradient(sx, hy, sx + sideCardW, hy + headerH);
      if (side === 'left') {
        cardGrad.addColorStop(0, 'rgba(109, 40, 217, 0.72)');
        cardGrad.addColorStop(1, 'rgba(24, 11, 48, 0.92)');
      } else {
        cardGrad.addColorStop(0, 'rgba(30, 12, 28, 0.92)');
        cardGrad.addColorStop(1, 'rgba(234, 88, 12, 0.68)');
      }
      ctx.fillStyle = cardGrad;
      ctx.fill();
      ctx.strokeStyle =
        side === 'left'
          ? hexToRgba(goldBright, 78)
          : hexToRgba(saffronBright, 84);
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();

      const innerPad = 10 * s;
      const logoSize = Math.min(
        headerH - 16 * s,
        Math.max(28 * s, (block.logoSize ?? 52) * s)
      );
      const logoImg = team ? data.teamLogoMap.get(team.id) : undefined;
      const logoX =
        side === 'left'
          ? sx + innerPad
          : sx + sideCardW - innerPad - logoSize;
      const logoY = hy + (headerH - logoSize) / 2;

      // Logo Badge Box
      drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 8 * s);
      ctx.fillStyle = 'rgba(9, 5, 18, 0.85)';
      ctx.fill();
      ctx.strokeStyle = side === 'left' ? goldBright : saffronBright;
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();

      if (logoImg) {
        ctx.save();
        drawRoundedRect(ctx, logoX + 1 * s, logoY + 1 * s, logoSize - 2 * s, logoSize - 2 * s, 7 * s);
        ctx.clip();
        if (block.logoFit === 'cover') {
          drawCoverImageInBox(ctx, logoImg, logoX, logoY, logoSize, logoSize);
        } else {
          drawContainImageInBox(ctx, logoImg, logoX, logoY, logoSize, logoSize);
        }
        ctx.restore();
      } else {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = side === 'left' ? goldBright : saffronBright;
        ctx.font = fontSpec(block.fontFamily, Math.max(11 * s, logoSize * 0.34), 800);
        ctx.fillText(
          (team?.tag?.slice(0, 3) || `S${team?.slot ?? 1}`).toUpperCase(),
          logoX + logoSize / 2,
          logoY + logoSize / 2,
          logoSize - 6 * s
        );
      }

      // Text coordinates (mirrored left vs right)
      const vsClearance = vsBadgeSize * 0.45;
      const textStart =
        side === 'left'
          ? logoX + logoSize + 10 * s
          : sx + vsClearance;
      const textEnd =
        side === 'left'
          ? sx + sideCardW - vsClearance
          : logoX - 10 * s;
      const textMaxW = Math.max(36 * s, textEnd - textStart);
      const anchorX = side === 'left' ? textStart : textEnd;

      ctx.textAlign = side === 'left' ? 'left' : 'right';
      ctx.textBaseline = 'middle';

      // Rank + Tag Pill line
      const tagBadgeText = `${rankNum > 0 ? `#${rankNum} ` : ''}${team?.tag ? `[${team.tag}]` : `SLOT #${team?.slot ?? 1}`}`.toUpperCase();
      ctx.fillStyle = side === 'left' ? goldBright : '#fed7aa';
      ctx.font = fontSpec('Rajdhani', Math.max(10 * s, headerH * 0.17), 800);
      ctx.fillText(tagBadgeText, anchorX, hy + headerH * 0.28, textMaxW);

      // Squad Name
      const squadName = (team?.name || 'SQUAD').toUpperCase();
      const nameSz = Math.max(13 * s, Math.min(24 * s, headerH * 0.31));
      ctx.font = fontSpec(block.fontFamily, nameSz, 800);
      drawStyledText(
        ctx,
        squadName,
        anchorX,
        hy + headerH * 0.62,
        textMaxW,
        nameSz,
        '#ffffff',
        effect,
        side === 'left' ? imperialGold : saffronOrange,
        s * 0.75
      );
      ctx.restore();
    };

    drawTeamSideHeader('left', teamA, mA.rank);
    drawTeamSideHeader('right', teamB, mB.rank);

    // Central Glowing Angled VS Shield Emblem
    const vsCenterX = x + w / 2;
    const vsCenterY = hy + headerH / 2;
    ctx.save();
    ctx.translate(vsCenterX, vsCenterY);
    ctx.rotate((-8 * Math.PI) / 180);
    const halfVs = vsBadgeSize / 2;
    drawRoundedRect(ctx, -halfVs, -halfVs, vsBadgeSize, vsBadgeSize, 10 * s);
    const vsGrad = ctx.createLinearGradient(-halfVs, -halfVs, halfVs, halfVs);
    vsGrad.addColorStop(0, violetBright);
    vsGrad.addColorStop(0.5, imperialGold);
    vsGrad.addColorStop(1, saffronOrange);
    ctx.shadowColor = imperialGold;
    ctx.shadowBlur = 16 * s;
    ctx.fillStyle = vsGrad;
    ctx.fill();
    ctx.lineWidth = 2.2 * s;
    ctx.strokeStyle = '#fef9c3';
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#090512';
    ctx.font = fontSpec('Anton', Math.max(16 * s, vsBadgeSize * 0.52), 900);
    ctx.fillText('VS', 0, 1 * s);
    ctx.restore();

    // =========================================================================
    // 6 COMPARISON ROWS (Total Points, Booyahs, Total Kills, Avg Kills, Best Map, MVP)
    // =========================================================================
    const bodyX = x + outerPad;
    const bodyY = hy + headerH + 10 * s;
    const bodyW = w - outerPad * 2;
    const bodyH = Math.max(160 * s, y + h - outerPad - bodyY);

    type NumericStatRow = {
      kind: 'numeric';
      label: string;
      valA: number;
      valB: number;
      dispA: string;
      dispB: string;
    };
    type TextStatRow = {
      kind: 'badge';
      label: string;
      dispA: string;
      dispB: string;
      lead: 'A' | 'B' | 'tie';
    };

    const comparisonRows: Array<NumericStatRow | TextStatRow> = [
      {
        kind: 'numeric',
        label: 'TOTAL POINTS',
        valA: mA.totalPts,
        valB: mB.totalPts,
        dispA: String(mA.totalPts),
        dispB: String(mB.totalPts),
      },
      {
        kind: 'numeric',
        label: 'BOOYAHS',
        valA: mA.booyahs,
        valB: mB.booyahs,
        dispA: String(mA.booyahs),
        dispB: String(mB.booyahs),
      },
      {
        kind: 'numeric',
        label: 'TOTAL KILLS',
        valA: mA.totalKills,
        valB: mB.totalKills,
        dispA: String(mA.totalKills),
        dispB: String(mB.totalKills),
      },
      {
        kind: 'numeric',
        label: 'AVG KILLS / MATCH',
        valA: mA.avgKills,
        valB: mB.avgKills,
        dispA: mA.avgKills.toFixed(1),
        dispB: mB.avgKills.toFixed(1),
      },
      {
        kind: 'badge',
        label: 'BEST MAP',
        dispA: mA.bestMapLabel,
        dispB: mB.bestMapLabel,
        lead:
          mA.bestMapScore > mB.bestMapScore
            ? 'A'
            : mB.bestMapScore > mA.bestMapScore
              ? 'B'
              : 'tie',
      },
      {
        kind: 'badge',
        label: 'TOP FRAGGER (MVP)',
        dispA: mA.mvpLabel,
        dispB: mB.mvpLabel,
        lead:
          mA.mvpKills > mB.mvpKills
            ? 'A'
            : mA.mvpKills < mB.mvpKills
              ? 'B'
              : 'tie',
      },
    ];

    const rowGap = Math.max(5 * s, Math.min(9 * s, bodyH * 0.022));
    const rowH = (bodyH - rowGap * (comparisonRows.length - 1)) / comparisonRows.length;

    comparisonRows.forEach((row, idx) => {
      const ry = bodyY + idx * (rowH + rowGap);
      ctx.save();
      drawRoundedRect(ctx, bodyX, ry, bodyW, rowH, 8 * s);
      ctx.fillStyle = 'rgba(13, 8, 28, 0.86)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.24)';
      ctx.lineWidth = 1 * s;
      ctx.stroke();

      const catW = Math.min(bodyW * 0.34, 190 * s);
      const catX = bodyX + (bodyW - catW) / 2;
      const sidePad = 12 * s;
      const sideAvailW = Math.max(40 * s, (bodyW - catW) / 2 - sidePad * 1.4);

      if (row.kind === 'numeric') {
        const aLeads = row.valA > row.valB;
        const bLeads = row.valB > row.valA;
        const isTie = row.valA === row.valB && row.valA > 0;
        const topAreaY = ry + rowH * 0.34;
        const numSz = Math.max(12 * s, Math.min(22 * s, rowH * 0.42));

        // Left Numeric Value (Squad A)
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = aLeads ? goldBright : isTie ? '#fef08a' : '#cbd5e1';
        ctx.font = fontSpec(block.fontFamily, numSz, 800);
        if (aLeads) {
          ctx.shadowColor = imperialGold;
          ctx.shadowBlur = 10 * s;
        }
        ctx.fillText(row.dispA, bodyX + sidePad, topAreaY, sideAvailW);
        ctx.shadowBlur = 0;

        // Right Numeric Value (Squad B)
        ctx.textAlign = 'right';
        ctx.fillStyle = bLeads ? saffronBright : isTie ? '#fef08a' : '#cbd5e1';
        if (bLeads) {
          ctx.shadowColor = saffronOrange;
          ctx.shadowBlur = 10 * s;
        }
        ctx.fillText(row.dispB, bodyX + bodyW - sidePad, topAreaY, sideAvailW);
        ctx.shadowBlur = 0;

        // Center Category Label
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e9d5ff';
        ctx.font = fontSpec('Rajdhani', Math.max(9 * s, Math.min(13 * s, rowH * 0.27)), 800);
        ctx.fillText(row.label, bodyX + bodyW / 2, topAreaY, catW);

        // Glowing Dual Comparison Progress Bar
        const barW = bodyW - sidePad * 2;
        const barH = Math.max(5 * s, Math.min(8 * s, rowH * 0.17));
        const barX = bodyX + sidePad;
        const barY = ry + rowH * 0.71;
        const barMidX = barX + barW / 2;
        const halfBarW = barW / 2 - 2 * s;
        const maxVal = Math.max(row.valA, row.valB, 1);
        const fillAW = Math.max(row.valA > 0 ? 8 * s : 0, (row.valA / maxVal) * halfBarW);
        const fillBW = Math.max(row.valB > 0 ? 8 * s : 0, (row.valB / maxVal) * halfBarW);

        // Track background
        drawRoundedRect(ctx, barX, barY, barW, barH, barH / 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();

        // Left fill (center -> left)
        if (fillAW > 0) {
          drawRoundedRect(ctx, barMidX - 2 * s - fillAW, barY, fillAW, barH, barH / 2);
          const gA = ctx.createLinearGradient(barMidX - fillAW, barY, barMidX, barY);
          gA.addColorStop(0, aLeads || isTie ? goldBright : '#a78bfa');
          gA.addColorStop(1, violetBright);
          if (aLeads || isTie) {
            ctx.shadowColor = goldBright;
            ctx.shadowBlur = 10 * s;
          }
          ctx.fillStyle = gA;
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // Right fill (center -> right)
        if (fillBW > 0) {
          drawRoundedRect(ctx, barMidX + 2 * s, barY, fillBW, barH, barH / 2);
          const gB = ctx.createLinearGradient(barMidX, barY, barMidX + fillBW, barY);
          gB.addColorStop(0, saffronOrange);
          gB.addColorStop(1, bLeads || isTie ? goldBright : '#fdba74');
          if (bLeads || isTie) {
            ctx.shadowColor = saffronBright;
            ctx.shadowBlur = 10 * s;
          }
          ctx.fillStyle = gB;
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // Center divider tick
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(barMidX - 1 * s, barY - 1.5 * s, 2 * s, barH + 3 * s);
      } else {
        // Highlight Badges: BEST MAP / TOP FRAGGER (MVP)
        const midY = ry + rowH / 2;
        const badgeH = rowH - 10 * s;
        const badgeY = ry + 5 * s;
        const badgeW = Math.max(48 * s, (bodyW - catW) / 2 - sidePad);

        // Center Pill Label
        drawRoundedRect(ctx, catX + 6 * s, badgeY + 2 * s, catW - 12 * s, badgeH - 4 * s, 6 * s);
        ctx.fillStyle = 'rgba(76, 29, 149, 0.45)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
        ctx.lineWidth = 1 * s;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fde68a';
        ctx.font = fontSpec('Rajdhani', Math.max(8.5 * s, Math.min(12 * s, rowH * 0.27)), 800);
        ctx.fillText(row.label, bodyX + bodyW / 2, midY, catW - 18 * s);

        // Squad A Badge
        const ax = bodyX + 6 * s;
        drawRoundedRect(ctx, ax, badgeY, badgeW, badgeH, 6 * s);
        ctx.fillStyle =
          row.lead === 'A'
            ? 'rgba(245, 158, 11, 0.22)'
            : 'rgba(109, 40, 217, 0.22)';
        ctx.fill();
        ctx.strokeStyle =
          row.lead === 'A' ? goldBright : 'rgba(167, 139, 250, 0.45)';
        ctx.lineWidth = (row.lead === 'A' ? 1.5 : 1) * s;
        if (row.lead === 'A') {
          ctx.shadowColor = imperialGold;
          ctx.shadowBlur = 8 * s;
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = row.lead === 'A' ? '#fef08a' : '#f1f5f9';
        ctx.font = fontSpec(block.fontFamily, Math.max(9.5 * s, Math.min(14 * s, rowH * 0.34)), 700);
        ctx.fillText(row.dispA, ax + badgeW / 2, midY, badgeW - 10 * s);

        // Squad B Badge
        const bx = bodyX + bodyW - 6 * s - badgeW;
        drawRoundedRect(ctx, bx, badgeY, badgeW, badgeH, 6 * s);
        ctx.fillStyle =
          row.lead === 'B'
            ? 'rgba(234, 88, 12, 0.26)'
            : 'rgba(234, 88, 12, 0.12)';
        ctx.fill();
        ctx.strokeStyle =
          row.lead === 'B' ? saffronBright : 'rgba(251, 146, 60, 0.4)';
        ctx.lineWidth = (row.lead === 'B' ? 1.5 : 1) * s;
        if (row.lead === 'B') {
          ctx.shadowColor = saffronOrange;
          ctx.shadowBlur = 8 * s;
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = row.lead === 'B' ? '#fed7aa' : '#f1f5f9';
        ctx.fillText(row.dispB, bx + badgeW / 2, midY, badgeW - 10 * s);
      }

      ctx.restore();
    });
  }

  if (block.type === 'mvp_showcase') {
    const standings = calculateStandings(data.tournament);
    const mvpIndex = block.teamId
      ? data.mvpRows.findIndex((m) => m.team.id === block.teamId)
      : 0;
    const resolvedIdx = mvpIndex >= 0 ? mvpIndex : 0;
    const mvpHit = data.mvpRows[resolvedIdx];
    const fallbackTeam = block.teamId
      ? data.tournament.teams.find((t) => t.id === block.teamId) ?? data.tournament.teams[0]
      : data.posterRows[0]?.team ?? standings[0]?.team ?? data.tournament.teams[0];
    const team = mvpHit?.team ?? fallbackTeam;
    const playerName =
      mvpHit?.playerName ??
      team?.players?.find((p) => p.trim().length > 0)?.trim() ??
      team?.igl?.trim() ??
      'TOURNAMENT MVP';
    const role = mvpHit?.role ?? team?.playerRoles?.[playerName] ?? 'Rusher';
    const totalKills = mvpHit?.totalKills ?? 0;
    const matchesPlayed = mvpHit?.matchesPlayed ?? 0;
    const kpm = mvpHit?.avgKills ?? 0;
    const killShare = mvpHit?.teamKillSharePct ?? 0;
    const standingInfo = standings.find((s) => s.team.id === team?.id);
    const loadout = findPlayerLoadoutInTeam(team, playerName);

    const violetDeep = '#130824';
    const violetGlow = '#6d28d9';
    const imperialGold = '#f59e0b';
    const goldBright = '#fde047';
    const saffronOrange = '#ea580c';
    const saffronBright = '#fb923c';

    // 1. Royal Violet -> Gold -> Saffron Chassis
    drawRoundedRect(ctx, x, y, w, h, 14 * s);
    const chassisGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    chassisGrad.addColorStop(0, hexToRgba('#1b0b36', Math.max(55, block.bgOpacity)));
    chassisGrad.addColorStop(0.55, hexToRgba(block.bgColor || violetDeep, Math.max(58, block.bgOpacity)));
    chassisGrad.addColorStop(1, hexToRgba('#29110a', Math.max(55, block.bgOpacity)));
    ctx.fillStyle = chassisGrad;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(imperialGold, 90);
    ctx.lineWidth = 2.2 * s;
    ctx.stroke();

    // Inner diagonal energy slash overlay
    ctx.save();
    drawRoundedRect(ctx, x + 2 * s, y + 2 * s, w - 4 * s, h - 4 * s, 12 * s);
    ctx.clip();
    const slashGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    slashGrad.addColorStop(0, 'rgba(109, 40, 217, 0.28)');
    slashGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.08)');
    slashGrad.addColorStop(1, 'rgba(234, 88, 12, 0.24)');
    ctx.fillStyle = slashGrad;
    ctx.fillRect(x, y, w, h);

    ctx.beginPath();
    ctx.moveTo(x + w * 0.65, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w * 0.45, y + h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.07)';
    ctx.fill();
    ctx.restore();

    const pad = 12 * s;
    const innerX = x + pad;
    const innerW = w - pad * 2;

    // 2. Top Ribbon: #1 TOURNAMENT MVP + Role Pill
    const topBarH = Math.max(24 * s, Math.min(34 * s, h * 0.08));
    const topY = y + pad;
    drawSkewedRect(ctx, innerX, topY, innerW * 0.56, topBarH, block.skewDeg * 0.5, 6 * s);
    const ribbonGrad = ctx.createLinearGradient(innerX, topY, innerX + innerW * 0.56, topY);
    ribbonGrad.addColorStop(0, imperialGold);
    ribbonGrad.addColorStop(1, saffronOrange);
    ctx.fillStyle = ribbonGrad;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#090512';
    ctx.font = fontSpec('Anton', Math.max(11 * s, topBarH * 0.55), 900);
    const mvpRankLabel = block.teamId && resolvedIdx > 0
      ? `SQUAD MVP · #${resolvedIdx + 1} OVERALL`
      : `#${resolvedIdx + 1} TOURNAMENT MVP`;
    ctx.fillText(mvpRankLabel, innerX + 10 * s, topY + topBarH / 2, innerW * 0.52);

    // Role Badge Pill (Right)
    const roleW = Math.min(165 * s, innerW * 0.36);
    const roleX = innerX + innerW - roleW;
    drawSkewedRect(ctx, roleX, topY, roleW, topBarH, block.skewDeg * 0.5, 6 * s);
    ctx.fillStyle = 'rgba(109, 40, 217, 0.72)';
    ctx.fill();
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = goldBright;
    ctx.font = fontSpec('Rajdhani', Math.max(10.5 * s, topBarH * 0.5), 800);
    ctx.fillText(`ROLE // ${role.toUpperCase()}`, roleX + roleW / 2, topY + topBarH / 2, roleW - 10 * s);

    // 3. Player Hero Card (Squad Logo + IGN + Team Tag)
    const heroY = topY + topBarH + 8 * s;
    const heroH = Math.max(66 * s, Math.min(104 * s, h * 0.23));
    drawRoundedRect(ctx, innerX, heroY, innerW, heroH, 10 * s);
    const heroGrad = ctx.createLinearGradient(innerX, heroY, innerX + innerW, heroY + heroH);
    heroGrad.addColorStop(0, 'rgba(76, 29, 149, 0.65)');
    heroGrad.addColorStop(0.55, 'rgba(20, 10, 38, 0.92)');
    heroGrad.addColorStop(1, 'rgba(234, 88, 12, 0.45)');
    ctx.fillStyle = heroGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();

    const logoBox = Math.min(heroH - 14 * s, Math.max(40 * s, (block.logoSize ?? 58) * s));
    const logoX = innerX + 12 * s;
    const logoY = heroY + (heroH - logoBox) / 2;
    drawRoundedRect(ctx, logoX, logoY, logoBox, logoBox, 10 * s);
    ctx.fillStyle = 'rgba(9, 5, 18, 0.88)';
    ctx.fill();
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();

    const teamLogo = team ? data.teamLogoMap.get(team.id) : undefined;
    if (teamLogo) {
      ctx.save();
      drawRoundedRect(ctx, logoX + 1.5 * s, logoY + 1.5 * s, logoBox - 3 * s, logoBox - 3 * s, 8 * s);
      ctx.clip();
      if (block.logoFit === 'cover') {
        drawCoverImageInBox(ctx, teamLogo, logoX, logoY, logoBox, logoBox);
      } else {
        drawContainImageInBox(ctx, teamLogo, logoX, logoY, logoBox, logoBox);
      }
      ctx.restore();
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = goldBright;
      ctx.font = fontSpec(block.fontFamily, Math.max(12 * s, logoBox * 0.34), 800);
      ctx.fillText(
        (team?.tag?.slice(0, 3) || 'MVP').toUpperCase(),
        logoX + logoBox / 2,
        logoY + logoBox / 2,
        logoBox - 6 * s
      );
    }

    const nameX = logoX + logoBox + 12 * s;
    const nameMaxW = Math.max(80 * s, innerX + innerW - nameX - 10 * s);
    ctx.textAlign = 'left';
    const ignSize = Math.max(18 * s, Math.min(34 * s, heroH * 0.39));
    ctx.font = fontSpec(block.fontFamily, ignSize, 900);
    drawStyledText(
      ctx,
      playerName.toUpperCase(),
      nameX,
      heroY + heroH * 0.39,
      nameMaxW,
      ignSize,
      '#ffffff',
      effect,
      imperialGold,
      s * 0.85
    );

    ctx.fillStyle = '#fde68a';
    ctx.font = fontSpec('Rajdhani', Math.max(10.5 * s, heroH * 0.19), 700);
    const teamLine = `${team?.tag ? `[${team.tag}] ` : ''}${(team?.name || 'SQUAD').toUpperCase()}${
      standingInfo ? `  ·  TEAM #${standingInfo.rank} (${standingInfo.totalPts} PTS)` : ''
    }`;
    ctx.fillText(teamLine, nameX, heroY + heroH * 0.74, nameMaxW);

    // 4. Three Pro Stat Cards: TOTAL KILLS | KPM | TEAM KILL SHARE %
    const statsY = heroY + heroH + 8 * s;
    const statsH = Math.max(54 * s, Math.min(82 * s, h * 0.19));
    const statGap = 8 * s;
    const statW = (innerW - statGap * 2) / 3;
    const statCards = [
      {
        label: 'TOTAL KILLS',
        val: String(totalKills),
        sub: `${matchesPlayed} ${matchesPlayed === 1 ? 'MATCH' : 'MATCHES'}`,
        accent: goldBright,
        bg: 'rgba(109, 40, 217, 0.34)',
        stroke: 'rgba(253, 224, 71, 0.65)',
      },
      {
        label: 'KILLS / MATCH',
        val: kpm.toFixed(2),
        sub: 'KPM RATING',
        accent: saffronBright,
        bg: 'rgba(234, 88, 12, 0.25)',
        stroke: 'rgba(251, 146, 60, 0.65)',
      },
      {
        label: 'TEAM KILL SHARE',
        val: `${killShare.toFixed(1)}%`,
        sub: 'OF SQUAD KILLS',
        accent: '#e9d5ff',
        bg: 'rgba(76, 29, 149, 0.44)',
        stroke: 'rgba(192, 132, 252, 0.65)',
      },
    ];

    statCards.forEach((st, idx) => {
      const sx = innerX + idx * (statW + statGap);
      drawSkewedRect(ctx, sx, statsY, statW, statsH, block.skewDeg * 0.4, 8 * s);
      ctx.fillStyle = st.bg;
      ctx.fill();
      ctx.strokeStyle = st.stroke;
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = fontSpec('Rajdhani', Math.max(8 * s, statsH * 0.16), 700);
      ctx.fillText(st.label, sx + statW / 2, statsY + statsH * 0.22, statW - 10 * s);

      ctx.fillStyle = st.accent;
      ctx.font = fontSpec('Anton', Math.max(17 * s, statsH * 0.42), 900);
      ctx.shadowColor = st.accent;
      ctx.shadowBlur = 10 * s;
      ctx.fillText(st.val, sx + statW / 2, statsY + statsH * 0.56, statW - 10 * s);
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#e2e8f0';
      ctx.font = fontSpec('Rajdhani', Math.max(7.5 * s, statsH * 0.14), 700);
      ctx.fillText(st.sub, sx + statW / 2, statsY + statsH * 0.84, statW - 10 * s);
    });

    // 5. Character Skills, Pet & Loadout Grid
    const skillsAreaY = statsY + statsH + 10 * s;
    const skillsAreaH = Math.max(92 * s, y + h - pad - skillsAreaY);

    drawRoundedRect(ctx, innerX, skillsAreaY, innerW, skillsAreaH, 10 * s);
    ctx.fillStyle = 'rgba(11, 6, 22, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.35)';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    const skPad = 10 * s;
    const skX = innerX + skPad;
    const skW = innerW - skPad * 2;
    const skHeaderY = skillsAreaY + skPad + 6 * s;

    ctx.textAlign = 'left';
    ctx.fillStyle = goldBright;
    ctx.font = fontSpec('Rajdhani', Math.max(9 * s, Math.min(12 * s, skillsAreaH * 0.085)), 800);
    ctx.fillText('EQUIPPED CHARACTER SKILL COMBO & LOADOUT', skX, skHeaderY, skW);

    const gridTop = skHeaderY + 12 * s;
    const gridAvailH = Math.max(60 * s, skillsAreaY + skillsAreaH - skPad - gridTop);
    const activeRowH = Math.max(26 * s, Math.min(44 * s, gridAvailH * 0.32));
    const passiveRowH = Math.max(24 * s, Math.min(42 * s, gridAvailH * 0.30));
    const gearRowH = Math.max(22 * s, gridAvailH - activeRowH - passiveRowH - 12 * s);

    // 5a. Active Skill Full Row (Imperial Gold highlight)
    const actUrl = getFfSkillImageUrl(loadout.activeSkill);
    const actImg = actUrl ? data.skillIconMap?.get(actUrl) : undefined;
    drawRoundedRect(ctx, skX, gridTop, skW, activeRowH, 7 * s);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();

    const actIconSize = Math.max(18 * s, activeRowH - 6 * s);
    const actIx = skX + 4 * s;
    const actIy = gridTop + (activeRowH - actIconSize) / 2;
    if (actImg) {
      ctx.save();
      drawRoundedRect(ctx, actIx, actIy, actIconSize, actIconSize, 5 * s);
      ctx.clip();
      drawCoverImageInBox(ctx, actImg, actIx, actIy, actIconSize, actIconSize);
      ctx.restore();
      ctx.strokeStyle = goldBright;
      ctx.lineWidth = 1 * s;
      drawRoundedRect(ctx, actIx, actIy, actIconSize, actIconSize, 5 * s);
      ctx.stroke();
    } else {
      drawRoundedRect(ctx, actIx, actIy, actIconSize, actIconSize, 5 * s);
      ctx.fillStyle = imperialGold;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090512';
      ctx.font = fontSpec('Rajdhani', Math.max(8 * s, actIconSize * 0.42), 800);
      ctx.fillText('ACT', actIx + actIconSize / 2, actIy + actIconSize / 2);
    }

    const actTxtX = actIx + actIconSize + 9 * s;
    ctx.textAlign = 'left';
    ctx.fillStyle = goldBright;
    ctx.font = fontSpec('Rajdhani', Math.max(8 * s, activeRowH * 0.28), 800);
    ctx.fillText('ACTIVE CHARACTER SKILL', actTxtX, gridTop + activeRowH * 0.3, skW - actIconSize - 18 * s);
    ctx.fillStyle = '#ffffff';
    ctx.font = fontSpec(block.fontFamily, Math.max(11 * s, activeRowH * 0.42), 800);
    ctx.fillText(
      (loadout.activeSkill || 'UNSET').toUpperCase(),
      actTxtX,
      gridTop + activeRowH * 0.72,
      skW - actIconSize - 18 * s
    );

    // 5b. Three Passive Skills Row
    const passivesY = gridTop + activeRowH + 6 * s;
    const pGap = 6 * s;
    const pW = (skW - pGap * 2) / 3;
    for (let pi = 0; pi < 3; pi++) {
      const px = skX + pi * (pW + pGap);
      const pName = loadout.passiveSkills[pi];
      const pUrl = getFfSkillImageUrl(pName);
      const pImg = pUrl ? data.skillIconMap?.get(pUrl) : undefined;

      drawRoundedRect(ctx, px, passivesY, pW, passiveRowH, 6 * s);
      ctx.fillStyle = pName ? 'rgba(109, 40, 217, 0.28)' : 'rgba(255, 255, 255, 0.04)';
      ctx.fill();
      ctx.strokeStyle = pName ? 'rgba(192, 132, 252, 0.65)' : 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1.1 * s;
      ctx.stroke();

      const pIconSz = Math.max(14 * s, passiveRowH - 6 * s);
      const pix = px + 4 * s;
      const piy = passivesY + (passiveRowH - pIconSz) / 2;
      if (pImg) {
        ctx.save();
        drawRoundedRect(ctx, pix, piy, pIconSz, pIconSz, 4 * s);
        ctx.clip();
        drawCoverImageInBox(ctx, pImg, pix, piy, pIconSz, pIconSz);
        ctx.restore();
      } else {
        drawRoundedRect(ctx, pix, piy, pIconSz, pIconSz, 4 * s);
        ctx.fillStyle = violetGlow;
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f3e8ff';
        ctx.font = fontSpec('Rajdhani', Math.max(7.5 * s, pIconSz * 0.4), 800);
        ctx.fillText(`P${pi + 1}`, pix + pIconSz / 2, piy + pIconSz / 2);
      }

      const pTxtX = pix + pIconSz + 6 * s;
      const pTxtW = Math.max(20 * s, px + pW - pTxtX - 4 * s);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#c4b5fd';
      ctx.font = fontSpec('Rajdhani', Math.max(7 * s, passiveRowH * 0.26), 700);
      ctx.fillText(`PASSIVE ${pi + 1}`, pTxtX, passivesY + passiveRowH * 0.3, pTxtW);
      ctx.fillStyle = pName ? '#ffffff' : '#64748b';
      ctx.font = fontSpec('Rajdhani', Math.max(9.5 * s, passiveRowH * 0.4), 800);
      ctx.fillText((pName || '—').toUpperCase(), pTxtX, passivesY + passiveRowH * 0.72, pTxtW);
    }

    // 5c. Pet + Loadout Footer Row
    const gearY = passivesY + passiveRowH + 6 * s;
    const gHalfW = (skW - 6 * s) / 2;

    // Pet
    drawRoundedRect(ctx, skX, gearY, gHalfW, gearRowH, 6 * s);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
    ctx.lineWidth = 1.1 * s;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = goldBright;
    ctx.font = fontSpec('Rajdhani', Math.max(7.5 * s, gearRowH * 0.28), 700);
    ctx.fillText('COMPANION PET', skX + 8 * s, gearY + gearRowH * 0.32, gHalfW - 14 * s);
    ctx.fillStyle = '#fef3c7';
    ctx.font = fontSpec('Rajdhani', Math.max(9.5 * s, gearRowH * 0.42), 800);
    ctx.fillText((loadout.pet || '—').toUpperCase(), skX + 8 * s, gearY + gearRowH * 0.72, gHalfW - 14 * s);

    // Loadout
    const lBoxX = skX + gHalfW + 6 * s;
    const lUrl = getFfSkillImageUrl(loadout.loadout);
    const lImg = lUrl ? data.skillIconMap?.get(lUrl) : undefined;
    drawRoundedRect(ctx, lBoxX, gearY, gHalfW, gearRowH, 6 * s);
    ctx.fillStyle = 'rgba(234, 88, 12, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
    ctx.lineWidth = 1.1 * s;
    ctx.stroke();

    let lTxtX = lBoxX + 8 * s;
    if (lImg) {
      const lSz = Math.max(14 * s, gearRowH - 6 * s);
      const lix = lBoxX + 4 * s;
      const liy = gearY + (gearRowH - lSz) / 2;
      ctx.save();
      drawRoundedRect(ctx, lix, liy, lSz, lSz, 4 * s);
      ctx.clip();
      drawCoverImageInBox(ctx, lImg, lix, liy, lSz, lSz);
      ctx.restore();
      lTxtX = lix + lSz + 6 * s;
    }

    const lMaxW = Math.max(20 * s, lBoxX + gHalfW - lTxtX - 6 * s);
    ctx.fillStyle = saffronBright;
    ctx.font = fontSpec('Rajdhani', Math.max(7.5 * s, gearRowH * 0.28), 700);
    ctx.fillText('TACTICAL LOADOUT', lTxtX, gearY + gearRowH * 0.32, lMaxW);
    ctx.fillStyle = '#ffffff';
    ctx.font = fontSpec('Rajdhani', Math.max(9.5 * s, gearRowH * 0.42), 800);
    ctx.fillText((loadout.loadout || '—').toUpperCase(), lTxtX, gearY + gearRowH * 0.72, lMaxW);
  }

  ctx.restore();
}
