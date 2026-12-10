# Deploying TableUs

There is one hosted environment, production. Changes are checked locally and
in CI with the deterministic providers (`make ready`), then deployed straight
from `main`.

| | Production |
| --- | --- |
| Web (Vercel) | project `tableus-production` at www.table-us.com, table-us.com, links.table-us.com |
| API (Railway) | project `tableus-production`, env `production`, service `api` at api.table-us.com |
| Database and sign-in (Supabase) | "TableUs Production" (ref `mrwdhdeubdiiydmmvlda`). Free plan: kept awake daily by `keepalive.yml`, no backups |
| Places and Gemini | live keys, with a Google Cloud budget alert |
| Phone builds (EAS) | profile `production`; `eas submit --profile production` uploads to App Store Connect and the Play internal track |

The public origins live in `HOSTED_ENVIRONMENTS`
(`packages/domain/src/public-info.ts`). A hosted web build sets
`TABLEUS_DEPLOY_ENV=production` and refuses to build unless its API, Supabase
and link origins match exactly.

## Deploying a change

1. Merge to `main`.
2. If the change adds a migration, run `scripts/migrate.sh production` to read
   the SQL, then `scripts/migrate.sh production --apply`.
3. `scripts/deploy.sh` (or `scripts/deploy.sh api|web` for one part). It
   deploys the latest `origin/main` from a clean `git archive` export, never
   the working tree.

There are no backups, so migrations must be additive: add columns and tables
first, remove old ones in a later change, and never run a destructive
statement by hand. Each migration must also still work with the API version
that is already running, because it runs first.

## Rolling back

- **API:** redeploy the previous build from the Railway dashboard.
- **Web:** promote the previous deployment in the Vercel dashboard
  (`vercel rollback`).
- **Database:** write a forward migration. There is no backup to restore.

## Production variables

The API reads only what `backend/tableus/config.py` defines. Production sets:

- `ENVIRONMENT=production`, `TABLEUS_AUTH_MODE=supabase`,
  `TABLEUS_PROVIDER_MODE=live`
- `DATABASE_URL` as the restricted runtime role through the Supabase pooler,
  and `TABLEUS_RUNTIME_DB_ROLE=tableus_runtime`
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- `GOOGLE_MAPS_API_KEY`, `GEMINI_API_KEY`
- `ALLOWED_ORIGINS=https://www.table-us.com,https://table-us.com,https://links.table-us.com`
- `TABLEUS_PLAN_CREATOR_EMAILS` left unset, so anyone signed in can start a
  plan
- `PLANS_PER_PERSON_PER_DAY` and `PLANS_PER_DAY` left at the defaults (5 and
  40) unless launch traffic needs more
- `SENTRY_DSN`
- For App Review only: `TABLEUS_REVIEW_EMAIL` and `TABLEUS_REVIEW_CODE` (the
  values typed into App Store Connect's sign-in fields), and optionally
  `TABLEUS_REVIEW_LOCATION`. Unset them after approval. Needs #32.

The Vercel project sets `TABLEUS_DEPLOY_ENV=production`, `NEXT_PUBLIC_API_URL`
and `TABLEUS_API_ORIGIN` (`https://api.table-us.com`), `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_LINK_ORIGIN=https://links.table-us.com`,
`APPLE_TEAM_ID`, the two telemetry modes (`production`) and the Sentry DSN.
The EAS `production` environment sets `EXPO_PUBLIC_API_URL`,
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Push
notifications need an APNs key in the EAS iOS credentials for
`com.tableus.app` (`eas credentials`), and an FCM key for Android.

## Turning the old staging stack into production

The services that ran staging until December 2026 become production as they
are, because their email sign-in, Resend SMTP, templates, runtime role and
domains already work. Brian does these steps; they need his accounts.

1. Supabase: rename "TableUs Staging" to "TableUs Production".
2. Railway: delete the empty `tableus-production` project made in October,
   then rename `tableus-staging` to `tableus-production` and its `staging`
   environment to `production`. Set the variables above (at least
   `ENVIRONMENT=production`, live Google keys and the review sign-in), and add
   the api.table-us.com custom domain with its DNS record.
3. Vercel: rename `tableus-staging` to `tableus-production`. Set the
   variables above, including `TABLEUS_DEPLOY_ENV=production` and the
   api.table-us.com API URL. It already serves www, apex and links.
4. Clear the test data (plans, profiles, push tokens and Auth users from
   staging testing). This is a database reset: it needs Brian's OK and can't
   be undone.
5. Merge this change, then run `scripts/deploy.sh`. The keepalive starts
   pinging api.table-us.com once it is on `main`.
6. EAS: set the `production` environment's variables and add the APNs key,
   then build with `--profile production`.
7. Google Cloud billing was paused in December 2026, so
   `TABLEUS_PLACES_PROVIDER_MODE` and `TABLEUS_AI_PROVIDER_MODE` are set to
   `deterministic` on the API as a stopgap. Once billing is back, set both to
   `live` (or remove them, since `TABLEUS_PROVIDER_MODE=live` covers both) and
   check one real plan before submitting. Review must see real places.
8. Check that www.table-us.com/support and /privacy load and that
   links.table-us.com serves the Apple app site association file before
   submitting (`docs/app-store-listing.md`).

## If staging comes back

Add a `staging` entry to `HOSTED_ENVIRONMENTS`, `scripts/migrate.sh` and
`scripts/deploy.sh`, with its own Supabase project (email code sign-in, Resend
SMTP with its own key, the code templates and staging.table-us.com URLs),
Railway project and Vercel project. Git history before December 2026 has the
two-environment version of these files.
