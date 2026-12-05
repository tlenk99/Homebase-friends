# Homebase (friends): roadmap

Status: written 2026-12-05. **There is no approved forward roadmap.** This file lists what's shipped (from git history) and ideas that have been *raised* but not approved by the owner. Nothing under "Proposed" is a commitment. Reviewers must not treat it as planned work.

## Shipped (newest first)

| Date (commit) | What |
|---|---|
| 2026-12-05 (this commit) | Review fixes: the last person can leave a home again; one home can't stop everyone's timed alerts; alerts only go to people in that home; other homes' live deletes are ignored; photos limited to pictures of 5 MB or less; the unused every-minute lights job removed and the run log trimmed; only the very first account can become host; unknown time zones ignored |
| 28dfe97 | As-built spec, design and roadmap docs; five review agents |
| 2c7d59a | Function grants tightened after Supabase's security check |
| 55379b7 | Feedback from Today and Home & account; demo feedback is real |
| — (artifact) | Host sign-up dashboard (a Claude artifact, not in the repo) |
| 1fef903 | Link previews for the app and demo links |
| ce989a7 | The top bar shows your first name |
| c50787b | Bills: Pay → Paid, then the bill leaves the list |
| a764c9e, 6104bba, 993da58 | 3D layout editing; floor plan upload reshapes the 3D home |
| 29d885e | Lights: 3D home view |
| c94c867 | Lights: Philips Hue sign-in |
| 0cfb1d8, 8fd6527 | Demo at /project-demo |
| 988dab8 | "Just me" homes |
| 6c3797f, 22e6df4 | Lights for every home: Govee, LIFX, Alexa buttons, Lights tab, Siri |
| 082791e | First account is the host |
| baa0452 | Friends copy: start/join a home, setup, per-home pet, forgot password. Inherited from the original Homebase in this commit: Today, calendar and work shifts, lists and groceries, bills, Us, alerts, search, themes, Customize Today, the iPhone Calendar feed, Siri, offline copy |

## Planned for a future update (approved by the owner)

| Idea | Added | Notes |
|---|---|---|
| **Weekly calendar view** | 2026-12-05 | A Week view in Calendar, beside today's month and list views, with a Day / Week / Month switch at the top. Seven day columns (Sunday to Saturday) with the dates above them and today highlighted. Hours run down the left side, and each event is a colored block placed at its time and as tall as it lasts, so long work shifts read at a glance. Short titles sit inside the blocks. A line marks the current time, arrows move a week back or forward, and tapping a day opens that day's timeline. Based on a screenshot the owner shared of another calendar's week view; the layout idea only, not its look or name. **Not specified yet:** the colors for each kind of event (work shift, date night, kids' activities, chores), how overlapping events share a column, whether all-day items get a row at the top, and whether Week becomes the default. |

## Proposed, not approved (raised in conversation)

| Idea | Raised because | Status |
|---|---|---|
| Bot check (Cloudflare Turnstile) on sign-up | free security improvement | offered, owner hasn't decided |
| Content Security Policy for the page | free security improvement | offered, owner hasn't decided |
| Leaked-password protection | Supabase security check | needs a paid Supabase plan; not pursued |
| Paid Open-Meteo plan | needed only if the app becomes commercial | not needed today |
| Two-factor sign-in on the owner's GitHub, Supabase and Gmail; GitHub secret scanning; minimum password length in Supabase | owner's account settings | handed to the owner; status unknown |

## Open decisions from the 2026-12-05 reviews

Raised for the owner; none is approved yet.

- **Host powers:** the host can reset any account's password without the person knowing and sees every email and last sign-in, while the README says each home is private. Partners can also reset each other silently.
- **Bots at sign-up:** a script could take all 60 accounts. Options: the free Turnstile bot check, or a code to sign up. Also check that Supabase's own sign-up setting is off.
- **People per home:** 6 today, "partner" in the wording.
- **Privacy:** a privacy note, "Delete my account", and what happens to a leaver's private list and settings.
- **Host pause switch:** fix its label, or make it stop new accounts too.
- **Floor plans:** cap paid reads per home and tell people the picture goes to Anthropic.
- **Leftovers:** remove the original app's empty tables and functions.
- **Not decided:** backups, data retention, speed targets.

## Not on any list

Android-specific work is out of scope for now: the owner said none of the current users are on Android (2026-12-05).
