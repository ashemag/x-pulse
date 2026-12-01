# X Pulse

A daily briefing of what's moving on X across **AI, frontier tech, robotics, life sciences and national security**: the day's biggest topics, why each one matters, and the people and posts leading each conversation.

Once a day, X Pulse samples X News stories and recent posts in each domain. An OpenAI model groups them into 8–12 topics, and X Pulse then looks up profiles only for the people it shows. The result is cached for the day, so the page loads instantly and costs one run a day.

- **Headline and topic ticker:** a one-line read on the day, with topics marked surging, rising or steady.
- **Topic cards:** a summary, why it matters, keywords, the X News stories behind it, the top posts, and the leading voices with the reason each one matters.
- **Key players:** the most engaged voices of the day, with their bio, their topics and their posts.
- **Domain tabs:** filter to AI, frontier tech, national security, robotics, or life sciences and pharma.

## How it works

```
first visit of the day (or the optional morning cron)
        │
        ▼
claim the day  ──── already ready, running, or backing off? ── show the cached pulse
        │
        ▼
sample X: X News stories + one recent search per domain (~140 posts)
        │
        ▼
OpenAI Responses API with a strict JSON schema → 8–12 topics
        │
        ▼
look up profiles only for the people shown (cached for 7 days)
        │
        ▼
save the day's pulse ──► the page polls until it's ready
```

- **One run per Pacific day.** The first request of the day claims that day's generation and runs it after responding. Until it's ready, the page shows the latest earlier pulse.
- **Failure handling.** A failed run waits an hour before retrying, and gives up after three attempts. That logic is in the `claim_x_pulse` database function.
- **Stays cheap.** X bills per post and per user returned. Searches return posts only, and profiles are fetched just for the ~25 people on the page and reused for a week. Each pulse records its estimated X cost in `stats.estimatedCostUsd`.
- **Grounded in the sample.** The model is told to treat posts as data and use only the supplied evidence. Every post, story and author it returns is checked against the sample, so it can't add links or people that weren't there.

## Setup

Requires Node 20+.

```bash
git clone https://github.com/ashemag/x-pulse.git
cd x-pulse
npm install
cp .env.example .env.local   # fill in the keys below
npm run dev
```

| Variable | |
| --- | --- |
| `X_BEARER_TOKEN` | X API v2 app bearer token with pay-per-use credits ([developer.x.com](https://developer.x.com)). |
| `OPENAI_API_KEY` | Used for topic modeling. |
| `X_PULSE_MODEL` | Optional. The OpenAI model for topics. |
| `X_PULSE_POSTS_PER_QUERY` | Optional. Posts sampled per domain search (10–100, default 40). |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project that stores pulses and the profile cache. |
| `CRON_SECRET` | Optional. Protects `/api/pulse/cron`. |

### Database

Apply `supabase/migrations/20260101000000_x_pulse.sql` to your Supabase project, with `supabase db push` or by pasting it into the SQL editor. It creates two private tables (`x_pulse_days` and `x_pulse_profiles`) plus the `claim_x_pulse` function, all limited to the service role.

Without Supabase, pulses are kept in server memory, which is fine for local development. In production, X Pulse refuses to spend X credits until the migration is applied; otherwise every cold start would generate a new pulse.

## Deploying

The app deploys to Vercel as is: set the environment variables and apply the migration. Generation runs in `waitUntil` after the response, so allow the function up to 300 seconds. The routes already set `maxDuration`.

To have the pulse ready before anyone opens the page, schedule the optional cron. It only generates in production (`VERCEL_ENV=production`).

```json
{ "crons": [{ "path": "/api/pulse/cron", "schedule": "0 13 * * *" }] }
```

`/api/pulse` is public in this template. Anyone who opens it can start the day's one generation, but never more than one a day. If you deploy it publicly, put it behind your own auth.

## Customizing

- **Domains:** `pulseDomains` in `src/lib/x-pulse/types.ts`.
- **Searches:** `POST_QUERIES` (one X recent-search query per domain) and `NEWS_QUERIES` in `src/lib/x-pulse/generate.ts`.
- **Topic model instructions:** `INSTRUCTIONS` in `src/lib/x-pulse/generate.ts`.
- **Volume and cost:** `defaultLimits` in `src/lib/x-pulse/generate.ts`.
- **UI:** `src/components/x-pulse/`. `XPulseSection` is the whole section and drops into any page.

## Tests

```bash
npm test
```

The tests cover:
- topic parsing and validation
- the generation pipeline against a fake X client
- the once-a-day claim and backoff rules, run against the real migration in PGlite
- the API's behavior while a pulse is generating or the database isn't set up

## License

[MIT](LICENSE) © Ashe Magalhaes
