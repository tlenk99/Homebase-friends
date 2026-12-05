# Homebase (friends): roadmap

Status: written 2026-12-05. **There is no approved forward roadmap.** This file lists what's shipped (from git history) and ideas that have been *raised* but not approved by the owner. Nothing under "Proposed" is a commitment. Reviewers must not treat it as planned work.

## Shipped (newest first)

| Date (commit) | What |
|---|---|
| 2c7d59a | Function grants tightened after Supabase's security check |
| 55379b7 | Feedback from Today and Home & account; demo feedback is real |
| — (artifact) | Host sign-up dashboard (a Claude artifact, not in the repo) |
| 1fef903 | Link previews for the app and demo links |
| c50787b | Bills: Pay → Paid, then the bill leaves the list |
| a764c9e, 6104bba, 993da58 | 3D layout editing; floor plan upload reshapes the 3D home |
| 29d885e | Lights: 3D home view |
| c94c867 | Lights: Philips Hue sign-in |
| 0cfb1d8, 8fd6527 | Demo at /project-demo |
| 988dab8 | "Just me" homes |
| 6c3797f, 22e6df4 | Lights for every home: Govee, LIFX, Alexa buttons, Lights tab, Siri |
| 082791e | First account is the host |
| baa0452 | Friends copy: start/join a home, setup, per-home pet, forgot password |

## Proposed, not approved (raised in conversation)

| Idea | Raised because | Status |
|---|---|---|
| Bot check (Cloudflare Turnstile) on sign-up | free security improvement | offered, owner hasn't decided |
| Content Security Policy for the page | free security improvement | offered, owner hasn't decided |
| Leaked-password protection | Supabase security check | needs a paid Supabase plan; not pursued |
| Paid Open-Meteo plan | needed only if the app becomes commercial | not needed today |
| Two-factor sign-in on the owner's GitHub, Supabase and Gmail; GitHub secret scanning; minimum password length in Supabase | owner's account settings | handed to the owner; status unknown |

## Not on any list

Android-specific work is out of scope for now: the owner said none of the current users are on Android (2026-12-05).
