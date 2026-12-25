import type { NextFunction, Request, Response } from 'express';

/** Fixed-window request counter. Memory is bounded: every window starts empty. */
export class RateLimiter {
  private counts = new Map<string, number>();
  private windowStart = 0;

  constructor(private readonly max: number, private readonly windowMs: number) {}

  /** Count one request; false when the client is over its limit. */
  take(key: string, now = Date.now()): boolean {
    if (now - this.windowStart >= this.windowMs) {
      this.windowStart = now;
      this.counts.clear();
    }
    const n = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, n);
    return n <= this.max;
  }
}

/**
 * Who is calling. Render sits behind Cloudflare, which sets cf-connecting-ip
 * itself; X-Forwarded-For can be written by the caller, so it is never used as
 * an identity. Behind some other proxy the caller is unknown (null): limiting by
 * the proxy's own address would lock every rider out together.
 */
export function clientKey(req: Pick<Request, 'headers' | 'socket'>): string | null {
  const cf = req.headers['cf-connecting-ip'];
  if (typeof cf === 'string' && cf) return cf;
  if (req.headers['x-forwarded-for']) return null;
  return req.socket.remoteAddress ?? null;
}

/**
 * Requests per minute per client. A riding phone scores about twice a second
 * at most, and one mobile-network address can stand for many riders, so these
 * stop floods, not riders.
 */
const PER_MINUTE: [prefix: string, max: number][] = [
  ['/api/traffic', 20],
  ['/api/trips', 60],
  ['/api/score', 1_200],
  ['/api/presence', 1_200],
  ['/api/hotspots', 300],
];

export function rateLimit() {
  const limits = PER_MINUTE.map(([prefix, max]) => ({ prefix, limiter: new RateLimiter(max, 60_000) }));
  return (req: Request, res: Response, next: NextFunction) => {
    const hit = limits.find((l) => req.path.startsWith(l.prefix));
    const key = hit && req.method !== 'OPTIONS' ? clientKey(req) : null;
    if (!hit || key == null || hit.limiter.take(key)) { next(); return; }
    res.status(429).set('Retry-After', '60').json({ statusCode: 429, message: 'Too many requests. Try again in a minute.' });
  };
}
