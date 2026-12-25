/** Let a burst of changes (new fix, new road, new weather) settle into one request. */
export const SCORE_DELAY_MS = 500;
/** A request this old no longer holds up the next one (its answer still counts if it comes). */
export const SLOT_MS = 8_000;
/** Once newer conditions have waited this long, the old reading is not "now" any more. */
export const STALE_MS = 10_000;

export interface LiveReading<I, R> {
  input: I;
  result: R;
  /** When these conditions were measured (ms epoch), not when the answer came. */
  at: number;
}

export interface LiveScorerState<I, R> {
  reading: LiveReading<I, R> | null;
  /** Newer conditions exist and have gone unanswered too long: do not show `reading` as current. */
  stale: boolean;
  /** The newest request failed. */
  error: boolean;
  scoring: boolean;
}

interface Asked {
  seq: number;
  sentAt: number;
  /** When something newer than this was first submitted. */
  newerAt: number | null;
}

/**
 * Scores a stream of changing conditions, one request at a time, always with
 * the newest input.
 *
 * During a ride GPS changes the input about once a second. Dropping the answer
 * in flight on every change meant that an API slower than that never got to
 * give a reading, while the last one stayed on screen as if it were current.
 * Here every answer counts unless a newer one is already in, and a reading that
 * has fallen behind says so.
 */
export class LiveScorer<I, R> {
  private state: LiveScorerState<I, R> = { reading: null, stale: false, error: false, scoring: false };
  private seq = 0;
  private pending: { input: I; at: number; since: number } | null = null;
  private inFlight: Asked[] = [];
  private shown: Asked | null = null;
  private sendTimer: ReturnType<typeof setTimeout> | null = null;
  private staleTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(
    private readonly score: (input: I) => Promise<R>,
    private readonly onChange: (s: LiveScorerState<I, R>) => void,
  ) {}

  submit(input: I): void {
    if (this.disposed) return;
    const now = Date.now();
    for (const a of [...this.inFlight, ...(this.shown ? [this.shown] : [])]) a.newerAt ??= now;
    this.pending = { input, at: now, since: this.pending?.since ?? now };
    this.scheduleSend();
    this.watchStale();
  }

  dispose(): void {
    this.disposed = true;
    if (this.sendTimer) clearTimeout(this.sendTimer);
    if (this.staleTimer) clearTimeout(this.staleTimer);
  }

  private scheduleSend(): void {
    if (this.sendTimer) clearTimeout(this.sendTimer);
    this.sendTimer = null;
    if (!this.pending) return;
    // Measured from the FIRST waiting change, so steady updates cannot push it back for ever.
    const settled = this.pending.since + SCORE_DELAY_MS;
    const current = this.current();
    const free = current ? current.sentAt + SLOT_MS : 0;
    this.sendTimer = setTimeout(() => this.send(), Math.max(0, Math.max(settled, free) - Date.now()));
  }

  /** The newest request, while it is still unanswered. */
  private current(): Asked | undefined {
    return this.inFlight.find((a) => a.seq === this.seq);
  }

  private send(): void {
    this.sendTimer = null;
    if (!this.pending) return;
    const { input, at } = this.pending;
    this.pending = null;
    const asked: Asked = { seq: ++this.seq, sentAt: Date.now(), newerAt: null };
    this.inFlight.push(asked);
    this.set({ error: false, scoring: true });
    this.score(input).then(
      (result) => this.settle(asked, () => {
        if (this.shown && this.shown.seq > asked.seq) return; // a newer answer is already in
        this.shown = asked;
        this.set({ reading: { input, result, at }, stale: false, error: false });
        this.watchStale();
      }),
      () => this.settle(asked, () => {
        if (asked.seq !== this.seq) return; // superseded: the newer request decides
        // A failed re-score must not leave the previous reading looking current.
        this.shown = null;
        this.set({ reading: null, stale: false, error: true });
      }),
    );
  }

  private settle(asked: Asked, apply: () => void): void {
    if (this.disposed) return;
    this.inFlight = this.inFlight.filter((a) => a !== asked);
    apply();
    this.set({ scoring: this.current() != null });
    this.scheduleSend();
  }

  private watchStale(): void {
    if (this.staleTimer) clearTimeout(this.staleTimer);
    this.staleTimer = null;
    if (this.shown?.newerAt == null || this.state.stale) return;
    this.staleTimer = setTimeout(() => this.set({ stale: true }),
      Math.max(0, this.shown.newerAt + STALE_MS - Date.now()));
  }

  private set(patch: Partial<LiveScorerState<I, R>>): void {
    this.state = { ...this.state, ...patch };
    this.onChange(this.state);
  }
}
