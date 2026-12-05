# Homebase (friends)

A shared home app for couples, or for one person ("Just me"): calendar and work schedules, to-dos and repeating chores, groceries, bills, notes, a pet log, date nights and memories. It installs to the iPhone Home Screen and sends push alerts.

**Open it:** https://tlenk99.github.io/Homebase-friends/

This is a separate copy of the original Homebase, with its own site, its own database and its own functions. Nothing here touches the original app.

## How people use it
- Open the site, tap **Start a new home**, make an account and set up the home: name, city for weather, and an optional pet.
- Invite your partner with the 6-character code (or the invite link). They tap **Join my partner with a code**.
- Each home's data is kept to its own members by row-level security. The host can still make a password reset code for any account (see Host below).
- **Forgot password:** anyone in your home makes a reset code from the people button in the top corner. The host can make one for anyone.

## How it's built
- **App:** plain HTML/JS in `index.html`, hosted on GitHub Pages. `platform.js` connects it to Supabase and has the sign-in, setup and join screens.
- **Database:** Supabase (free plan). `supabase/schema.sql` creates everything. Accounts are made by the `account` function, so no confirmation email is needed.
- **Functions:** `notify` (push alerts), `quick` (Siri "Update Homebase"), `ics` (iPhone Calendar feed), `account` (sign-up and password reset codes) and `lights` (Govee, LIFX, Hue, Alexa buttons and the 3D floor plan).
- **Secrets** stay in the database vault and are never committed. The alert signing key is made by `notify` on its first run.
- Browser storage uses `hbf-` names so it never mixes with the original Homebase on the same github.io address.

## Host
The host (in `site_admins`, only ever the very first account) sees every home and every account's email, can pause new homes, and can make a password reset code for anyone. They do this from the people button in the top corner.

Try it first with made-up data: https://tlenk99.github.io/Homebase-friends/project-demo/ (nothing is saved).
