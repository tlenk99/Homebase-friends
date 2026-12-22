# Co-parenting mode: how it is built

The same app and sign-in, a completely different inside. A home with `households.mode = 'coparent'` never loads the normal screens; it loads `coparent-core.js`, `coparent.js` and `coparent.css` instead. Normal homes never load those files.
Example people everywhere (tests, demo, docs): parents Alex (side `a`) and Jordan (side `b`), kids Leo and Mia. Never real names.

## People
- `households.mode`: `home` (default) or `coparent`. Set only when the home is made.
- `members.role`: `parent` (default) or `kid`. `members.side`: `a` for the parent who started it, `b` for the one who joins, null for a kid. `members.kid_id`: the `cp_kids` id a kid's sign-in belongs to. People can never change role, side or kid_id themselves.
- At most two parents and six kids. Everything works before (or without) the second parent joining; until then their name comes from `cp_settings/main`.

## Data: rows in the existing `docs` table
Dates are `YYYY-MM-DD`, times `HH:MM` (24 h), money whole cents, `by` a user id, `side` `a` or `b`. A night belongs to the date it starts on.

| Path | Shape | Parent | Kid |
|---|---|---|---|
| `cp_settings/main` | `{names:{a,b}, pattern:{kind:'2255'|'223'|'week'|'eow'|'custom', days:'aajjj…' written with a/b, any length 1-56, start:date}, past:[pattern], handoff:{time,place}, pack:[text]}` | read, write (pattern: see Nights) | read |
| `cp_kids/<id>` | `{name, birthday?, grade?, school?, teacher?, photo?, allergies?, doctor?, sizes?:{shoe,top,bottom}, notes?}` | all | read |
| `cp_nights/<date>` | `{side, why:'set'|'swap'|'holiday', note?, by}` replaces the pattern for that night | see Nights | read |
| `cp_swaps/<id>` | `{kind:'swap'|'pattern'|'holiday', nights?:{date:side}, pattern?, holiday?:{id, doc} (the whole `cp_holidays` row; `doc:null` removes it), note?, by, at, status:'asked'|'yes'|'no'|'cancelled', answeredBy?, answeredAt?}` | see Nights | none |
| `cp_holidays/<id>` | `{name, from:date, to:date, side:'a'|'b'|'split'|'alternate', firstYearSide?, year?}` and nothing else | see Nights | read |
| `cp_events/<id>` | `{kind:'sport'|'appt'|'school'|'other', kid:kidId, title, date, time?, end?, place?, repeat?:{days:[0-6],until:date|null}, skip?:[date], bring?:[text], driver?:'a'|'b'|null, note?, by, at}` | all | read all; add, change or delete only ones for their own `kid_id` |
| `cp_handoff/<date>` | `{packed:{text:true}, time?, place?, note?, extra?:[text]}` | all | read, write |
| `cp_messages/<id>` | `{text, by, at}`; `by` and `at` are set by the database | read, add. Nobody can change or delete one, ever | none |
| `cp_reads/<uid>` | `{at}` last message seen | read all, write own | none |
| `cp_costs/<id>` | `{title, cents, paidBy:side, share:0-100 (percent side a owes), date, note?, by, at, settled?:id}` | all | none |
| `cp_settles/<id>` | `{from:side, cents, at, by, how?}` a record that someone paid back; no money moves | read, add | none |
| `cp_gifts/<id>` | `{kid, title, note?, claimedBy?:side}` | all | none |
| `data/users/<uid>/cp_work/<id>` | `{title?, date, start, end, repeat?:{days:[0-6], every:1-4 weeks, until}, skip?:[date], note?}`; any start and end; end earlier than start means past midnight | own only | own only |
| `data/users/<uid>/cp_plans/<id>` | `{title, date, time?, end?, place?, repeat?:{days:[0-6], until:date|null}, skip?:[date], note?}`; end earlier than start means the next morning | own only | own only |
| `data/users/<uid>/cp_bills/<id>` | `{title, cents, due:date, repeat?:'week'|'2week'|'month'|'year', autopay?, paid?:{date:true}}` | own only | own only |
| `data/users/<uid>/cp_setup/main` | what this person has done in first-time setup | own only | own only |

Private rows already belong to one person through `can_touch` (`data/users/<id>/…`).

## Nights
- One parent in the home: they write `cp_nights`, `cp_holidays` and the pattern directly.
- Both parents in: neither can change nights, holidays or the pattern alone, since each decides who has the kids. They add a `cp_swaps` request and the other parent answers through `cp_answer(p_id, p_yes)`, which applies the nights, holiday or pattern in the same step. The one who asked can cancel. The database enforces this.
- A pattern counts from its own `start` until the next one's. Changing it moves the old one onto `past` (oldest first) and drops any that start on or after the new one. Dates before the first start use the first pattern.
- Which side has a night: a `cp_nights` row, else a holiday, else the pattern.

## A kid's sign-in
A parent makes an 8 character code for a kid (`make_kid_code(p_kid_id)`), good once, for 24 hours. The kid types it on the welcome screen. `account` (`action:'kid_signin'`) checks it, makes the account on first use (no email, no password to remember) and signs that phone in. A new code is needed for each new phone. A parent can switch it off (`remove_kid_signin(p_kid_id)`).
