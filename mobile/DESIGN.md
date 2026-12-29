# TableUs mobile design

The brand, Pip and the 3D table follow `frontend/DESIGN.md`. These are the
mobile rules on top of it. Tokens live in `src/theme.ts`, parts in
`src/components/ui.tsx`.

- **Icons are SF Symbols** through `Icon`, never emoji. Settings-style rows use
  `IconTile` with a `tiles` color. Every action that has an obvious symbol gets
  one. Android draws the closest Material Symbol from the table in
  `src/components/icon.tsx`; add a line there when a screen uses a new symbol.
- **One accent.** Radicchio is the primary action, selected chips and the
  current plan step. Butter marks your ranks and the chosen place. Green means
  done (wishes added, voted, decided).
- **Shape lock.** Actions and chips are pills, cards and grouped lists 20,
  inputs 14. Cards share one soft elevation; a ranked pick swaps it for the
  Bottle offset outline.
- **Art.** Pip and the spot illustrations sit on the 3D table's sky color
  (`palette.sky`), through `SpotTile` / `SpotArt` in `src/components/art.tsx`.
  Where a step or state has a spot, use it instead of a symbol tile, the way
  Airbnb's 2025 app uses 3D objects. The sign-in hero is
  `assets/art/hero-table.webp`; new art comes from `scripts/art.sh` in the same
  plush style.
- **Sign-in.** Three wishes with faces cropped from the hero, then one
  butter-starred match. Stagger once, 60 ms apart, then 220 ms from 0.97.
  Skip it under Reduce Motion. Dock Continue with email and the legal links.
  Email and the six-digit code share a push. Resends wait 30 seconds per
  address. Welcome asks only for a name under waving Pip.
- **Invites.** Keep Skip invite above Pip and Continue with email docked.
  Resume sign-in for 15 minutes. Keep the invite through Mail and setup
  for up to seven days. Open the plan above Plans.
- **Floating tabs.** Plans, Places, Crews and You share a raised surface pill
  above the bottom safe area. Tint the selected tab with Radicchio. Creators
  get a filled plus between Places and Crews that opens the new-plan sheet.
  Hide the bar during a pending invite. At large text sizes keep the symbols
  and accessibility labels. Leave room for the pill at the end of every list.
  Each tab keeps its native stack and a compact in-page title. Switch instantly
  and tap again to return to the root or scroll to the top. Plan, crew and
  join screens push above the tabs. Wishes open in a modal.
- **Plans is a little world.** Every dinner in play stands on a felt planet
  as the plush object for its stage, with its ticket in front. A swipe or a tap
  on a neighbor turns the planet one dinner; planet, objects, ticket, clouds
  and Pip all follow one shared position (`plan-world.tsx`). It rolls in once,
  ticks a haptic as each dinner arrives, and turns to a new plan. Tapping the
  ticket opens the plan. Clouds by day, stars in dark mode. With nothing in
  play Pip stands on the planet: holding a card for a first plan, napping when
  every dinner is decided or the network is down. The page-colored sheet below
  lists every dinner in play (when there's more than one) and then the decided
  ones, so nothing needs a swipe to reach. VoiceOver reads the front ticket,
  with Next and Previous dinner actions. `scripts/planet_art.py` draws the
  planet; its light is radial so it can spin.
- **Places.** Been and Want to try share a flat segmented control. Been opens
  the dinner and shares its return vote with the ticket. Only new picks get
  a bookmark, separate from ranking. Saved places get Directions and a
  bookmark to remove them. Reuse the photo and credits in both lists.
- **Crews.** Overlapping faces, names, dinner count and last plan. Show the
  full group and link to the last plan on a push. A crew plan shares an
  invite link.
- **You.** Avatar and saved name, three counts, then name and standing tastes,
  AI suggestions, About and account actions. Pull to refresh the counts.
- **The picture leads.** Picks put "Top match" on the photo as a white
  `Pill tone="onArt"` chip, then the title in the display face and one `Meta`
  icon row. Lists stay compact rows.
- **Next step is docked.** The plan screen keeps the viewer's next action in a
  `Footer`: add wishes, share the link, get picks, the vote tray (your three
  slots with photos and who has voted), or Directions and Share once decided.
- **Dinners are tickets.** `Ticket` has real notches, so the planet shows
  through. The chosen place is a ticket too: photo, a perforated edge with notches, then
  the details and the faces of everyone at the table.
- **References.** Patterns come from Apple Invites, Partiful, Resy, OpenTable,
  Beli, Luma and Airbnb (App Store screenshots, October 2026).
- **Layout.** The one primary action sits in a `Footer` above the home
  indicator on forms (sign-in, welcome, new plan, wishes) and on the plan screen. Modals have Cancel
  top left. Rare organizer actions (new link, delete) live in the plan's
  options menu.
- **Photos** always show the Google Maps logo and the photo's authors, on
  picks, Places and the 3D table's cards.
- **Large text.** Body text follows the system size all the way up. The
  display face, controls, chips and text in fixed-size badges stop at the caps
  in `textScale`. Past `LARGE_TEXT` (`useLargeText`), footers scroll with the
  page, side-by-side layouts stack and decorative art beside text steps aside.

Verify changes in the iOS Simulator in light and dark, and at the largest
Dynamic Type size, before calling a screen done. Check new icons on Android.
