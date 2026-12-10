# Roadmap

Reset on October 15, 2026. See [reset-plan.md](reset-plan.md) for why. The
previous roadmap is in git history at `4a944e1`.

## Goal

Five real groups use TableUs to pick a real dinner, and say they'd use it again.

## Milestones

1. **Strip** (done on `codex/project-reset`). Remove hidden features, ops machinery, release ceremony
   and process documents. Collapse the schema to one fresh migration. The app
   keeps working on deterministic providers, and `make ready` passes.
2. **Make the AI good** (started: real place data, soft preferences, standing
   tastes and a group-fit eval are in). Gemini sees each place's name, types, summary and
   dietary or service signals. Each person gives preferences in plain language.
   Cuisine and price are soft preferences, not filters. Place details are cached
   briefly. The eval scores how well picks fit, and one budgeted live comparison
   runs with Brian's OK.
3. **Web redesign** (first pass done; needs Brian's review). A landing page and the full plan flow, built with the
   frontend-design skill. It works well on a phone browser.
4. **Mobile redesign** (second pass done and checked in the iOS Simulator in
   light and dark; see `mobile/DESIGN.md`). The same flow in Expo, built with
   the Appllama skill. Mobbin and the Appllama MCP need paid plans, so no
   real-app references were pulled yet; check the screens against them once
   either is connected. Checked at the largest Dynamic Type size and on
   Android at 200% font size.
5. ~~**Friends test.** Deploy to staging and invite five groups Brian knows. Learn
   what works from conversations and plain database counts.~~ Dropped on
   December 3, 2026: Brian chose to launch on the App Store directly.
6. **App Store launch** (started December 3, 2026). Production is live as of
   December 8 (the old staging stack, on Supabase Free, with no separate
   staging; see [deploy.md](deploy.md)). Next: App Review sign-in, store
   listing and screenshots, TestFlight, then submission. iOS first; Play later.

## Later

Remembering tastes across plans, recurring groups, reservation links and Play
distribution.
