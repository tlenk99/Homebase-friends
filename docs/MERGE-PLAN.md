# One Homebase: merging the owner's own app into this one

Status: **plan only, paused by the owner 2026-12-07** (keep both apps separate during the friends beta). Nothing here has been done. No database is changed and nothing is moved until the owner says go.

Goal (owner, 2026-12-07): one app instead of two. Everything the owner's household has in the original Homebase moves into its home in this app, and this app's link becomes **tlenk99.github.io/Homebase/** instead of /Homebase-friends/.

## What we found (2026-12-07, counts only)

- **Same data model.** Both apps keep almost everything as JSON documents in one `docs` table (events, tasks, bills, notes, pet log, activity, check-ins, ideas, settings). So most of the copy is a straight copy, with one fix: about 130 documents mention a person's account id, and the ids are different in this app, so they are swapped for the new ones.
- **Accounts.** The owner already has an account here (same email; he is the host) in a home that is nearly empty. His partner has no account here yet.
- **Lights.** The original has 5 Govee lights, 3 routines (all "set my lights"; one turns off after 40 minutes; no scenes or Alexa links in use) and a 3D layout. This app names lights `govee:<device>`, the original uses its own names, so routines are rewritten by matching each light's Govee device.
- **Govee key.** The original keeps it as a server setting that can't be read back out (by design). So it can't be copied; the owner pastes it once in Lights here (Connect Govee). It then lives in this app's vault.
- **Features only in the original:**
  1. **The apartment's floor plan** is drawn into the original's code (rooms, walls, closets). It must not go into this app's code. Plan: save it as **his home's own layout data**, which only his home can see, like any home that uploads a floor plan.
  2. **The pet's name and photo** are built into the original's code. Here they become his home's pet profile (name and photo), like every home.
  3. Light "scenes" and the Govee request counter: not used today; left behind.
  Every other feature of the original is already in this app (this app started as a copy and has had everything added to both since).

## What moves, and what doesn't

| Moves | How |
|---|---|
| Calendar, work shifts, to-dos, chores, groceries, bills, subscriptions, notes, ideas, pet log and profile, Us (check-ins, memories, activity), habits and mood, each person's private notes and settings | Copied from `docs`, with account ids swapped |
| Home name and time zone; each person's name and color | Copied |
| Lights: names, rooms, 3D layout and floor plan; the 3 routines | Copied after the Govee key is connected here; routines matched by Govee device |
| **Does not move** | Phone alerts (each phone turns them on again), the Siri shortcut and the iPhone Calendar feed (each re-added once; they point at the old database), alert history logs |

## Steps

**0. Get ready (no one notices).** Write the copy as a script that first only reads and prints counts. Make the two new screens (mockups in project files `mockups/merge-apps/`): the "Homebase has a new address" page for the old friends link, and a one-time "Everything moved over" card for the owner's household.

**1. Owner and partner (5 minutes).** Partner joins his home here with a join code. Owner connects Govee in Lights here.

**2. Copy (about 10 minutes).** Run the copy into his home here. The original keeps working as normal; nothing in it is changed.

**3. Check.** Both look around at /Homebase-friends/ (calendar, lists, bills, pet, lights, routines). Anything wrong is fixed and the copy re-run (it replaces only his home's data here).

**4. Switch (about 15 minutes, one evening).**
1. Re-run the copy so the last changes come over.
2. Turn off the original's two timers (`homebase-tick` alerts and `lights-tick`), so alerts and light timers don't happen twice.
3. Rename the GitHub repos: `Homebase` → `Homebase-original`, then `Homebase-friends` → `Homebase`. The old app stays reachable at /Homebase-original/ as a backup.
4. Make a small new `Homebase-friends` repo whose page forwards to /Homebase/ and shows the "new address" note.
5. Update the links inside this app (app address in alerts and lights, link previews, demo link, README and docs) and redeploy the edge functions pinned to the new commit and repo name.
6. What's new entry, Shipped row, admin History row.
For a minute or two during the renames, one of the links may show "not found".

**5. After.** The owner's and partner's Home Screen icon (/Homebase/) now opens this app: sign in once, turn alerts on, re-add the Siri shortcut and the Calendar feed. Friends who open the old link are forwarded; the note asks them to re-add the icon and turn alerts on (their alerts keep arriving until they do).

**6. Backup.** The original app and its database stay untouched for a while, then the database is paused (Supabase keeps a paused free project restorable).

## Easier option for the link (raised 2026-12-07, recommended)

Instead of renaming repos and forwarding, **both links show the same app**: the `Homebase` repo is replaced by this app's code (the original's code is kept on a `original` branch and at /Homebase-original/ as the backup), and `Homebase-friends` stays exactly as it is. Both use this app's database. Friends notice nothing (same link, icon, sign-in and alerts); /Homebase/ is the link for new people. Each update is pushed to both repos. No renames, so undoing is just putting the original code back in `Homebase`. The owner's household still signs in once and turns alerts on (different database). Siri and the Calendar feed are re-added, unless a small forwarder is left in the original database (which then stays on). **Not specified yet:** which option the owner picks (asked 2026-12-07).

## Rollback

- **Before step 4:** nothing to undo. Keep using the original; his home here can be emptied again.
- **After step 4:** rename the repos back (`Homebase` → `Homebase-friends`, `Homebase-original` → `Homebase`), delete the forwarding repo, turn the original's two timers back on. Anything added in the merged app in between would be copied back by a small script.

## Not specified yet (questions for the owner, with suggestions)

1. **Floor plan:** keep the apartment's 3D layout as private data for his home only? *Suggested: yes.* (The other option: start again with this app's standard 3D builder.)
2. **Partner's sign-in:** she makes her account here with a join code, or her current password is copied over so nothing changes for her? *Suggested: join code (one minute, nothing secret is copied).*
3. **Siri and iPhone Calendar:** re-add them once on each phone, or leave a small forwarder in the old database so the old ones keep working? *Suggested: re-add once (the forwarder would keep the old database running for good).*
4. **Backup:** how long to keep the original at /Homebase-original/ before pausing its database? *Suggested: 30 days.*
5. **Old friends link:** forward forever, or for a set time? *Suggested: forever (it costs nothing).*
6. **When:** which evening for the switch? *Suggested: after the step 3 check, on an evening when both are home to re-add alerts.*
7. **Using the original during the check:** keep using it as normal (the final re-copy picks up changes), or pause adding things? *Suggested: use it as normal.*
8. **Rule change:** today his app is kept separate so friends' bugs can't affect it. After the merge, a bad update reaches his home too. *Suggested: accept, and keep the backup for the 30 days.*
