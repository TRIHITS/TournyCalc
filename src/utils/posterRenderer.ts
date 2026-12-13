import {
  resolveEffectivePosterColors,
  resolvePosterLayout,
} from '../data/posterLayouts';
import {
  findBackdropPresetById,
  is3DBackdropId,
  resolveImageSrcForExport,
} from '../data/posterPresets';
import {
  resolveBackdrop,
  resolveThemePalette,
  TrihitsThemePalette,
} from '../data/trihitsAssets';
import {
  PlayerMvpStanding,
  PosterConfig,
  PosterStandingRow,
  Tournament,
} from '../types/tournament';
import { resolvePosterLogoSrc } from './imageUtils';
import { calculateMvpLeaderboard, isMatchActive } from './scoring';
import { renderThreeBackdropToDataUrl } from './threeBackdropBuilder';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawParallelogram(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skewPx: number
) {
  ctx.beginPath();
  ctx.moveTo(x + skewPx, y);
  ctx.lineTo(x + w + skewPx, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function loadRawImage(
  src: string,
  useCors: boolean
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (useCors) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (img.naturalWidth > 0) {
        resolve(img);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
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

function drawThemeBackground(
  ctx: CanvasRenderingContext2D,
  palette: TrihitsThemePalette,
  width: number,
  height: number
) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, palette.bgStart);
  if (palette.bgMid) {
    grad.addColorStop(0.55, palette.bgMid);
  }
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (palette.glowColor) {
    let gx = width * 0.5;
    let gy = height * 0.15;
    if (palette.glowPos === 'top-left') {
      gx = width * 0.18;
      gy = height * 0.08;
    } else if (palette.glowPos === 'top-right') {
      gx = width * 0.85;
      gy = height * 0.1;
    } else if (palette.glowPos === 'bottom-center') {
      gx = width * 0.5;
      gy = height * 0.98;
    }
    const radial = ctx.createRadialGradient(gx, gy, 10, gx, gy, width * 0.55);
    radial.addColorStop(0, palette.glowColor);
    radial.addColorStop(1, 'transparent');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, width, height);
  }

  if (palette.pattern === 'dots' || palette.pattern === 'snow') {
    ctx.save();
    ctx.fillStyle =
      palette.pattern === 'dots'
        ? 'rgba(163,230,53,0.18)'
        : 'rgba(255,255,255,0.42)';
    const step = palette.pattern === 'dots' ? 40 : 54;
    for (let x = 20; x < width; x += step) {
      for (let y = 20; y < height; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (
    palette.pattern === 'diagonal' ||
    palette.pattern === 'stripes'
  ) {
    ctx.save();
    ctx.strokeStyle =
      palette.pattern === 'diagonal'
        ? 'rgba(251,191,36,0.08)'
        : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 18;
    for (let x = -height; x < width + height; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.stroke();
    }
    ctx.restore();
  } else if (
    palette.pattern === 'mountains' ||
    palette.pattern === 'pines'
  ) {
    ctx.save();
    ctx.fillStyle = palette.pattern === 'mountains' ? '#140822' : '#051a14';
    ctx.beginPath();
    ctx.moveTo(0, height);
    const peaks = [0, 0.14, 0.28, 0.45, 0.62, 0.78, 1];
    const heights = [0.88, 0.76, 0.9, 0.72, 0.89, 0.78, 0.91];
    peaks.forEach((px, idx) => {
      ctx.lineTo(px * width, heights[idx] * height);
    });
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export async function renderPointsTableCanvas(
  canvas: HTMLCanvasElement,
  tournament: Tournament,
  rows: PosterStandingRow[],
  config: PosterConfig
): Promise<void> {
  const palette = resolveThemePalette(config.theme);
  const effective = resolveEffectivePosterColors(config, palette);
  const layout = resolvePosterLayout(config.layoutId);
  const backdrop = resolveBackdrop(config.backdropId || config.theme);
  const bgImageSrc = config.customBgDataUrl || backdrop?.dataUrl || null;
  const posterLogoSrc = resolvePosterLogoSrc(config.posterLogoDataUrl);
  const cardRadius =
    layout.structure === 'brutalist' ||
    layout.structure === 'chamfer-hud' ||
    layout.structure === 'mono-line'
      ? 2
      : layout.structure === 'floating-pills'
        ? 30
        : 10;

  const backdropPreset = findBackdropPresetById(config.backdropId || config.theme);
  const isLightBackdrop = Boolean(
    config.autoContrastDarkText ?? backdropPreset?.lightSurface
  );
  const use3D =
    !config.customBgDataUrl &&
    (Boolean(config.customGlbUrl) || is3DBackdropId(config.backdropId));

  let resolvedBgSrc = config.customBgDataUrl || backdrop?.dataUrl || null;
  if (use3D) {
    const rendered3D = await renderThreeBackdropToDataUrl({
      backdropId: config.backdropId || 'bd-3d-championship-trophy',
      primaryHex: effective.primary,
      secondaryHex: effective.secondary,
      lightSurface: isLightBackdrop,
      customGlbUrl: config.customGlbUrl,
      width: 1080,
      height: 1350,
    });
    if (rendered3D) {
      resolvedBgSrc = rendered3D;
    }
  }

  const [bgImg, cutoutImg, posterLogoImg, ...teamLogoImgs] = await Promise.all([
    resolvedBgSrc ? loadImage(resolvedBgSrc) : Promise.resolve(null),
    config.characterCutoutDataUrl
      ? loadImage(config.characterCutoutDataUrl)
      : Promise.resolve(null),
    posterLogoSrc ? loadImage(posterLogoSrc) : Promise.resolve(null),
    ...rows.map((r) =>
      config.showLogos && r.team.logoDataUrl
        ? loadImage(r.team.logoDataUrl)
        : Promise.resolve(null)
    ),
  ]);

  const width = 1440;
  const padX = 72;
  const hasPosterLogo = Boolean(posterLogoImg);
  const headerHeight = hasPosterLogo ? 280 : 210;
  const colHeaderHeight = 50;
  const rowHeight = 64;
  const rowGap = 8;
  const footerHeight = 76;

  const cutoff = tournament.rules.qualificationCutoff;
  const hasCutoff =
    config.showCutoffLine && cutoff > 0 && cutoff < rows.length;
  const cutoffGap = hasCutoff ? 28 : 0;

  const totalRowsHeight =
    rows.length * rowHeight + Math.max(0, rows.length - 1) * rowGap + cutoffGap;

  const height =
    headerHeight + colHeaderHeight + totalRowsHeight + footerHeight + 36;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Draw background
  if (bgImg) {
    drawCoverImage(ctx, bgImg, width, height);
    const scrimAlpha = Math.max(0, Math.min(0.85, (config.customBgScrim ?? 42) / 100));
    const readabilityGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (isLightBackdrop) {
      readabilityGrad.addColorStop(
        0,
        `rgba(245, 240, 230, ${(scrimAlpha * 0.25).toFixed(2)})`
      );
      readabilityGrad.addColorStop(
        0.58,
        `rgba(245, 240, 230, ${Math.min(0.62, scrimAlpha * 0.6 + 0.12).toFixed(2)})`
      );
      readabilityGrad.addColorStop(
        1,
        `rgba(235, 227, 212, ${Math.min(0.82, scrimAlpha * 0.75 + 0.2).toFixed(2)})`
      );
    } else {
      readabilityGrad.addColorStop(
        0,
        `rgba(6, 9, 16, ${(scrimAlpha * 0.65).toFixed(2)})`
      );
      readabilityGrad.addColorStop(
        0.55,
        `rgba(6, 9, 16, ${Math.min(0.88, scrimAlpha + 0.16).toFixed(2)})`
      );
      readabilityGrad.addColorStop(
        1,
        `rgba(4, 6, 12, ${Math.min(0.94, scrimAlpha + 0.34).toFixed(2)})`
      );
    }
    ctx.fillStyle = readabilityGrad;
    ctx.fillRect(0, 0, width, height);
  } else {
    drawThemeBackground(ctx, palette, width, height);
  }

  // Optional Floating Character Cutout Artwork Layer
  if (cutoutImg) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    const maxCutH = height * 0.65;
    const scale = Math.min(maxCutH / Math.max(1, cutoutImg.height), (width * 0.65) / Math.max(1, cutoutImg.width));
    const drawW = cutoutImg.width * scale;
    const drawH = cutoutImg.height * scale;
    ctx.drawImage(cutoutImg, width - drawW - 24, 36, drawW, drawH);
    ctx.restore();
  }

  // Outer border frame + layout-specific thematic ornaments
  const isSpiderWeb = layout.id === 'spider-web-arachnid';
  const isMangaPanel = layout.id === 'anime-manga-impact';
  const isBoomBoom = layout.id === 'boomboom-explosive';
  const isChristmas = layout.id === 'christmas-frost-holly';
  const isPirate = layout.id === 'sea-ship-pirate-armada';
  const isGothic = layout.id === 'graveyard-gothic';
  const isSamurai = layout.id === 'samurai-bushido-scroll';

  if (isSpiderWeb) {
    ctx.save();
    ctx.strokeStyle = effective.primary;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.5;
    // Top-left & Top-right corner webs
    for (const dir of [1, -1] as const) {
      const ox = dir === 1 ? 18 : width - 18;
      const oy = 18;
      const spokes = [
        [240, 58],
        [205, 132],
        [145, 196],
        [68, 232],
      ];
      spokes.forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + dir * dx, oy + dy);
        ctx.stroke();
      });
      [0.45, 0.72, 0.96].forEach((scale) => {
        ctx.beginPath();
        ctx.moveTo(ox + dir * 240 * scale, oy + 58 * scale);
        spokes.slice(1).forEach(([dx, dy]) => {
          ctx.lineTo(ox + dir * dx * scale, oy + dy * scale);
        });
        ctx.stroke();
      });
    }
    // Hanging spider silhouette right side
    ctx.strokeStyle = effective.secondary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width - 210, 18);
    ctx.lineTo(width - 210, 118);
    ctx.stroke();
    ctx.fillStyle = effective.primary;
    ctx.beginPath();
    ctx.arc(width - 210, 130, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (isMangaPanel) {
    ctx.save();
    ctx.strokeStyle = effective.secondary;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 4;
    [
      [0, 70, 190, 170],
      [0, 140, 140, 210],
      [width, 70, width - 190, 170],
      [width, 140, width - 140, 210],
    ].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });
    ctx.restore();
  } else if (isSamurai) {
    // Top & bottom wooden scroll rollers
    ctx.save();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(14, 14, width - 28, 18);
    ctx.fillRect(14, height - 32, width - 28, 18);
    ctx.fillStyle = effective.primary;
    ctx.fillRect(14, 14, 34, 18);
    ctx.fillRect(width - 48, 14, 34, 18);
    ctx.fillRect(14, height - 32, 34, 18);
    ctx.fillRect(width - 48, height - 32, 34, 18);
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = isBoomBoom || isMangaPanel ? '#000000' : effective.primary;
  ctx.lineWidth = layout.structure === 'brutalist' || isMangaPanel ? 7 : 4;
  if (isPirate) {
    ctx.setLineDash([18, 10]);
  }
  ctx.strokeRect(18, 18, width - 36, height - 36);
  ctx.restore();

  // Header Section (centered poster crest + org + title + subtitle)
  let headerCursorY = 48;
  if (posterLogoImg) {
    const targetH = 84;
    const targetW = Math.min(
      260,
      Math.round((posterLogoImg.width / Math.max(1, posterLogoImg.height)) * targetH)
    );
    ctx.drawImage(
      posterLogoImg,
      width / 2 - targetW / 2,
      headerCursorY,
      targetW,
      targetH
    );
    headerCursorY += targetH + 14;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  if (config.organizer.trim()) {
    ctx.fillStyle = effective.primary;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(config.organizer.trim().toUpperCase(), width / 2, headerCursorY);
    headerCursorY += 28;
  }

  const titleText = (config.title || tournament.name).toUpperCase();
  ctx.fillStyle = effective.headlineColor;
  ctx.font = '800 48px "Outfit", sans-serif';
  ctx.fillText(titleText.slice(0, 40), width / 2, headerCursorY);
  headerCursorY += 56;

  const activeMatchCount = tournament.matches.filter(isMatchActive).length;
  const subtitleText =
    config.subtitle ||
    `${tournament.stage} · ${activeMatchCount} ${activeMatchCount === 1 ? 'Match' : 'Matches'}`;
  ctx.fillStyle = effective.textColor;
  ctx.globalAlpha = 0.85;
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitleText, width / 2, headerCursorY);
  ctx.globalAlpha = 1;

  // Header divider
  ctx.strokeStyle = effective.primary;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, headerHeight - 16);
  ctx.lineTo(width - padX, headerHeight - 16);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Column coordinates
  const tableLeft = padX;
  const tableRight = width - padX;
  const totalBoxWidth = 112;
  const colTotalCenterX = tableRight - totalBoxWidth / 2;
  const colKillX = config.showBreakdown ? tableRight - totalBoxWidth - 36 : colTotalCenterX;
  const colPlaceX = config.showBreakdown ? colKillX - 115 : colTotalCenterX;
  const colBooyahX = config.showBooyah
    ? (config.showBreakdown ? colPlaceX : tableRight - totalBoxWidth) - 115
    : colPlaceX;
  const colMatchesX = config.showMatches
    ? (config.showBooyah
        ? colBooyahX
        : config.showBreakdown
          ? colPlaceX
          : tableRight - totalBoxWidth) - 115
    : colBooyahX;

  const isSlantedBroadcast = layout.structure === 'slanted-broadcast';
  const skewOffset = 14;

  const colHeaderY = headerHeight;
  if (isSlantedBroadcast) {
    drawParallelogram(
      ctx,
      tableLeft,
      colHeaderY,
      tableRight - tableLeft - skewOffset,
      40,
      skewOffset
    );
  } else {
    drawRoundedRect(
      ctx,
      tableLeft,
      colHeaderY,
      tableRight - tableLeft,
      40,
      Math.min(10, cardRadius)
    );
  }
  ctx.fillStyle = effective.headerBg;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = effective.headerText;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText(isSlantedBroadcast ? 'RANK' : '#', tableLeft + 26, colHeaderY + 20);
  ctx.fillText(isSlantedBroadcast ? 'TEAM' : 'TEAM', tableLeft + 92, colHeaderY + 20);

  ctx.textAlign = 'right';
  if (config.showMatches) {
    ctx.fillText('MATCHES', colMatchesX, colHeaderY + 20);
  }
  if (config.showBooyah) {
    ctx.fillText(isSlantedBroadcast ? 'WIN' : 'BOOYAH', colBooyahX, colHeaderY + 20);
  }
  if (config.showBreakdown) {
    ctx.fillText(isSlantedBroadcast ? 'POINT' : 'PLACE', colPlaceX, colHeaderY + 20);
    ctx.fillText('KILLS', colKillX, colHeaderY + 20);
  }
  ctx.textAlign = 'center';
  ctx.fillText('TOTAL', colTotalCenterX, colHeaderY + 20);

  // Rows
  let currentY = headerHeight + colHeaderHeight;

  rows.forEach((row, index) => {
    const isTop1 = row.rank === 1;
    const midY = currentY + rowHeight / 2;

    if (layout.structure === 'brutalist' || isBoomBoom || isMangaPanel) {
      drawRoundedRect(
        ctx,
        tableLeft + 6,
        currentY + 6,
        tableRight - tableLeft,
        rowHeight,
        cardRadius
      );
      ctx.fillStyle = isBoomBoom || isMangaPanel ? '#000000' : effective.primary;
      ctx.fill();
    }

    if (isSlantedBroadcast) {
      drawParallelogram(
        ctx,
        tableLeft,
        currentY,
        tableRight - tableLeft - skewOffset,
        rowHeight,
        skewOffset
      );
    } else if (isGothic && row.rank <= 3) {
      // Arched tombstone silhouette for top-3 rows
      ctx.beginPath();
      ctx.moveTo(tableLeft, currentY + rowHeight);
      ctx.lineTo(tableLeft, currentY + 18);
      ctx.quadraticCurveTo(tableLeft, currentY, tableLeft + 18, currentY);
      ctx.lineTo(tableRight - 18, currentY);
      ctx.quadraticCurveTo(tableRight, currentY, tableRight, currentY + 18);
      ctx.lineTo(tableRight, currentY + rowHeight);
      ctx.closePath();
    } else {
      drawRoundedRect(
        ctx,
        tableLeft,
        currentY,
        tableRight - tableLeft,
        rowHeight,
        cardRadius
      );
    }
    ctx.fillStyle = isTop1
      ? effective.r1Bg
      : index % 2 === 0
        ? effective.rowBg
        : effective.rowAltBg;
    ctx.fill();
    ctx.strokeStyle =
      isBoomBoom || isMangaPanel
        ? '#000000'
        : isTop1
          ? effective.primary
          : effective.borderColor;
    ctx.lineWidth = isBoomBoom || isMangaPanel ? 3 : isTop1 ? 2 : 1;
    ctx.stroke();

    if (isSlantedBroadcast) {
      ctx.save();
      ctx.strokeStyle = effective.subtleBorder;
      ctx.lineWidth = 1.5;
      const dividerXs = [tableLeft + 74, tableRight - totalBoxWidth - 16];
      if (config.showBreakdown) {
        dividerXs.push(colKillX - 60, colPlaceX - 60);
      }
      if (config.showBooyah) {
        dividerXs.push(colBooyahX - 60);
      }
      dividerXs.forEach((dx) => {
        ctx.beginPath();
        ctx.moveTo(dx + skewOffset * 0.65, currentY + 8);
        ctx.lineTo(dx, currentY + rowHeight - 8);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Christmas snow-cap accumulation rim on top of every bar
    if (isChristmas) {
      ctx.save();
      ctx.fillStyle = 'rgba(240, 249, 255, 0.88)';
      drawRoundedRect(ctx, tableLeft + 2, currentY, tableRight - tableLeft - 4, 6, 3);
      ctx.fill();
      ctx.restore();
    }

    // Rank Badge / Text
    if (isSamurai) {
      ctx.save();
      drawRoundedRect(ctx, tableLeft + 16, currentY + 14, 36, 36, 4);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.restore();
    } else if (isBoomBoom) {
      ctx.save();
      drawRoundedRect(ctx, tableLeft + 15, currentY + 13, 38, 38, 8);
      ctx.fillStyle = effective.secondary;
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isSamurai
      ? '#ffffff'
      : isBoomBoom
        ? '#090c14'
        : isTop1
          ? effective.r1Text
          : effective.textColor;
    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillText(String(row.rank).padStart(2, '0'), tableLeft + 34, midY);

    // Squad Logo
    const logoImg = teamLogoImgs[index];
    let textStartX = tableLeft + 88;
    if (config.showLogos && logoImg) {
      const logoSize = 42;
      const lx = tableLeft + 84;
      const ly = currentY + (rowHeight - logoSize) / 2;
      ctx.save();
      drawRoundedRect(ctx, lx, ly, logoSize, logoSize, 8);
      ctx.clip();
      ctx.drawImage(logoImg, lx, ly, logoSize, logoSize);
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, lx, ly, logoSize, logoSize, 8);
      ctx.strokeStyle = effective.primary;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      textStartX = lx + logoSize + 18;
    }

    // Team Name
    ctx.textAlign = 'left';
    ctx.fillStyle = isTop1 ? effective.r1Text : effective.textColor;
    ctx.font = isGothic
      ? '700 22px Georgia, serif'
      : '700 22px "Plus Jakarta Sans", sans-serif';
    const rushLabel = row.championRushWinner
      ? ' · CHAMPION'
      : row.championRushEligible
        ? ' · MATCH PT'
        : '';
    ctx.fillText(`${row.displayName.slice(0, 22)}${rushLabel}`, textStartX, midY);

    // Stats
    ctx.textAlign = 'right';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillStyle = isTop1 ? effective.r1Text : effective.textColor;

    if (config.showMatches) {
      ctx.fillText(String(row.matches), colMatchesX, midY);
    }
    if (config.showBooyah) {
      ctx.fillText(String(row.booyah), colBooyahX, midY);
    }
    if (config.showBreakdown) {
      ctx.fillText(String(row.place), colPlaceX, midY);
      ctx.fillText(String(row.kills), colKillX, midY);
    }

    // Total Pts Badge on Right
    drawRoundedRect(
      ctx,
      tableRight - totalBoxWidth,
      currentY + 1,
      totalBoxWidth - 1,
      rowHeight - 2,
      Math.max(2, cardRadius - 1)
    );
    ctx.fillStyle = effective.totalBg;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = effective.totalText;
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.fillText(String(row.total), colTotalCenterX, midY);

    // Web divider thread for Spider-Web layout
    if (isSpiderWeb && index < rows.length - 1) {
      ctx.save();
      ctx.strokeStyle = effective.primary;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(tableLeft + 16, currentY + rowHeight + rowGap / 2);
      ctx.lineTo(tableRight - 16, currentY + rowHeight + rowGap / 2);
      ctx.stroke();
      ctx.restore();
    }

    currentY += rowHeight + rowGap;

    // Qualification cutoff divider
    if (hasCutoff && row.rank === cutoff) {
      const lineY = currentY + 10;
      ctx.save();
      ctx.strokeStyle = effective.primary;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(tableLeft, lineY);
      ctx.lineTo(tableRight - 220, lineY);
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = 'right';
      ctx.fillStyle = effective.primary;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText(`TOP ${cutoff} QUALIFY`, tableRight, lineY);

      currentY += cutoffGap;
    }
  });

  // Footer
  const footerY = height - 46;
  ctx.textAlign = 'left';
  ctx.fillStyle = effective.textColor;
  ctx.globalAlpha = 0.75;
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'Tie-breaker: Total Pts → Booyahs → Kill Pts → Place Pts → Latest Rank',
    padX,
    footerY
  );

  ctx.textAlign = 'right';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(
    new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    width - padX,
    footerY
  );
  ctx.globalAlpha = 1;
}

export async function generatePosterPngDataUrl(
  tournament: Tournament,
  rows: PosterStandingRow[],
  config: PosterConfig
): Promise<string> {
  const mode = config.posterMode ?? 'standings';
  if (mode === 'mvp') {
    const mvpRows = calculateMvpLeaderboard(tournament);
    if (mvpRows.length > 0) {
      return generateMvpPosterPngDataUrl(tournament, mvpRows, config);
    }
  }
  if (mode === 'slots') {
    const slotRows: PosterStandingRow[] = [...tournament.teams]
      .sort((a, b) => a.slot - b.slot)
      .map((team) => ({
        rank: team.slot,
        team,
        displayName: team.name,
        matches: 0,
        booyah: 0,
        place: 0,
        kills: 0,
        total: team.slot,
        hasOverride: false,
        championRushEligible: false,
        championRushWinner: false,
      }));
    const slotConfig: PosterConfig = {
      ...config,
      subtitle:
        config.subtitle ||
        `${tournament.stage} · Official Slot List (${tournament.teams.length} Teams)`,
      showMatches: false,
      showBooyah: false,
      showBreakdown: false,
    };
    const canvas = document.createElement('canvas');
    await renderPointsTableCanvas(canvas, tournament, slotRows, slotConfig);
    return canvas.toDataURL('image/png');
  }
  const canvas = document.createElement('canvas');
  const exportConfig: PosterConfig =
    mode === 'champions' && !config.subtitle
      ? {
          ...config,
          subtitle: `${tournament.stage} · Champions Podium`,
        }
      : config;
  await renderPointsTableCanvas(canvas, tournament, rows, exportConfig);
  return canvas.toDataURL('image/png');
}

export async function generateMvpPosterPngDataUrl(
  tournament: Tournament,
  mvpRows: PlayerMvpStanding[],
  config: PosterConfig
): Promise<string> {
  const rows = mvpRows.slice(0, 12);
  const canvas = document.createElement('canvas');
  const palette = resolveThemePalette(config.theme);
  const effective = resolveEffectivePosterColors(config, palette);
  const backdrop = resolveBackdrop(config.backdropId || config.theme);
  const bgImageSrc = config.customBgDataUrl || backdrop?.dataUrl || null;
  const posterLogoSrc = resolvePosterLogoSrc(config.posterLogoDataUrl);

  const mvpBackdropPreset = findBackdropPresetById(config.backdropId || config.theme);
  const isMvpLightBackdrop = Boolean(
    config.autoContrastDarkText ?? mvpBackdropPreset?.lightSurface
  );
  const use3DMvp =
    !config.customBgDataUrl &&
    (Boolean(config.customGlbUrl) || is3DBackdropId(config.backdropId));
  let resolvedMvpBg = bgImageSrc;
  if (use3DMvp) {
    const rendered3D = await renderThreeBackdropToDataUrl({
      backdropId: config.backdropId || 'bd-3d-championship-trophy',
      primaryHex: effective.primary,
      secondaryHex: effective.secondary,
      lightSurface: isMvpLightBackdrop,
      customGlbUrl: config.customGlbUrl,
      width: 1080,
      height: 1350,
    });
    if (rendered3D) resolvedMvpBg = rendered3D;
  }

  const [bgImg, cutoutImg, posterLogoImg, ...teamLogoImgs] = await Promise.all([
    resolvedMvpBg ? loadImage(resolvedMvpBg) : Promise.resolve(null),
    config.characterCutoutDataUrl
      ? loadImage(config.characterCutoutDataUrl)
      : Promise.resolve(null),
    posterLogoSrc ? loadImage(posterLogoSrc) : Promise.resolve(null),
    ...rows.map((r) =>
      r.team.logoDataUrl ? loadImage(r.team.logoDataUrl) : Promise.resolve(null)
    ),
  ]);

  const width = 1440;
  const padX = 72;
  const hasPosterLogo = Boolean(posterLogoImg);
  const headerHeight = hasPosterLogo ? 280 : 210;
  const colHeaderHeight = 50;
  const rowHeight = 64;
  const rowGap = 8;
  const footerHeight = 76;

  const totalRowsHeight =
    Math.max(1, rows.length) * rowHeight +
    Math.max(0, rows.length - 1) * rowGap;
  const height =
    headerHeight + colHeaderHeight + totalRowsHeight + footerHeight + 36;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (bgImg) {
    drawCoverImage(ctx, bgImg, width, height);
    const scrimAlpha = Math.max(
      0,
      Math.min(0.85, (config.customBgScrim ?? 42) / 100)
    );
    const readabilityGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (isMvpLightBackdrop) {
      readabilityGrad.addColorStop(
        0,
        `rgba(245, 240, 230, ${(scrimAlpha * 0.25).toFixed(2)})`
      );
      readabilityGrad.addColorStop(
        0.58,
        `rgba(245, 240, 230, ${Math.min(0.62, scrimAlpha * 0.6 + 0.12).toFixed(2)})`
      );
      readabilityGrad.addColorStop(
        1,
        `rgba(235, 227, 212, ${Math.min(0.82, scrimAlpha * 0.75 + 0.2).toFixed(2)})`
      );
    } else {
      readabilityGrad.addColorStop(
        0,
        `rgba(6, 9, 16, ${(scrimAlpha * 0.65).toFixed(2)})`
      );
      readabilityGrad.addColorStop(
        0.55,
        `rgba(6, 9, 16, ${Math.min(0.88, scrimAlpha + 0.16).toFixed(2)})`
      );
      readabilityGrad.addColorStop(
        1,
        `rgba(4, 6, 12, ${Math.min(0.94, scrimAlpha + 0.34).toFixed(2)})`
      );
    }
    ctx.fillStyle = readabilityGrad;
    ctx.fillRect(0, 0, width, height);
  } else {
    drawThemeBackground(ctx, palette, width, height);
  }

  if (cutoutImg) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    const maxCutH = height * 0.65;
    const scale = Math.min(maxCutH / Math.max(1, cutoutImg.height), (width * 0.65) / Math.max(1, cutoutImg.width));
    const drawW = cutoutImg.width * scale;
    const drawH = cutoutImg.height * scale;
    ctx.drawImage(cutoutImg, width - drawW - 24, 36, drawW, drawH);
    ctx.restore();
  }

  ctx.strokeStyle = effective.primary;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  let headerCursorY = 48;
  if (posterLogoImg) {
    const targetH = 84;
    const targetW = Math.min(
      260,
      Math.round(
        (posterLogoImg.width / Math.max(1, posterLogoImg.height)) * targetH
      )
    );
    ctx.drawImage(
      posterLogoImg,
      width / 2 - targetW / 2,
      headerCursorY,
      targetW,
      targetH
    );
    headerCursorY += targetH + 14;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  if (config.organizer.trim()) {
    ctx.fillStyle = effective.primary;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(config.organizer.trim().toUpperCase(), width / 2, headerCursorY);
    headerCursorY += 28;
  }

  ctx.fillStyle = effective.headlineColor;
  ctx.font = '800 46px "Outfit", sans-serif';
  ctx.fillText('TOP FRAGGERS & MVP LEADERBOARD', width / 2, headerCursorY);
  headerCursorY += 54;

  ctx.fillStyle = effective.textColor;
  ctx.globalAlpha = 0.85;
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${(config.title || tournament.name).toUpperCase()} · ${tournament.stage.toUpperCase()}`,
    width / 2,
    headerCursorY
  );
  ctx.globalAlpha = 1;

  ctx.strokeStyle = effective.primary;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, headerHeight - 16);
  ctx.lineTo(width - padX, headerHeight - 16);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const tableLeft = padX;
  const tableRight = width - padX;
  const totalBoxWidth = 128;
  const colKillCenterX = tableRight - totalBoxWidth / 2;
  const colAvgX = tableRight - totalBoxWidth - 42;
  const colBestX = colAvgX - 130;
  const colMatchesX = colBestX - 130;
  const colTeamX = tableLeft + 470;

  const colHeaderY = headerHeight;
  drawRoundedRect(
    ctx,
    tableLeft,
    colHeaderY,
    tableRight - tableLeft,
    40,
    8
  );
  ctx.fillStyle = effective.headerBg;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = effective.headerText;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('#', tableLeft + 26, colHeaderY + 20);
  ctx.fillText('PLAYER IGN', tableLeft + 92, colHeaderY + 20);
  ctx.fillText('SQUAD', colTeamX, colHeaderY + 20);

  ctx.textAlign = 'right';
  ctx.fillText('MATCHES', colMatchesX, colHeaderY + 20);
  ctx.fillText('BEST', colBestX, colHeaderY + 20);
  ctx.fillText('AVG', colAvgX, colHeaderY + 20);

  ctx.textAlign = 'center';
  ctx.fillText('KILLS', colKillCenterX, colHeaderY + 20);

  let currentY = headerHeight + colHeaderHeight;
  rows.forEach((row, index) => {
    const isTop1 = row.rank === 1;
    const midY = currentY + rowHeight / 2;

    drawRoundedRect(
      ctx,
      tableLeft,
      currentY,
      tableRight - tableLeft,
      rowHeight,
      10
    );
    ctx.fillStyle = isTop1
      ? effective.r1Bg
      : index % 2 === 0
        ? effective.rowBg
        : effective.rowAltBg;
    ctx.fill();
    ctx.strokeStyle = isTop1 ? effective.primary : effective.borderColor;
    ctx.lineWidth = isTop1 ? 2 : 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isTop1 ? effective.r1Text : effective.textColor;
    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.fillText(String(row.rank).padStart(2, '0'), tableLeft + 34, midY);

    ctx.textAlign = 'left';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.playerName.slice(0, 20), tableLeft + 92, midY);

    const logoImg = teamLogoImgs[index];
    let teamTextX = colTeamX;
    if (logoImg) {
      const logoSize = 36;
      const ly = currentY + (rowHeight - logoSize) / 2;
      ctx.save();
      drawRoundedRect(ctx, colTeamX, ly, logoSize, logoSize, 7);
      ctx.clip();
      ctx.drawImage(logoImg, colTeamX, ly, logoSize, logoSize);
      ctx.restore();
      teamTextX = colTeamX + logoSize + 12;
    }

    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(
      `${row.team.tag ? `[${row.team.tag}] ` : ''}${row.team.name}`.slice(0, 18),
      teamTextX,
      midY
    );

    ctx.textAlign = 'right';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(String(row.matchesPlayed), colMatchesX, midY);
    ctx.fillText(String(row.bestMatchKills), colBestX, midY);
    ctx.fillText(row.avgKills.toFixed(1), colAvgX, midY);

    drawRoundedRect(
      ctx,
      tableRight - totalBoxWidth,
      currentY + 1,
      totalBoxWidth - 1,
      rowHeight - 2,
      9
    );
    ctx.fillStyle = effective.totalBg;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = effective.totalText;
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.fillText(String(row.totalKills), colKillCenterX, midY);

    currentY += rowHeight + rowGap;
  });

  const footerY = height - 46;
  ctx.textAlign = 'left';
  ctx.fillStyle = effective.textColor;
  ctx.globalAlpha = 0.75;
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'Ranked by Total Eliminations → MVP Rating → Best Single Match',
    padX,
    footerY
  );

  ctx.textAlign = 'right';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(
    new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    width - padX,
    footerY
  );
  ctx.globalAlpha = 1;

  return canvas.toDataURL('image/png');
}
