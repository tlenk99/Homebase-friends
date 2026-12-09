# Homebase (friends): roadmap

Status: written 2026-12-05. Every item has a date: when it shipped (from git), or when it was added to this file. Only the items under "Planned for a future update" are approved by the owner. Nothing under "Proposed" or "Open decisions" is a commitment, and reviewers must not treat it as planned work.

## Shipped (newest first)

| Shipped | Commit | What |
|---|---|---|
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
| 2026-12-04 | Bot check (Cloudflare Turnstile) on sign-up | free security improvement | offered, owner hasn't decided |
| 2026-12-04 | Content Security Policy for the page | free security improvement | offered, owner hasn't decided |
| 2026-12-04 | Leaked-password protection | Supabase security check | needs a paid Supabase plan; not pursued |
| 2026-12-04 | Paid Open-Meteo plan | needed only if the app becomes commercial | not needed today |
| 2026-12-04 | Two-factor sign-in on the owner's GitHub, Supabase and Gmail; GitHub secret scanning; minimum password length in Supabase | owner's account settings | handed to the owner; status unknown |
| 2026-12-08 | **Kindle screen** (both apps): a plain black-and-white page for a Kindle Paperwhite's web browser showing Today (late, due today, today's events, next 3 days) with big boxes to tick things done, a Refresh button and Undo. Connected once with a 6-digit code from Settings → Kindle screen on a phone; the Kindle can only see Today and tick things, and can be removed any time. Mockups in project files `mockups/kindle/`. **Not specified yet:** sign-in (code suggested), whether paying a bill can be ticked from the Kindle (suggested no, view only), pet feeding/walks on it (suggested yes), how often it refreshes on its own (suggested every 15 minutes while awake). | owner asked 2026-12-08 | mockups made, waiting on the owner's OK |
| 2026-12-09 | **NFC tags** (both apps): its own "NFC tags" sheet under Alerts → iPhone extras, next to Siri & shortcuts. Ready-made tag ideas that fit the home (by the leash: log the walk; food bin: log fed; nightstand: run a light routine; trash can: mark the trash chore done; front door: hear today's plan; fridge: hear the grocery list), a "Make your own" box that turns any Siri phrase into a tag, and a 3-step setup per tag (copy your private link, make a Shortcuts shortcut, add an NFC automation set to Run Immediately). Uses the existing private quick links, so no new server code. Nothing is written on the tag (a guest tapping it does nothing) and each person sets up their own phone so the log shows who did it. Safari has no Web NFC, so the app can't scan tags itself. Mockups in project files `mockups/nfc-tags/`. **Not specified yet:** where it lives (own sheet suggested, vs a card inside Siri & shortcuts); whether the app remembers which tags you marked "Ready" (suggested yes, on this phone only); which ideas show (suggested only ones that fit the home, e.g. no leash tag without a dog); whether a tap shows "by tag" in the log (suggested no). | owner asked 2026-12-09 | mockups made, waiting on the owner's OK |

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

## How we work

Added 2026-12-06 at the owner's request. These apply to every future change.

- **Every new idea gets a picture on the owner's admin dashboard.** Whenever an idea is added to this roadmap (planned or proposed), a mockup picture of it in the app's look is made and added to the Ideas tab of the owner's Homebase admin dashboard (a Claude artifact, not in the repo) in the same step.
- **Both apps get the same features (owner, 2026-12-07).** Every update goes to both the owner's own app and this one, unless it only makes sense for many homes (sign-up, join codes, host tools, feedback). How: the owner's app runs this app's code with its own `config.js` (`ownApp: true`: one home, no sign-up, feedback or host tools). After every change run `tools/sync-own-app.sh ../homebase`, push both repos and redeploy both projects' edge functions. Live since 2026-12-07 (see Shipped). Not in the owner's app: Hue sign-in until a separate free Hue developer app is registered for it (he has no Hue lights).
- **Every update users can see gets a "What's new" entry.** When a change that people will notice ships, it gets a short, plain-words entry for the in-app What's new list (once that feature is built), and a row in the Shipped table above.

## Not on any list

Added 2026-12-05. Android-specific work is out of scope for now: the owner said none of the current users are on Android (2026-12-05).
