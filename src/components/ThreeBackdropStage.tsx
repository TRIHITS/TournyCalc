import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildThreeBackdropScene,
  loadCustomGlbIntoHeroGroup,
} from '../utils/threeBackdropBuilder';

interface ThreeBackdropStageProps {
  backdropId: string;
  primaryHex: string;
  secondaryHex: string;
  lightSurface?: boolean;
  customGlbUrl?: string;
  scrimFraction: number;
  onSnapshotReady?: (dataUrl: string) => void;
  onGlbError?: (msg: string) => void;
}

export const ThreeBackdropStage: React.FC<ThreeBackdropStageProps> = ({
  backdropId,
  primaryHex,
  secondaryHex,
  lightSurface = false,
  customGlbUrl,
  scrimFraction,
  onSnapshotReady,
  onGlbError,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const snapshotCallbackRef = useRef(onSnapshotReady);
  const glbErrorCallbackRef = useRef(onGlbError);
  snapshotCallbackRef.current = onSnapshotReady;
  glbErrorCallbackRef.current = onGlbError;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let roomEnv: RoomEnvironment | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const disposables: Array<{ dispose: () => void }> = [];

    try {
      const width = Math.max(240, container.clientWidth || 360);
      const height = Math.max(320, container.clientHeight || 560);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });

      const gl = renderer.getContext();
      const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
      const glRenderer = debugExt
        ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '')
        : '';
      const isSoftwareGl =
        /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(
          glRenderer
        );

      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = false;

      const domEl = renderer.domElement;
      domEl.style.width = '100%';
      domEl.style.height = '100%';
      domEl.style.display = 'block';
      container.replaceChildren(domEl);

      const scene = new THREE.Scene();
      pmrem = new THREE.PMREMGenerator(renderer);
      roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
      camera.position.set(0, 0.55, 5.1);
      camera.lookAt(0, 0.45, 0);

      const built = buildThreeBackdropScene(scene, {
        backdropId,
        primaryHex,
        secondaryHex,
        lightSurface,
      });
      disposables.push(...built.disposables);

      const activeRenderer = renderer;
      let snapshotEmitted = false;
      const emitSnapshot = () => {
        if (snapshotEmitted || disposed) return;
        snapshotEmitted = true;
        try {
          const url = activeRenderer.domElement.toDataURL('image/png');
          snapshotCallbackRef.current?.(url);
        } catch {
          // Ignore snapshot capture issues
        }
      };

      if (customGlbUrl) {
        void loadCustomGlbIntoHeroGroup(customGlbUrl, built.heroGroup)
          .then(() => {
            if (disposed) return;
            activeRenderer.render(scene, camera);
            snapshotEmitted = false;
            emitSnapshot();
          })
          .catch((err) => {
            if (disposed) return;
            glbErrorCallbackRef.current?.(
              err instanceof Error
                ? err.message
                : 'Could not load 3D .GLB model.'
            );
          });
      }

      const handleResize = () => {
        if (disposed || !container) return;
        const w = Math.max(240, container.clientWidth);
        const h = Math.max(320, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        activeRenderer.setSize(w, h, false);
      };

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(container);
      }

      const gl2 = gl as WebGL2RenderingContext;
      const afterDraw = (cb: () => void) => {
        if (disposed) return;
        if (!isSoftwareGl || typeof gl2.fenceSync !== 'function') {
          rafId = window.requestAnimationFrame(cb);
          return;
        }
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          rafId = window.requestAnimationFrame(cb);
          return;
        }
        const poll = () => {
          if (disposed) {
            try {
              gl2.deleteSync(sync);
            } catch {
              // Ignore
            }
            return;
          }
          const status = gl2.clientWaitSync(sync, 0, 0);
          if (status === gl2.TIMEOUT_EXPIRED) {
            window.setTimeout(poll, 16);
          } else {
            gl2.deleteSync(sync);
            rafId = window.requestAnimationFrame(cb);
          }
        };
        rafId = window.requestAnimationFrame(poll);
      };

      let angle = 0;
      const tick = () => {
        if (disposed) return;
        angle += isSoftwareGl ? 0.008 : 0.006;
        built.heroGroup.rotation.y = Math.sin(angle) * 0.24;
        built.particles.rotation.y = angle * 0.18;
        activeRenderer.render(scene, camera);
        emitSnapshot();
        afterDraw(tick);
      };

      tick();
    } catch {
      // Fall back gracefully to poster CSS background if WebGL context is unavailable
    }

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // Ignore
        }
      });
      roomEnv?.dispose();
      envRT?.dispose();
      pmrem?.dispose();
      renderer?.dispose();
      if (container) {
        container.replaceChildren();
      }
    };
  }, [backdropId, primaryHex, secondaryHex, lightSurface, customGlbUrl]);

  const scrimGradient = lightSurface
    ? `linear-gradient(180deg, rgba(245,240,230,${(scrimFraction * 0.25).toFixed(2)}) 0%, rgba(245,240,230,${Math.min(0.65, scrimFraction * 0.52).toFixed(2)}) 50%, rgba(235,228,214,${Math.min(0.84, scrimFraction * 0.72).toFixed(2)}) 100%)`
    : `linear-gradient(180deg, rgba(6,9,16,${(scrimFraction * 0.42).toFixed(2)}) 0%, rgba(6,9,16,${Math.min(0.85, scrimFraction + 0.14).toFixed(2)}) 52%, rgba(4,6,12,${Math.min(0.92, scrimFraction + 0.3).toFixed(2)}) 100%)`;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <div ref={containerRef} className="h-full w-full" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: scrimGradient }}
      />
    </div>
  );
};
