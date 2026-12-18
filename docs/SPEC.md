# Homebase (friends): specification, as built

Status: written 2026-12-05 from the code on `main` (commit 2c7d59a) and the live database; corrected the same day after the five reviews (see ROADMAP.md, "Review fixes"). It describes what the app does today. It is not a plan.
Where something was never decided, this document says **Not specified** rather than guess. The code is the source of truth wherever the two disagree. A disagreement is itself a finding.

Related: [DESIGN.md](DESIGN.md) (how it's built and why), [ROADMAP.md](ROADMAP.md) (what's shipped and what's only been proposed).

## 1. Purpose and people

A shared household app for a couple, or for one person living alone. It runs in the browser and is meant to be installed to the iPhone Home Screen. It covers the calendar and work shifts, to-dos and chores, groceries, bills, notes for each other, a pet log, date nights and memories, smart lights, and push alerts.

| Role | Who | What they can do |
|---|---|---|
| Visitor | Anyone with the link, not signed in | See the welcome screen; make an account; use the demo (`?demo`, `/project-demo/`), which keeps everything in the browser; send feedback from the demo |
| Member | A signed-in account that belongs to a home | Read and change everything in their own home only; invite someone to join; make a reset code for anyone in their home; leave the home |
| Host | The first account ever made (`site_admins`) | Everything a member can, plus: see every home; pause new homes; make a password reset code for any account in any home; see every account's email, home name and last sign-in, and all feedback (sign-up dashboard) |

- **People per home:** at most 6. `join_home` refuses a 7th ("That home is full") and the invite button shows while a home has fewer than 6. **Open decision:** whether 6 is intended, since the wording everywhere is "partner".
- **Host is fixed:** only the very first account becomes host. If the host account were ever deleted, nobody becomes host automatically; one is set by hand in SQL.
- **One home per account:** `create_home` and `join_home` refuse an account that's already in a home.

## 2. Getting started

0. **Watch how it works:** the welcome screen (before any account) has a "Watch how it works" card that plays the 89-second getting-started video (`video/getting-started.mp4`, about 9 MB, kept in the app's own files). It is also under Home & account → Help & setup → How to set up. The service worker does not save videos.
1. **Add to Home Screen** (iPhone: Safari → ••• → Share → Add to Home Screen). This is required for alerts on iPhone. The Home Screen app does not share its sign-in with Safari. When the app is open in Safari on an iPhone or iPad (not in the demo, not in the Home Screen app), a sheet over the welcome screen shows the 3 steps with an arrow toward Safari's toolbar; "Skip for now" hides it for good on that phone.
2. **Make an account:** first name, email, password of at least 8 characters (checked in the app and again by the `account` function). The `account` function creates a confirmed account directly, with no confirmation email. The total is capped by `site_settings.max_accounts` (60).
3. **Start a home:** first name; "Me and a partner" or "Just me" (neither is preselected, so people must choose); home name (≤60 chars); city for weather (optional, looked up with Open-Meteo); pet yes/no, name (≤40) and kind (dog/cat/other). Refused when `allow_new_homes` is off or `max_homes` (25) is reached. The host switch for `allow_new_homes` is labelled "stop new sign-ups", but it only stops new homes; new accounts can still be made up to 60. **Open decision.**
3b. **"What do you want Homebase for?"** Right after the home is made: tiles for Calendar (always on), To-do and chores, Groceries, Bills, Pet (only if a pet was added) and Lights. All start ticked; anything unticked is saved to `households.features` (the list of what's **off**) and can be changed later in Customize Homebase.
4. **Invite:** a 6-character code (shown as `XXX-XXX`). It works once, lasts 7 days, and making a new one cancels the old one. It can be sent as a text or an invite link (`?join=CODE`).
5. **Join:** the partner makes an account, then "Join my partner with a code". Each account gets 10 tries an hour (`join_attempts`, cleared after a successful join). A "Just me" home can't be joined (`solo_no_join` trigger).
6. **Alerts:** bell → Turn on alerts → Allow (web push, VAPID).

**Forgot password:** a partner (or the host, for anyone) makes a 6-digit reset code. It lasts 15 minutes and allows 5 tries. The `account` function checks it with `check_reset_code` and sets the new password. No email is ever sent.

## 3. Features (by tab)

- **Get started (new accounts made on or after 2026-12-06, and the demo):** the top card on Today, a checklist built from the home's picks (Add to Home Screen on iPhone, Turn on alerts, first event, a chore, groceries, a bill, the pet, lights, invite). Steps tick themselves when done; it can be hidden, and comes back from Help & setup. When done, "More you can do" lists the extras.
- **Tips:** the first time a new account opens a tab, one spotlight tip (at most two per tab), each shown once per person. "Show tips again" replays them.
- **What's new:** after an update, a sheet listing what changed shows once per person the next time they open the app (not for accounts made after that update). Past updates are under Help & setup → What's new.
- **Customize Homebase (feature switches):** Home & account → Customize Homebase turns To-do and chores, Groceries, Bills and Lights off or on for the whole home (`households.features`, the list of what's off). Off hides the tab, Today cards, calendar items, quick add choices and alerts; nothing is deleted. Calendar is always on.
- **Today:** a greeting and summary card (weather, work shifts, late items, new notes, the next date night, a count for today); quick add; the pet card (walks, potty, feedings); today's items; notes; "For you"; the next 7 days; big days this month; done this week; the next date night. Each person can reorder or hide sections. "Customize this page" and "Send feedback" buttons sit at the bottom.
- **Home screen look (each person, on their phone):** one of 9 looks for Today (since 2026-12-18; replaces Classic and Picture): Sky (follows the time of day), Midnight, Your photo (kept only on the phone in IndexedDB, never uploaded), Bold blocks, Poster, Garden, Seasons, Clear glass, Big and clear. Today's top is the same in every look: greeting, a strip of the rest of the day with a now line, a column per person (where they are, up to 3 chores to tick), the pet buttons and the next thing; the usual sections sit below a "Notes, the week and more below" line. Light looks turn dark after 10 PM, with the phone's dark mode, or never. Saved in localStorage (`look`, `look-night`). On the first open after the update everyone must pick a look; then 5 tips show once each (`gl-tips`). Set with Home screen look at the bottom of Today or Colors and look in the header menu.
- **Quick add:** a typed sentence ("Haircut Friday at 3 for Jordan") is understood on the phone by `quickparse.js`, with no AI.
- **Calendar:** Day, Week, Month and List views (the choice is remembered per phone); events, work shifts (repeating, with an end date), date nights. **Week:** seven columns with all-day items on top (two per day, then "+N more"), timed items as blocks as tall as they last, side by side when they overlap (narrow ones read sideways), a small initial in the person's color, the time on taller blocks, a line for now; swipe for the next week; tap a day for Day view. **Day:** a timeline of that day's items with a "now" line. Both views filter by Plans/Work/Bills/Tasks and by person.
- **Lists:** to-dos and repeating chores; groceries with store sections and "usuals". **Swipe a task** (on Today and Lists) right to mark it done or left to remove it, with Undo.
- **Pets:** up to 6 per home: the first is the home's pet (`has_pet`, `pet_name`, `pet_kind`), up to 5 more in `households.pets` (`[{id,name,kind}]`). With more than one, a row of pet chips sits above the pet card on Today; a dot shows a pet that still needs something. Each pet has its own photo, history and reminders; cats and other pets get feedings only. The pet alerts are combined into one alert. Siri asks which pet when the sentence names none.
- **Bills:** due dates, amounts, autopay, repeating. Pay → Paid, then the bill leaves the list. **Subscriptions:** a bill can be marked Subscription (`sub: true`); those get their own section with a monthly and yearly total and stay out of Next 2 weeks and Later (a late one still shows under Late). A free trial keeps `trialEnd` (cancel before). "+ Subscription" opens a quick-pick list of common services with a usual price (editable), a one-tap Mark for existing repeating bills, and a tip about the phone's own subscriptions list.
- **Lights:** connect Govee or LIFX (each home pastes its own key), Philips Hue (each home signs in to its own Hue account), or Alexa routine buttons (up to 30 per home). Lights are grouped room by room and refreshed while the Lights tab is open (every 25 s). **Routines** (up to 24 per home, `fl_routines`) sit as tiles at the top of the Lights tab: "Set my lights" saves how the chosen lights look when saved (on or off, brightness, color) across Govee, LIFX and Hue; "Start an Alexa routine" opens a trigger link kept in the vault. Anyone in the home can make, change and run them. An optional timer (1 to 720 minutes) turns the lights off later; if the lights stop matching the routine for two readings in a row, the timer stops instead. Siri runs a routine by its name, or turns it off ("turn off Nightlights"). There is a 3D view of the home with lamps in place (saved layout up to 30,000 characters). A floor plan picture (up to about 450 KB) can reshape the 3D rooms: if an Anthropic API key is set on the functions, the `lights` function sends the picture to Claude to read the rooms; otherwise the person traces it by hand.
  - **Setup (confirmed by the owner, 2026-12-05):** Hue is set up (`HUE_CLIENT_ID`/`HUE_CLIENT_SECRET` are on the functions). `ANTHROPIC_API_KEY` is deliberately **not** set, to keep the app free, so the app never sends floor plans to Claude: people trace their rooms by hand, or send their floor plan to the host, who has it added to their home.
- **Us:** notes for each other with likes, check-ins, date night ideas, big days, memories with photos, and a private "Just for you" list only its owner can see.
- **Habits and mood (top of Us / Me):** private to each person (`data/users/<id>/me/habits`, up to 12, and `/me/mood/<date>`); week dots, streaks or "N of goal this week", a one-tap mood in five colors, and a six-month grid. Feature switch `habits`.
- **"Just me" homes:** the Us tab becomes **Me**, for the person's own big days, memories and private list (owner confirmed this is intended, 2026-12-05). Notes, date nights and check-ins are hidden, as are the Today sections Notes, Done this week and Next date night, and invites.
- **Home & account sheet:** home name, people, "Just me", invite, password reset codes, pet, host tools (host only), feedback, lights shortcut, sign out, leave home. When the last person leaves, the app removes the home's photos and the home is deleted with everything in it. Leaving keeps the person's account; their private list and settings stay in the home they left (**open decision**).
- **Person colors and photos:** each person has a color from 8 (teal, pink, blue, purple, orange, green, gold, slate; `members.color`, unique per home) and an optional profile photo (`members.photo`, a 384 px square JPEG in the private photos bucket at `<home>/people/<person>-<time>.jpg`). Home & account → Color & photo; a color someone else in the home has is shown as theirs. New people get the first free color. Their dot (photo, or initial on their color) shows on to-dos, shifts, plans, bills, groceries ("Added by"), pet walks and feedings, and notes. In homes with more than one person the calendar colors items by person (things for both are gray) with a person key; just-me homes keep the kind colors.
- **Search, 11 color themes, the number badge on the app icon, the weather sheet, the iPhone Calendar feed and Siri setup.**
- **iPhone Calendar feed:** a private `webcal://…/functions/v1/ics?t=<token>` link per person.
- **Siri ("Update Homebase"):** a Shortcut calls `quick?t=<token>&do=say&text=…`. Each person has their own token, which can be reset.
- **NFC tags:** Alerts → iPhone extras → NFC tags. Safari can't read NFC, so each person makes a Shortcut that calls their own `quick` link and an NFC automation (Run Immediately) that matches the tag; nothing is written on the tag. The sheet offers ideas that fit the home (walk per dog, fed per pet, the first light routine, a trash chore, today's plan, the grocery list) and a Make your own phrase. "Ready" marks and home-made tags are stored on the phone only (`<prefix>nfc` in localStorage).
- **Feedback:** an idea, problem, "love it" or other note, 2–2000 characters. Signed-in sends are limited to 20 a day per person; the demo to 30 an hour across the whole site.
- **Demo:** the same app over a fake data layer (`demo.js`). Nothing is saved, except feedback, which is real.
- **Import a work schedule (Calendar → Work schedules, or + on Calendar):** a photo, screenshot or pasted text becomes one-off work shifts for one person. It is read **on the phone**, free, with no AI service: `schedread.js` turns the text into shifts and, for photos, runs Tesseract.js (`vendor/tesseract/`, Apache-2.0, about 7 MB downloaded the first time it is used). Before reading, the photo is turned black and white and table lines are wiped out. It reads a team grid (a row of weekdays, then one row per person; only the row with the name typed in is used) or a list ("Mon 12/7 9-5", or a work app screenshot with the date above the times). Times without am/pm are read the usual way (9-5 is 9 AM to 5 PM, 2-10 is 2 PM to 10 PM). Every shift is listed with a tick box before anything is added; past days start unticked; a shift already on the calendar at the same day and start time is skipped. The photo is never uploaded.
- **Built but switched off:** AI quick add and date ideas (`config.js` `aiEnabled: false`). Switching them on needs a `claude` function that isn't in the repo or deployed.

## 4. Alerts

- **No quiet hours (removed 2026-12-11, owner's choice):** every alert is sent the moment it is due; nothing is held overnight. Old `quiet` values in `alertprefs` are ignored.
- **Instant:** the database triggers `docs_notify` (new notes, tasks, events) and `docs_like` (a like) call the `notify` function. Alerts only go to people who live in that home.
- **Done alerts (both apps, off by default):** Alerts → "Right away, when <partner>…" → Finishes a task or chore, with a picker: Each one, or a wrap-up at 6–10 PM (default 8 PM). Pref `done: {on, mode: 'each'|'wrap', time}`. The trigger `docs_done` (a task ticked off, or a repeating one moved on; never groceries) calls `notify` type `done`, which waits 10 seconds and checks the task again, so Undo stops the alert. Any task or chore counts, whoever it belongs to. The wrap-up runs in the 15-minute tick and lists what each other person finished that day (`doneAt`/`lastDoneAt` in the home's time zone). Not in one-person homes or when To-do is switched off.
- **New task alerts (both apps, off by default):** Alerts → Adds a task or chore (pref `added`). When someone adds any task or chore (not groceries), each other person who turned it on gets "Jordan added a task/chore". If the task is for them and "Adds something for you" is on, they get only "New task for you", never both.
- **Timed:** `pg_cron` runs `notify_tick()` every 15 minutes: the morning summary, pet reminders (dogs get walk reminders), bills due tomorrow, free trials 2 days before the cancel-before date, **your week ahead** (Sunday 6 PM by default: the next 7 days of shifts, big days, plans, bills and to-dos), date night and big-day heads-ups, autopay. Each person sets their own times and switches (`docs` path `alertprefs/<user>`). `sent_log` stops repeats. Each home is handled on its own, so a problem in one home doesn't stop the others.
- **Clean-up** (in the same 15-minute job): `sent_log` after 30 days, `push_log` (each push and the push service's answer) after 14 days, pg_cron's own run log after 2 days.
- `fl-lights-tick` runs every minute (added back 2026-12-06): a database function that returns at once unless some home has a routine timer running, and only then calls the `lights` function (`{type:"tick"}`, with the cron secret).

## 5. Data (summary; see `supabase/schema.sql`)

- **App data:** one table, `docs`, with key (household, path). `coll` is everything before the last path segment (so private notes are `data/users/<id>`). `data` is JSON. Collections in use: events, tasks, bills, notes, mallie (pet log, by date), activity, members, memories, alertprefs, uiprefs, grocerystats, petprofile, checkins and others. **Not specified:** a schema for each collection's JSON. The shapes live only in `index.html`.
- **Relational tables:**
  - homes and people: households, members, invites (legacy), join_codes, join_attempts, reset_codes
  - site: site_admins, site_settings
  - alerts: push_subs, sent_log, push_log, held_alerts (empty and unused since quiet hours were removed on 2026-12-11)
  - private links: user_tokens
  - lights: fl_lights, fl_buttons, fl_routines, fl_sync (layout, plan_image)
  - unused leftovers from the original app, all empty: lights, light_home, light_routines, light_links, light_events, light_usage, invites, legacy_ids (**open decision:** remove)
  - other: feedback, legacy_ids
- **Writes** to `docs` go through `doc_set` / `doc_update` (a deep merge) / `doc_delete`. RLS policy `docs_all` uses `can_touch(household, path)`.
- **Home details** on `households`: name, "Just me" (`solo`), pet (yes/no, name, kind), city and its coordinates, time zone (an unknown time zone is ignored and the old one kept).
- **Photos:** private storage bucket `photos/<household>/memories/…`, with policies keyed to `my_household()`. Pictures only (JPEG, PNG, WebP), 5 MB each at most. A small preview of each memory photo is also kept in its `docs` row.
- **Secrets:** stored in Supabase Vault (the VAPID keys, the cron secret, light keys as `light:<household>:<kind>`, the Hue sign-in). They're read only by `service_role` functions. Deleting a home removes its light secrets (`fl_forget_home` trigger).
- **Live updates:** `docs` and `members` are in the `supabase_realtime` publication (the four unused original light tables are too). The app ignores any change that belongs to another home.
- **Size on 2026-12-05:** 4 homes (3 of them "Just me"), 4 accounts, 18 rows in `docs`, no photos, no lights connected, no phones with alerts on.

## 6. Server functions (Supabase Edge Functions)

| Function | Called by | How it checks the caller |
|---|---|---|
| `account` | the sign-up and reset screens (visitors) | none for sign-up, which is capped by `signup_room()`; reset needs a valid code |
| `notify` | DB triggers, cron, the app ("send a test alert") | cron secret header; or the user's JWT for test |
| `quick` | Siri Shortcut (GET) | per-person `quick` token in the URL |
| `ics` | the iPhone Calendar subscription (GET) | per-person `cal` token in the URL |
| `lights` | the app (signed in), Hue's sign-in callback (GET), `quick` | user JWT; Hue `state`; cron secret |

Every function except `ics` answers `Access-Control-Allow-Origin: *`. Each deployed function is a one-line import of its file from GitHub at a fixed commit.

## 7. Outside services

GitHub Pages (hosting), Supabase (auth, Postgres, storage, functions, cron, Vault), Open-Meteo (weather, free non-commercial plan, no key), Apple/Google web push, Govee / LIFX / Philips Hue / Alexa (each home's own account), the Anthropic API (reading the floor plan; not in use, since no key is set), Google Fonts.

## 8. Limits and quotas

| Limit | Value | Where |
|---|---|---|
| Accounts | 60 | `site_settings.max_accounts` |
| Homes | 25 | `site_settings.max_homes` |
| New homes | on/off switch | `site_settings.allow_new_homes` |
| Join code | single use, 7 days | `join_codes` |
| Reset code | 15 min, 5 tries | `reset_codes` |
| Join attempts | 10 per account per hour | `join_attempts` |
| People per home | 6 | `join_home` |
| Feedback | 20/day per person; 30/hour from the demo | `send_feedback` |
| Photos | 5 MB each; JPEG, PNG or WebP | `photos` bucket |
| Alexa buttons | 30 per home | `lights` function |
| Light routines | 24 per home | `lights` function |
| Light API use | not counted in this copy | — |
| Supabase plan | Free | — |

## 9. Non-functional requirements

**Not specified** for each of these. No targets have ever been set:
- response times, uptime
- backup and restore (the free plan has no point-in-time recovery)
- data retention (apart from push_log)
- the largest supported number of homes or users beyond the quotas above
- browser support beyond "iPhone Safari, Home Screen app"
- accessibility level
- privacy policy and terms
- account deletion by the user (leaving a home doesn't delete the account)
- email verification
- logging and monitoring
- protection against bots filling the 60-account cap (a bot check was offered, not decided)
