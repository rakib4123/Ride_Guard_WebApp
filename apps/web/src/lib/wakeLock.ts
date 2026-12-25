interface Lock {
  release(): Promise<void>;
  addEventListener(type: 'release', f: () => void): void;
}
interface Nav { wakeLock?: { request(type: 'screen'): Promise<Lock> } }
interface Doc {
  readonly visibilityState: string;
  addEventListener(type: 'visibilitychange', f: () => void): void;
  removeEventListener(type: 'visibilitychange', f: () => void): void;
}

/**
 * Keep the screen on until the returned function is called. A phone that locks
 * itself suspends the page, and with it GPS and every alert.
 *
 * The browser drops the lock whenever the page is hidden, so it is taken again
 * when the rider comes back. `onChange` says whether the screen is being held
 * on; false means the phone may lock (unsupported browser, battery saver).
 */
export function keepScreenAwake(nav: Nav, doc: Doc, onChange: (held: boolean) => void): () => void {
  if (!nav.wakeLock) { onChange(false); return () => {}; }
  const api = nav.wakeLock;
  let done = false;
  let asking = false;
  let lock: Lock | null = null;

  const take = async () => {
    if (done || asking || lock || doc.visibilityState !== 'visible') return;
    asking = true;
    try {
      const got = await api.request('screen');
      if (done) { void got.release(); return; }
      lock = got;
      got.addEventListener('release', () => {
        lock = null;
        if (!done) onChange(false);
      });
      onChange(true);
    } catch {
      if (!done) onChange(false);
    } finally { asking = false; }
  };
  const onVisible = () => { void take(); };

  doc.addEventListener('visibilitychange', onVisible);
  void take();
  return () => {
    done = true;
    doc.removeEventListener('visibilitychange', onVisible);
    void lock?.release();
  };
}
