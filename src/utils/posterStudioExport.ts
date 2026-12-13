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

export function renderDataBlockToOffscreenCanvas(
  block: PosterCanvasBlock,
  s: number,
  data: {
    tournament: Tournament;
    posterRows: PosterStandingRow[];
    mvpRows: PlayerMvpStanding[];
    teamLogoMap: Map<string, HTMLImageElement>;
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
  const builtInBd = findBuiltInStudioBackdrop(poster.backdropId);
  const presetBd =
    !builtInBd && poster.backdropId
      ? findBackdropPresetById(poster.backdropId)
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
      const textWidth = ctx.measureText(label).width;
      const logoSize = data.crestImg
        ? Math.min(h * 0.92, w * 0.82, Math.max(16, block.logoSize ?? 32) * s)
        : 0;
      const gap = data.crestImg ? 12 * s : 0;
      const startX = x + (w - (logoSize + gap + textWidth)) / 2;
      if (data.crestImg) {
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
      }
      ctx.textAlign = 'left';
      drawStyledText(
        ctx,
        label,
        startX + logoSize + gap,
        y + h / 2,
        w - logoSize - 16 * s,
        fitted,
        block.textColor,
        effect,
        accent,
        s
      );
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

  ctx.restore();
}
