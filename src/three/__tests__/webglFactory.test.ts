import { describe, expect, it, vi } from 'vitest';
import type * as THREE from 'three';
import {
  createSafeWebGLRenderer,
  resolveSafeMsaaSamples,
} from '../webglFactory';

describe('createSafeWebGLRenderer fallback ladder', () => {
  it('returns ideal tier immediately when WebGL context succeeds', () => {
    const fakeCanvas = { id: 'c1' } as unknown as HTMLCanvasElement;
    const fakeRenderer = { domElement: fakeCanvas } as unknown as THREE.WebGLRenderer;
    const createRenderer = vi.fn().mockReturnValue(fakeRenderer);

    const res = createSafeWebGLRenderer(true, {
      createCanvas: () => fakeCanvas,
      createRenderer,
    });

    expect(res.tier).toBe('ideal');
    expect(res.renderer).toBe(fakeRenderer);
    expect(createRenderer).toHaveBeenCalledTimes(1);
    expect(createRenderer).toHaveBeenCalledWith({
      canvas: fakeCanvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });
  });

  it('falls back to relaxed tier with a fresh canvas when ideal attributes fail', () => {
    let canvasCount = 0;
    const canvases: HTMLCanvasElement[] = [];
    const fakeRenderer = { ok: true } as unknown as THREE.WebGLRenderer;
    const createRenderer = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error(
          'THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.'
        );
      })
      .mockReturnValueOnce(fakeRenderer);

    const res = createSafeWebGLRenderer(true, {
      createCanvas: () => {
        const c = { id: `c${++canvasCount}` } as unknown as HTMLCanvasElement;
        canvases.push(c);
        return c;
      },
      createRenderer,
    });

    expect(res.tier).toBe('relaxed');
    expect(res.renderer).toBe(fakeRenderer);
    expect(canvases).toHaveLength(2);
    expect(canvases[0]).not.toBe(canvases[1]);
    expect(createRenderer).toHaveBeenNthCalledWith(2, {
      canvas: canvases[1],
      antialias: false,
      alpha: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    });
  });

  it('falls back to minimal { canvas } tier when ideal and relaxed both fail', () => {
    let canvasCount = 0;
    const fakeRenderer = { ok: 'minimal' } as unknown as THREE.WebGLRenderer;
    const createRenderer = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error('ideal failed');
      })
      .mockImplementationOnce(() => {
        throw new Error('relaxed failed');
      })
      .mockReturnValueOnce(fakeRenderer);

    const res = createSafeWebGLRenderer(true, {
      createCanvas: () => ({ id: `c${++canvasCount}` } as unknown as HTMLCanvasElement),
      createRenderer,
    });

    expect(res.tier).toBe('minimal');
    expect(res.renderer).toBe(fakeRenderer);
    expect(createRenderer).toHaveBeenCalledTimes(3);
    const thirdArg = createRenderer.mock.calls[2][0];
    expect(Object.keys(thirdArg)).toEqual(['canvas']);
  });
});

describe('resolveSafeMsaaSamples', () => {
  it('clamps WebGL2 gl.MAX_SAMPLES to 4', () => {
    const renderer = {
      capabilities: { isWebGL2: true, maxSamples: 8 },
      getContext: () => ({
        MAX_SAMPLES: 0x8d57,
        getParameter: () => 8,
      }),
    } as unknown as THREE.WebGLRenderer;

    expect(resolveSafeMsaaSamples(renderer)).toBe(4);
  });

  it('respects lower driver MAX_SAMPLES such as 2', () => {
    const renderer = {
      capabilities: { isWebGL2: true, maxSamples: 4 },
      getContext: () => ({
        MAX_SAMPLES: 0x8d57,
        getParameter: () => 2,
      }),
    } as unknown as THREE.WebGLRenderer;

    expect(resolveSafeMsaaSamples(renderer)).toBe(2);
  });

  it('returns 0 on WebGL1, zero MAX_SAMPLES, or driver query error', () => {
    const webgl1 = {
      capabilities: { isWebGL2: false, maxSamples: 0 },
      getContext: () => ({}),
    } as unknown as THREE.WebGLRenderer;
    expect(resolveSafeMsaaSamples(webgl1)).toBe(0);

    const zeroSamples = {
      capabilities: { isWebGL2: true, maxSamples: 4 },
      getContext: () => ({
        MAX_SAMPLES: 0x8d57,
        getParameter: () => 0,
      }),
    } as unknown as THREE.WebGLRenderer;
    expect(resolveSafeMsaaSamples(zeroSamples)).toBe(0);

    const throwingGl = {
      capabilities: { isWebGL2: true, maxSamples: 4 },
      getContext: () => ({
        MAX_SAMPLES: 0x8d57,
        getParameter: () => {
          throw new Error('driver error');
        },
      }),
    } as unknown as THREE.WebGLRenderer;
    expect(resolveSafeMsaaSamples(throwingGl)).toBe(0);
  });
});
