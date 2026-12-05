# Homebase (friends): specification, as built

Status: written 2026-12-05 from the code on `main` (commit 2c7d59a) and the live database. It describes what the app does today. It is not a plan.
Where something was never decided, this document says **Not specified** rather than guess. The code is the source of truth wherever the two disagree. A disagreement is itself a finding.

Related: [DESIGN.md](DESIGN.md) (how it's built and why), [ROADMAP.md](ROADMAP.md) (what's shipped and what's only been proposed).

## 1. Purpose and people

A shared household app for a couple, or for one person living alone. It runs in the browser and is meant to be installed to the iPhone Home Screen. It covers the calendar and work shifts, to-dos and chores, groceries, bills, notes for each other, a pet log, date nights and memories, smart lights, and push alerts.

| Role | Who | What they can do |
|---|---|---|
| Visitor | Anyone with the link, not signed in | See the welcome screen; make an account; use the demo (`?demo`, `/project-demo/`), which keeps everything in the browser; send feedback from the demo |
| Member | A signed-in account that belongs to a home | Read and change everything in their own home only; invite one partner; make a reset code for their partner; leave the home |
| Host | The first account ever made (`site_admins`) | Everything a member can, plus: see every home; pause new homes; make a password reset code for any account; read feedback; the sign-up dashboard |

- **People per home:** the invite button shows while a home has fewer than 6 people (`index.html`). The database doesn't enforce a maximum. **Not specified:** the intended limit (the app is described as "for two").
- **One home per account:** `create_home` and `join_home` refuse an account that's already in a home.

## 2. Getting started

1. **Add to Home Screen** (iPhone: Safari → ••• → Share → Add to Home Screen). This is required for alerts on iPhone. The Home Screen app does not share its sign-in with Safari.
2. **Make an account:** first name, email, password of at least 8 characters (checked in the app only). The `account` function creates a confirmed account directly, with no confirmation email. The total is capped by `site_settings.max_accounts` (60).
3. **Start a home:** first name; "Me and a partner" or "Just me"; home name (≤60 chars); city for weather (optional, looked up with Open-Meteo); pet yes/no, name (≤40) and kind (dog/cat/other). Refused when `allow_new_homes` is off or `max_homes` (25) is reached.
4. **Invite:** a 6-character code (shown as `XXX-XXX`). It works once, lasts 7 days, and making a new one cancels the old one. It can be sent as a text or an invite link (`?join=CODE`).
5. **Join:** the partner makes an account, then "Join my partner with a code". Join attempts are recorded per account in `join_attempts` (see the code for the exact limit). A "Just me" home can't be joined (`solo_no_join` trigger).
6. **Alerts:** bell → Turn on alerts → Allow (web push, VAPID).

**Forgot password:** a partner (or the host, for anyone) makes a 6-digit reset code. It lasts 15 minutes and allows 5 tries. The `account` function checks it with `check_reset_code` and sets the new password. No email is ever sent.

## 3. Features (by tab)

- **Today:** a greeting and summary card (weather, work shifts, late items, new notes, the next date night, a count for today); quick add; the pet card (walks, potty, feedings); today's items; notes; "For you"; the next 7 days; big days this month; done this week; the next date night. Each person can reorder or hide sections. "Customize this page" and "Send feedback" buttons sit at the bottom.
- **Quick add:** a typed sentence ("Haircut Friday at 3 for Jordan") is understood on the phone by `quickparse.js`, with no AI.
- **Calendar:** month and list views; events, work shifts (repeating, with an end date), date nights.
- **Lists:** to-dos and repeating chores; groceries with store sections and "usuals".
- **Bills:** due dates, amounts, autopay, repeating. Pay → Paid, then the bill leaves the list.
- **Lights:** connect Govee or LIFX (each home pastes its own key), Philips Hue (each home signs in to its own Hue account), or Alexa routine buttons. Lights are grouped room by room. There is a 3D view of the home with lamps in place. A floor plan picture can reshape the 3D rooms: the `lights` function sends it to Claude to read the rooms, with a hand-traced fallback.
- **Us:** notes for each other with likes, check-ins, date night ideas, memories with photos. Hidden in "Just me" homes.
- **Home & account sheet:** home name, people, "Just me", invite, partner's password reset, pet, host tools (host only), feedback, lights shortcut, sign out, leave home. When the last person leaves, the home is deleted.
- **Search, themes (5 colors), the number badge on the app icon, the weather sheet, the iPhone Calendar feed and Siri setup.**
- **iPhone Calendar feed:** a private `webcal://…/functions/v1/ics?t=<token>` link per person.
- **Siri ("Update Homebase"):** a Shortcut calls `quick?t=<token>&do=say&text=…`. Each person has their own token, which can be reset.
- **Feedback:** an idea, problem, "love it" or other note, 1–2000 characters. Signed-in sends are limited to 20 a day per person; the demo to 30 an hour across the whole site.
- **Demo:** the same app over a fake data layer (`demo.js`). Nothing is saved, except feedback, which is real.

## 4. Alerts

- **Instant:** the database triggers `docs_notify` (new notes, tasks, events) and `docs_like` (a like) call the `notify` function.
- **Timed:** `pg_cron` runs `notify_tick()` every 15 minutes: the morning summary, pet reminders (dogs get walk reminders), bills due tomorrow, date night and big-day heads-ups, autopay. Each person sets their own times and switches (`docs` path `alertprefs/<user>`). `sent_log` stops repeats.
- **Push log:** `push_log` keeps each push and the push service's answer for 14 days, according to the code comment.
- **Lights:** `pg_cron` runs `lights_tick()` every minute (light routines).

## 5. Data (summary; see `supabase/schema.sql`)

- **App data:** one table, `docs`, with key (household, path). `coll` is the first path segment. `data` is JSON. Collections in use: events, tasks, bills, notes, mallie (pet log, by date), activity, members, memories, alertprefs, uiprefs, grocerystats, petprofile, checkins and others. **Not specified:** a schema for each collection's JSON. The shapes live only in `index.html`.
- **Relational tables:**
  - homes and people: households, members, invites (legacy), join_codes, join_attempts, reset_codes
  - site: site_admins, site_settings
  - alerts: push_subs, sent_log, push_log, held_alerts
  - private links: user_tokens
  - lights: lights, light_home, light_routines, light_links, light_events, light_usage, fl_lights, fl_buttons, fl_sync (layout, plan_image)
  - other: feedback, legacy_ids
- **Writes** to `docs` go through `doc_set` / `doc_update` (a deep merge) / `doc_delete`. RLS policy `docs_all` uses `can_touch(household, path)`.
- **Photos:** private storage bucket `photos/<household>/…`, with policies keyed to `my_household()`.
- **Secrets:** stored in Supabase Vault (the VAPID keys, the cron secret, light keys as `light:<household>:<kind>`, the Hue sign-in). They're read only by `service_role` functions. Deleting a home removes its light secrets (`fl_forget_home` trigger).
- **Live updates:** `docs` and `members` are in the `supabase_realtime` publication.
- **Size today:** one home, 18 rows in `docs` (2026-12-05).

## 6. Server functions (Supabase Edge Functions)

| Function | Called by | How it checks the caller |
|---|---|---|
| `account` | the sign-up and reset screens (visitors) | none for sign-up, which is capped by `signup_room()`; reset needs a valid code |
| `notify` | DB triggers, cron, the app ("send a test alert") | cron secret header; or the user's JWT for test |
| `quick` | Siri Shortcut (GET) | per-person `quick` token in the URL |
| `ics` | the iPhone Calendar subscription (GET) | per-person `cal` token in the URL |
| `lights` | the app (signed in), Hue's sign-in callback (GET), `quick` | user JWT; Hue `state`; cron secret |

Every function answers `Access-Control-Allow-Origin: *`.

## 7. Outside services

GitHub Pages (hosting), Supabase (auth, Postgres, storage, functions, cron, Vault), Open-Meteo (weather, free non-commercial plan, no key), Apple/Google web push, Govee / LIFX / Philips Hue / Alexa (each home's own account), the Anthropic API (reading the floor plan), Google Fonts.

## 8. Limits and quotas

| Limit | Value | Where |
|---|---|---|
| Accounts | 60 | `site_settings.max_accounts` |
| Homes | 25 | `site_settings.max_homes` |
| New homes | on/off switch | `site_settings.allow_new_homes` |
| Join code | single use, 7 days | `join_codes` |
| Reset code | 15 min, 5 tries | `reset_codes` |
| Feedback | 20/day per person; 30/hour from the demo | `send_feedback` |
| Light API use | counted in `light_usage` | see `lights` function |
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
