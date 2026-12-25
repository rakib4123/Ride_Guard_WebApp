import { describe, it, expect } from 'vitest';
import { keepScreenAwake } from '@/lib/wakeLock';

/** A stand-in for the browser: locks drop when the page hides, as the spec says. */
function browser({ supported = true, refuse = false } = {}) {
  const held = new Set<object>();
  let onVis: (() => void) | null = null;
  let visibilityState = 'visible';
  const request = async () => {
    if (refuse || visibilityState !== 'visible') throw new Error('NotAllowedError');
    let onRelease: (() => void) | null = null;
    const lock = {
      release: async () => { if (held.delete(lock)) onRelease?.(); },
      addEventListener: (_: 'release', f: () => void) => { onRelease = f; },
    };
    held.add(lock);
    return lock;
  };
  const doc = {
    get visibilityState() { return visibilityState; },
    addEventListener: (_: string, f: () => void) => { onVis = f; },
    removeEventListener: () => { onVis = null; },
  };
  return {
    held, nav: supported ? { wakeLock: { request } } : {}, doc,
    show: async (visible: boolean) => {
      visibilityState = visible ? 'visible' : 'hidden';
      if (!visible) for (const l of [...held]) await (l as { release(): Promise<void> }).release();
      onVis?.();
      await settle();
    },
  };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('keepScreenAwake', () => {
  it('holds a lock until it is released', async () => {
    const b = browser(); const seen: boolean[] = [];
    const release = keepScreenAwake(b.nav, b.doc, (on) => seen.push(on));
    await settle();
    expect(b.held.size).toBe(1);
    expect(seen.at(-1)).toBe(true);
    release(); await settle();
    expect(b.held.size).toBe(0);
  });

  it('takes the lock again when the rider comes back to the page', async () => {
    const b = browser(); const seen: boolean[] = [];
    keepScreenAwake(b.nav, b.doc, (on) => seen.push(on));
    await settle();
    await b.show(false);
    expect(b.held.size).toBe(0);
    await b.show(true);
    expect(b.held.size).toBe(1);
    expect(seen.at(-1)).toBe(true);
  });

  it('does not leave a lock behind when released before the browser answers', async () => {
    const b = browser();
    keepScreenAwake(b.nav, b.doc, () => {})();
    await settle();
    expect(b.held.size).toBe(0);
  });

  it('reports when the screen cannot be kept on', async () => {
    for (const b of [browser({ supported: false }), browser({ refuse: true })]) {
      const seen: boolean[] = [];
      keepScreenAwake(b.nav, b.doc, (on) => seen.push(on));
      await settle();
      expect(seen).toEqual([false]);
    }
  });
});
