# Homebase (friends): roadmap

Status: written 2026-12-05. Every item has a date: when it shipped (from git), or when it was added to this file. Only the items under "Planned for a future update" are approved by the owner. Nothing under "Proposed" or "Open decisions" is a commitment, and reviewers must not treat it as planned work.

## Shipped (newest first)

| Shipped | Commit | What |
|---|---|---|
| 2026-12-06 | (this commit) | Setup: people must pick "Me and a partner" or "Just me"; nothing is preselected (a friend meant Just me but kept the default) |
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

| Added | Idea | Notes |
|---|---|---|
| 2026-12-05 | **Weekly calendar view** | A Week view in Calendar, beside today's month and list views, with a Day / Week / Month switch at the top. Seven day columns (Sunday to Saturday) with the dates above them and today highlighted. Hours run down the left side, and each event is a colored block placed at its time and as tall as it lasts, so long work shifts read at a glance. Short titles sit inside the blocks. A line marks the current time, arrows move a week back or forward, and tapping a day opens that day's timeline. Based on a screenshot the owner shared of another calendar's week view; the layout idea only, not its look or name. **Not specified yet:** the colors for each kind of event (work shift, date night, kids' activities, chores), how overlapping events share a column, whether all-day items get a row at the top, and whether Week becomes the default. |
| 2026-12-05 | **Swipe tasks on Today** | Swipe a task row on Today to the right to mark it done, or to the left to remove it. The row slides with your finger, shows a green check or a red trash can behind it, and acts once you pass about a third of the width; a short swipe springs back. Marking done already shows a toast with **Undo** today; removing would get the same. The check circle stays for people who'd rather tap, and VoiceOver users keep the buttons. Suggested starting on Today, then the same rows in Lists if it feels good. **Not specified yet:** whether removing a repeating chore removes the whole chore or only skips this time (suggestion: skip this time, with "Delete the whole chore" left in the edit sheet); whether swipe also works on groceries and bills; and whether removing asks first (suggestion: no question, just Undo). |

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

## Not on any list

Added 2026-12-05. Android-specific work is out of scope for now: the owner said none of the current users are on Android (2026-12-05).
