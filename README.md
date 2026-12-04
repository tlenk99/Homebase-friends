# Homebase (friends)

A shared home app for couples: calendar and work schedules, to-dos and repeating chores, groceries, bills, notes, a pet log, date nights and memories. It installs to the iPhone Home Screen and sends push alerts.

**Open it:** https://tlenk99.github.io/Homebase-friends/

This is a separate copy of the original Homebase, with its own site, its own database and its own functions. Nothing here touches the original app.

## How people use it
- Open the site, tap **Start a new home**, make an account and set up the home: name, city for weather, and an optional pet.
- Invite your partner with the 6-letter code (or the invite link). They tap **Join my partner with a code**.
- Each home is private: row-level security keeps every home's data to its own members.
- **Forgot password:** your partner makes a reset code from the people button in the top corner. The host can make one for anyone.

## How it's built
- **App:** plain HTML/JS in `index.html`, hosted on GitHub Pages. `platform.js` connects it to Supabase and has the sign-in, setup and join screens.
- **Database:** Supabase (free plan). `supabase/schema.sql` creates everything. Accounts are made by the `account` function, so no confirmation email is needed.
- **Functions:** `notify` (push alerts), `quick` (Siri "Update Homebase"), `ics` (iPhone Calendar feed) and `account` (sign-up and password reset codes).
- **Secrets** stay in the database vault and are never committed. The alert signing key is made by `notify` on its first run.
- Browser storage uses `hbf-` names so it never mixes with the original Homebase on the same github.io address.

## Host
The host (in `site_admins`) sees every home, can pause new homes, and can make a password reset code for anyone. They do this from the people button in the top corner.

Try it first with made-up data: https://tlenk99.github.io/Homebase-friends/project-demo/ (nothing is saved).
