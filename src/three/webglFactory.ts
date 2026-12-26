import * as THREE from 'three';

export type WebGLFallbackTier = 'ideal' | 'relaxed' | 'minimal' | 'bare';

export interface SafeWebGLRendererResult {
  renderer: THREE.WebGLRenderer;
  tier: WebGLFallbackTier;
}

export interface SafeWebGLFactoryDeps {
  createCanvas?: () => HTMLCanvasElement;
  createRenderer?: (
    params?: THREE.WebGLRendererParameters
  ) => THREE.WebGLRenderer;
}

/**
 * Multi-tier Graceful Fallback Ladder for creating a THREE.WebGLRenderer.
 *
 * Uses a fresh `<canvas>` per attempt because certain drivers (notably Linux
 * Chrome ANGLE-Vulkan / Wayland / Mesa) taint a canvas after a failed
 * `getContext()` call with strict attributes.
 */
export function createSafeWebGLRenderer(
  wantAA: boolean,
  deps: SafeWebGLFactoryDeps = {}
): SafeWebGLRendererResult {
  const makeCanvas =
    deps.createCanvas ?? (() => document.createElement('canvas'));
  const makeRenderer =
    deps.createRenderer ??
    ((params?: THREE.WebGLRendererParameters) =>
      params ? new THREE.WebGLRenderer(params) : new THREE.WebGLRenderer());

  const attempts: Array<{
    tier: WebGLFallbackTier;
    buildParams: () => THREE.WebGLRendererParameters | undefined;
  }> = [
    {
      tier: 'ideal',
      buildParams: () => ({
        canvas: makeCanvas(),
        antialias: wantAA,
        alpha: false,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
      }),
    },
    {
      tier: 'relaxed',
      buildParams: () => ({
        canvas: makeCanvas(),
        antialias: false,
        alpha: false,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      }),
    },
    {
      tier: 'minimal',
      buildParams: () => ({
        canvas: makeCanvas(),
      }),
    },
    {
      tier: 'bare',
      buildParams: () => undefined,
    },
  ];

  let lastError: unknown = null;

  for (const attempt of attempts) {
    try {
      const params = attempt.buildParams();
      const renderer = makeRenderer(params);
      return { renderer, tier: attempt.tier };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(String(lastError ?? 'Failed to initialize WebGL context'));
}

/**
 * Safely query hardware WebGL2 MSAA sample count via `gl.getParameter(gl.MAX_SAMPLES)`.
 * Returns a clamped integer in `[0, maxCap]` (0 when WebGL1, unsupported, or < 2).
 */
export function resolveSafeMsaaSamples(
  renderer: Pick<THREE.WebGLRenderer, 'capabilities' | 'getContext'>,
  maxCap = 4
): number {
  if (!renderer.capabilities?.isWebGL2) {
    return 0;
  }

  let glMaxSamples = 0;
  try {
    const gl = renderer.getContext() as WebGL2RenderingContext | null;
    if (gl && typeof gl.getParameter === 'function' && typeof gl.MAX_SAMPLES === 'number') {
      const queried = Number(gl.getParameter(gl.MAX_SAMPLES));
      if (Number.isFinite(queried) && queried > 0) {
        glMaxSamples = Math.floor(queried);
      }
    }
  } catch {
    return 0;
  }

  const capSamples =
    typeof renderer.capabilities.maxSamples === 'number' &&
    renderer.capabilities.maxSamples > 0
      ? Math.floor(renderer.capabilities.maxSamples)
      : glMaxSamples;

  const effective = Math.min(glMaxSamples, capSamples, maxCap);
  return effective >= 2 ? effective : 0;
}
