# Homebase (friends): roadmap

Status: written 2026-12-05. Every item has a date: when it shipped (from git), or when it was added to this file. Only the items under "Planned for a future update" are approved by the owner. Nothing under "Proposed" or "Open decisions" is a commitment, and reviewers must not treat it as planned work.

## Shipped (newest first)

| Shipped | Commit | What |
|---|---|---|
| 2026-12-10 | (this commit) | **Picture home screen (both apps).** Each person picks Classic (Today as it was) or Picture (round-3 idea J): a full-screen background (Sky by time of day, Teal, Sunset, Night or their own photo, kept on the phone), the part of the day in big letters, a pill per person, 4 round buttons they pick, and the next thing; swipe up for the usual sections. Home & account → Home screen. Classic is the default. |
| 2026-12-09 | 9c7a5b8 | **New task alerts (both apps).** Alerts → Adds a task or chore: an alert whenever the other person adds any task or chore, not just ones for you (not groceries). Starts off; What's new has a Show me button. One alert per task: someone who gets "New task for you" doesn't also get this one. Owner asked for it and said go without a mockup. |
| 2026-12-09 | b856179 | **A color for each person (both apps).** Each person picks their own color (8 to choose from; no two people in a home can share one) and can add a profile photo, in Home & account → Color & photo. Their dot (photo, or initial on their color) shows on to-dos, shifts, plans, bills, groceries, pet walks and feedings, and notes; the calendar colors things by person, things for both are gray. Owner's answers: each person picks their own, calendar colors mean people, photo allowed, colors must differ. In his home the second person was moved from the shared teal to pink. |
| 2026-12-09 | 1d42a6f | **Done alerts (both apps).** Alerts → "Right away, when Jordan…" → Finishes a task or chore: an alert when the other person ticks off any task or chore (not groceries), either each one right away or one wrap-up at 6–10 PM (default 8 PM). Starts off for everyone; the What's new sheet has a Show me button that opens Alerts at the new switch. Waits 10 seconds so Undo stops it; quiet hours apply. Also fixed the tall boxes around the Alerts switches. Owner's answers: any task counts, start off with a walkthrough, wrap-up time changeable, 10-second wait. |
| 2026-12-09 | 359f6cf | **NFC tags (both apps).** Alerts → iPhone extras → NFC tags (also from Siri & shortcuts). Tag ideas that fit the home: a walk tag per dog and a food tag per pet, the first light routine, a tag for a trash chore if there is one, today's plan, and the grocery list. A Make your own box turns any "Update Homebase" phrase into a tag. Each tag has 3 steps: copy the person's private quick link, make a Shortcuts shortcut (Get Contents of URL, Show Result), and add an NFC automation set to Run Immediately. Nothing is written on the tag. Ready marks and home-made tags are kept on that phone only; the log shows the person's name as usual. No server changes. Owner chose all four suggestions 2026-12-09. |
| 2026-12-07 | ccf412a, 0ac6203 | **Setting up the 3D home (both apps).** No more dark stripes flickering on the floors (slab top was 1 mm under the floor). Edit layout fills the screen, seen flat from above: one finger slides, two fingers zoom, nothing turns (own touch handling, so a finger on a name or light no longer spins the view). Outside it, one finger tilts and turns, never down to floor level. Reset asks: put furniture back, or start over; both can be undone. Hide light: a device on the brand's account that isn't in the home (fl_lights.hidden) is left out of lists, 3D, routines and Siri; Show it again at the bottom of the list. Own app: 7401e22. |
| 2026-12-07 | 2db053b | **Easier 3D home (both apps).** In Edit layout, drag furniture (bed, nightstands and the rest; tap a piece to turn it or put it back; lamps on a moved nightstand move with it); two fingers always turn and zoom and never drag a room (rooms move by their name tag); outside Edit layout, rooms without lights don't show their names. Own app: f60a1e8. |
| 2026-12-07 | dcd4e7a | **Cleaner Today screen (both apps).** From an Impeccable design review: the greeting card shows simple lines instead of boxes and one solid color; section names (Notes, For you, Today) are real headings instead of small gray capitals; labels like Morning and Late are no longer all capitals. The Impeccable design skill now lives in `.claude/skills/impeccable/` in both repos for future updates. Own app ff75649. |
| 2026-12-07 | 7a8834f | **Same features in both apps.** The owner's own app now runs this app's code (own `config.js` with `ownApp: true`; copied with `tools/sync-own-app.sh`), so it gained more pets, Customize Homebase, Get started, tips, Help & setup and the video, LIFX and Hue, the floor plan picture and rooms by hand; its lights, routines and a room-box layout of the apartment moved into the shared light tables (old tables kept as a backup; own app commit d9225b6). Both apps: **white shades** for lights (warm white, neutral white, daylight), **Reset spot** in Edit layout, and a per-home **Govee daily counter** that reads lights less often near Govee's 10,000-a-day limit. |
| 2026-12-06 | cd4974e | **Find in my Gmail removed from both apps** (owner's call: it didn't work as intended, and in Google's test mode every Gmail address has to be added by hand). The code is gone; subscriptions keep the quick-pick list, mark-a-bill and the phone tip. Own app: commit f1a9d80. |
| 2026-12-06 | 36ec82c | **Find in my Gmail removed from the friends app** (owner's call): in Google's test mode each friend's Gmail would have to be added by hand. It stays in the owner's own app. The code is kept but hidden (no `googleClientId` in `config.js`). |
| 2026-12-06 | abc648f | **Find in my Gmail (both apps, optional).** In Add subscriptions: signs in with Google (read-only Gmail), reads receipt emails from the last year on the phone, lists likely subscriptions to tick, and lets go of the access at once; nothing from email is stored. Google's test mode: only Gmail addresses the owner adds as test users can connect (up to 100), and Google shows an "unverified app" screen. Client ID in `config.js`. Own app: commit 69b5744. |
| 2026-12-06 | c3138f4 | Import a work schedule keeps each shift's name (Barista, Close) again, with a box to fix it before adding (both apps) |
| 2026-12-06 | a5fa200 | **Habits and mood, week ahead, subscriptions (both apps).** **Habits and mood** at the top of Me/Us, private to each person (`data/users/<id>/me/habits` and `/me/mood`): week dots, streaks, a one-tap mood in five colors, a six-month grid; a feature switch in the friends app. **Your week ahead** alert: one push with the next 7 days (shifts, big days, plans, bills, to-dos), Sunday 6 PM by default, each person can change it or turn it off. **Subscriptions in Bills**: bills marked Subscription get their own section with a monthly and yearly total; free trials show a cancel-before date with an alert 2 days before; add them from a quick-pick list of common services (usual price prefilled, editable), by marking existing bills, or by hand; a tip points to the phone's own subscriptions list. The bank-statement scan was dropped by the owner. Own app: commit 9fe7d77. |
| 2026-12-06 | ba4b06a | **The Dec 6 update.** Week and Day views in Calendar (both apps) with cleaner text in the blocks; the getting-started video in the app (welcome screen and Help & setup), re-made in the original's style with the new setup; the Add to Home Screen helper in Safari on iPhone; "What do you want Homebase for?" in setup and **Customize Homebase** to turn sections off; a **What's new** sheet (both apps); the **Get started** checklist, first-visit tips and **Help & setup**; **swipe tasks** (both apps); **multiple pets** (up to 6). Own app: commit 5d3793c. |
| 2026-12-06 | 004f58b | **Light routines.** Make tiles at the top of the Lights tab that set several lights at once (any mix of Govee, LIFX and Hue) or start an Alexa routine. Add a timer to turn them off later; it stops if someone changes those lights first. Run one with Siri by its name, or say "turn off" and its name. Anyone in the home can make and change them, up to 24 |
| 2026-12-06 | db4f5ba | Import a work schedule is back (both apps): pick a photo or screenshot of your schedule, or paste it, and tick the shifts to add. Read on the phone for free; the photo is never uploaded |
| 2026-12-06 | 1e93cfa | Setup: people must pick "Me and a partner" or "Just me"; nothing is preselected (a friend meant Just me but kept the default) |
| 2026-12-05 | 4a2cf96 | Review fixes: the last person can leave a home again; one home can't stop everyone's timed alerts; alerts only go to people in that home; other homes' live deletes are ignored; photos limited to pictures of 5 MB or less; the unused every-minute lights job removed and the run log trimmed; only the very first account can become host; unknown time zones ignored |
| 2026-12-05 | 28dfe97 | As-built spec, design and roadmap docs; five review agents |
| 2026-12-04 | 2c7d59a | Function grants tightened after Supabase's security check |
| 2026-12-04 | 55379b7 | Feedback from Today and Home & account; demo feedback is real |
| 2026-12-04 | — (artifact) | Host sign-up dashboard (a Claude artifact, not in the repo) |
| 2026-12-04 | 1fef903 | Link previews for the app and demo links |
| 2026-12-04 | ce989a7 | The top bar shows your first name |
| 2026-12-04 | c50787b | Bills: Pay → Paid, then the bill leaves the list |
| 2026-12-04 | a764c9e, 6104bba, 993da58 | 3D layout editing; floor plan upload reshapes the 3D home |
| 2026-12-04 | 29d885e | Lights: 3D home view |
| 2026-12-04 | c94c867 | Lights: Philips Hue sign-in |
| 2026-12-04 | 0cfb1d8, 8fd6527 | Demo at /project-demo |
| 2026-12-04 | 988dab8 | "Just me" homes |
| 2026-12-04 | 6c3797f, 22e6df4 | Lights for every home: Govee, LIFX, Alexa buttons, Lights tab, Siri |
| 2026-12-04 | 082791e | First account is the host |
| 2026-12-04 | baa0452 | Friends copy: start/join a home, setup, per-home pet, forgot password. Inherited from the original Homebase in this commit: Today, calendar and work shifts, lists and groceries, bills, Us, alerts, search, themes, Customize Today, the iPhone Calendar feed, Siri, offline copy |

## Planned for a future update (approved by the owner)

Phone mockups for these were made on 2026-12-06 and approved by the owner for this list (a Claude artifact with made-up sample data, not in the repo). The first-time setup items, the week and day calendar, feature switches, What's new, swipe tasks and multiple pets shipped on 2026-12-06 (see Shipped). Habits and mood, the week-ahead alert and subscriptions shipped later on 2026-12-06. On hold by the owner (2026-12-06): air conditioning, home care, meal plan, comments on events and kitchen display. "Find in my Gmail" shipped the same day (Google test mode, up to 100 listed test users).

| Added | Idea | Notes |
|---|---|---|
| 2026-12-06 | **Air conditioning (Climate)** | A Climate screen beside Lights; the Lights tab becomes **Home** with Lights and Climate inside. Shows the room temperature and humidity, the set point with − / +, mode (Cool, Heat, Fan, Dry, Auto), on/off, timed automations ("cool to 72° at 5:30 PM on workdays", "off at 11 PM") and Siri. Each home connects its own account, like the lights, so it costs the owner nothing. Order: (1) a note in the app that Alexa routine buttons already work for AC; (2) **Sensibo** (each home pastes an API key, like Govee; fits window, portable and mini-split units); (3) **LG ThinQ** (each home pastes a personal token); (4) **Honeywell Home** thermostats (sign-in, after the owner registers one free developer app, like Hue); later **Google Nest** (Google charges a one-time $5 developer fee). Not possible as of 2026-12-06: ecobee (not taking new developers), Cielo (no public API; use Alexa buttons), SmartThings (needs a full sign-in app since its personal tokens now expire in 24 hours). **Not specified yet:** whether timed automations need a new every-few-minutes job (the old lights job was removed), and which units the friends actually have. |
| 2026-12-06 | **Home care and "Your place"** | A third list in Lists, beside To-do and Groceries, for jobs that repeat on their own clock: change the AC filter every 3 months, water a plant every 4 days, test smoke alarms monthly, clean the fridge. Each shows a bar that fills as it comes due (idea from cleaning apps like Tody); due items show on Today and in the morning summary like chores. A **Your place** card: lease end and renters insurance countdowns with reminders, the landlord's or building's phone and portal link, and a log of maintenance requests (useful when getting a deposit back). Aimed at Just me homes, useful to all. **Not specified yet:** a starter set of suggested jobs, and how far ahead the lease reminder fires (the mockup showed 60 days). |
| 2026-12-06 | **Meal plan to groceries** | Pick dinners for the week; their ingredients go onto the grocery list, sorted by store section. **Not specified yet:** where recipes come from (typed in by the home; no paid recipe service). |
| 2026-12-06 | **Kitchen display mode** | An old iPad or tablet on the counter shows today, the week and chores in big type, staying awake (the idea behind wall calendars like Skylight). |
| 2026-12-06 | **Comments on events** | A short thread on an event ("I'll grab the tickets"), for couple homes (like TimeTree's event chat). |
| 2026-12-07 | **One Homebase: moving the owner's own home into this app** | **Paused by the owner 2026-12-07:** keep the two apps separate while friends beta-test; revisit if it goes well. The plan stays in `docs/MERGE-PLAN.md` (incl. the easier option where both links show the same app). Mockups: project files `mockups/merge-apps/`. |

## Proposed, not approved (raised in conversation)

| Added | Idea | Raised because | Status |
|---|---|---|---|
| 2026-12-09 | New look for the home (Today) screen, both apps. Round 1 (A Morning paper, B Tiles, C Timeline, D The two of us) and round 2 (E Day ribbon, F Day clock, G Morning/afternoon/evening): owner not a fan of any; liked D's two person tiles; B and C too busy, A too many words. Round 3 (Dec 10), new looks: H Your home, drawn (a drawn house, tap things in rooms); I Poster (black and white, giant count, timetable); J Like your lock screen (full-screen background, huge word, round buttons, one next card); K One thing at a time (one big task, Done, whole-day strip). Mockups: project files mockups/home-screen/ and mockups/home-screen-round-3/, admin Ideas tab. 2026-12-10 owner likes J; wants a choice between the current home screen and J (mockup: mockups/home-screen-round-3/5-pick-your-home-screen.png, a Home screen setting with Classic or Picture). Not specified yet: who the switch applies to (suggested each person), default (suggested Classic), which 4 round buttons (suggested pick, starting with walk, lights, trash, date night), what swiping up shows (suggested the Classic sections), photo kept only on the phone (suggested), tabs (suggested same as now) | owner doesn't like how the home screen looks and feels | answers given 2026-12-10 (each person picks, Classic default, pick 4 buttons, swipe up = usual sections, photo stays on the phone, same tabs); SHIPPED 2026-12-10 as the Picture home screen |
| 2026-12-04 | Bot check (Cloudflare Turnstile) on sign-up | free security improvement | offered, owner hasn't decided |
| 2026-12-04 | Content Security Policy for the page | free security improvement | offered, owner hasn't decided |
| 2026-12-04 | Leaked-password protection | Supabase security check | needs a paid Supabase plan; not pursued |
| 2026-12-04 | Paid Open-Meteo plan | needed only if the app becomes commercial | not needed today |
| 2026-12-04 | Two-factor sign-in on the owner's GitHub, Supabase and Gmail; GitHub secret scanning; minimum password length in Supabase | owner's account settings | handed to the owner; status unknown |

## Open decisions from the 2026-12-05 reviews

Added 2026-12-05. Raised for the owner; none is approved yet.

- **Host powers:** the host can reset any account's password without the person knowing and sees every email and last sign-in, while the README says each home is private. Partners can also reset each other silently.
- **Bots at sign-up:** a script could take all 60 accounts through the app's sign-up. Options: the free Turnstile bot check, or a code to sign up. (Supabase's own sign-up setting was turned off by the owner on 2026-12-05, so the cap can no longer be skipped; the app's sign-up still works through the `account` function.)
- **People per home:** 6 today, "partner" in the wording.
- **Privacy:** a privacy note, "Delete my account", and what happens to a leaver's private list and settings.
- **Host pause switch:** fix its label, or make it stop new accounts too.
- **Floor plans:** settled 2026-12-05. No Anthropic key, to keep the app free; friends trace by hand or send their floor plan to the owner to have it added. If a key is ever added, cap reads per home and tell people the picture goes to Anthropic.
- **Leftovers:** remove the original app's empty tables and functions.
- **Not decided:** backups, data retention, speed targets.

## Considered and not recommended

Added 2026-12-06 from the market scan; not added to the plan.

- A "got home safe" check-in that texts a friend: texts cost money, and it raises privacy questions.
- Roommate bill splitting: a different kind of home from the one Homebase is built for.
- Kindle screen (a black-and-white Today page for a Kindle Paperwhite): mockups made 2026-12-08; the owner removed the idea 2026-12-09.

## How we work

Added 2026-12-06 at the owner's request. These apply to every future change.

- **Every new idea gets a picture on the owner's admin dashboard.** Whenever an idea is added to this roadmap (planned or proposed), a mockup picture of it in the app's look is made and added to the Ideas tab of the owner's Homebase admin dashboard (a Claude artifact, not in the repo) in the same step.
- **Both apps get the same features (owner, 2026-12-07).** Every update goes to both the owner's own app and this one, unless it only makes sense for many homes (sign-up, join codes, host tools, feedback). How: the owner's app runs this app's code with its own `config.js` (`ownApp: true`: one home, no sign-up, feedback or host tools). After every change run `tools/sync-own-app.sh ../homebase`, push both repos and redeploy both projects' edge functions. Live since 2026-12-07 (see Shipped). Not in the owner's app: Hue sign-in until a separate free Hue developer app is registered for it (he has no Hue lights).
- **Every update users can see gets a "What's new" entry.** When a change that people will notice ships, it gets a short, plain-words entry for the in-app What's new list (once that feature is built), and a row in the Shipped table above.

## Not on any list

Added 2026-12-05. Android-specific work is out of scope for now: the owner said none of the current users are on Android (2026-12-05).
