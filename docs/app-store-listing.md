# App Store listing and App Privacy answers

Drafted December 3, 2026 for the first iOS submission. Brian enters these in
App Store Connect; nothing here is submitted automatically. Answers are based
on `main` plus open PRs #32 (reviewer sign-in, support page) and #33 (leave,
remove, report). Anything that depends on PR #25 (Sentry and PostHog) is
marked **if #25 ships**.

## Before you submit

- Merge #32 and #33 and ship the production build that contains them. Without
  #33 the app has no way to report or remove people, which App Review asks
  for (guideline 1.2) when people see each other's content.
- `www.table-us.com/support` and `/privacy` must be live on production.
- The privacy page is updated in this PR (no more "early beta"; it now covers
  push tokens, reports and the plan area). If #25 ships, its privacy change
  replaces the "we don't use analytics" line; check the two merge cleanly.
- Turn place search and Gemini back on. They run on stand-in data while
  Google Cloud billing is paused (`docs/deploy.md`); App Review must see real
  restaurants.
- Set `TABLEUS_REVIEW_EMAIL` and `TABLEUS_REVIEW_CODE` on the production API
  and put the same values in the App Review sign-in fields. Unset them after
  approval.
- Screenshots: iPhone 6.9" (1320 × 2868) is the one required size. The app is
  iPhone only (`supportsTablet: false`), so no iPad screenshots.

## Listing

| Field | Limit | Draft | Length |
| --- | --- | --- | --- |
| Name | 30 | TableUs: Group Dinner Picks | 27 |
| Subtitle | 30 | Pick where to eat, together | 27 |
| Primary category | | Food & Drink | |
| Secondary category | | Lifestyle | |
| Price | | Free, no in-app purchases | |
| Copyright | | 2026 TableUs (use your legal name or company) | |
| Support URL | | https://www.table-us.com/support | |
| Marketing URL | | https://www.table-us.com | |
| Privacy Policy URL | | https://www.table-us.com/privacy | |

Name alternative if you want the bare brand: "TableUs" (the subtitle then
carries the meaning on its own).

### Promotional text (170, editable any time without review)

> Everyone says what they're craving. TableUs finds real places nearby that fit the whole group, tells you why each one works, and you vote. Dinner, decided.

(155 characters)

### Keywords (100 bytes, comma separated, no spaces)

```
restaurant,friends,vote,decide,food,nearby,plan,ai,cuisine,poll,date night,brunch,lunch,outing,crew
```

(99 bytes.) Words already in the name and subtitle ("group", "dinner",
"eat", "pick", "together", "TableUs") are left out because Apple indexes those
anyway.

### Description (4000)

> Nobody wants to be the one who picks. TableUs makes the choice with your group, in a couple of minutes.
>
> HOW IT WORKS
>
> 1. Start a plan. Say where you're meeting and share the invite link with your group.
> 2. Everyone says what they want, in their own words. "Something spicy, under $30, and Jess is vegetarian" works fine.
> 3. TableUs looks up real restaurants near you and picks a short list that fits everyone, with a specific reason for each place.
> 4. Everyone taps their favorites on the table. When the votes are in, the organizer locks in the winner.
>
> WHY TABLEUS
>
> • Real places. Picks come from Google Maps, with photos, price and the details that matter.
> • Reasons, not just ratings. Each pick says why it fits your group and who it works for.
> • Everyone counts. Diets, budgets and cravings all shape the list. You choose whether the AI reads your wishes.
> • Remembers your tastes. Save the things you always want or always avoid, and they count in every plan.
> • Quick for everyone. Friends join from the link, add a sentence and vote. Push notifications tell you when picks are ready and when the plan is set.
>
> PRIVATE BY DESIGN
>
> Plans are only visible to the people you invite. There are no ads and we never sell your data. You can leave a plan, remove someone from yours, report a problem, or delete your account at any time from inside the app.
>
> Sign in with your email. TableUs is free.

(About 1,400 characters.)

### What's New (first version)

> The first App Store release of TableUs.

## Age rating

Answer the questionnaire as below. Expected outcome: **13+**. If the
questionnaire computes something lower, use "Override to higher age rating"
and choose 13+, because the Terms say people must be at least 13.

| Question | Answer | Why |
| --- | --- | --- |
| Violence, sexual content, nudity, profanity, horror, mature themes | None | |
| Alcohol, tobacco or drug use or references | Infrequent/mild | Picks can mention bars, cocktails or wine lists. Answer "None" if you'd rather; it's restaurant descriptions only. |
| Simulated gambling, contests, loot boxes | None | |
| Medical or treatment information | None | Dietary needs are preferences, not medical advice. |
| Unrestricted web access | No | The app only opens its own pages and Google Maps links. |
| User-generated content | Yes | Wishes, names and plan titles are seen by others in the same plan. |
| Messaging and chat | No | There is no chat between people. |
| Social media / surfaces content in a feed | No | Content is never redistributed or amplified; it stays inside the private plan it was written in. |
| Shared location (new descriptor, due Jan 12, 2027) | No | The app never reads the device's location. A plan has a meeting area the organizer types, not anyone's real-world position. |
| Advertising | No | |
| Age assurance / parental controls | No | |
| Made for Kids | No | |

## App Review information

Sign-in: email `<TABLEUS_REVIEW_EMAIL>`, code `<TABLEUS_REVIEW_CODE>` (the same
values set on the production API). Contact: Brian Chei, brian@table-us.com,
plus your phone number.

Notes for the reviewer (paste as is, with the two values filled in):

> TableUs helps a small group choose a restaurant together. One person starts a plan and shares a link; each person says what they want in plain language; the app suggests nearby restaurants that fit everyone, and the group votes.
>
> SIGNING IN
> 1. Tap "Continue with email".
> 2. Enter the review email and tap "Email me a code". (No email will reach you; that's expected.)
> 3. Enter the review code and tap "Sign in".
>
> A SAMPLE PLAN IS READY
> To show a group decision, your account opens with a plan called "Friday dinner (sample)" in the Mission District, San Francisco. A second person, Sam, has already added wishes. Add your own wishes (the app first asks whether Pip, the AI, may read them), ask for picks, tap three places on the table to vote, then lock in the winner. Signing in again after you lock it in starts a fresh sample plan.
>
> SAFETY FEATURES
> On any plan, tap the "…" button (top right) for: Report a problem, Leave plan, and for the organizer, Remove someone, Make a new invite link and Delete plan. Reports come to us for review.
>
> ACCOUNT DELETION
> Account (your avatar on the home screen) > Delete account. It takes effect immediately.
>
> Restaurant data comes from Google Maps Platform; suggestions are generated by Google Gemini. The app does not use the device's location, does not track users and has no ads or purchases.

Sign in with Apple isn't required: the app only offers its own email sign-in,
no third-party login (guideline 4.8).

## App Privacy (nutrition label)

**Do you or your third-party partners collect data from this app?** Yes.

**Tracking:** No data is used to track you. No ATT prompt needed. Nothing is
shared with data brokers or used for ads.

Third parties that receive data act for TableUs only: Supabase (sign-in,
database), Google Maps Platform (place lookup), Google Gemini (picks), Expo
and Apple (push delivery), and Sentry and PostHog if #25 ships. That's why
every purpose below is App Functionality or Analytics.

### Data linked to you

| Apple data type | What TableUs collects | Purpose |
| --- | --- | --- |
| Contact Info > Email Address | Sign-in email (Supabase auth) | App Functionality |
| Contact Info > Name | Display name shown to others in a plan | App Functionality |
| User Content > Other User Content | Wishes, standing tastes, plan titles, votes, and reports (reason plus optional details) | App Functionality |
| Health & Fitness > Health | Diet and allergy notes a person chooses to add to wishes or tastes, such as "Nut allergy" | App Functionality |
| Location > Coarse Location | The meeting area the organizer types for a plan; Google turns it into coordinates that are stored on the plan and used to find nearby places | App Functionality |
| Identifiers > User ID | Supabase account ID and TableUs profile ID | App Functionality |
| Identifiers > Device ID | Expo push token, stored against the signed-in profile so we can send "picks are ready" and "plan locked" notifications | App Functionality |

Judgement calls, all on the cautious side:

- **Health.** Wishes offer "Nut allergy" and tastes invite allergies. Apple's
  definition covers health data the user provides, so declare it, linked, for
  App Functionality.

- **Location.** The app never asks for location permission, but the typed
  meeting area is stored as coordinates and usually describes where the user
  will be. Declaring Coarse Location is the honest reading. Don't declare
  Precise Location: nothing is read from GPS.
- **Push token as Device ID.** Apple doesn't say how to label push tokens;
  vendors commonly declare them as a linked device identifier. Leaving it out
  is defensible, but declaring it costs nothing.

Not collected, so leave unchecked: Phone Number, Physical Address, Fitness, Financial Info, Contacts, Emails or Text Messages, Photos or Videos,
Audio, Gameplay Content, Customer Support (support is by email, outside the
app), Browsing History, Search History, Sensitive Info, Purchases, Precise
Location, Advertising Data.

### Data not linked to you (if #25 ships)

Only after #25 merges and the production build has `EXPO_PUBLIC_SENTRY_DSN`
and the API has `SENTRY_DSN` / `POSTHOG_PROJECT_KEY` set:

| Apple data type | What | Purpose |
| --- | --- | --- |
| Diagnostics > Crash Data | Sentry crash reports from the app (error type, stack, OS version; no user, messages or breadcrumbs) | App Functionality |
| Diagnostics > Other Diagnostic Data | Sentry error reports from the API for requests the app makes, scrubbed the same way | App Functionality |
| Usage Data > Product Interaction | Five PostHog plan events (started, friend joined, picks shown, vote cast, locked) keyed by a hash of the plan ID | Analytics |

Performance Data stays unchecked: tracing is off (`tracesSampleRate: 0`).

PostHog events identify a plan, not a person, and we don't join them back to
people, so "not linked" is the reading I'd use. If you'd rather not argue it,
move Product Interaction to "linked to you"; nothing else changes.

If #25 doesn't ship before submission but the production API already has
`SENTRY_DSN` set (the API had Sentry before #25), declare only Other
Diagnostic Data, not linked. If no Sentry DSN is set anywhere in production,
there is nothing in this section.

### When to update the label

Update App Privacy before any release that adds a new data type, such as
reading device location, contact import, photos, chat, or a new analytics or
ads SDK. The label can be changed without a new build.
