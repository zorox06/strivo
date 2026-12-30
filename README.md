# Strivo

Badminton tournaments, live scores and fair ratings. Next.js, Clerk, Supabase and Tailwind CSS.

## Set up

1. **Database.** In an empty Supabase project, open the SQL Editor, paste all of [`supabase/migrations/20261230_strivo.sql`](supabase/migrations/20261230_strivo.sql) and run it. Then do the same with [`supabase/migrations/20261231_open_events.sql`](supabase/migrations/20261231_open_events.sql). The first also creates the storage bucket for profile photos.
2. **Sign-in.** Create an application in [Clerk](https://dashboard.clerk.com) and turn on email sign-in.
3. **Keys.** Copy `.env.example` to `.env.local` and fill it in. Set the same variables in Vercel. A build stops if a required one is missing.
4. **Owner.** Sign up with the address in `OWNER_EMAIL`. That account can start tournaments and give others access.

```bash
npm install
npm run dev    # http://localhost:3000
npm test
```

## How it fits together

- **The browser never talks to the database.** Pages and server actions check who is signed in with Clerk, then use Supabase's secret key. Row Level Security is on with no policies, so Supabase's public API can read and write nothing.
- **Results are all or nothing.** The `save_result` database function records the score, moves every rating and advances the winner in one step. `reopen_result` reverses it exactly.
- **Live pages** refresh every few seconds while someone is looking at them.

| Where | What |
|---|---|
| `src/lib/rating/engine.ts` | Ratings |
| `src/lib/draws/plan.ts` | Knockout, groups and Swiss draws |
| `src/lib/match/` | Scoring rules and the rally log behind undo |
| `src/app/actions/` | Everything that changes data, with its permission checks |
| `src/lib/data.ts` | Everything that reads data |

## Ratings

Everyone starts at 500. The engine is based on Glicko, so each player has a rating and an uncertainty.

- An unlikely win pays more than an expected one.
- New and returning players move faster. Settled players move slowly.
- The scoreline changes a result by between −20% and +25%, measured against the expected scoreline.
- Doubles counts for 85%, single-set matches for 75%, and repeat meetings within 30 days for less each time, down to half.
- No match moves anyone by more than 50 points. A win always gains and a loss always costs.
- Players are ranked after three matches, and leave the rankings after 180 days without one.
