# Homebase (friends): design, as built

Status: written 2026-12-05 from the code; corrected the same day after the five reviews. It describes decisions as they stand. A decision's reason is given only where it's recorded in the code or the commit history. Otherwise it says **Reason not recorded**.

## Architecture

```
iPhone (Home Screen web app)  ──HTTPS──▶  GitHub Pages: index.html, platform.js, sw.js, … (static, public repo)
        │  supabase-js (anon key + user JWT)
        ▼
Supabase: Auth · Postgres (RLS) · Realtime · Storage (photos) · Edge Functions · pg_cron · Vault
        │                                   │
        ├─ notify  ──▶ web push              ├─ lights ──▶ Govee / LIFX / Hue / Claude (floor plan)
        ├─ quick   ◀── Siri Shortcut         ├─ ics    ◀── iPhone Calendar
        └─ account ◀── sign-up / reset       └─ Open-Meteo is called from the phone (and from notify / quick)
```

- **Static front end, no build step.** One large `index.html` (UI and logic, about 2,950 lines) plus `platform.js`. Recorded reason: the app was first built as a claude.ai artifact against `window.claude.use("db" | "user" | "sample")`, and `platform.js` provides that same API on Supabase so the app code barely changed (header comment in `platform.js`).
- **A document store inside Postgres.** All household data is JSON documents in one `docs` table, addressed by path (`events/<id>`, `mallie/<date>` …). This follows from the artifact API above. Reason for not using relational tables per feature: not recorded beyond that.
- **Writes go through SQL functions** (`doc_set`, `doc_update` with a deep merge, `doc_delete`). Reads use direct `select` under RLS.
- **Tenancy:** every row carries `household`. RLS compares it to `my_household()` (a security-definer lookup of the caller's `members` row). Realtime can't filter deletes by home, so the app also checks the home on every live change.
- **Offline:** an IndexedDB copy of the documents (`platform.js`) and a service worker cache (`sw.js`, `hbf-app-vNN`). The app opens with cached data when offline.
- **Live sync:** Supabase Realtime on `docs` and `members`.
- **Timed alerts:** one `notify` run every 15 minutes handles each home separately, so bad data in one home can't stop the others. Recipients always have to be members of that home.
- **Deleting a home:** Supabase Storage blocks deleting files from SQL, so the app removes a home's photos through Storage just before the last person leaves; `leave_home` then deletes the home and everything tied to it.
- **Deploys:** each Edge Function is a one-line import of its file at a fixed GitHub commit; redeploying means pointing it at a new commit.
- **Privileged work happens in security-definer SQL functions or Edge Functions** with the service role. Secrets live in Vault, never in git. The anon key in `config.js` is public by design.
- **Accounts without email:** the free plan's email only reaches the project's own team, so the `account` function creates confirmed accounts. Password resets use codes from a partner or the host (recorded in the function's comment).
- **Push:** VAPID web push. iPhones only allow it from the Home Screen app.
- **Demo:** `demo.js` replaces `window.supabase` with an in-memory fake, so the real UI runs with no server.
- **Two copies of the app:** this "friends" copy is separate from the owner's personal Homebase (another repo and another Supabase project). Browser storage names use `hbf-` so the two never mix on the same github.io origin.

## Visual and interaction design

- A mobile-first single page with a bottom tab bar (Today, Calendar, Lists, Bills, Lights, Us). Edits happen in bottom sheets that close with a swipe.
- 11 color themes; Inter for text and Bricolage Grotesque for headings.
- Plain, friendly wording; no jargon in the UI.
- In "Just me" homes the Us tab becomes **Me** (big days, memories, a private list), and partner-only features (notes, date nights, check-ins, invites) are hidden. Intended (owner, 2026-12-05).
- Marketing: a vertical trailer and a getting-started tutorial (in a separate folder, not in the repo).

## Known design gaps (recorded, not decided)

- No per-collection schema or validation for `docs.data` on the server. The app trusts the JSON shapes it writes.
- Leftovers from the original single-home app, all empty: `invites`, `legacy_ids` and `remap_legacy` (still called on every sign-up), and the original light tables (`lights`, `light_home`, `light_routines`, `light_links`, `light_events`, `light_usage`) with `lights_tick`. Whether to remove them is an open decision.
- Some pet habits are hard-coded from the original app: the rain warning mentions a "9–10 PM walk", and the pet's day runs until 4 AM. **Not specified** whether these should be set per home.
- Design notes for the 3D view, floor plan reading, Hue sign-in, Siri, the calendar feed, feedback, host tools, search and offline behavior are not written yet; the code is the only record.
- **Not specified:** how the app should behave past the 25-home and 60-account caps beyond refusing.
