import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LiveScorer, SCORE_DELAY_MS, SLOT_MS, STALE_MS, type LiveScorerState } from '@/lib/liveScorer';

/** A scorer whose answers the test releases by hand, or after a fixed delay. */
function setup(roundTripMs?: number) {
  const calls: { input: number; resolve: (r: string) => void; reject: () => void }[] = [];
  const states: LiveScorerState<number, string>[] = [];
  const s = new LiveScorer<number, string>((input) => new Promise((resolve, reject) => {
    calls.push({ input, resolve, reject: () => reject(new Error('down')) });
    if (roundTripMs != null) setTimeout(() => resolve(`r${input}`), roundTripMs);
  }), (st) => states.push(st));
  return { s, calls, last: () => states[states.length - 1] };
}
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('LiveScorer', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('keeps giving readings when GPS updates arrive faster than the API answers', async () => {
    const { s, last } = setup(3_000);
    for (let i = 0; i < 20; i++) { s.submit(i); await tick(1_000); }
    expect(last().reading?.input).toBeGreaterThanOrEqual(14);
    expect(last().stale).toBe(false);
  });

  it('keeps scoring when updates never pause as long as the settling delay', async () => {
    const { s, calls } = setup(100);
    for (let i = 0; i < 20; i++) { s.submit(i); await tick(SCORE_DELAY_MS / 2); }
    expect(calls.length).toBeGreaterThan(3);
  });

  it('sends one request for a burst of changes, with the newest input', async () => {
    const { s, calls } = setup();
    s.submit(1); s.submit(2); s.submit(3);
    await tick(SCORE_DELAY_MS);
    expect(calls.map((c) => c.input)).toEqual([3]);
  });

  it('marks a reading stale once newer input has waited too long', async () => {
    const { s, calls, last } = setup();
    s.submit(1); await tick(SCORE_DELAY_MS);
    calls[0].resolve('r1'); await tick(0);
    s.submit(2);
    await tick(STALE_MS - 1);
    expect(last().stale).toBe(false);
    await tick(1);
    expect(last().stale).toBe(true);
  });

  it('does not age a reading while nothing has changed', async () => {
    const { s, calls, last } = setup();
    s.submit(1); await tick(SCORE_DELAY_MS);
    calls[0].resolve('r1'); await tick(STALE_MS * 10);
    expect(last()).toMatchObject({ stale: false, scoring: false, reading: { result: 'r1' } });
  });

  it('is not blocked by a request that never answers', async () => {
    const { s, calls, last } = setup();
    s.submit(1); await tick(SCORE_DELAY_MS);
    s.submit(2); await tick(SLOT_MS);
    expect(calls.map((c) => c.input)).toEqual([1, 2]);
    calls[1].resolve('r2'); await tick(0);
    expect(last().reading?.result).toBe('r2');
  });

  it('never lets a late answer replace a newer reading', async () => {
    const { s, calls, last } = setup();
    s.submit(1); await tick(SCORE_DELAY_MS);
    s.submit(2); await tick(SLOT_MS);
    calls[1].resolve('r2'); await tick(0);
    calls[0].resolve('r1'); await tick(0);
    expect(last().reading?.result).toBe('r2');
  });

  it('drops the reading when the newest request fails, and recovers on the next', async () => {
    const { s, calls, last } = setup();
    s.submit(1); await tick(SCORE_DELAY_MS); calls[0].resolve('r1'); await tick(0);
    s.submit(2); await tick(SCORE_DELAY_MS); calls[1].reject(); await tick(0);
    expect(last()).toMatchObject({ reading: null, error: true });
    s.submit(3); await tick(SCORE_DELAY_MS); calls[2].resolve('r3'); await tick(0);
    expect(last()).toMatchObject({ error: false, reading: { result: 'r3' } });
  });

  it('reports nothing after it is disposed', async () => {
    const { s, calls, last } = setup();
    s.submit(1); await tick(SCORE_DELAY_MS);
    s.dispose();
    const before = last();
    calls[0].resolve('r1'); await tick(STALE_MS);
    expect(last()).toBe(before);
  });
});
