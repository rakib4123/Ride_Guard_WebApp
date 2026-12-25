# Deploying RideGuard

RideGuard runs on one Linux server with Docker, and a Cloudflare Tunnel makes it public. The live
site is https://rideguard.mrhtech.xyz.

| Container | What |
| --- | --- |
| `proxy` (Caddy) | the only open port, `127.0.0.1:3300`; sends `/api/*` to the API and the rest to the web app |
| `web` (`apps/web`, Next.js) | the rider-facing site |
| `api` (`apps/api`, NestJS) | scoring + trip logging API |
| `model` (`apps/model`, FastAPI) | the trained model, reachable only by the API |

Sign-in, rider profiles and saved trips live in **Supabase**.

> **Guests need no account.** Everyone can use the app without signing in.
> Supabase (step 3) is what lets riders sign in to save rides and see them on
> the Trips screen; without it the app still works, but nobody can save trips.

The browser also calls OpenStreetMap (search, routing), CARTO (map tiles) and Open-Meteo directly.

> The site is offline whenever the server is. Phones that have opened it before can still open the
> app, but get no scores.

---

## 1. Get the files

You need Docker with the Compose plugin. The containers use about 250 MB of memory when idle.

```bash
mkdir rideguard && cd rideguard
git clone https://github.com/rakib4123/Ride_Guard_WebApp.git src
cp src/deploy/{Dockerfile,Dockerfile.model,Caddyfile,compose.yml} .
cp src/deploy/.env.example .env && chmod 600 .env
mkdir data
```

The API runs as user ID 1000, which must be able to write to `data`
(`sudo chown 1000 data` if yours is different). The trained model is in the repo
(`apps/model/artifacts/`), so no dataset is needed.

---

## 2. Settings

Fill in `.env`:

- `SITE_URL` = your public address. Only pages from this address may call the API from another site.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` = from step 3.
- `NEXT_PUBLIC_CARTO_KEY` = a CARTO basemaps key. Without it every map tile shows an
  "API KEY REQUIRED" watermark. Get one free (non-commercial, up to 5M requests/month) at
  https://carto.com/basemaps/apikey, and restrict it to your domain in CARTO's dashboard.
- `MODEL_SERVICE_TOKEN` = a long random secret (`openssl rand -hex 32`). The model refuses anyone
  who doesn't send it.
- `RIDER_ID_SALT` = another random secret, the HMAC key that pseudonymises rider ids before
  storage. Don't change it later, or previously stored ids stop matching.

Optional:

- `SUPABASE_URL` and `SUPABASE_SECRET_KEY` = keep research trips in Supabase instead of a file. Use
  the Project URL and a **secret** key (`sb_secret_…`, or the older `service_role` key), after
  running the `research_trips` SQL in step 3. The secret key bypasses every access rule: never put
  it in a `NEXT_PUBLIC_` setting or in Git.
- `ADMIN_TOKEN` = **leave empty** unless you need to pull the collected trips. Setting it
  enables `GET /api/trips` and `GET /api/trips/:id`, which return every rider's stored trip;
  callers must send the value as an `x-admin-token` header. While empty, both endpoints
  refuse with 403.
- `GOOGLE_MAPS_SERVER_KEY` = a Google Maps Platform key with the **Routes API** enabled. It turns
  on the "Check live traffic" button on the Route screen: one Google call per press. Leave it empty
  and the app keeps its free route and time-of-day traffic guess. The key never reaches the
  browser. In Google Cloud, restrict it to the Routes API and set a **daily quota** and a
  **budget alert**: the app's own cap (`TRAFFIC_DAILY_LIMIT` in `compose.yml`, 300 a day) starts
  again at zero whenever the API restarts. `/api/health` shows `"liveTraffic":"google"` when it is
  active.

---

## 3. Supabase — auth, profiles, trip history

1. Create a project at [supabase.com](https://supabase.com) (free tier is fine).
2. **SQL Editor** → run this once. It creates the tables the app reads and
   writes, and the Row-Level Security policies that keep each rider's rows
   private to them:

```sql
-- Rider profiles: one row per user, holding the RiderProfile JSON.
create table public.profiles (
  id         uuid primary key references auth.users on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "own profile: read"   on public.profiles
  for select using (auth.uid() = id);
create policy "own profile: write"  on public.profiles
  for insert with check (auth.uid() = id);
create policy "own profile: update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Saved trips shown on the Trips screen.
create table public.trips (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  risk       double precision,
  advisory   text,
  lat        double precision,
  lon        double precision,
  data       jsonb
);
alter table public.trips enable row level security;

create policy "own trips: read"   on public.trips
  for select using (auth.uid() = user_id);
create policy "own trips: write"  on public.trips
  for insert with check (auth.uid() = user_id);
create policy "own trips: delete" on public.trips
  for delete using (auth.uid() = user_id);

create index trips_user_created_idx on public.trips (user_id, created_at desc);

-- Research copies riders chose to share, written by the API with its secret key.
-- Row-Level Security is on with no policies: no browser can read or write them.
create table public.research_trips (
  trip_id    text primary key,
  created_at timestamptz not null default now(),
  data       jsonb not null
);
alter table public.research_trips enable row level security;
```

3. **Authentication → Providers → Email**: decide whether to require email
   confirmation. With confirmation *on*, `signUp` returns no session and the app
   tells the rider to check their inbox. With it *off*, they go straight to the
   map.
4. **Authentication → URL Configuration**: set the **Site URL** to your public address, or the
   links in confirmation emails lead to the wrong site.
5. **Settings → API**: copy the **Project URL** and the **anon public** key into `.env`. The anon key is safe to expose — the RLS policies above are what
   actually enforce access.

---

## 4. Build and start

```bash
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:3300/api/health
```

The last command should show `"scorer":"tier1-model"`. The containers start again by themselves
after a reboot.

---

## 5. Make it public

In Cloudflare, add a public hostname to a tunnel that runs on the server
(**Zero Trust → Networks → Tunnels**), with the service `http://127.0.0.1:3300`. Cloudflare
handles HTTPS, and no port has to be opened on your router.

---

## 6. Test

Open the site on a phone and check:

- Now shows a score after you allow location.
- The Map tab shows hotspots; Route draws a road line; "Start ride" follows your location.
- You can sign in, save a ride and see it under Trips.

---

## 7. Update

Pushing to GitHub does **not** update the site. On the server:

```bash
git -C src pull
docker compose up -d --build
```

If files in `src/deploy/` changed, copy them next to `src` first, as in step 1. To go back, run
`git -C src checkout <commit>` and build again.

---

## Notes & gotchas

- **Same address for everything:** the web app is built with `NEXT_PUBLIC_API_URL=/api`, and Caddy
  passes `/api/*` to the API. Running the API elsewhere? Its URL must end in `/api`.
- **Trip logs** go to `data/trips.json`, which survives rebuilds, or to Supabase when
  `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are set. Back up `data/` and `.env`.
- **Rate limits:** each client gets 1,200 score, 60 trip and 20 traffic requests a minute, then
  429. Clients are told apart by Cloudflare's `cf-connecting-ip` header, so keep Cloudflare in
  front and the port closed to the internet.
- **Offline copy:** `apps/web/public/sw.js` keeps the pages and build files on the rider's phone,
  so the app opens without a signal. It never keeps scores, weather or maps. Each deploy replaces it.
- **Pulling the collected trips:** with `ADMIN_TOKEN` set,
  `curl -H "x-admin-token: $ADMIN_TOKEN" https://<api>/api/trips`. Riders who declined the
  "Include my GPS trail" consent have every coordinate zeroed — trace, origin, destination and
  incident point — so those records carry risk values and context only.
- **People around you (D2D):** `POST /api/presence` holds riders' anonymous positions in
  memory for 20 s and never stores them. It runs on one API instance; with several instances,
  move it to a shared store (e.g. Redis) or riders on different instances won't see each other.
- **Retraining:** see `apps/model/README.md` (`train.py`, then `build_spatial.py`).
- **Swagger** (`/api/docs`) is served outside production only. To expose it, set
  `ENABLE_API_DOCS=true` for the `api` service.
- **Slow model:** the API waits `MODEL_TIMEOUT_MS` (default 30s) and retries once before it
  falls back to the mock.
- **OpenStreetMap services:** search (Nominatim) and routing (OSRM) use free public
  endpoints with rate limits — fine for light use, not production traffic. Swap the base URLs
  in `apps/web/src/lib/geocode.ts` and `routing.ts` for a paid provider if you scale.
