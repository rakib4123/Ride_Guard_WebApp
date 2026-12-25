import type { TripLog } from '@rideguard/shared';
import { TripsRepository } from './trips.repository';

type Http = (url: string, init?: RequestInit) => Promise<Response>;

/** Supabase returns at most this many rows per request. */
const PAGE = 1_000;

/**
 * Research trips in a Supabase table (DEPLOY.md has the SQL), so they survive a
 * redeploy. Uses the server-side key: the table has no policies, so nothing
 * but this API can read or write it.
 */
export class SupabaseTripsRepository implements TripsRepository {
  private readonly table: string;
  private readonly headers: Record<string, string>;

  constructor(url: string, key: string, private readonly http: Http = fetch) {
    this.table = `${url.replace(/\/+$/, '')}/rest/v1/research_trips`;
    this.headers = { apikey: key, 'Content-Type': 'application/json' };
    // Legacy service_role keys are JWTs and also go in Authorization; the new
    // sb_secret_ keys are not, and are refused there.
    if (key.startsWith('eyJ')) this.headers.Authorization = `Bearer ${key}`;
  }

  async save(trip: TripLog): Promise<TripLog> {
    await this.request(this.table, {
      method: 'POST',
      headers: { ...this.headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ trip_id: trip.trip_id, data: trip }),
    });
    return trip;
  }

  async findAll(): Promise<TripLog[]> {
    const out: TripLog[] = [];
    for (;;) {
      const rows = await this.rows(`?select=data&order=created_at,trip_id&limit=${PAGE}&offset=${out.length}`);
      out.push(...rows);
      if (rows.length < PAGE) return out;
    }
  }

  async findById(id: string): Promise<TripLog | null> {
    return (await this.rows(`?select=data&trip_id=eq.${encodeURIComponent(id)}`))[0] ?? null;
  }

  async count(): Promise<number> {
    const res = await this.request(`${this.table}?select=trip_id&limit=1`, {
      headers: { ...this.headers, Prefer: 'count=exact' },
    });
    return Number(res.headers.get('content-range')?.split('/')[1] ?? 0);
  }

  private async rows(query: string): Promise<TripLog[]> {
    const res = await this.request(this.table + query, { headers: this.headers });
    return ((await res.json()) as { data: TripLog }[]).map((r) => r.data);
  }

  private async request(url: string, init: RequestInit): Promise<Response> {
    const res = await this.http(url, { ...init, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Trip database ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res;
  }
}
