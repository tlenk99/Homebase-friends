# Homebase (friends): roadmap

Status: written 2026-12-05. Every item has a date: when it shipped (from git), or when it was added to this file. Only the items under "Planned for a future update" are approved by the owner. Nothing under "Proposed" or "Open decisions" is a commitment, and reviewers must not treat it as planned work.

## Shipped (newest first)

| Shipped | Commit | What |
|---|---|---|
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

Phone mockups for these were made on 2026-12-06 and approved by the owner for this list (a Claude artifact with made-up sample data, not in the repo). Suggested build order: the setup video and Add to Home Screen helper (small), weekly and day calendar, feature switches with the "What do you want Homebase for?" step, the Get started checklist and tips, air conditioning, home care, habits and mood, the week-ahead alert, then the rest. Nothing here is built yet.

| Added | Idea | Notes |
|---|---|---|
| 2026-12-05 | **Weekly calendar view** | A Week view in Calendar, beside today's month and list views, with a Day / Week / Month switch at the top. Seven day columns (Sunday to Saturday) with the dates above them and today highlighted. Hours run down the left side, and each event is a colored block placed at its time and as tall as it lasts, so long work shifts read at a glance. Short titles sit inside the blocks. A line marks the current time, arrows move a week back or forward, and tapping a day opens that day's timeline. Based on a screenshot the owner shared of another calendar's week view; the layout idea only, not its look or name. **Added 2026-12-06 from the mockups the owner approved:** a **Day** view, one timeline top to bottom with events, to-dos, pet walks, bills and home care, big times down the left (idea borrowed from timeline planners such as Structured). Colors follow the app's existing legend (plans teal, work indigo, us pink, bills amber, tasks grey; pet walks as small light-orange pills). Overlapping events share the column side by side. All-day items (rent, birthdays) get a thin row above the grid. A person filter (Both / each person) that disappears in Just me homes. Swipe left or right to change weeks. Month view stays as it is. **Not specified yet:** whether Week becomes the default (the mockup suggested it, with a way to change it), and a color for kids' activities. |
| 2026-12-05 | **Swipe tasks on Today** | Swipe a task row on Today to the right to mark it done, or to the left to remove it. The row slides with your finger, shows a green check or a red trash can behind it, and acts once you pass about a third of the width; a short swipe springs back. Marking done already shows a toast with **Undo** today; removing would get the same. The check circle stays for people who'd rather tap, and VoiceOver users keep the buttons. Suggested starting on Today, then the same rows in Lists if it feels good. **Not specified yet:** whether removing a repeating chore removes the whole chore or only skips this time (suggestion: skip this time, with "Delete the whole chore" left in the edit sheet); whether swipe also works on groceries and bills; and whether removing asks first (suggestion: no question, just Undo). |
| 2026-12-06 | **Feature switches ("Customize Homebase")** | One screen in Home & account where each home turns whole sections on or off. Presets: Couple, Just me, and Custom (once anything is changed). Calendar is always on; everything else can be switched: to-do and chores, groceries, bills, pet, lights, air conditioning, home care, habits and mood, big days, memories. Partner features (notes, date nights, check-ins) can only be on in a couple home. Turning a section off hides its tab, its Today cards and its alerts but keeps its data, so turning it back on loses nothing. The tab bar adapts (Lights and Climate together become one **Home** tab). These are home-wide; each person's existing Customize Today switches stay. Suggested order: build this before the new sections below, so each ships switched off for homes that don't want it. **Not specified yet:** whether every person in a home can change these or only the person who made the home. |
| 2026-12-06 | **Air conditioning (Climate)** | A Climate screen beside Lights; the Lights tab becomes **Home** with Lights and Climate inside. Shows the room temperature and humidity, the set point with − / +, mode (Cool, Heat, Fan, Dry, Auto), on/off, timed automations ("cool to 72° at 5:30 PM on workdays", "off at 11 PM") and Siri. Each home connects its own account, like the lights, so it costs the owner nothing. Order: (1) a note in the app that Alexa routine buttons already work for AC; (2) **Sensibo** (each home pastes an API key, like Govee; fits window, portable and mini-split units); (3) **LG ThinQ** (each home pastes a personal token); (4) **Honeywell Home** thermostats (sign-in, after the owner registers one free developer app, like Hue); later **Google Nest** (Google charges a one-time $5 developer fee). Not possible as of 2026-12-06: ecobee (not taking new developers), Cielo (no public API; use Alexa buttons), SmartThings (needs a full sign-in app since its personal tokens now expire in 24 hours). **Not specified yet:** whether timed automations need a new every-few-minutes job (the old lights job was removed), and which units the friends actually have. |
| 2026-12-06 | **Home care and "Your place"** | A third list in Lists, beside To-do and Groceries, for jobs that repeat on their own clock: change the AC filter every 3 months, water a plant every 4 days, test smoke alarms monthly, clean the fridge. Each shows a bar that fills as it comes due (idea from cleaning apps like Tody); due items show on Today and in the morning summary like chores. A **Your place** card: lease end and renters insurance countdowns with reminders, the landlord's or building's phone and portal link, and a log of maintenance requests (useful when getting a deposit back). Aimed at Just me homes, useful to all. **Not specified yet:** a starter set of suggested jobs, and how far ahead the lease reminder fires (the mockup showed 60 days). |
| 2026-12-06 | **Habits and mood on Me** | On the Me tab (and Us in couple homes): habits with a dot for each day of the week and a streak count; a one-tap mood in five colors, no writing; a six-month grid of days, darker when more habits were done. Big days, memories and the private list stay below. Behind a feature switch. **Not specified yet:** whether habits and mood are private to each person in a couple home (suggestion: private). |
| 2026-12-06 | **Sunday "week ahead" alert** | One push at a time each person picks: the next 7 days' shifts, plans, bills and birthdays. Builds on the morning summary (family organizers like Cozi send a similar agenda by email). |
| 2026-12-06 | **Meal plan to groceries** | Pick dinners for the week; their ingredients go onto the grocery list, sorted by store section. **Not specified yet:** where recipes come from (typed in by the home; no paid recipe service). |
| 2026-12-06 | **Kitchen display mode** | An old iPad or tablet on the counter shows today, the week and chores in big type, staying awake (the idea behind wall calendars like Skylight). |
| 2026-12-06 | **Subscriptions in Bills** | Streaming and app charges grouped in Bills, with a monthly total and a "cancel before" reminder for free trials. |
| 2026-12-06 | **Comments on events** | A short thread on an event ("I'll grab the tickets"), for couple homes (like TimeTree's event chat). |
| 2026-12-06 | **First-time setup: video in the app** | A "Watch how it works" card with a play button on the welcome screen, before anyone makes an account, playing inside the app; also in Home & account and linked in the invite text. The getting-started video shrunk from 37 MB to about 8–10 MB and kept in the app's own files (free). Re-record it once the new setup ships. |
| 2026-12-06 | **First-time setup: Add to Home Screen helper** | When the app is open in Safari on an iPhone, a sheet with 3 steps (Share, Add to Home Screen, Add) and an arrow bouncing toward Safari's Share button, shown **before** the account is made, because the Home Screen app keeps its own sign-in separate from Safari. "Watch 20 seconds" plays that part of the video; "Not on iPhone? Skip". Never shown inside the Home Screen app. |
| 2026-12-06 | **First-time setup: "What do you want Homebase for?"** | A setup step after "Who is this home for?" and the home name: tiles for Calendar (always on, locked), To-do and chores, Groceries, Bills, Pet, Lights, Air conditioning, Home care, Habits and mood (and, in couple homes, notes, date nights and check-ins). Only the picks are switched on. Nothing but Calendar is preselected. Pet replaces today's "We have a pet" switch. Built on **Feature switches**. |
| 2026-12-06 | **First-time setup: Get started checklist** | The top card on Today until it's finished: Add to Home Screen (already ticked), Turn on alerts, Add your first event (quick add opens with "Dinner Friday at 7" as a hint), then one step per pick, tagged "You picked this" (Connect your lights, Connect your AC, Add a chore, Add your pet, Add a bill…), plus Invite your partner in couple homes. Each step opens the screen that does it and ticks itself off when it's actually done. **Owner's change (2026-12-06): no waiting days for advanced features** — anything picked in setup, like lights, is on the first-day checklist. When the list is done: a short celebration, then **More you can do** (unpicked sections plus Siri, the iPhone Calendar feed, Customize Today). Existing homes don't get the checklist. |
| 2026-12-06 | **First-time setup: tips and Help & setup** | The first time a person opens a tab, the screen dims except one control, with one sentence about it; at most two tips per tab, each shown once per person (tapping outside dismisses). A **Help & setup** group at the top of Home & account: How to set up (the video), the Get started checklist, More you can do, Show tips again. **Not specified yet:** the exact tip text for each tab. |
| 2026-12-06 | **What's new after each update** | Current users can always see what changed. After an update that changes anything people see, the next time each person opens the app a short **What's new** sheet appears once: the date, a heading, one plain line per change (new features first, then fixes), an optional small picture, and **Got it**. Past updates are listed in Home & account → Help & setup → **What's new**, newest first. The demo shows it too. Entries are written in everyday words when the update ships (see "How we work"). Build it with or right after the first-time setup items, so every later update uses it. **Not specified yet:** whether tiny fixes get an entry or are bundled into the next one. |
| 2026-12-06 | **Multiple pets** | The owner asked for it on 2026-12-06 (mockup first; waiting on his OK). A row of pet chips above the pet card on Today (each with its photo or first letter, and a small "1 to do" when that pet still needs a walk or meal); tap one to see its morning and evening tiles. Each pet keeps its own name, photo, dog or cat (cats get feeding tiles only), alerts and history. Pets are added, changed and removed in Home & account. A home with one pet looks the same as today. **Not specified yet:** whether this goes in both apps (suggestion: friends app first); the most pets a home can have (suggestion: 6); whether Siri needs the pet's name when a home has more than one (suggestion: yes, "walked Biscuit"; without a name it asks which); whether the alerts are one per pet or combined (suggestion: combined, "Luna still needs dinner"). |
| 2026-12-06 | **Moving the owner's own home into this app** | Now that **Light routines** have shipped (2026-12-06), a one-time copy from the original Homebase into the owner's home here: his three routines (Nightlights with its 40-minute turn-off, Lights on, Lights off), his 5 lights with their names and rooms, his 3D layout, and his Govee key (moved vault to vault, never shown). The two apps name lights differently (the original uses names like a room and lamp; this app uses the brand and the Govee device), so the copy matches each light by its Govee device and rewrites the routines to point at the new names. The original app keeps running until the owner checks everything here, then its lights job is turned off so the two don't both switch the same lights. The rest of the move (calendar, lists, bills and so on) is a separate step to plan. **Not specified yet:** when, and whether the original app is kept as a backup afterwards. |

## Proposed, not approved (raised in conversation)

| Added | Idea | Raised because | Status |
|---|---|---|---|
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

## How we work

Added 2026-12-06 at the owner's request. These apply to every future change.

- **Every new idea gets a picture on the owner's admin dashboard.** Whenever an idea is added to this roadmap (planned or proposed), a mockup picture of it in the app's look is made and added to the Ideas tab of the owner's Homebase admin dashboard (a Claude artifact, not in the repo) in the same step.
- **Every update users can see gets a "What's new" entry.** When a change that people will notice ships, it gets a short, plain-words entry for the in-app What's new list (once that feature is built), and a row in the Shipped table above.

## Not on any list

Added 2026-12-05. Android-specific work is out of scope for now: the owner said none of the current users are on Android (2026-12-05).
