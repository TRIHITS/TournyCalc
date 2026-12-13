import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';
import { build as viteBuild } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function findCompiledCss(distDir) {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) return null;
  const files = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
  if (files.length === 0) return null;
  return files
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
    .join('\n');
}

function readAssetDataUrl(relSegments, mimeType) {
  const absPath = path.join(ROOT_DIR, ...relSegments);
  if (!fs.existsSync(absPath)) return '';
  return `data:${mimeType};base64,${fs.readFileSync(absPath).toString('base64')}`;
}

export async function buildOfflineHtmlBundle() {
  const distDir = path.join(ROOT_DIR, 'dist');
  let cssContent = findCompiledCss(distDir);

  if (!cssContent) {
    await viteBuild({ root: ROOT_DIR, logLevel: 'silent' });
    cssContent = findCompiledCss(distDir);
  }

  if (!cssContent) {
    throw new Error('Compiled CSS not found for offline bundle.');
  }

  const dagLogoDataUrl = readAssetDataUrl(
    ['public', 'assets', 'aistudio', '100249-cleaned_c372c4be.png'],
    'image/png'
  );
  const splashLogoDataUrl = readAssetDataUrl(
    ['public', 'assets', 'aistudio', 'IMG_20261206_144952_29210acc.jpg'],
    'image/jpeg'
  );

  const offlinePlugin = {
    name: 'dag-offline-bundle-plugin',
    setup(build) {
      build.onResolve({ filter: /^virtual:pwa-register$/ }, () => ({
        path: 'virtual:pwa-register',
        namespace: 'pwa-stub',
      }));
      build.onLoad({ filter: /.*/, namespace: 'pwa-stub' }, () => ({
        contents: `export function registerSW(options) {
  if (
    typeof window !== 'undefined' &&
    window.__DAG_STATIC_BUNDLE__ &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    window.location.protocol !== 'file:'
  ) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function (err) {
        if (options && typeof options.onRegisterError === 'function') {
          options.onRegisterError(err);
        }
      });
    });
  }
  return function () {};
}`,
        loader: 'js',
      }));
      build.onResolve({ filter: /\.css$/ }, (args) => ({
        path: args.path,
        namespace: 'css-stub',
      }));
      build.onLoad({ filter: /.*/, namespace: 'css-stub' }, () => ({
        contents: '',
        loader: 'js',
      }));
    },
  };

  const result = await esbuild.build({
    entryPoints: [path.join(ROOT_DIR, 'src', 'main.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
    jsx: 'automatic',
    target: ['es2019', 'chrome75', 'edge79', 'firefox78', 'safari13'],
    plugins: [offlinePlugin],
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });

  let jsBundle = result.outputFiles?.[0]?.text || '';
  if (!jsBundle) {
    throw new Error('Failed to generate offline JS bundle.');
  }

  if (dagLogoDataUrl) {
    jsBundle = jsBundle
      .split('./assets/aistudio/100249-cleaned_c372c4be.png')
      .join(dagLogoDataUrl)
      .split('/assets/aistudio/100249-cleaned_c372c4be.png')
      .join(dagLogoDataUrl);
  }
  if (splashLogoDataUrl) {
    jsBundle = jsBundle
      .split('./assets/aistudio/IMG_20261206_144952_29210acc.jpg')
      .join(splashLogoDataUrl)
      .split('/assets/aistudio/IMG_20261206_144952_29210acc.jpg')
      .join(splashLogoDataUrl);
  }

  const safeCss = cssContent.replace(/<\/style/gi, '<\\/style');
  const safeJs = jsBundle.replace(/<\/script/gi, '<\\/script');

  const offlineReviewHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="format-detection" content="telephone=no" />
    <meta name="theme-color" content="#07040c" />
    <meta name="application-name" content="TournyCalc" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="TournyCalc" />
    <title>TournyCalc</title>
    ${dagLogoDataUrl ? `<link rel="icon" type="image/png" href="${dagLogoDataUrl}" />` : ''}
    <style>${safeCss}</style>
  </head>
  <body class="bg-[#07040c] text-slate-100 antialiased selection:bg-purple-500/30 selection:text-purple-200">
    <div id="root"></div>
    <script>window.__DAG_OFFLINE_REVIEW_BUILD__ = true;</script>
    <script>${safeJs}</script>
  </body>
</html>
`;

  const staticBundleHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="format-detection" content="telephone=no" />
    <meta name="theme-color" content="#0f172a" />
    <meta name="application-name" content="TournyCalc" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="TournyCalc" />
    <title>TournyCalc</title>
    <link rel="manifest" href="./manifest.json" />
    <link rel="icon" type="image/png" sizes="192x192" href="./icon-192.png" />
    <link rel="icon" type="image/png" sizes="512x512" href="./icon-512.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png" />
    <meta
      name="description"
      content="Free Fire Esports Tournament Points Calculator and Live Discord Sync"
    />
    <script>
      window.__DAG_STATIC_BUNDLE__ = true;
      window.__DAG_DEFERRED_PROMPT__ = null;
      window.addEventListener('beforeinstallprompt', function (e) {
        e.preventDefault();
        window.__DAG_DEFERRED_PROMPT__ = e;
        window.dispatchEvent(new CustomEvent('dag-install-ready'));
      });
      window.addEventListener('appinstalled', function () {
        window.__DAG_DEFERRED_PROMPT__ = null;
        window.dispatchEvent(new CustomEvent('dag-app-installed'));
      });
    </script>
    <style>${safeCss}</style>
  </head>
  <body class="bg-[#0B0E14] text-slate-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
    <div id="root"></div>
    <script>${safeJs}</script>
  </body>
</html>
`;

  const offlineDir = path.join(ROOT_DIR, 'offline-build');
  fs.mkdirSync(offlineDir, { recursive: true });
  const offlineOutPath = path.join(offlineDir, 'dag-tournycalc-offline.html');
  fs.writeFileSync(offlineOutPath, offlineReviewHtml, 'utf8');

  if (fs.existsSync(distDir)) {
    fs.writeFileSync(
      path.join(distDir, 'dag-tournycalc-offline.html'),
      offlineReviewHtml,
      'utf8'
    );
  }

  // Write the 5-file self-contained static web bundle (index.html + manifest.json + sw.js + icon-192.png + icon-512.png)
  const staticTargets = [path.join(ROOT_DIR, 'static-bundle')];
  if (fs.existsSync(distDir)) {
    staticTargets.push(path.join(distDir, 'static-bundle'));
  }

  const publicFilesToCopy = [
    'manifest.json',
    'sw.js',
    'icon-192.png',
    'icon-512.png',
    'pwa-192x192.png',
    'pwa-maskable-512x512.png',
    'apple-touch-icon.png',
  ];

  for (const targetDir of staticTargets) {
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'index.html'), staticBundleHtml, 'utf8');
    for (const fileName of publicFilesToCopy) {
      const srcFile = path.join(ROOT_DIR, 'public', fileName);
      if (fs.existsSync(srcFile)) {
        fs.copyFileSync(srcFile, path.join(targetDir, fileName));
      }
    }
  }

  return offlineOutPath;
}

if (process.argv[1] === __filename) {
  buildOfflineHtmlBundle()
    .then((outPath) => {
      console.log(`Offline HTML & static PWA bundle generated (${outPath})`);
    })
    .catch((err) => {
      console.error('Failed to build offline HTML bundle:', err);
      process.exit(1);
    });
}
